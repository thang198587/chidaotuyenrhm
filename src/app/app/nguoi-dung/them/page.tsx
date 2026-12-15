import type { Role } from "@prisma/client";
import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, PageHeader } from "@/components/ui";
import { createUser } from "@/app/actions/users";
import UserForm from "../UserForm";

export default async function Page({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const me = await requireUser("STAFF");
  const sp = await searchParams;
  const departments = await db.department.findMany({ orderBy: { name: "asc" } });
  const roles = (Object.keys(ROLE_LABEL) as Role[]).filter((r) => me.role === "ADMIN" || (r !== "ADMIN" && r !== "STAFF"));
  return (
    <div>
      <PageHeader title="Thêm người dùng" subtitle="Cấp tài khoản mới cho cán bộ, giảng viên hoặc học viên" />
      <Flash error={sp.msg} />
      <UserForm action={createUser} departments={departments} roles={roles} cancelHref="/app/nguoi-dung" />
    </div>
  );
}
