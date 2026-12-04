import Link from "next/link";
import { db } from "@/lib/db";
import { Badge, Empty } from "@/components/ui";
import { COURSE_TYPE, COURSE_STATUS, DOC_CATEGORY, PROJECT_LEVEL, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [courses, projects, docs, partners] = await Promise.all([
    db.course.findMany({ where: { isPublic: true, status: { in: ["OPEN", "ONGOING", "FINISHED"] } }, orderBy: { startDate: "desc" }, take: 9 }),
    db.researchProject.findMany({ where: { isPublic: true, status: "COMPLETED" }, include: { leader: true }, orderBy: { updatedAt: "desc" }, take: 8 }),
    db.intlDocument.findMany({ where: { isPublic: true }, include: { files: true, partner: true }, orderBy: { createdAt: "desc" } }),
    db.partner.findMany({ orderBy: { name: "asc" } }),
  ]);
  const forms = docs.filter((d) => d.category === "FORM");
  const news = docs.filter((d) => d.category !== "FORM");
  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-gradient-to-r from-brand-700 to-brand-500 p-8 text-white">
        <h1 className="text-3xl font-bold">Đào tạo · Nghiên cứu khoa học · Hợp tác quốc tế</h1>
        <p className="mt-2 max-w-2xl text-brand-50">Cổng thông tin của Phòng ĐT-QLNCKH&amp;HTQT: lịch đào tạo và hội thảo, đề tài đã công bố, thông tin hợp tác quốc tế và biểu mẫu.</p>
        <div className="mt-5 flex gap-3">
          <Link href="/dang-ky" className="btn bg-white text-brand-700 hover:bg-brand-50">Đăng ký tài khoản</Link>
          <Link href="/dang-nhap" className="btn border border-white/60 text-white hover:bg-white/10">Đăng nhập</Link>
        </div>
      </section>

      <section id="khoa-hoc">
        <h2 className="h2 mb-4">Khoá đào tạo, hội nghị, hội thảo</h2>
        {courses.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <Link key={c.id} href={`/khoa-hoc/${c.id}`} className="card block hover:border-brand-500">
                <div className="mb-2 flex gap-2"><Badge tone="blue">{COURSE_TYPE[c.type]}</Badge><Badge>{COURSE_STATUS[c.status]}</Badge></div>
                <div className="font-semibold text-navy">{c.title}</div>
                <div className="mt-1 text-sm text-slate-500">{fmtDate(c.startDate)} – {fmtDate(c.endDate)}{c.location ? ` · ${c.location}` : ""}</div>
              </Link>
            ))}
          </div>
        ) : <Empty>Chưa có khoá học công khai.</Empty>}
      </section>

      <section id="de-tai">
        <h2 className="h2 mb-4">Đề tài nghiên cứu khoa học đã công bố</h2>
        {projects.length ? (
          <div className="card overflow-x-auto p-0">
            <table className="tbl">
              <thead><tr><th>Mã</th><th>Tên đề tài</th><th>Cấp</th><th>Chủ nhiệm</th><th>Kết quả</th></tr></thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap">{p.code}</td>
                    <td><Link className="link" href={`/de-tai/${p.id}`}>{p.title}</Link></td>
                    <td className="whitespace-nowrap">{PROJECT_LEVEL[p.level]}</td>
                    <td className="whitespace-nowrap">{p.leader.fullName}</td>
                    <td>{p.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>Chưa có đề tài công bố.</Empty>}
      </section>

      <section id="htqt" className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="h2 mb-4">Thông tin hợp tác quốc tế</h2>
          {news.length ? (
            <ul className="space-y-3">
              {news.map((d) => (
                <li key={d.id} className="card">
                  <div className="mb-1 flex gap-2"><Badge tone="blue">{DOC_CATEGORY[d.category]}</Badge>{d.partner && <Badge>{d.partner.name}</Badge>}</div>
                  <div className="font-medium">{d.title}</div>
                  {d.summary && <p className="mt-1 text-sm text-slate-600">{d.summary}</p>}
                  {d.files.map((f) => <a key={f.id} className="link mr-3 text-sm" href={`/api/files/${f.id}?view=1`} target="_blank">{f.originalName}</a>)}
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa có thông tin.</Empty>}
        </div>
        <div>
          <h2 className="h2 mb-4">Đối tác</h2>
          <ul className="card space-y-2 text-sm">
            {partners.map((p) => <li key={p.id}><span className="font-medium">{p.name}</span> <span className="text-slate-500">· {p.country}</span></li>)}
            {!partners.length && <li className="text-slate-500">Chưa có dữ liệu.</li>}
          </ul>
        </div>
      </section>

      <section id="bieu-mau">
        <h2 className="h2 mb-4">Biểu mẫu</h2>
        {forms.length ? (
          <ul className="card divide-y divide-slate-100 p-0">
            {forms.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>{d.title}</span>
                <span className="flex gap-2">{d.files.map((f) => <a key={f.id} className="btn-secondary btn-sm" href={`/api/files/${f.id}`}>Tải {f.originalName.split(".").pop()?.toUpperCase()}</a>)}</span>
              </li>
            ))}
          </ul>
        ) : <Empty>Chưa có biểu mẫu.</Empty>}
      </section>
    </div>
  );
}
