import type { Course, User } from "@prisma/client";
import { Field, UploadField } from "@/components/ui";
import { COURSE_STATUS, COURSE_TYPE, toInputDate } from "@/lib/format";
import { saveCourse } from "@/app/actions/courses";

export default function CourseForm({ course, lecturers, canAssign }: { course?: Course; lecturers: User[]; canAssign: boolean }) {
  return (
    <form action={saveCourse} className="card grid gap-4 sm:grid-cols-2">
      {course && <input type="hidden" name="id" value={course.id} />}
      <Field label="Mã khoá học *"><input name="code" required defaultValue={course?.code} placeholder="VD: DT-2026-01" className="input" /></Field>
      <Field label="Loại"><select name="type" defaultValue={course?.type ?? "COURSE"} className="input">{Object.entries(COURSE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <div className="sm:col-span-2"><Field label="Tên khoá học / hội thảo *"><input name="title" required defaultValue={course?.title} className="input" /></Field></div>
      <Field label="Ngày bắt đầu *"><input name="startDate" type="date" required defaultValue={toInputDate(course?.startDate)} className="input" /></Field>
      <Field label="Ngày kết thúc *"><input name="endDate" type="date" required defaultValue={toInputDate(course?.endDate)} className="input" /></Field>
      <Field label="Địa điểm"><input name="location" defaultValue={course?.location ?? ""} className="input" /></Field>
      <Field label="Trạng thái"><select name="status" defaultValue={course?.status ?? "DRAFT"} className="input">{Object.entries(COURSE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Số lượng tối đa"><input name="capacity" type="number" min={1} defaultValue={course?.capacity ?? ""} className="input" /></Field>
      <Field label="Số tiết / giờ CME"><input name="creditHours" type="number" step="0.5" defaultValue={course?.creditHours ?? ""} className="input" /></Field>
      {canAssign && (
        <Field label="Giảng viên phụ trách">
          <select name="lecturerId" defaultValue={course?.lecturerId ?? ""} className="input"><option value="">—</option>{lecturers.map((l) => <option key={l.id} value={l.id}>{l.fullName}</option>)}</select>
        </Field>
      )}
      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="isPublic" defaultChecked={course?.isPublic ?? true} /> Hiển thị trên trang công khai</label>
      <div className="sm:col-span-2"><Field label="Mô tả, chương trình"><textarea name="description" rows={5} defaultValue={course?.description ?? ""} className="input" /></Field></div>
      {!course && <div className="sm:col-span-2"><UploadField label="Tài liệu khoá học" /></div>}
      <div><button className="btn-primary">Lưu</button></div>
    </form>
  );
}
