import { notFound, redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, PageHeader } from "@/components/ui";
import { updateUser } from "@/app/actions/users";
import UserForm from "../../UserForm";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const me = await requireUser("STAFF");
  const id = Number((await params).id);
  const u = await db.user.findUnique({ where: { id }, include: { profile: true } });
  if (!u) notFound();
  if (u.role === "ADMIN" && me.role !== "ADMIN") redirect(`/app/nguoi-dung/${id}?msg=${encodeURIComponent("Không có quyền sửa tài khoản quản trị")}`);
  const sp = await searchParams;
  let roles = (Object.keys(ROLE_LABEL) as Role[]).filter((r) => me.role === "ADMIN" || (r !== "ADMIN" && r !== "STAFF"));
  if (!roles.includes(u.role)) roles = [u.role]; // cán bộ phòng không đổi vai trò của cán bộ phòng khác
  const departments = await db.department.findMany({ orderBy: { name: "asc" } });
  return (
    <div>
      <PageHeader title={`Sửa người dùng: ${u.fullName}`} subtitle={u.email} />
      <Flash error={sp.msg} />
      <UserForm action={updateUser} user={u} departments={departments} roles={roles} lockRoleStatus={u.id === me.id} cancelHref={`/app/nguoi-dung/${u.id}`} />
    </div>
  );
}
