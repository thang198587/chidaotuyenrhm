import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageCourse } from "@/lib/courses";
import { PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { toggleAttendance } from "@/app/actions/courses";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const c = await db.course.findUnique({
    where: { id: Number((await params).id) },
    include: {
      sessions: { orderBy: { startsAt: "asc" }, include: { attendances: true } },
      enrollments: { where: { status: "APPROVED" }, include: { user: true }, orderBy: { user: { fullName: "asc" } } },
    },
  });
  if (!c) notFound();
  if (!canManageCourse(c, u)) redirect("/khong-co-quyen");
  return (
    <div>
      <PageHeader title="Bảng điểm danh" subtitle={c.title} actions={<><a className="btn-secondary" href={`/api/export?type=course&id=${c.id}`}>Xuất Excel</a><Link className="btn-secondary" href={`/app/khoa-hoc/${c.id}`}>Quay lại</Link></>} />
      <p className="mb-3 text-sm text-slate-500">Bấm vào ô để điểm danh hộ hoặc bỏ điểm danh.</p>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Học viên</th>{c.sessions.map((s) => <th key={s.id} className="text-center">{s.title}<div className="text-xs font-normal">{fmtDate(s.startsAt)}</div></th>)}<th>Tổng</th></tr></thead>
          <tbody>
            {c.enrollments.map((e) => {
              let total = 0;
              return (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{e.user.fullName}</td>
                  {c.sessions.map((s) => {
                    const here = s.attendances.some((a) => a.userId === e.userId);
                    if (here) total++;
                    return (
                      <td key={s.id} className="text-center">
                        <form action={toggleAttendance}>
                          <input type="hidden" name="sessionId" value={s.id} /><input type="hidden" name="userId" value={e.userId} />
                          <button className={`h-7 w-7 rounded ${here ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>{here ? "✓" : "–"}</button>
                        </form>
                      </td>
                    );
                  })}
                  <td>{total}/{c.sessions.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
