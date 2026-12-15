import Link from "next/link";
import type { Prisma, Role, UserStatus } from "@prisma/client";
import { requireUser, ROLE_LABEL } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Field, Flash, PageHeader, statusTone } from "@/components/ui";
import { USER_STATUS, fmtDate } from "@/lib/format";
import { addDepartment, setStatus } from "@/app/actions/users";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser("STAFF");
  const sp = await searchParams;
  const where: Prisma.UserWhereInput = {};
  if (sp.status) where.status = sp.status as UserStatus;
  if (sp.role) where.role = sp.role as Role;
  if (sp.q) where.OR = [{ fullName: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }];
  const [users, departments] = await Promise.all([
    db.user.findMany({ where, include: { department: true }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200 }),
    db.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  return (
    <div>
      <PageHeader title="Quản lý người dùng" subtitle="Duyệt đăng ký, cấp tài khoản, phân quyền"
        actions={<><Link className="btn-primary" href="/app/nguoi-dung/them">+ Thêm người dùng</Link><a className="btn-secondary" href={`/api/export?type=users`}>Xuất Excel</a></>} />
      <Flash msg={sp.msg} />
      <form className="card mb-4 grid gap-3 sm:grid-cols-4">
        <input name="q" defaultValue={sp.q} placeholder="Tìm theo tên, email" className="input sm:col-span-2" />
        <select name="status" defaultValue={sp.status ?? ""} className="input">
          <option value="">Mọi trạng thái</option>{Object.entries(USER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="role" defaultValue={sp.role ?? ""} className="input">
          <option value="">Mọi vai trò</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="sm:col-span-4"><button className="btn-primary">Lọc</button></div>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Khoa/Phòng</th><th>Trạng thái</th><th>Ngày tạo</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><Link className="link" href={`/app/nguoi-dung/${u.id}`}>{u.fullName}</Link>{u.isExternal && <span className="ml-1 text-xs text-slate-400">(ngoài viện)</span>}</td>
                <td>{u.email}</td>
                <td>{ROLE_LABEL[u.role]}</td>
                <td>{u.department?.name}</td>
                <td><Badge tone={statusTone(u.status)}>{USER_STATUS[u.status]}</Badge></td>
                <td>{fmtDate(u.createdAt)}</td>
                <td className="whitespace-nowrap">
                  {(u.role !== "ADMIN" || me.role === "ADMIN") && <Link className="btn-secondary btn-sm mr-1" href={`/app/nguoi-dung/${u.id}/sua`}>Sửa</Link>}
                  {u.id !== me.id && (u.role !== "ADMIN" || me.role === "ADMIN") && (
                    <form action={setStatus} className="inline">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="status" value={u.status === "ACTIVE" ? "LOCKED" : "ACTIVE"} />
                      <button className={u.status === "PENDING" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
                        {u.status === "PENDING" ? "Duyệt" : u.status === "ACTIVE" ? "Khoá" : "Mở khoá"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="h2 mb-3">Danh mục khoa/phòng</h2>
          <ul className="mb-3 flex flex-wrap gap-2">{departments.map((d) => <li key={d.id}><Badge>{d.name}</Badge></li>)}</ul>
          <form action={addDepartment} className="flex gap-2"><input name="name" placeholder="Tên khoa/phòng" className="input" /><button className="btn-secondary">Thêm</button></form>
        </div>
      </div>
    </div>
  );
}
