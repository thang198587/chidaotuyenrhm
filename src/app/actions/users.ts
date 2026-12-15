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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES: Role[] = ["ADMIN", "STAFF", "LECTURER", "LEARNER"];
const STATUSES: UserStatus[] = ["ACTIVE", "PENDING", "LOCKED"];
const opt = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? "").trim(); return v || null; };

/** Kiểm tra mật khẩu do cán bộ đặt; trả về thông báo lỗi hoặc null. */
function checkPassword(pw: string) {
  if (pw.length < 8) return "Mật khẩu tối thiểu 8 ký tự";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Mật khẩu cần có cả chữ và số";
  return null;
}

/** Đọc các trường chung của biểu mẫu thêm/sửa người dùng. */
function readUserForm(fd: FormData) {
  return {
    fullName: String(fd.get("fullName") ?? "").trim(),
    email: String(fd.get("email") ?? "").trim().toLowerCase(),
    phone: opt(fd, "phone"),
    departmentId: fd.get("departmentId") ? Number(fd.get("departmentId")) : null,
    isExternal: fd.get("isExternal") === "on",
    role: String(fd.get("role") ?? "LECTURER") as Role,
    status: String(fd.get("status") ?? "ACTIVE") as UserStatus,
    password: String(fd.get("password") ?? ""),
    profile: { title: opt(fd, "title"), position: opt(fd, "position"), specialty: opt(fd, "specialty") },
  };
}

export async function createUser(fd: FormData) {
  const me = await requireUser("STAFF");
  const f = readUserForm(fd);
  const back = "/app/nguoi-dung/them";
  if (!f.fullName) go(back, "Vui lòng nhập họ tên");
  if (!EMAIL_RE.test(f.email)) go(back, "Email không hợp lệ");
  if (!ROLES.includes(f.role)) f.role = "LECTURER";
  if (me.role !== "ADMIN" && (f.role === "ADMIN" || f.role === "STAFF")) go(back, "Chỉ quản trị hệ thống được cấp vai trò này");
  if (!STATUSES.includes(f.status) || f.status === "PENDING") f.status = "ACTIVE";
  if (f.password) { const e = checkPassword(f.password); if (e) go(back, e); }
  if (await db.user.findUnique({ where: { email: f.email } })) go(back, `Email ${f.email} đã có người dùng`);
  const pw = f.password || tempPassword();
  const u = await db.user.create({
    data: {
      email: f.email, fullName: f.fullName, phone: f.phone, role: f.role, status: f.status,
      isExternal: f.isExternal, departmentId: f.departmentId,
      passwordHash: await bcrypt.hash(pw, 12), profile: { create: f.profile },
    },
  });
  await audit(me.id, "CREATE", "User", u.id, `role=${f.role}`);
  revalidatePath("/app/nguoi-dung");
  go(`/app/nguoi-dung/${u.id}`, f.password
    ? `Đã tạo tài khoản ${f.email} với mật khẩu đã đặt`
    : `Đã tạo tài khoản ${f.email}. Mật khẩu tạm: ${pw} (yêu cầu người dùng đổi sau khi đăng nhập)`);
}

export async function updateUser(fd: FormData) {
  const me = await requireUser("STAFF");
  const id = Number(fd.get("id"));
  const target = await db.user.findUnique({ where: { id } });
  if (!target) go("/app/nguoi-dung", "Không tìm thấy người dùng");
  const t = target!;
  const back = `/app/nguoi-dung/${id}/sua`;
  if (t.role === "ADMIN" && me.role !== "ADMIN") go(`/app/nguoi-dung/${id}`, "Không có quyền sửa tài khoản quản trị");
  const f = readUserForm(fd);
  if (!f.fullName) go(back, "Vui lòng nhập họ tên");
  if (!EMAIL_RE.test(f.email)) go(back, "Email không hợp lệ");
  const self = id === me.id;
  // Không tự đổi vai trò/trạng thái của chính mình; cán bộ phòng không cấp vai trò quản trị/cán bộ.
  let role = ROLES.includes(f.role) ? f.role : t.role;
  let status = STATUSES.includes(f.status) ? f.status : t.status;
  if (self) { role = t.role; status = t.status; }
  if (role !== t.role && me.role !== "ADMIN" && (role === "ADMIN" || role === "STAFF" || t.role === "STAFF")) go(back, "Chỉ quản trị hệ thống được cấp hoặc thu hồi vai trò này");
  if (f.password) { const e = checkPassword(f.password); if (e) go(back, e); }
  if (f.email !== t.email && (await db.user.findUnique({ where: { email: f.email } }))) go(back, `Email ${f.email} đã có người dùng khác`);
  await db.user.update({
    where: { id },
    data: {
      fullName: f.fullName, email: f.email, phone: f.phone, departmentId: f.departmentId, isExternal: f.isExternal,
      role, status,
      ...(f.password ? { passwordHash: await bcrypt.hash(f.password, 12), failedLogins: 0, lockedUntil: null } : {}),
      profile: { upsert: { create: f.profile, update: f.profile } },
    },
  });
  const changes = [
    t.email !== f.email && `email ${t.email}→${f.email}`,
    t.role !== role && `role=${role}`,
    t.status !== status && `status=${status}`,
    f.password && "đặt mật khẩu mới",
  ].filter(Boolean).join(", ");
  await audit(me.id, "UPDATE", "User", id, changes || undefined);
  if (status === "ACTIVE" && t.status === "PENDING") await notify(id, "Tài khoản của bạn đã được duyệt. Chào mừng bạn!", "/app");
  revalidatePath("/app/nguoi-dung");
  go(`/app/nguoi-dung/${id}`, "Đã lưu thông tin người dùng");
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
