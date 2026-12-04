import type { ResearchProject, User } from "@prisma/client";
import { Field, UploadField } from "@/components/ui";
import { PROJECT_LEVEL, toInputDate } from "@/lib/format";
import { saveProject } from "@/app/actions/projects";

export default function ProjectForm({ p, staff, lecturers }: { p?: ResearchProject; staff: boolean; lecturers: User[] }) {
  return (
    <form action={saveProject} className="card grid gap-4 sm:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="sm:col-span-2"><Field label="Tên đề tài *"><input name="title" required defaultValue={p?.title} className="input" /></Field></div>
      <Field label="Cấp đề tài"><select name="level" defaultValue={p?.level ?? "BASE"} className="input">{Object.entries(PROJECT_LEVEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Lĩnh vực"><input name="field" defaultValue={p?.field ?? ""} placeholder="VD: Phẫu thuật hàm mặt, Chỉnh nha..." className="input" /></Field>
      <Field label="Ngày bắt đầu"><input name="startDate" type="date" defaultValue={toInputDate(p?.startDate)} className="input" /></Field>
      <Field label="Ngày kết thúc dự kiến"><input name="endDate" type="date" defaultValue={toInputDate(p?.endDate)} className="input" /></Field>
      <Field label="Kinh phí (VNĐ)"><input name="budget" defaultValue={p?.budget?.toString() ?? ""} className="input" /></Field>
      {staff && !p && (
        <Field label="Chủ nhiệm đề tài"><select name="leaderId" className="input"><option value="">(Tôi)</option>{lecturers.map((l) => <option key={l.id} value={l.id}>{l.fullName}</option>)}</select></Field>
      )}
      {staff && p && <Field label="Mã đề tài"><input name="code" defaultValue={p.code} className="input" /></Field>}
      <div className="sm:col-span-2"><Field label="Mục tiêu"><textarea name="objectives" rows={3} defaultValue={p?.objectives ?? ""} className="input" /></Field></div>
      <div className="sm:col-span-2"><Field label="Tóm tắt"><textarea name="summary" rows={5} defaultValue={p?.summary ?? ""} className="input" /></Field></div>
      {staff && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="isPublic" defaultChecked={p?.isPublic} /> Công bố trên trang công khai (khi đã nghiệm thu)</label>}
      {!p && <div className="sm:col-span-2"><UploadField label="Hồ sơ đăng ký (thuyết minh, đề cương...)" /></div>}
      <div><button className="btn-primary">{p ? "Lưu" : "Đăng ký đề tài"}</button></div>
    </form>
  );
}
