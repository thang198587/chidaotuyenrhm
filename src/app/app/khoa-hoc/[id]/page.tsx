import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageCourse, courseProgress } from "@/lib/courses";
import CourseForm from "@/components/CourseForm";
import { Badge, Empty, Field, FileList, Flash, PageHeader, statusTone } from "@/components/ui";
import { COURSE_STATUS, COURSE_TYPE, ENROLL_STATUS, fmtDate, fmtDateTime } from "@/lib/format";
import {
  addSession, approveAllEnrollments, cancelEnroll, deleteCourseFile, deleteSession, enroll,
  issueCertificates, saveQuiz, setEnrollment, uploadCourseFiles,
} from "@/app/actions/courses";

type SP = { msg?: string; error?: string; edit?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const c = await db.course.findUnique({
    where: { id: Number((await params).id) },
    include: {
      lecturer: true, files: true,
      sessions: { orderBy: { startsAt: "asc" }, include: { _count: { select: { attendances: true } } } },
      quizzes: { include: { _count: { select: { questions: true, submissions: true } }, submissions: { where: { userId: u.id } } } },
    },
  });
  if (!c) notFound();
  const manage = canManageCourse(c, u);
  if (c.status === "DRAFT" && !manage) redirect("/khong-co-quyen");

  if (manage && sp.edit) {
    const lecturers = await db.user.findMany({ where: { role: { in: ["LECTURER", "STAFF", "ADMIN"] }, status: "ACTIVE" }, orderBy: { fullName: "asc" } });
    return (<div className="max-w-3xl"><PageHeader title="Sửa khoá học" /><CourseForm course={c} lecturers={lecturers} canAssign={atLeast(u.role, "STAFF")} /></div>);
  }

  const myEnroll = await db.enrollment.findUnique({ where: { courseId_userId: { courseId: c.id, userId: u.id } } });
  const approved = myEnroll?.status === "APPROVED";
  const canSeeMaterials = manage || approved;
  const myCert = await db.courseCertificate.findUnique({ where: { courseId_userId: { courseId: c.id, userId: u.id } } });
  const progress = manage ? await courseProgress(c.id) : [];
  const now = new Date();

  return (
    <div className="max-w-6xl">
      <PageHeader title={c.title} subtitle={`${c.code} · ${COURSE_TYPE[c.type]} · ${fmtDate(c.startDate)} – ${fmtDate(c.endDate)}${c.location ? " · " + c.location : ""}`}
        actions={manage && <>
          <a className="btn-secondary" href={`/api/export?type=course&id=${c.id}`}>Xuất danh sách</a>
          <Link className="btn-secondary" href={`/app/khoa-hoc/${c.id}/diem-danh`}>Bảng điểm danh</Link>
          <a className="btn-primary" href="?edit=1">Sửa</a>
        </>} />
      <Flash msg={sp.msg} error={sp.error} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card">
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge tone={statusTone(c.status)}>{COURSE_STATUS[c.status]}</Badge>
              {c.isPublic && <Badge tone="blue">Công khai</Badge>}
              {c.creditHours && <Badge>{c.creditHours} tiết</Badge>}
              {c.capacity && <Badge>Tối đa {c.capacity} người</Badge>}
            </div>
            <p className="text-sm text-slate-600">Giảng viên phụ trách: <b>{c.lecturer?.fullName ?? "—"}</b></p>
            {c.description && <p className="mt-3 whitespace-pre-line text-sm">{c.description}</p>}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Tài liệu khoá học</h2>
            {canSeeMaterials ? (
              <>
                <FileList files={c.files} canDelete={manage} deleteAction={deleteCourseFile} />
                {manage && (
                  <form action={uploadCourseFiles} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="courseId" value={c.id} />
                    <input type="file" name="files" multiple className="input max-w-sm" />
                    <button className="btn-secondary">Tải lên</button>
                  </form>
                )}
              </>
            ) : <p className="text-sm text-slate-500">Tài liệu chỉ dành cho học viên đã được duyệt.</p>}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Lịch học và điểm danh</h2>
            {c.sessions.length ? (
              <table className="tbl">
                <thead><tr><th>Buổi</th><th>Thời gian</th>{manage && <th>Mã điểm danh</th>}{manage && <th>Có mặt</th>}{manage && <th></th>}</tr></thead>
                <tbody>
                  {c.sessions.map((ss) => (
                    <tr key={ss.id}>
                      <td>{ss.title}</td>
                      <td>{fmtDateTime(ss.startsAt)} – {fmtDateTime(ss.endsAt).split(" ").pop()}</td>
                      {manage && <td><Link className="link font-mono" href={`/app/diem-danh/qr/${ss.id}`} target="_blank">{ss.checkinCode}</Link></td>}
                      {manage && <td>{ss._count.attendances}</td>}
                      {manage && <td><form action={deleteSession}><input type="hidden" name="id" value={ss.id} /><button className="text-xs text-red-600">Xoá</button></form></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>Chưa có lịch học.</Empty>}
            {approved && <p className="mt-3 text-sm">Điểm danh: quét mã QR tại lớp hoặc <Link className="link" href="/app/diem-danh">nhập mã điểm danh</Link>.</p>}
            {manage && (
              <form action={addSession} className="mt-4 grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="courseId" value={c.id} />
                <input name="title" placeholder="Tên buổi" className="input" />
                <input name="startsAt" type="datetime-local" required className="input" />
                <input name="endsAt" type="datetime-local" required className="input" />
                <button className="btn-secondary">+ Thêm buổi</button>
              </form>
            )}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Bài kiểm tra</h2>
            {c.quizzes.filter((q) => manage || q.published).length ? (
              <table className="tbl">
                <thead><tr><th>Tên</th><th>Thời gian làm</th><th>Câu hỏi</th><th>{manage ? "Đã nộp" : "Kết quả"}</th><th></th></tr></thead>
                <tbody>
                  {c.quizzes.filter((q) => manage || q.published).map((q) => {
                    const mine = q.submissions[0];
                    return (
                      <tr key={q.id}>
                        <td>{q.title} {!q.published && <Badge>Nháp</Badge>}</td>
                        <td>{q.durationMin} phút</td>
                        <td>{q._count.questions}</td>
                        <td>{manage ? q._count.submissions : mine?.submittedAt ? `${mine.score}/10` : "—"}</td>
                        <td className="whitespace-nowrap">
                          {manage && <Link className="btn-secondary btn-sm" href={`/app/kiem-tra/${q.id}/soan`}>Soạn đề / kết quả</Link>}
                          {!manage && approved && <Link className="btn-primary btn-sm" href={`/app/kiem-tra/${q.id}`}>{mine?.submittedAt ? "Xem" : "Làm bài"}</Link>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <Empty>Chưa có bài kiểm tra.</Empty>}
            {manage && (
              <form action={saveQuiz} className="mt-4 flex flex-wrap gap-2">
                <input type="hidden" name="courseId" value={c.id} />
                <input name="title" placeholder="Tên bài kiểm tra" required className="input max-w-xs" />
                <input name="durationMin" type="number" defaultValue={30} className="input w-24" title="Số phút" />
                <input type="hidden" name="passScore" value="5" /><input type="hidden" name="shuffle" value="on" />
                <button className="btn-secondary">+ Tạo bài kiểm tra</button>
              </form>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {!manage && (
            <section className="card">
              <h2 className="h2 mb-3">Đăng ký tham gia</h2>
              {myEnroll ? (
                <div className="space-y-3 text-sm">
                  <p>Trạng thái: <Badge tone={statusTone(myEnroll.status)}>{ENROLL_STATUS[myEnroll.status]}</Badge></p>
                  {myEnroll.status !== "APPROVED" && <form action={cancelEnroll}><input type="hidden" name="courseId" value={c.id} /><button className="btn-secondary btn-sm">Huỷ đăng ký</button></form>}
                  {myCert && <a className="btn-primary" href={`/chung-nhan/${myCert.number}`} target="_blank">Xem giấy chứng nhận</a>}
                </div>
              ) : c.status === "OPEN" ? (
                <form action={enroll}><input type="hidden" name="courseId" value={c.id} /><button className="btn-primary w-full">Đăng ký</button></form>
              ) : <p className="text-sm text-slate-500">Khoá học hiện không mở đăng ký.</p>}
            </section>
          )}
          {manage && (
            <section className="card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="h2">Học viên ({progress.length})</h2>
                <form action={approveAllEnrollments}><input type="hidden" name="courseId" value={c.id} /><button className="btn-secondary btn-sm">Duyệt tất cả</button></form>
              </div>
              {progress.length ? (
                <ul className="divide-y divide-slate-100 text-sm">
                  {progress.map((r) => (
                    <li key={r.enrollment.id} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{r.enrollment.user.fullName}</span>
                        <Badge tone={statusTone(r.enrollment.status)}>{ENROLL_STATUS[r.enrollment.status]}</Badge>
                      </div>
                      <div className="text-xs text-slate-500">
                        Có mặt {r.attended}/{r.totalSessions}
                        {r.scores.map(({ quiz, sub }) => ` · ${quiz.title}: ${sub?.score ?? "—"}`)}
                        {r.cert ? " · Đã cấp GCN" : r.eligible ? " · Đủ điều kiện GCN" : ""}
                      </div>
                      {r.enrollment.status === "PENDING" && (
                        <div className="mt-1 flex gap-2">
                          <form action={setEnrollment}><input type="hidden" name="id" value={r.enrollment.id} /><input type="hidden" name="status" value="APPROVED" /><button className="btn-primary btn-sm">Duyệt</button></form>
                          <form action={setEnrollment}><input type="hidden" name="id" value={r.enrollment.id} /><input type="hidden" name="status" value="REJECTED" /><button className="btn-secondary btn-sm">Từ chối</button></form>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <Empty>Chưa có đăng ký.</Empty>}
              <form action={issueCertificates} className="mt-4">
                <input type="hidden" name="courseId" value={c.id} />
                <button className="btn-primary w-full">Cấp giấy chứng nhận cho người đủ điều kiện</button>
                <p className="mt-1 text-xs text-slate-500">Điều kiện: được duyệt, có mặt từ 80% số buổi, đạt mọi bài kiểm tra đã phát hành.</p>
              </form>
            </section>
          )}
          {c.endDate < now && c.status !== "FINISHED" && c.status !== "CANCELLED" && manage && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Khoá học đã qua ngày kết thúc. Hãy cập nhật trạng thái thành “Đã kết thúc”.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
