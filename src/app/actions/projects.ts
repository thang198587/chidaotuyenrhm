"use server";
import { redirect } from "next/navigation";
import type { ProjectLevel, ProjectStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser, atLeast } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";
import { deleteFile, saveUploads } from "@/lib/files";
import { allowedTransitions, canEditInfo, canView, canWork } from "@/lib/projects";
import { PROJECT_STATUS } from "@/lib/format";

const s = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? "").trim(); return v || null; };
const go = (path: string, msg?: string, error?: boolean): never =>
  redirect(msg ? `${path}?${error ? "error" : "msg"}=${encodeURIComponent(msg)}` : path);

async function load(id: number) {
  const u = await requireUser();
  const p = await db.researchProject.findUniqueOrThrow({ where: { id }, include: { members: true } });
  return { u, p };
}

export async function saveProject(fd: FormData) {
  const id = Number(fd.get("id") || 0);
  const u = await requireUser("LECTURER");
  if (id) {
    const { p } = await load(id);
    if (!canEditInfo(p, u)) go(`/app/de-tai/${id}`, "Không thể sửa đề tài ở trạng thái này", true);
  }
  const data = {
    title: s(fd, "title")!, level: (s(fd, "level") || "BASE") as ProjectLevel, field: s(fd, "field"),
    summary: s(fd, "summary"), objectives: s(fd, "objectives"),
    budget: s(fd, "budget") ? s(fd, "budget")!.replace(/\D/g, "") : null,
    startDate: s(fd, "startDate") ? new Date(s(fd, "startDate")!) : null,
    endDate: s(fd, "endDate") ? new Date(s(fd, "endDate")!) : null,
    ...(atLeast(u.role, "STAFF") ? { isPublic: fd.get("isPublic") === "on", code: s(fd, "code") ?? undefined } : {}),
  };
  let projectId = id;
  if (id) {
    await db.researchProject.update({ where: { id }, data });
  } else {
    const year = new Date().getFullYear();
    const n = await db.researchProject.count({ where: { code: { startsWith: `NCKH-${year}-` } } });
    const leaderId = atLeast(u.role, "STAFF") && s(fd, "leaderId") ? Number(s(fd, "leaderId")) : u.id;
    const p = await db.researchProject.create({
      data: { ...data, code: data.code || `NCKH-${year}-${String(n + 1).padStart(3, "0")}`, leaderId,
        history: { create: { toStatus: "REGISTERED", actorName: u.fullName, note: "Đăng ký đề tài" } } },
    });
    projectId = p.id;
    const staff = await db.user.findMany({ where: { role: { in: ["STAFF", "ADMIN"] }, status: "ACTIVE" } });
    await db.notification.createMany({ data: staff.map((x) => ({ userId: x.id, message: `Đề tài mới đăng ký: ${p.title}`, link: `/app/de-tai/${p.id}` })) });
  }
  await saveUploads(fd, u.id, { projectId });
  await audit(u.id, id ? "UPDATE" : "CREATE", "ResearchProject", projectId);
  go(`/app/de-tai/${projectId}`, "Đã lưu đề tài");
}

export async function transition(fd: FormData) {
  const { u, p } = await load(Number(fd.get("id")));
  const to = String(fd.get("to")) as ProjectStatus;
  const t = allowedTransitions(p, u).find((x) => x.to === to);
  if (!t) go(`/app/de-tai/${p.id}`, "Thao tác không hợp lệ", true);
  const note = s(fd, "note");
  await db.researchProject.update({
    where: { id: p.id },
    data: { status: to, ...(to === "COMPLETED" ? { result: note ?? p.result } : {}),
      history: { create: { fromStatus: p.status, toStatus: to, note, actorName: u.fullName } } },
  });
  const msg = `Đề tài "${p.title}" chuyển sang: ${PROJECT_STATUS[to]}`;
  const targets = new Set([p.leaderId, ...p.members.map((m) => m.userId)]);
  if (t!.by === "LEADER") (await db.user.findMany({ where: { role: { in: ["STAFF", "ADMIN"] }, status: "ACTIVE" } })).forEach((x) => targets.add(x.id));
  targets.delete(u.id);
  for (const id of targets) await notify(id, msg, `/app/de-tai/${p.id}`);
  await audit(u.id, "TRANSITION", "ResearchProject", p.id, `${p.status} -> ${to}`);
  go(`/app/de-tai/${p.id}`, "Đã cập nhật trạng thái");
}

export async function addMember(fd: FormData) {
  const { u, p } = await load(Number(fd.get("id")));
  if (!canWork(p, u)) go("/khong-co-quyen");
  const userId = Number(fd.get("userId"));
  if (userId && userId !== p.leaderId) {
    await db.projectMember.upsert({ where: { projectId_userId: { projectId: p.id, userId } }, create: { projectId: p.id, userId, role: s(fd, "role") || "Thành viên" }, update: { role: s(fd, "role") || "Thành viên" } });
    await notify(userId, `Bạn được thêm vào đề tài "${p.title}"`, `/app/de-tai/${p.id}`);
  }
  go(`/app/de-tai/${p.id}`);
}

export async function removeMember(fd: FormData) {
  const { u, p } = await load(Number(fd.get("id")));
  if (!canWork(p, u)) go("/khong-co-quyen");
  await db.projectMember.deleteMany({ where: { projectId: p.id, userId: Number(fd.get("userId")) } });
  go(`/app/de-tai/${p.id}`);
}

export async function addMilestone(fd: FormData) {
  const { u, p } = await load(Number(fd.get("id")));
  if (!canWork(p, u)) go("/khong-co-quyen");
  await db.milestone.create({ data: { projectId: p.id, title: s(fd, "title")!, dueDate: new Date(s(fd, "dueDate")!), note: s(fd, "note") } });
  go(`/app/de-tai/${p.id}`, "Đã thêm mốc tiến độ");
}

export async function toggleMilestone(fd: FormData) {
  const m = await db.milestone.findUniqueOrThrow({ where: { id: Number(fd.get("milestoneId")) } });
  const { u, p } = await load(m.projectId);
  if (!canWork(p, u)) go("/khong-co-quyen");
  await db.milestone.update({ where: { id: m.id }, data: { doneAt: m.doneAt ? null : new Date() } });
  await audit(u.id, "MILESTONE", "ResearchProject", p.id, `${m.title}: ${m.doneAt ? "mở lại" : "hoàn thành"}`);
  go(`/app/de-tai/${p.id}`);
}

export async function deleteMilestone(fd: FormData) {
  const m = await db.milestone.findUniqueOrThrow({ where: { id: Number(fd.get("milestoneId")) } });
  const { u, p } = await load(m.projectId);
  if (!canWork(p, u)) go("/khong-co-quyen");
  await db.milestone.delete({ where: { id: m.id } });
  go(`/app/de-tai/${p.id}`);
}

export async function uploadProjectFiles(fd: FormData) {
  const { u, p } = await load(Number(fd.get("id")));
  if (!canView(p, u)) go("/khong-co-quyen");
  await saveUploads(fd, u.id, { projectId: p.id });
  await audit(u.id, "UPLOAD", "ResearchProject", p.id);
  go(`/app/de-tai/${p.id}`, "Đã tải tệp lên");
}

export async function deleteProjectFile(fd: FormData) {
  const f = await db.fileAsset.findUniqueOrThrow({ where: { id: Number(fd.get("fileId")) } });
  const { u, p } = await load(f.projectId!);
  if (!canWork(p, u) && f.uploaderId !== u.id) go("/khong-co-quyen");
  await deleteFile(f.id);
  await audit(u.id, "DELETE", "FileAsset", f.id, f.originalName);
  go(`/app/de-tai/${p.id}`);
}
