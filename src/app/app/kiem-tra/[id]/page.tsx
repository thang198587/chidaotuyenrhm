import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageCourse, shuffleFor } from "@/lib/courses";
import QuizRunner from "@/components/QuizRunner";
import { Flash, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { startQuiz, submitQuiz } from "@/app/actions/courses";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; error?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const quiz = await db.quiz.findUnique({ where: { id: Number((await params).id) }, include: { course: true, questions: { orderBy: { order: "asc" } } } });
  if (!quiz) notFound();
  if (canManageCourse(quiz.course, u)) redirect(`/app/kiem-tra/${quiz.id}/soan`);
  const en = await db.enrollment.findUnique({ where: { courseId_userId: { courseId: quiz.courseId, userId: u.id } } });
  if (en?.status !== "APPROVED" || !quiz.published) redirect("/khong-co-quyen");
  const sub = await db.submission.findUnique({ where: { quizId_userId: { quizId: quiz.id, userId: u.id } } });
  const now = new Date();
  const notOpen = quiz.opensAt && now < quiz.opensAt;
  const closed = quiz.closesAt && now > quiz.closesAt;

  const header = <PageHeader title={quiz.title} subtitle={`${quiz.course.title} · ${quiz.questions.length} câu · ${quiz.durationMin} phút · Đạt từ ${quiz.passScore}/10`} actions={<Link className="btn-secondary" href={`/app/khoa-hoc/${quiz.courseId}`}>Về khoá học</Link>} />;

  if (sub?.submittedAt) {
    const answers = (sub.answers ?? {}) as Record<string, number>;
    return (
      <div className="max-w-3xl">
        {header}<Flash msg={sp.msg} error={sp.error} />
        <div className="card mb-4 text-center">
          <div className="text-sm text-slate-500">Điểm của bạn</div>
          <div className={`text-4xl font-bold ${sub.score! >= quiz.passScore ? "text-emerald-600" : "text-red-600"}`}>{sub.score}/10</div>
          <div className="text-sm">{sub.score! >= quiz.passScore ? "Đạt" : "Chưa đạt"} · Nộp lúc {fmtDateTime(sub.submittedAt)}</div>
        </div>
        <ol className="space-y-3">
          {quiz.questions.map((q, i) => (
            <li key={q.id} className="card text-sm">
              <div className="font-medium">Câu {i + 1}. {q.content}</div>
              <ul className="mt-2 space-y-1">
                {q.options.map((o, k) => (
                  <li key={k} className={k === q.correct ? "text-emerald-700" : answers[q.id] === k ? "text-red-600 line-through" : ""}>
                    {String.fromCharCode(65 + k)}. {o} {k === q.correct && "✓"}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (notOpen || closed) return <div className="max-w-3xl">{header}<div className="card">Bài kiểm tra {notOpen ? `mở lúc ${fmtDateTime(quiz.opensAt)}` : "đã đóng"}.</div></div>;

  if (!sub) {
    return (
      <div className="max-w-3xl">
        {header}
        <form action={startQuiz} className="card space-y-3 text-sm">
          <input type="hidden" name="quizId" value={quiz.id} />
          <p>Bạn có <b>{quiz.durationMin} phút</b> kể từ lúc bấm bắt đầu. Hết giờ, bài sẽ tự nộp. Mỗi người chỉ được làm một lần.</p>
          <button className="btn-primary">Bắt đầu làm bài</button>
        </form>
      </div>
    );
  }

  const questions = quiz.shuffle ? shuffleFor(quiz.questions, u.id * 31 + quiz.id) : quiz.questions;
  const deadline = sub.startedAt.getTime() + quiz.durationMin * 60000;
  return (
    <div className="max-w-3xl">
      {header}
      <form action={submitQuiz}>
        <input type="hidden" name="quizId" value={quiz.id} />
        <QuizRunner deadline={deadline}>
          <ol className="space-y-3">
            {questions.map((q, i) => (
              <li key={q.id} className="card text-sm">
                <div className="mb-2 font-medium">Câu {i + 1}. {q.content}</div>
                {q.options.map((o, k) => (
                  <label key={k} className="flex cursor-pointer items-start gap-2 rounded px-2 py-1 hover:bg-slate-50">
                    <input type="radio" name={`q${q.id}`} value={k} className="mt-1" /> <span>{String.fromCharCode(65 + k)}. {o}</span>
                  </label>
                ))}
              </li>
            ))}
          </ol>
          <button className="btn-primary mt-4">Nộp bài</button>
        </QuizRunner>
      </form>
    </div>
  );
}
