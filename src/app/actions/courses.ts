"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CourseStatus, CourseType, EnrollmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser, atLeast } from "@/lib/auth";
import { audit, notify } from "@/lib/audit";
import { deleteFile, saveUploads } from "@/lib/files";
import { canManageCourse, courseProgress } from "@/lib/courses";
import { fromInputDateTime } from "@/lib/format";

const s = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? "").trim(); return v || null; };
const go = (path: string, msg?: string, error?: boolean): never =>
  redirect(msg ? `${path}?${error ? "error" : "msg"}=${encodeURIComponent(msg)}` : path);

async function managed(courseId: number) {
  const u = await requireUser();
  const c = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  if (!canManageCourse(c, u)) go("/khong-co-quyen");
  return { u, c };
}

export async function saveCourse(fd: FormData) {
  const id = Number(fd.get("id") || 0);
  const u = id ? (await managed(id)).u : await requireUser("STAFF");
  const data = {
    code: s(fd, "code")!, title: s(fd, "title")!, type: (s(fd, "type") || "COURSE") as CourseType,
    status: (s(fd, "status") || "DRAFT") as CourseStatus, description: s(fd, "description"), location: s(fd, "location"),
    startDate: new Date(s(fd, "startDate")!), endDate: new Date(s(fd, "endDate")!),
    capacity: s(fd, "capacity") ? Number(s(fd, "capacity")) : null,
    creditHours: s(fd, "creditHours") ? Number(s(fd, "creditHours")) : null,
    isPublic: fd.get("isPublic") === "on",
    // Chỉ cán bộ phòng được đổi giảng viên phụ trách
    ...(atLeast(u.role, "STAFF") ? { lecturerId: s(fd, "lecturerId") ? Number(s(fd, "lecturerId")) : null } : {}),
  };
  if (data.endDate < data.startDate) go(id ? `/app/khoa-hoc/${id}` : "/app/khoa-hoc/moi", "Ngày kết thúc phải sau ngày bắt đầu", true);
  const dup = await db.course.findFirst({ where: { code: data.code, NOT: { id } } });
  if (dup) go(id ? `/app/khoa-hoc/${id}` : "/app/khoa-hoc/moi", "Mã khoá học đã tồn tại", true);
  const c = id ? await db.course.update({ where: { id }, data }) : await db.course.create({ data });
  await saveUploads(fd, u.id, { courseId: c.id });
  await audit(u.id, id ? "UPDATE" : "CREATE", "Course", c.id, c.title);
  if (data.status === "CANCELLED") {
    const ens = await db.enrollment.findMany({ where: { courseId: c.id } });
    for (const e of ens) await notify(e.userId, `Khoá học "${c.title}" đã bị huỷ`, `/app/khoa-hoc/${c.id}`);
  }
  go(`/app/khoa-hoc/${c.id}`, "Đã lưu khoá học");
}

export async function uploadCourseFiles(fd: FormData) {
  const { u, c } = await managed(Number(fd.get("courseId")));
  await saveUploads(fd, u.id, { courseId: c.id });
  await audit(u.id, "UPLOAD", "Course", c.id);
  go(`/app/khoa-hoc/${c.id}`, "Đã tải tài liệu lên");
}

export async function deleteCourseFile(fd: FormData) {
  const f = await db.fileAsset.findUniqueOrThrow({ where: { id: Number(fd.get("fileId")) } });
  const { u } = await managed(f.courseId!);
  await deleteFile(f.id);
  await audit(u.id, "DELETE", "FileAsset", f.id, f.originalName);
  go(`/app/khoa-hoc/${f.courseId}`);
}

export async function enroll(fd: FormData) {
  const u = await requireUser();
  const c = await db.course.findUniqueOrThrow({ where: { id: Number(fd.get("courseId")) }, include: { _count: { select: { enrollments: { where: { status: "APPROVED" } } } } } });
  if (c.status !== "OPEN") go(`/app/khoa-hoc/${c.id}`, "Khoá học không mở đăng ký", true);
  if (c.capacity && c._count.enrollments >= c.capacity) go(`/app/khoa-hoc/${c.id}`, "Khoá học đã đủ số lượng", true);
  await db.enrollment.upsert({ where: { courseId_userId: { courseId: c.id, userId: u.id } }, create: { courseId: c.id, userId: u.id }, update: { status: "PENDING" } });
  await audit(u.id, "ENROLL", "Course", c.id);
  go(`/app/khoa-hoc/${c.id}`, "Đã gửi đăng ký, vui lòng chờ duyệt");
}

export async function cancelEnroll(fd: FormData) {
  const u = await requireUser();
  const courseId = Number(fd.get("courseId"));
  await db.enrollment.deleteMany({ where: { courseId, userId: u.id, status: { not: "APPROVED" } } });
  go(`/app/khoa-hoc/${courseId}`, "Đã huỷ đăng ký");
}

export async function setEnrollment(fd: FormData) {
  const e = await db.enrollment.findUniqueOrThrow({ where: { id: Number(fd.get("id")) }, include: { course: true } });
  const { u } = await managed(e.courseId);
  const status = String(fd.get("status")) as EnrollmentStatus;
  await db.enrollment.update({ where: { id: e.id }, data: { status } });
  await notify(e.userId, `Đăng ký khoá "${e.course.title}": ${status === "APPROVED" ? "đã được duyệt" : "không được duyệt"}`, `/app/khoa-hoc/${e.courseId}`);
  await audit(u.id, "SET_ENROLLMENT", "Enrollment", e.id, status);
  revalidatePath(`/app/khoa-hoc/${e.courseId}`);
  go(`/app/khoa-hoc/${e.courseId}`);
}

export async function approveAllEnrollments(fd: FormData) {
  const { u, c } = await managed(Number(fd.get("courseId")));
  const pending = await db.enrollment.findMany({ where: { courseId: c.id, status: "PENDING" } });
  await db.enrollment.updateMany({ where: { courseId: c.id, status: "PENDING" }, data: { status: "APPROVED" } });
  for (const e of pending) await notify(e.userId, `Đăng ký khoá "${c.title}" đã được duyệt`, `/app/khoa-hoc/${c.id}`);
  await audit(u.id, "APPROVE_ALL", "Course", c.id, String(pending.length));
  go(`/app/khoa-hoc/${c.id}`, `Đã duyệt ${pending.length} đăng ký`);
}

export async function addSession(fd: FormData) {
  const { u, c } = await managed(Number(fd.get("courseId")));
  await db.courseSession.create({
    data: {
      courseId: c.id, title: s(fd, "title") || "Buổi học",
      startsAt: fromInputDateTime(s(fd, "startsAt")!), endsAt: fromInputDateTime(s(fd, "endsAt")!),
      checkinCode: crypto.randomBytes(4).toString("hex").toUpperCase(),
    },
  });
  await audit(u.id, "CREATE", "CourseSession", c.id);
  go(`/app/khoa-hoc/${c.id}`, "Đã thêm buổi học");
}

export async function deleteSession(fd: FormData) {
  const ss = await db.courseSession.findUniqueOrThrow({ where: { id: Number(fd.get("id")) } });
  await managed(ss.courseId);
  await db.courseSession.delete({ where: { id: ss.id } });
  go(`/app/khoa-hoc/${ss.courseId}`, "Đã xoá buổi học");
}

/** Học viên điểm danh bằng mã (quét QR hoặc nhập tay). Chỉ hợp lệ từ 30 phút trước đến khi buổi học kết thúc. */
export async function checkin(fd: FormData) {
  const u = await requireUser();
  const code = String(fd.get("code") || "").trim().toUpperCase();
  const ss = await db.courseSession.findUnique({ where: { checkinCode: code }, include: { course: true } });
  if (!ss) go("/app/diem-danh", "Mã điểm danh không đúng", true);
  const en = await db.enrollment.findUnique({ where: { courseId_userId: { courseId: ss!.courseId, userId: u.id } } });
  if (en?.status !== "APPROVED") go("/app/diem-danh", "Bạn chưa được duyệt tham gia khoá học này", true);
  const now = Date.now();
  if (now < ss!.startsAt.getTime() - 30 * 60000 || now > ss!.endsAt.getTime()) go("/app/diem-danh", "Ngoài thời gian điểm danh của buổi học", true);
  await db.attendance.upsert({ where: { sessionId_userId: { sessionId: ss!.id, userId: u.id } }, create: { sessionId: ss!.id, userId: u.id }, update: {} });
  await audit(u.id, "CHECKIN", "CourseSession", ss!.id);
  go("/app/diem-danh", `Điểm danh thành công: ${ss!.course.title} – ${ss!.title}`);
}

/** Giảng viên/cán bộ điểm danh hộ (bật/tắt). */
export async function toggleAttendance(fd: FormData) {
  const ss = await db.courseSession.findUniqueOrThrow({ where: { id: Number(fd.get("sessionId")) } });
  const { u } = await managed(ss.courseId);
  const userId = Number(fd.get("userId"));
  const key = { sessionId_userId: { sessionId: ss.id, userId } };
  const ex = await db.attendance.findUnique({ where: key });
  if (ex) await db.attendance.delete({ where: key });
  else await db.attendance.create({ data: { sessionId: ss.id, userId } });
  await audit(u.id, "TOGGLE_ATTENDANCE", "CourseSession", ss.id, String(userId));
  go(`/app/khoa-hoc/${ss.courseId}/diem-danh`);
}

export async function issueCertificates(fd: FormData) {
  const { u, c } = await managed(Number(fd.get("courseId")));
  const rows = await courseProgress(c.id);
  const year = new Date().getFullYear();
  let count = await db.courseCertificate.count({ where: { courseId: c.id } });
  let issued = 0;
  for (const r of rows) {
    if (!r.eligible || r.cert) continue;
    count++;
    const number = `RHM-${year}-${c.id}-${String(count).padStart(3, "0")}`;
    await db.courseCertificate.create({ data: { courseId: c.id, userId: r.enrollment.userId, number } });
    await notify(r.enrollment.userId, `Bạn được cấp giấy chứng nhận khoá "${c.title}"`, `/chung-nhan/${number}`);
    issued++;
  }
  await audit(u.id, "ISSUE_CERTS", "Course", c.id, String(issued));
  go(`/app/khoa-hoc/${c.id}`, `Đã cấp ${issued} giấy chứng nhận`);
}

/* ---------- Bài kiểm tra ---------- */

export async function saveQuiz(fd: FormData) {
  const id = Number(fd.get("id") || 0);
  const courseId = id ? (await db.quiz.findUniqueOrThrow({ where: { id } })).courseId : Number(fd.get("courseId"));
  const { u } = await managed(courseId);
  const data = {
    title: s(fd, "title") || "Bài kiểm tra", durationMin: Number(s(fd, "durationMin") || 30), passScore: Number(s(fd, "passScore") || 5),
    opensAt: s(fd, "opensAt") ? fromInputDateTime(s(fd, "opensAt")!) : null, closesAt: s(fd, "closesAt") ? fromInputDateTime(s(fd, "closesAt")!) : null,
    shuffle: fd.get("shuffle") === "on", published: fd.get("published") === "on",
  };
  const q = id ? await db.quiz.update({ where: { id }, data }) : await db.quiz.create({ data: { ...data, courseId } });
  await audit(u.id, id ? "UPDATE" : "CREATE", "Quiz", q.id);
  go(`/app/kiem-tra/${q.id}/soan`, "Đã lưu bài kiểm tra");
}

export async function addQuestion(fd: FormData) {
  const quiz = await db.quiz.findUniqueOrThrow({ where: { id: Number(fd.get("quizId")) }, include: { _count: { select: { questions: true } } } });
  await managed(quiz.courseId);
  const options = String(fd.get("options") || "").split("\n").map((x) => x.trim()).filter(Boolean);
  const correct = Number(fd.get("correct") || 1) - 1;
  if (options.length < 2 || correct < 0 || correct >= options.length) go(`/app/kiem-tra/${quiz.id}/soan`, "Cần ít nhất 2 phương án và chọn đúng số thứ tự đáp án", true);
  await db.question.create({ data: { quizId: quiz.id, content: s(fd, "content")!, options, correct, order: quiz._count.questions } });
  go(`/app/kiem-tra/${quiz.id}/soan`, "Đã thêm câu hỏi");
}

export async function deleteQuestion(fd: FormData) {
  const q = await db.question.findUniqueOrThrow({ where: { id: Number(fd.get("id")) }, include: { quiz: true } });
  await managed(q.quiz.courseId);
  await db.question.delete({ where: { id: q.id } });
  go(`/app/kiem-tra/${q.quizId}/soan`);
}

export async function startQuiz(fd: FormData) {
  const u = await requireUser();
  const quizId = Number(fd.get("quizId"));
  await db.submission.upsert({ where: { quizId_userId: { quizId, userId: u.id } }, create: { quizId, userId: u.id }, update: {} });
  go(`/app/kiem-tra/${quizId}`);
}

export async function submitQuiz(fd: FormData) {
  const u = await requireUser();
  const quiz = await db.quiz.findUniqueOrThrow({ where: { id: Number(fd.get("quizId")) }, include: { questions: true } });
  const sub = await db.submission.findUnique({ where: { quizId_userId: { quizId: quiz.id, userId: u.id } } });
  if (!sub || sub.submittedAt) go(`/app/kiem-tra/${quiz.id}`);
  const late = Date.now() > sub!.startedAt.getTime() + (quiz.durationMin + 2) * 60000;
  const answers: Record<string, number> = {};
  let right = 0;
  for (const q of quiz.questions) {
    const v = fd.get(`q${q.id}`);
    if (v != null && !late) {
      answers[q.id] = Number(v);
      if (Number(v) === q.correct) right++;
    }
  }
  const score = quiz.questions.length ? Math.round((right / quiz.questions.length) * 100) / 10 : 0;
  await db.submission.update({ where: { id: sub!.id }, data: { submittedAt: new Date(), answers, score } });
  await audit(u.id, "SUBMIT", "Quiz", quiz.id, `score=${score}${late ? " (quá giờ)" : ""}`);
  go(`/app/kiem-tra/${quiz.id}`, late ? "Bài nộp quá thời gian cho phép nên không được tính điểm" : `Đã nộp bài. Điểm: ${score}/10`, late);
}
