import Link from "next/link";
import { notFound } from "next/navigation";
import type { Role } from "@prisma/client";
import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { db } from "@/lib/db";
import ProfileView from "@/components/ProfileView";
import { Badge, Flash, PageHeader, statusTone } from "@/components/ui";
import { USER_STATUS, fmtDateTime } from "@/lib/format";
import { resetPassword, setRole, setStatus } from "@/app/actions/users";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const me = await requireUser("STAFF");
  const id = Number((await params).id);
  const u = await db.user.findUnique({ where: { id } });
  if (!u) notFound();
  const sp = await searchParams;
  const roles = (Object.keys(ROLE_LABEL) as Role[]).filter((r) => me.role === "ADMIN" || (r !== "ADMIN" && r !== "STAFF"));
  const canManage = u.id !== me.id && (u.role !== "ADMIN" || me.role === "ADMIN");
  return (
    <div>
      <PageHeader title={u.fullName} subtitle={`${u.email} · ${ROLE_LABEL[u.role]} · Đăng nhập gần nhất: ${fmtDateTime(u.lastLoginAt) || "chưa"}`}
        actions={(u.role !== "ADMIN" || me.role === "ADMIN") ? <><Link className="btn-primary" href={`/app/nguoi-dung/${u.id}/sua`}>Sửa thông tin</Link><Link className="btn-secondary" href="/app/nguoi-dung">Danh sách</Link></> : undefined} />
      <Flash msg={sp.msg} />
      {canManage && (
        <div className="card mb-6 flex flex-wrap items-end gap-4">
          <div><div className="label">Trạng thái</div><Badge tone={statusTone(u.status)}>{USER_STATUS[u.status]}</Badge></div>
          {(["ACTIVE", "LOCKED"] as const).filter((st) => st !== u.status).map((st) => (
            <form key={st} action={setStatus}>
              <input type="hidden" name="id" value={u.id} /><input type="hidden" name="back" value={`/app/nguoi-dung/${u.id}`} />
              <input type="hidden" name="status" value={st} />
              <button className={st === "ACTIVE" ? "btn-primary" : "btn-secondary"}>{st === "ACTIVE" ? "Kích hoạt" : "Khoá tài khoản"}</button>
            </form>
          ))}
          <form action={setRole} className="flex items-end gap-2">
            <input type="hidden" name="id" value={u.id} />
            <label><span className="label">Vai trò</span>
              <select name="role" defaultValue={u.role} className="input">{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
            </label>
            <button className="btn-secondary">Đổi vai trò</button>
          </form>
          <form action={resetPassword}><input type="hidden" name="id" value={u.id} /><button className="btn-secondary">Cấp lại mật khẩu</button></form>
        </div>
      )}
      <ProfileView userId={u.id} />
    </div>
  );
}
