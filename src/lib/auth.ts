import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "./db";
import { readSession } from "./session";

export const ROLE_RANK: Record<Role, number> = { LEARNER: 1, LECTURER: 2, STAFF: 3, ADMIN: 4 };
export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Quản trị hệ thống",
  STAFF: "Cán bộ phòng",
  LECTURER: "Giảng viên",
  LEARNER: "Học viên",
};

export function atLeast(role: Role, min: Role) {
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

/** Người dùng hiện tại (đọc lại từ CSDL để luôn đúng trạng thái/khoá). */
export async function currentUser() {
  const s = await readSession();
  if (!s) return null;
  const u = await db.user.findUnique({ where: { id: s.uid }, include: { department: true } });
  if (!u || u.status !== "ACTIVE") return null;
  return u;
}

export async function requireUser(min: Role = "LEARNER") {
  const u = await currentUser();
  if (!u) redirect("/dang-nhap");
  if (!atLeast(u.role, min)) redirect("/khong-co-quyen");
  return u;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** Các mức vai trò tối thiểu mà người có vai trò `role` được xem. */
export function visibleRoles(role: Role): Role[] {
  return (["LEARNER", "LECTURER", "STAFF", "ADMIN"] as Role[]).filter((r) => ROLE_RANK[r] <= ROLE_RANK[role]);
}
