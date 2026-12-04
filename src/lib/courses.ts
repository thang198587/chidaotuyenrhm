import type { Course } from "@prisma/client";
import { atLeast, type CurrentUser } from "./auth";
import { db } from "./db";

export const canManageCourse = (c: Pick<Course, "lecturerId">, u: CurrentUser) => atLeast(u.role, "STAFF") || c.lecturerId === u.id;

/** Tính điều kiện cấp chứng nhận cho từng học viên đã được duyệt. */
export async function courseProgress(courseId: number) {
  const [sessions, quizzes, enrollments] = await Promise.all([
    db.courseSession.findMany({ where: { courseId }, include: { attendances: true } }),
    db.quiz.findMany({ where: { courseId, published: true }, include: { submissions: true } }),
    db.enrollment.findMany({ where: { courseId }, include: { user: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const certs = await db.courseCertificate.findMany({ where: { courseId } });
  return enrollments.map((e) => {
    const attended = sessions.filter((s) => s.attendances.some((a) => a.userId === e.userId)).length;
    const scores = quizzes.map((q) => ({ quiz: q, sub: q.submissions.find((s) => s.userId === e.userId) }));
    const passedAll = scores.every(({ quiz, sub }) => sub?.score != null && sub.score >= quiz.passScore);
    const attendOk = sessions.length === 0 || attended / sessions.length >= 0.8;
    return {
      enrollment: e,
      attended,
      totalSessions: sessions.length,
      scores,
      eligible: e.status === "APPROVED" && attendOk && passedAll,
      cert: certs.find((c) => c.userId === e.userId),
    };
  });
}

/** Thứ tự câu hỏi cố định theo người làm bài (xáo đề nhưng không đổi khi tải lại trang). */
export function shuffleFor<T>(items: T[], seed: number) {
  const a = [...items];
  let x = seed * 9301 + 49297;
  for (let i = a.length - 1; i > 0; i--) {
    x = (x * 9301 + 49297) % 233280;
    const j = Math.floor((x / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
