import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, Stat } from "@/components/ui";
import { COURSE_TYPE, PROJECT_LEVEL, PROJECT_STATUS } from "@/lib/format";

function Bars({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="card">
      <h2 className="h2 mb-4">{title}</h2>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.label} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2">
            <span className="truncate text-slate-600">{d.label}</span>
            <span className="h-4 rounded bg-slate-100"><span className="block h-4 rounded bg-brand-500" style={{ width: `${(d.value / max) * 100}%` }} /></span>
            <span className="text-right font-medium">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requireUser("STAFF");
  const year = Number((await searchParams).year || new Date().getFullYear());
  const from = new Date(`${year}-01-01`), to = new Date(`${year + 1}-01-01`);
  const inYear = { gte: from, lt: to };
  const [courses, learners, certs, projects, docs, byMonth] = await Promise.all([
    db.course.findMany({ where: { startDate: inYear, status: { not: "CANCELLED" } }, select: { type: true } }),
    db.enrollment.count({ where: { status: "APPROVED", course: { startDate: inYear } } }),
    db.courseCertificate.count({ where: { issuedAt: inYear } }),
    db.researchProject.findMany({ where: { OR: [{ startDate: inYear }, { endDate: inYear }, { createdAt: inYear }] }, select: { level: true, status: true } }),
    db.intlDocument.count({ where: { OR: [{ issuedAt: inYear }, { createdAt: inYear }] } }),
    db.course.findMany({ where: { startDate: inYear, status: { not: "CANCELLED" } }, select: { startDate: true } }),
  ]);
  const count = <T,>(arr: T[], key: (x: T) => string, labels: Record<string, string>) =>
    Object.entries(labels).map(([k, label]) => ({ label, value: arr.filter((x) => key(x) === k).length }));
  const months = Array.from({ length: 12 }, (_, m) => ({ label: `Tháng ${m + 1}`, value: byMonth.filter((c) => c.startDate.getMonth() === m).length }));
  return (
    <div>
      <PageHeader title={`Báo cáo thống kê năm ${year}`}
        actions={<>
          <form className="flex gap-2"><input name="year" type="number" defaultValue={year} className="input w-28" /><button className="btn-secondary">Xem</button></form>
          <a className="btn-primary" href={`/api/export?type=report&year=${year}`}>Xuất Excel</a>
        </>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Khoá học, hội thảo" value={courses.length} />
        <Stat label="Lượt học viên" value={learners} />
        <Stat label="Giấy chứng nhận cấp" value={certs} />
        <Stat label="Đề tài NCKH" value={projects.length} />
        <Stat label="Văn bản HTQT" value={docs} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Bars title="Khoá học theo loại" data={count(courses, (c) => c.type, COURSE_TYPE)} />
        <Bars title="Đề tài theo cấp" data={count(projects, (p) => p.level, PROJECT_LEVEL)} />
        <Bars title="Đề tài theo trạng thái" data={count(projects, (p) => p.status, PROJECT_STATUS)} />
        <Bars title="Khoá học theo tháng bắt đầu" data={months} />
      </div>
    </div>
  );
}
