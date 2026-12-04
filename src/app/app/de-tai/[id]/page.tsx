import { notFound, redirect } from "next/navigation";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { allowedTransitions, canEditInfo, canView, canWork } from "@/lib/projects";
import ProjectForm from "@/components/ProjectForm";
import { Badge, Empty, FileList, Flash, PageHeader, statusTone } from "@/components/ui";
import { PROJECT_LEVEL, PROJECT_STATUS, fmtDate, fmtDateTime } from "@/lib/format";
import { addMember, addMilestone, deleteMilestone, deleteProjectFile, removeMember, toggleMilestone, transition, uploadProjectFiles } from "@/app/actions/projects";

const STEPS = ["REGISTERED", "REVIEWING", "APPROVED", "ACCEPTANCE", "COMPLETED"] as const;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; error?: string; edit?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const p = await db.researchProject.findUnique({
    where: { id: Number((await params).id) },
    include: {
      leader: true, files: { include: { uploader: true } },
      members: { include: { user: true } },
      milestones: { orderBy: { dueDate: "asc" } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!p) notFound();
  if (!canView(p, u)) {
    if (p.isPublic && p.status === "COMPLETED") redirect(`/de-tai/${p.id}`);
    redirect("/khong-co-quyen");
  }
  const staff = atLeast(u.role, "STAFF");
  if (sp.edit && canEditInfo(p, u)) {
    return (<div className="max-w-3xl"><PageHeader title="Sửa đề tài" /><ProjectForm p={p} staff={staff} lecturers={[]} /></div>);
  }
  const work = canWork(p, u);
  const actions = allowedTransitions(p, u);
  const users = work ? await db.user.findMany({ where: { status: "ACTIVE", role: { not: "LEARNER" } }, orderBy: { fullName: "asc" } }) : [];
  const now = new Date();
  const stepIdx = STEPS.indexOf(p.status as (typeof STEPS)[number]);

  return (
    <div className="max-w-6xl">
      <PageHeader title={p.title} subtitle={`${p.code} · ${PROJECT_LEVEL[p.level]} · Chủ nhiệm: ${p.leader.fullName}`}
        actions={canEditInfo(p, u) && <a className="btn-secondary" href="?edit=1">Sửa thông tin</a>} />
      <Flash msg={sp.msg} error={sp.error} />

      <ol className="card mb-6 flex flex-wrap gap-2 text-sm">
        {STEPS.map((st, i) => (
          <li key={st} className={`flex items-center gap-2 rounded-full px-3 py-1 ${p.status === "REJECTED" ? "bg-slate-100 text-slate-500" : i < stepIdx ? "bg-emerald-100 text-emerald-700" : i === stepIdx ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>
            {i + 1}. {PROJECT_STATUS[st]}
          </li>
        ))}
        {p.status === "REJECTED" && <li className="rounded-full bg-red-100 px-3 py-1 text-red-700">Không được duyệt</li>}
      </ol>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card space-y-3 text-sm">
            <div className="flex flex-wrap gap-2"><Badge tone={statusTone(p.status)}>{PROJECT_STATUS[p.status]}</Badge>{p.isPublic && <Badge tone="blue">Công khai</Badge>}{p.field && <Badge>{p.field}</Badge>}</div>
            <p>Thời gian: {fmtDate(p.startDate) || "—"} – {fmtDate(p.endDate) || "—"} · Kinh phí: {p.budget ? Number(p.budget).toLocaleString("vi-VN") + " đ" : "—"}</p>
            {p.objectives && <div><b>Mục tiêu</b><p className="whitespace-pre-line">{p.objectives}</p></div>}
            {p.summary && <div><b>Tóm tắt</b><p className="whitespace-pre-line">{p.summary}</p></div>}
            {p.result && <div><b>Kết quả nghiệm thu</b><p>{p.result}</p></div>}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Mốc tiến độ</h2>
            {p.milestones.length ? (
              <table className="tbl">
                <thead><tr><th>Nội dung</th><th>Hạn</th><th>Trạng thái</th>{work && <th></th>}</tr></thead>
                <tbody>
                  {p.milestones.map((m) => (
                    <tr key={m.id}>
                      <td>{m.title}{m.note && <div className="text-xs text-slate-500">{m.note}</div>}</td>
                      <td>{fmtDate(m.dueDate)}</td>
                      <td>{m.doneAt ? <Badge tone="green">Xong {fmtDate(m.doneAt)}</Badge> : m.dueDate < now ? <Badge tone="red">Quá hạn</Badge> : <Badge tone="yellow">Đang làm</Badge>}</td>
                      {work && (
                        <td className="whitespace-nowrap">
                          <form action={toggleMilestone} className="inline"><input type="hidden" name="milestoneId" value={m.id} /><button className="btn-secondary btn-sm">{m.doneAt ? "Mở lại" : "Hoàn thành"}</button></form>{" "}
                          <form action={deleteMilestone} className="inline"><input type="hidden" name="milestoneId" value={m.id} /><button className="text-xs text-red-600">Xoá</button></form>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>Chưa có mốc tiến độ.</Empty>}
            {work && (
              <form action={addMilestone} className="mt-4 grid gap-2 sm:grid-cols-4">
                <input type="hidden" name="id" value={p.id} />
                <input name="title" required placeholder="Nội dung (VD: Báo cáo giữa kỳ)" className="input sm:col-span-2" />
                <input name="dueDate" type="date" required className="input" />
                <button className="btn-secondary">+ Thêm mốc</button>
              </form>
            )}
          </section>

          <section className="card">
            <h2 className="h2 mb-3">Hồ sơ, tài liệu đề tài</h2>
            <FileList files={p.files} canDelete={work} deleteAction={deleteProjectFile} />
            <form action={uploadProjectFiles} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={p.id} />
              <input type="file" name="files" multiple className="input max-w-sm" />
              <button className="btn-secondary">Tải lên</button>
            </form>
          </section>
        </div>

        <aside className="space-y-6">
          {actions.length > 0 && (
            <section className="card">
              <h2 className="h2 mb-3">Xử lý hồ sơ</h2>
              {actions.map((t) => (
                <form key={t.to} action={transition} className="mb-3 space-y-2">
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={t.to} />
                  <textarea name="note" rows={2} placeholder={t.to === "COMPLETED" ? "Kết quả, xếp loại nghiệm thu" : "Ghi chú (không bắt buộc)"} className="input" />
                  <button className={t.to === "REJECTED" ? "btn-danger w-full" : "btn-primary w-full"}>{t.label}</button>
                </form>
              ))}
            </section>
          )}
          <section className="card">
            <h2 className="h2 mb-3">Thành viên</h2>
            <ul className="space-y-1 text-sm">
              <li><b>{p.leader.fullName}</b> · Chủ nhiệm</li>
              {p.members.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <span>{m.user.fullName} · {m.role}</span>
                  {work && <form action={removeMember}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="userId" value={m.userId} /><button className="text-xs text-red-600">Bỏ</button></form>}
                </li>
              ))}
            </ul>
            {work && (
              <form action={addMember} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={p.id} />
                <select name="userId" className="input">{users.filter((x) => x.id !== p.leaderId).map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}</select>
                <input name="role" placeholder="Vai trò (Thư ký, Thành viên...)" className="input" />
                <button className="btn-secondary w-full">+ Thêm thành viên</button>
              </form>
            )}
          </section>
          <section className="card">
            <h2 className="h2 mb-3">Lịch sử xử lý</h2>
            <ol className="space-y-2 text-sm">
              {p.history.map((h) => (
                <li key={h.id} className="border-l-2 border-brand-500 pl-3">
                  <div className="font-medium">{PROJECT_STATUS[h.toStatus]}</div>
                  <div className="text-xs text-slate-500">{h.actorName} · {fmtDateTime(h.createdAt)}</div>
                  {h.note && <div className="text-xs">{h.note}</div>}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
