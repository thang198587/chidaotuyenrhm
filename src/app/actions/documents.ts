"use server";
import { redirect } from "next/navigation";
import type { DocCategory, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { deleteFile, saveUploads } from "@/lib/files";

const s = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? "").trim(); return v || null; };

function fields(fd: FormData) {
  return {
    title: s(fd, "title")!, number: s(fd, "number"), category: (s(fd, "category") || "OTHER") as DocCategory,
    issuedAt: s(fd, "issuedAt") ? new Date(s(fd, "issuedAt")!) : null, summary: s(fd, "summary"),
    minRole: (s(fd, "minRole") || "LEARNER") as Role, isPublic: fd.get("isPublic") === "on",
    partnerId: s(fd, "partnerId") ? Number(s(fd, "partnerId")) : null,
  };
}

export async function saveDocument(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id") || 0);
  const doc = id
    ? await db.intlDocument.update({ where: { id }, data: fields(fd) })
    : await db.intlDocument.create({ data: fields(fd) });
  await saveUploads(fd, me.id, { documentId: doc.id });
  await audit(me.id, id ? "UPDATE" : "CREATE", "IntlDocument", doc.id, doc.title);
  redirect(`/app/tai-lieu/${doc.id}?msg=${encodeURIComponent("Đã lưu tài liệu")}`);
}

export async function deleteDocument(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id"));
  const files = await db.fileAsset.findMany({ where: { documentId: id } });
  for (const f of files) await deleteFile(f.id);
  await db.intlDocument.delete({ where: { id } });
  await audit(me.id, "DELETE", "IntlDocument", id);
  redirect("/app/tai-lieu?msg=" + encodeURIComponent("Đã xoá tài liệu"));
}

export async function deleteDocFile(fd: FormData) {
  const me = await requireUser("STAFF");
  const fileId = Number(fd.get("fileId"));
  const f = await db.fileAsset.findUniqueOrThrow({ where: { id: fileId } });
  await deleteFile(fileId);
  await audit(me.id, "DELETE", "FileAsset", fileId, f.originalName);
  redirect(`/app/tai-lieu/${f.documentId}`);
}

export async function savePartner(fd: FormData) {
  const me = await requireUser("STAFF");
  const name = s(fd, "name");
  if (name) {
    const data = { name, country: s(fd, "country") || "", website: s(fd, "website"), note: s(fd, "note") };
    await db.partner.upsert({ where: { name }, create: data, update: data });
    await audit(me.id, "SAVE", "Partner", undefined, name);
  }
  redirect("/app/tai-lieu?msg=" + encodeURIComponent("Đã lưu đối tác"));
}
