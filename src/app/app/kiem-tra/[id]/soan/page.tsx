import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageCourse } from "@/lib/courses";
import { Badge, Empty, Field, Flash, PageHeader } from "@/components/ui";
import { fmtDateTime, toInputDateTime } from "@/lib/format";
import { addQuestion, deleteQuestion, saveQuiz } from "@/app/actions/courses";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; error?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const quiz = await db.quiz.findUnique({
    where: { id: Number((await params).id) },
    include: { course: true, questions: { orderBy: { order: "asc" } }, submissions: { include: { user: true }, orderBy: { score: "desc" } } },
  });
  if (!quiz) notFound();
  if (!canManageCourse(quiz.course, u)) redirect("/khong-co-quyen");
  return (
    <div className="max-w-5xl">
      <PageHeader title={quiz.title} subtitle={quiz.course.title} actions={<Link className="btn-secondary" href={`/app/khoa-hoc/${quiz.courseId}`}>Về khoá học</Link>} />
      <Flash msg={sp.msg} error={sp.error} />
      <form action={saveQuiz} className="card mb-6 grid gap-4 sm:grid-cols-3">
        <input type="hidden" name="id" value={quiz.id} />
        <Field label="Tên bài"><input name="title" defaultValue={quiz.title} className="input" /></Field>
        <Field label="Thời gian (phút)"><input name="durationMin" type="number" defaultValue={quiz.durationMin} className="input" /></Field>
        <Field label="Điểm đạt (thang 10)"><input name="passScore" type="number" step="0.5" defaultValue={quiz.passScore} className="input" /></Field>
        <Field label="Mở lúc"><input name="opensAt" type="datetime-local" defaultValue={toInputDateTime(quiz.opensAt)} className="input" /></Field>
        <Field label="Đóng lúc"><input name="closesAt" type="datetime-local" defaultValue={toInputDateTime(quiz.closesAt)} className="input" /></Field>
        <div className="flex flex-col justify-end gap-1 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="shuffle" defaultChecked={quiz.shuffle} /> Xáo thứ tự câu hỏi</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked={quiz.published} /> Phát hành cho học viên</label>
        </div>
        <div><button className="btn-primary">Lưu cài đặt</button></div>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-3">Câu hỏi ({quiz.questions.length})</h2>
          {quiz.questions.length ? (
            <ol className="space-y-3 text-sm">
              {quiz.questions.map((q, i) => (
                <li key={q.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex justify-between gap-2"><b>Câu {i + 1}. {q.content}</b>
                    <form action={deleteQuestion}><input type="hidden" name="id" value={q.id} /><button className="text-xs text-red-600">Xoá</button></form>
                  </div>
                  <ul className="mt-1">{q.options.map((o, k) => <li key={k} className={k === q.correct ? "font-medium text-emerald-700" : ""}>{String.fromCharCode(65 + k)}. {o}</li>)}</ul>
                </li>
              ))}
            </ol>
          ) : <Empty>Chưa có câu hỏi.</Empty>}
          <form action={addQuestion} className="mt-4 grid gap-3 border-t border-slate-200 pt-4">
            <input type="hidden" name="quizId" value={quiz.id} />
            <Field label="Nội dung câu hỏi"><textarea name="content" required rows={2} className="input" /></Field>
            <Field label="Các phương án" hint="Mỗi dòng một phương án"><textarea name="options" required rows={4} className="input" /></Field>
            <Field label="Đáp án đúng là phương án số"><input name="correct" type="number" min={1} defaultValue={1} className="input w-24" /></Field>
            <div><button className="btn-primary">+ Thêm câu hỏi</button></div>
          </form>
        </section>
        <section className="card">
          <h2 className="h2 mb-3">Kết quả ({quiz.submissions.length})</h2>
          {quiz.submissions.length ? (
            <table className="tbl">
              <thead><tr><th>Học viên</th><th>Điểm</th><th>Nộp lúc</th></tr></thead>
              <tbody>
                {quiz.submissions.map((s) => (
                  <tr key={s.id}>
                    <td>{s.user.fullName}</td>
                    <td>{s.submittedAt ? <Badge tone={s.score! >= quiz.passScore ? "green" : "red"}>{s.score}</Badge> : <Badge tone="yellow">Đang làm</Badge>}</td>
                    <td>{fmtDateTime(s.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>Chưa có bài nộp.</Empty>}
        </section>
      </div>
    </div>
  );
}
