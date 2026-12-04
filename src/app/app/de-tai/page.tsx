import Link from "next/link";
import type { Prisma, ProjectLevel, ProjectStatus } from "@prisma/client";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, Flash, PageHeader, statusTone } from "@/components/ui";
import { PROJECT_LEVEL, PROJECT_STATUS, fmtDate } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const staff = atLeast(u.role, "STAFF");
  const and: Prisma.ResearchProjectWhereInput[] = [];
  if (!staff) and.push({ OR: [{ leaderId: u.id }, { members: { some: { userId: u.id } } }, { isPublic: true, status: "COMPLETED" }] });
  if (sp.status === "active") and.push({ status: { in: ["REGISTERED", "REVIEWING", "ACCEPTANCE"] } });
  else if (sp.status) and.push({ status: sp.status as ProjectStatus });
  if (sp.level) and.push({ level: sp.level as ProjectLevel });
  if (sp.year) and.push({ startDate: { gte: new Date(`${sp.year}-01-01`), lt: new Date(`${Number(sp.year) + 1}-01-01`) } });
  if (sp.q) and.push({ OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { code: { contains: sp.q, mode: "insensitive" } }, { field: { contains: sp.q, mode: "insensitive" } }, { leader: { fullName: { contains: sp.q, mode: "insensitive" } } }] });
  const projects = await db.researchProject.findMany({ where: { AND: and }, include: { leader: true, milestones: true }, orderBy: { updatedAt: "desc" } });
  const now = new Date();
  return (
    <div>
      <PageHeader title="Đề tài nghiên cứu khoa học"
        actions={<>{staff && <a className="btn-secondary" href="/api/export?type=projects">Xuất Excel</a>}{atLeast(u.role, "LECTURER") && <Link className="btn-primary" href="/app/de-tai/moi">+ Đăng ký đề tài</Link>}</>} />
      <Flash msg={sp.msg} />
      <form className="card mb-4 grid gap-3 sm:grid-cols-5">
        <input name="q" defaultValue={sp.q} placeholder="Tên, mã, lĩnh vực, chủ nhiệm" className="input sm:col-span-2" />
        <select name="status" defaultValue={sp.status ?? ""} className="input"><option value="">Mọi trạng thái</option><option value="active">Cần xử lý</option>{Object.entries(PROJECT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="level" defaultValue={sp.level ?? ""} className="input"><option value="">Mọi cấp</option>{Object.entries(PROJECT_LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input name="year" type="number" defaultValue={sp.year} placeholder="Năm bắt đầu" className="input" />
        <div><button className="btn-primary">Lọc</button></div>
      </form>
      {projects.length ? (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Mã</th><th>Tên đề tài</th><th>Cấp</th><th>Chủ nhiệm</th><th>Thời gian</th><th>Tiến độ</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {projects.map((p) => {
                const done = p.milestones.filter((m) => m.doneAt).length;
                const late = p.milestones.some((m) => !m.doneAt && m.dueDate < now);
                return (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{p.code}</td>
                    <td><Link className="link" href={`/app/de-tai/${p.id}`}>{p.title}</Link></td>
                    <td className="whitespace-nowrap">{PROJECT_LEVEL[p.level]}</td>
                    <td className="whitespace-nowrap">{p.leader.fullName}</td>
                    <td className="whitespace-nowrap">{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</td>
                    <td className={late ? "text-red-600" : ""}>{p.milestones.length ? `${done}/${p.milestones.length}${late ? " (trễ)" : ""}` : "—"}</td>
                    <td><Badge tone={statusTone(p.status)}>{PROJECT_STATUS[p.status]}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty>Không có đề tài phù hợp.</Empty>}
    </div>
  );
}
