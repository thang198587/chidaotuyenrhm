"use server";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Role, UserStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";

const tempPassword = () => "Rhm" + crypto.randomInt(100000, 999999) + "!";
const go = (path: string, msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);

export async function createUser(fd: FormData) {
  const me = await requireUser("STAFF");
  const email = String(fd.get("email")).trim().toLowerCase();
  let role = String(fd.get("role")) as Role;
  if (me.role !== "ADMIN" && (role === "ADMIN" || role === "STAFF")) role = "LECTURER";
  if (await db.user.findUnique({ where: { email } })) go("/app/nguoi-dung", "Email đã tồn tại");
  const pw = tempPassword();
  const u = await db.user.create({
    data: {
      email, fullName: String(fd.get("fullName")).trim(), role, status: "ACTIVE",
      departmentId: fd.get("departmentId") ? Number(fd.get("departmentId")) : null,
      passwordHash: await bcrypt.hash(pw, 12), profile: { create: {} },
    },
  });
  await audit(me.id, "CREATE", "User", u.id, `role=${role}`);
  go("/app/nguoi-dung", `Đã tạo tài khoản ${email}. Mật khẩu tạm: ${pw} (yêu cầu người dùng đổi sau khi đăng nhập)`);
}

export async function setStatus(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id"));
  const status = String(fd.get("status")) as UserStatus;
  const target = await db.user.findUniqueOrThrow({ where: { id } });
  if (target.role === "ADMIN" && me.role !== "ADMIN") go("/app/nguoi-dung", "Không có quyền");
  if (id === me.id) go("/app/nguoi-dung", "Không thể tự đổi trạng thái của mình");
  await db.user.update({ where: { id }, data: { status } });
  await audit(me.id, "SET_STATUS", "User", id, status);
  if (status === "ACTIVE" && target.status === "PENDING") await notify(id, "Tài khoản của bạn đã được duyệt. Chào mừng bạn!", "/app");
  revalidatePath("/app/nguoi-dung");
  go(String(fd.get("back") || "/app/nguoi-dung"), "Đã cập nhật trạng thái");
}

export async function setRole(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id"));
  const role = String(fd.get("role")) as Role;
  if (me.role !== "ADMIN" && (role === "ADMIN" || role === "STAFF")) go(`/app/nguoi-dung/${id}`, "Chỉ quản trị hệ thống được cấp vai trò này");
  if (id === me.id) go(`/app/nguoi-dung/${id}`, "Không thể tự đổi vai trò");
  await db.user.update({ where: { id }, data: { role } });
  await audit(me.id, "SET_ROLE", "User", id, role);
  go(`/app/nguoi-dung/${id}`, "Đã đổi vai trò");
}

export async function resetPassword(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id"));
  const target = await db.user.findUniqueOrThrow({ where: { id } });
  if (target.role === "ADMIN" && me.role !== "ADMIN") go(`/app/nguoi-dung/${id}`, "Không có quyền");
  const pw = tempPassword();
  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pw, 12), failedLogins: 0, lockedUntil: null } });
  await audit(me.id, "RESET_PASSWORD", "User", id);
  go(`/app/nguoi-dung/${id}`, `Mật khẩu tạm mới: ${pw}`);
}

export async function addDepartment(fd: FormData) {
  const me = await requireUser("STAFF");
  const name = String(fd.get("name") || "").trim();
  if (name) await db.department.upsert({ where: { name }, create: { name }, update: {} });
  await audit(me.id, "CREATE", "Department", undefined, name);
  go("/app/nguoi-dung", "Đã thêm khoa/phòng");
}
