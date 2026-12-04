import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; action?: string; page?: string }> }) {
  await requireUser("ADMIN");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || 1));
  const where: Prisma.AuditLogWhereInput = {};
  if (sp.action) where.action = sp.action;
  if (sp.q) where.OR = [{ user: { fullName: { contains: sp.q, mode: "insensitive" } } }, { entity: { contains: sp.q, mode: "insensitive" } }, { detail: { contains: sp.q, mode: "insensitive" } }];
  const [logs, actions] = await Promise.all([
    db.auditLog.findMany({ where, include: { user: true }, orderBy: { createdAt: "desc" }, take: 100, skip: (page - 1) * 100 }),
    db.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
  ]);
  return (
    <div>
      <PageHeader title="Nhật ký hệ thống" subtitle="Ai đã làm gì, lúc nào (100 dòng mỗi trang)" />
      <form className="card mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Người dùng, đối tượng, chi tiết" className="input max-w-xs" />
        <select name="action" defaultValue={sp.action ?? ""} className="input max-w-xs"><option value="">Mọi thao tác</option>{actions.map((a) => <option key={a.action}>{a.action}</option>)}</select>
        <button className="btn-primary">Lọc</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Thời gian</th><th>Người dùng</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th><th>IP</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}><td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td><td>{l.user?.fullName ?? "—"}</td><td className="font-mono text-xs">{l.action}</td><td>{l.entity}{l.entityId ? ` #${l.entityId}` : ""}</td><td>{l.detail}</td><td className="text-xs">{l.ip}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex gap-2">
        {page > 1 && <a className="btn-secondary" href={`?${new URLSearchParams({ ...sp, page: String(page - 1) } as Record<string, string>)}`}>Trang trước</a>}
        {logs.length === 100 && <a className="btn-secondary" href={`?${new URLSearchParams({ ...sp, page: String(page + 1) } as Record<string, string>)}`}>Trang sau</a>}
      </div>
    </div>
  );
}
