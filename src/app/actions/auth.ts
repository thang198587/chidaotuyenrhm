"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, readSession } from "@/lib/session";
import { audit } from "@/lib/audit";

const MAX_FAILS = 5;
const LOCK_MIN = 15;

export async function login(_: unknown, fd: FormData) {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const u = await db.user.findUnique({ where: { email } });
  if (!u) return { error: "Email hoặc mật khẩu không đúng" };
  if (u.lockedUntil && u.lockedUntil > new Date())
    return { error: `Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau ${LOCK_MIN} phút.` };
  const ok = await bcrypt.compare(password, u.passwordHash);
  if (!ok) {
    const fails = u.failedLogins + 1;
    await db.user.update({
      where: { id: u.id },
      data: { failedLogins: fails >= MAX_FAILS ? 0 : fails, lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MIN * 60000) : null },
    });
    await audit(u.id, "LOGIN_FAILED", "User", u.id);
    return { error: "Email hoặc mật khẩu không đúng" };
  }
  if (u.status === "PENDING") return { error: "Tài khoản đang chờ phòng ĐT-QLNCKH&HTQT duyệt." };
  if (u.status === "LOCKED") return { error: "Tài khoản đã bị khoá. Vui lòng liên hệ quản trị." };
  await db.user.update({ where: { id: u.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession({ uid: u.id, role: u.role, name: u.fullName });
  await audit(u.id, "LOGIN", "User", u.id);
  const next = String(fd.get("next") || "");
  redirect(next.startsWith("/app") ? next : "/app");
}

const RegisterSchema = z.object({
  fullName: z.string().trim().min(3, "Họ tên quá ngắn"),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  phone: z.string().trim().optional(),
  workplace: z.string().trim().optional(),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").regex(/[A-Za-z]/, "Mật khẩu cần có chữ").regex(/\d/, "Mật khẩu cần có số"),
});

export async function register(_: unknown, fd: FormData) {
  const parsed = RegisterSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (fd.get("password") !== fd.get("confirm")) return { error: "Mật khẩu nhập lại không khớp" };
  if (await db.user.findUnique({ where: { email: d.email } })) return { error: "Email đã được đăng ký" };
  const u = await db.user.create({
    data: {
      email: d.email, fullName: d.fullName, phone: d.phone, isExternal: true,
      passwordHash: await bcrypt.hash(d.password, 12), role: "LEARNER", status: "PENDING",
      profile: { create: { address: d.workplace } },
    },
  });
  await audit(u.id, "REGISTER", "User", u.id);
  const staff = await db.user.findMany({ where: { role: { in: ["STAFF", "ADMIN"] }, status: "ACTIVE" } });
  await db.notification.createMany({
    data: staff.map((s) => ({ userId: s.id, message: `Tài khoản mới chờ duyệt: ${u.fullName}`, link: "/app/nguoi-dung?status=PENDING" })),
  });
  return { ok: "Đăng ký thành công. Tài khoản sẽ dùng được sau khi phòng ĐT-QLNCKH&HTQT duyệt." };
}

export async function logout() {
  const s = await readSession();
  if (s) await audit(s.uid, "LOGOUT", "User", s.uid);
  await destroySession();
  redirect("/dang-nhap");
}
