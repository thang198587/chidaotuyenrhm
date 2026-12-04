"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, atLeast } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveUploads } from "@/lib/files";

const s = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? "").trim(); return v || null; };
const n = (fd: FormData, k: string) => { const v = s(fd, k); return v ? Number(v) : null; };
const d = (fd: FormData, k: string) => { const v = s(fd, k); return v ? new Date(v) : null; };

/** Người dùng tự sửa hồ sơ của mình; cán bộ phòng sửa được hồ sơ người khác. */
async function targetUser(fd: FormData) {
  const me = await requireUser();
  const uid = Number(fd.get("userId") || me.id);
  if (uid !== me.id && !atLeast(me.role, "STAFF")) throw new Error("Không có quyền");
  return { me, uid };
}
function back(uid: number, meId: number, msg: string) {
  const path = uid === meId ? "/app/ho-so" : `/app/nguoi-dung/${uid}`;
  revalidatePath(path);
  redirect(`${path}?msg=${encodeURIComponent(msg)}`);
}

export async function updateProfile(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  const data = {
    gender: s(fd, "gender"), birthDate: d(fd, "birthDate"), title: s(fd, "title"), position: s(fd, "position"),
    specialty: s(fd, "specialty"), address: s(fd, "address"), bio: s(fd, "bio"), orcid: s(fd, "orcid"),
  };
  await db.user.update({
    where: { id: uid },
    data: {
      fullName: s(fd, "fullName") ?? undefined, phone: s(fd, "phone"),
      departmentId: n(fd, "departmentId"),
      profile: { upsert: { create: data, update: data } },
    },
  });
  await audit(me.id, "UPDATE", "Profile", uid);
  back(uid, me.id, "Đã lưu thông tin");
}

export async function addQualification(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  await db.qualification.create({ data: { userId: uid, degree: s(fd, "degree")!, major: s(fd, "major")!, school: s(fd, "school")!, year: n(fd, "year") } });
  back(uid, me.id, "Đã thêm bằng cấp");
}

export async function addCertificate(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  const [fileId] = await saveUploads(fd, me.id, {});
  await db.certificate.create({
    data: { userId: uid, name: s(fd, "name")!, issuer: s(fd, "issuer"), number: s(fd, "number"), issuedAt: d(fd, "issuedAt"), expiresAt: d(fd, "expiresAt"), fileId },
  });
  await audit(me.id, "CREATE", "Certificate", uid);
  back(uid, me.id, "Đã thêm chứng chỉ");
}

export async function addWork(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  await db.workHistory.create({ data: { userId: uid, kind: s(fd, "kind") || "CONG_TAC", fromYear: n(fd, "fromYear"), toYear: n(fd, "toYear"), place: s(fd, "place")!, content: s(fd, "content") || "" } });
  back(uid, me.id, "Đã thêm quá trình");
}

export async function addPublication(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  await db.publication.create({ data: { userId: uid, title: s(fd, "title")!, journal: s(fd, "journal"), year: n(fd, "year"), authors: s(fd, "authors"), url: s(fd, "url") } });
  back(uid, me.id, "Đã thêm công trình");
}

export async function deleteItem(fd: FormData) {
  const { me, uid } = await targetUser(fd);
  const id = Number(fd.get("id"));
  const where = { id, userId: uid };
  switch (fd.get("kind")) {
    case "qualification": await db.qualification.deleteMany({ where }); break;
    case "certificate": await db.certificate.deleteMany({ where }); break;
    case "work": await db.workHistory.deleteMany({ where }); break;
    case "publication": await db.publication.deleteMany({ where }); break;
  }
  back(uid, me.id, "Đã xoá");
}

export async function changePassword(fd: FormData) {
  const me = await requireUser();
  const cur = String(fd.get("current") || "");
  const pw = String(fd.get("password") || "");
  if (!(await bcrypt.compare(cur, me.passwordHash))) redirect("/app/ho-so?error=" + encodeURIComponent("Mật khẩu hiện tại không đúng"));
  if (pw.length < 8 || !/\d/.test(pw) || !/[A-Za-z]/.test(pw)) redirect("/app/ho-so?error=" + encodeURIComponent("Mật khẩu mới tối thiểu 8 ký tự, gồm chữ và số"));
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(pw, 12) } });
  await audit(me.id, "CHANGE_PASSWORD", "User", me.id);
  redirect("/app/ho-so?msg=" + encodeURIComponent("Đã đổi mật khẩu"));
}
