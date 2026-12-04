import Link from "next/link";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Empty, PageHeader, Stat, statusTone } from "@/components/ui";
import { COURSE_STATUS, PROJECT_STATUS, fmtDate } from "@/lib/format";

export default async function Dashboard() {
  const u = await requireUser();
  const now = new Date();
  const in60 = new Date(Date.now() + 60 * 86400000);

  if (atLeast(u.role, "STAFF")) {
    const [pendingUsers, pendingEnroll, reviewing, openCourses, overdue, expiring, upcoming] = await Promise.all([
      db.user.count({ where: { status: "PENDING" } }),
      db.enrollment.count({ where: { status: "PENDING" } }),
      db.researchProject.count({ where: { status: { in: ["REGISTERED", "REVIEWING", "ACCEPTANCE"] } } }),
      db.course.count({ where: { status: { in: ["OPEN", "ONGOING"] } } }),
      db.milestone.findMany({ where: { doneAt: null, dueDate: { lt: now } }, include: { project: true }, orderBy: { dueDate: "asc" }, take: 8 }),
      db.certificate.count({ where: { expiresAt: { gte: now, lte: in60 } } }),
      db.course.findMany({ where: { startDate: { gte: now }, status: { not: "CANCELLED" } }, orderBy: { startDate: "asc" }, take: 6 }),
    ]);
    return (
      <div>
        <PageHeader title={`Xin chào, ${u.fullName}`} subtitle="Tổng quan công việc của phòng" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Tài khoản chờ duyệt" value={pendingUsers} href="/app/nguoi-dung?status=PENDING" />
          <Stat label="Đăng ký khoá học chờ duyệt" value={pendingEnroll} href="/app/khoa-hoc" />
          <Stat label="Đề tài cần xử lý" value={reviewing} href="/app/de-tai?status=active" />
          <Stat label="Khoá học đang mở / diễn ra" value={openCourses} href="/app/khoa-hoc" />
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card">
            <h2 className="h2 mb-3">Mốc tiến độ đề tài quá hạn</h2>
            {overdue.length ? (
              <ul className="space-y-2 text-sm">
                {overdue.map((m) => (
                  <li key={m.id} className="flex justify-between gap-2">
                    <Link className="link" href={`/app/de-tai/${m.projectId}`}>{m.project.code}: {m.title}</Link>
                    <span className="whitespace-nowrap text-red-600">{fmtDate(m.dueDate)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>Không có mốc quá hạn.</Empty>}
          </div>
          <div className="card">
            <h2 className="h2 mb-3">Sắp diễn ra</h2>
            {upcoming.length ? (
              <ul className="space-y-2 text-sm">
                {upcoming.map((c) => (
                  <li key={c.id} className="flex justify-between gap-2">
                    <Link className="link" href={`/app/khoa-hoc/${c.id}`}>{c.title}</Link>
                    <span className="whitespace-nowrap">{fmtDate(c.startDate)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>Chưa có lịch.</Empty>}
            {expiring > 0 && <p className="mt-4 text-sm text-amber-700">{expiring} chứng chỉ của cán bộ sẽ hết hạn trong 60 ngày tới.</p>}
          </div>
        </div>
      </div>
    );
  }

  const [enrollments, projects, myCerts, expiring] = await Promise.all([
    db.enrollment.findMany({ where: { userId: u.id }, include: { course: true }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.researchProject.findMany({
      where: { OR: [{ leaderId: u.id }, { members: { some: { userId: u.id } } }] },
      orderBy: { updatedAt: "desc" }, take: 8,
    }),
    db.courseCertificate.count({ where: { userId: u.id } }),
    db.certificate.findMany({ where: { userId: u.id, expiresAt: { gte: now, lte: in60 } } }),
  ]);
  const teaching = u.role === "LECTURER" ? await db.course.findMany({ where: { lecturerId: u.id }, orderBy: { startDate: "desc" }, take: 6 }) : [];

  return (
    <div>
      <PageHeader title={`Xin chào, ${u.fullName}`} subtitle="Hoạt động học tập và nghiên cứu của bạn" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Khoá học đã đăng ký" value={enrollments.length} href="/app/khoa-hoc?mine=1" />
        <Stat label="Đề tài tham gia" value={projects.length} href="/app/de-tai" />
        <Stat label="Giấy chứng nhận" value={myCerts} href="/app/ho-so" />
      </div>
      {expiring.length > 0 && (
        <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Chứng chỉ sắp hết hạn: {expiring.map((c) => `${c.name} (${fmtDate(c.expiresAt)})`).join(", ")}
        </div>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="h2 mb-3">Khoá học của tôi</h2>
          {enrollments.length ? (
            <ul className="space-y-2 text-sm">
              {enrollments.map((e) => (
                <li key={e.id} className="flex justify-between gap-2">
                  <Link className="link" href={`/app/khoa-hoc/${e.courseId}`}>{e.course.title}</Link>
                  <Badge tone={statusTone(e.course.status)}>{COURSE_STATUS[e.course.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>Bạn chưa đăng ký khoá học nào. <Link className="link" href="/app/khoa-hoc">Xem khoá học</Link></Empty>}
        </div>
        <div className="card">
          <h2 className="h2 mb-3">{teaching.length ? "Đề tài & lớp giảng dạy" : "Đề tài của tôi"}</h2>
          {projects.length || teaching.length ? (
            <ul className="space-y-2 text-sm">
              {projects.map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <Link className="link" href={`/app/de-tai/${p.id}`}>{p.code}: {p.title}</Link>
                  <Badge tone={statusTone(p.status)}>{PROJECT_STATUS[p.status]}</Badge>
                </li>
              ))}
              {teaching.map((c) => (
                <li key={"c" + c.id} className="flex justify-between gap-2">
                  <Link className="link" href={`/app/khoa-hoc/${c.id}`}>Giảng dạy: {c.title}</Link>
                  <span>{fmtDate(c.startDate)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa có đề tài.</Empty>}
        </div>
      </div>
    </div>
  );
}
