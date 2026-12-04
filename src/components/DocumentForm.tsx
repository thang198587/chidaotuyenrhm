import type { IntlDocument, Partner } from "@prisma/client";
import { Field, UploadField } from "@/components/ui";
import { DOC_CATEGORY, toInputDate } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/auth";
import { saveDocument } from "@/app/actions/documents";

export default function DocumentForm({ doc, partners }: { doc?: IntlDocument; partners: Partner[] }) {
  return (
    <form action={saveDocument} className="card grid gap-4 sm:grid-cols-2">
      {doc && <input type="hidden" name="id" value={doc.id} />}
      <div className="sm:col-span-2"><Field label="Tiêu đề *"><input name="title" required defaultValue={doc?.title} className="input" /></Field></div>
      <Field label="Loại"><select name="category" defaultValue={doc?.category ?? "OTHER"} className="input">{Object.entries(DOC_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Số hiệu"><input name="number" defaultValue={doc?.number ?? ""} className="input" /></Field>
      <Field label="Ngày ban hành"><input name="issuedAt" type="date" defaultValue={toInputDate(doc?.issuedAt)} className="input" /></Field>
      <Field label="Đối tác"><select name="partnerId" defaultValue={doc?.partnerId ?? ""} className="input"><option value="">—</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.country})</option>)}</select></Field>
      <Field label="Ai được xem (vai trò tối thiểu)">
        <select name="minRole" defaultValue={doc?.minRole ?? "LEARNER"} className="input">
          <option value="LEARNER">Mọi người dùng đã đăng nhập</option>
          <option value="LECTURER">Từ {ROLE_LABEL.LECTURER} trở lên</option>
          <option value="STAFF">Chỉ cán bộ phòng</option>
        </select>
      </Field>
      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="isPublic" defaultChecked={doc?.isPublic} /> Hiển thị công khai trên trang chủ</label>
      <div className="sm:col-span-2"><Field label="Tóm tắt nội dung"><textarea name="summary" rows={4} defaultValue={doc?.summary ?? ""} className="input" /></Field></div>
      <div className="sm:col-span-2"><UploadField /></div>
      <div><button className="btn-primary">Lưu</button></div>
    </form>
  );
}
