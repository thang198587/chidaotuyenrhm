import Link from "next/link";
import type { DocCategory, Prisma } from "@prisma/client";
import { requireUser, atLeast, visibleRoles } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, Field, Flash, PageHeader } from "@/components/ui";
import { DOC_CATEGORY, fmtDate } from "@/lib/format";
import { savePartner } from "@/app/actions/documents";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const where: Prisma.IntlDocumentWhereInput = { minRole: { in: visibleRoles(u.role) } };
  if (sp.category) where.category = sp.category as DocCategory;
  if (sp.partner) where.partnerId = Number(sp.partner);
  if (sp.q) where.OR = [{ title: { contains: sp.q, mode: "insensitive" } }, { summary: { contains: sp.q, mode: "insensitive" } }, { number: { contains: sp.q, mode: "insensitive" } }];
  const [docs, partners] = await Promise.all([
    db.intlDocument.findMany({ where, include: { partner: true, _count: { select: { files: true } } }, orderBy: [{ issuedAt: "desc" }, { createdAt: "desc" }] }),
    db.partner.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { documents: true } } } }),
  ]);
  const staff = atLeast(u.role, "STAFF");
  return (
    <div>
      <PageHeader title="Tài liệu hợp tác quốc tế" subtitle="Thoả thuận, công văn, biểu mẫu, báo cáo"
        actions={staff && <><a className="btn-secondary" href="/api/export?type=documents">Xuất Excel</a><Link className="btn-primary" href="/app/tai-lieu/moi">+ Thêm tài liệu</Link></>} />
      <Flash msg={sp.msg} />
      <form className="card mb-4 grid gap-3 sm:grid-cols-4">
        <input name="q" defaultValue={sp.q} placeholder="Tìm theo tiêu đề, số hiệu, nội dung" className="input sm:col-span-2" />
        <select name="category" defaultValue={sp.category ?? ""} className="input"><option value="">Mọi loại</option>{Object.entries(DOC_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="partner" defaultValue={sp.partner ?? ""} className="input"><option value="">Mọi đối tác</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div><button className="btn-primary">Lọc</button></div>
      </form>
      {docs.length ? (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Tiêu đề</th><th>Loại</th><th>Số hiệu</th><th>Đối tác</th><th>Ngày</th><th>Tệp</th></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td><Link className="link" href={`/app/tai-lieu/${d.id}`}>{d.title}</Link>{d.isPublic && <span className="ml-2"><Badge tone="green">Công khai</Badge></span>}</td>
                  <td>{DOC_CATEGORY[d.category]}</td><td>{d.number}</td><td>{d.partner?.name}</td><td>{fmtDate(d.issuedAt)}</td><td>{d._count.files}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>Không có tài liệu phù hợp.</Empty>}

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="h2 mb-3">Đối tác quốc tế</h2>
          <table className="tbl"><thead><tr><th>Tên</th><th>Quốc gia</th><th>Tài liệu</th></tr></thead>
            <tbody>{partners.map((p) => <tr key={p.id}><td>{p.website ? <a className="link" href={p.website} target="_blank">{p.name}</a> : p.name}</td><td>{p.country}</td><td>{p._count.documents}</td></tr>)}</tbody>
          </table>
        </div>
        {staff && (
          <form action={savePartner} className="card grid gap-3 sm:grid-cols-2">
            <h2 className="h2 sm:col-span-2">Thêm / sửa đối tác</h2>
            <Field label="Tên đối tác"><input name="name" required className="input" /></Field>
            <Field label="Quốc gia"><input name="country" required className="input" /></Field>
            <Field label="Website"><input name="website" type="url" className="input" /></Field>
            <Field label="Ghi chú"><input name="note" className="input" /></Field>
            <div><button className="btn-primary">Lưu đối tác</button></div>
          </form>
        )}
      </section>
    </div>
  );
}
