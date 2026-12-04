import Link from "next/link";
import type { CourseStatus, CourseType, Prisma } from "@prisma/client";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, Flash, PageHeader, statusTone } from "@/components/ui";
import { COURSE_STATUS, COURSE_TYPE, ENROLL_STATUS, fmtDate } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const staff = atLeast(u.role, "STAFF");
  const and: Prisma.CourseWhereInput[] = [];
  if (!staff) and.push({ OR: [{ status: { not: "DRAFT" } }, { lecturerId: u.id }] });
  if (sp.mine) and.push({ OR: [{ enrollments: { some: { userId: u.id } } }, { lecturerId: u.id }] });
  if (sp.type) and.push({ type: sp.type as CourseType });
  if (sp.status) and.push({ status: sp.status as CourseStatus });
  if (sp.q) and.push({ OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { code: { contains: sp.q, mode: "insensitive" } }] });
  const courses = await db.course.findMany({
    where: { AND: and },
    include: {
      lecturer: true,
      enrollments: { where: { userId: u.id } },
      _count: { select: { enrollments: { where: { status: "PENDING" } } } },
    },
    orderBy: { startDate: "desc" },
  });
  return (
    <div>
      <PageHeader title="Khoá học, hội nghị, hội thảo"
        actions={staff && <><a className="btn-secondary" href="/api/export?type=courses">Xuất Excel</a><Link className="btn-primary" href="/app/khoa-hoc/moi">+ Tạo mới</Link></>} />
      <Flash msg={sp.msg} />
      <form className="card mb-4 grid gap-3 sm:grid-cols-5">
        <input name="q" defaultValue={sp.q} placeholder="Tìm theo tên, mã" className="input sm:col-span-2" />
        <select name="type" defaultValue={sp.type ?? ""} className="input"><option value="">Mọi loại</option>{Object.entries(COURSE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className="input"><option value="">Mọi trạng thái</option>{Object.entries(COURSE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mine" value="1" defaultChecked={!!sp.mine} /> Của tôi</label>
        <div><button className="btn-primary">Lọc</button></div>
      </form>
      {courses.length ? (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Mã</th><th>Tên</th><th>Loại</th><th>Thời gian</th><th>Giảng viên</th><th>Trạng thái</th><th>{staff ? "Chờ duyệt" : "Đăng ký của tôi"}</th></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap">{c.code}</td>
                  <td><Link className="link" href={`/app/khoa-hoc/${c.id}`}>{c.title}</Link></td>
                  <td>{COURSE_TYPE[c.type]}</td>
                  <td className="whitespace-nowrap">{fmtDate(c.startDate)} – {fmtDate(c.endDate)}</td>
                  <td>{c.lecturer?.fullName}</td>
                  <td><Badge tone={statusTone(c.status)}>{COURSE_STATUS[c.status]}</Badge></td>
                  <td>{staff ? (c._count.enrollments || "") : c.enrollments[0] ? <Badge tone={statusTone(c.enrollments[0].status)}>{ENROLL_STATUS[c.enrollments[0].status]}</Badge> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>Không có khoá học phù hợp.</Empty>}
    </div>
  );
}
