import { db } from "@/lib/db";
import { Field, UploadField } from "@/components/ui";
import { addCertificate, addPublication, addQualification, addWork, deleteItem, updateProfile } from "@/app/actions/profile";
import { fmtDate, toInputDate } from "@/lib/format";

const WORK_KIND: Record<string, string> = { CONG_TAC: "Công tác", DAO_TAO: "Học tập, đào tạo", HTQT: "Hợp tác quốc tế (đoàn ra/vào, học tập nước ngoài)" };

function Del({ uid, kind, id }: { uid: number; kind: string; id: number }) {
  return (
    <form action={deleteItem} className="inline">
      <input type="hidden" name="userId" value={uid} /><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
      <button className="text-xs text-red-600 hover:underline">Xoá</button>
    </form>
  );
}

function AddBox({ title, children, action, uid, multipart }: { title: string; children: React.ReactNode; action: (fd: FormData) => Promise<void>; uid: number; multipart?: boolean }) {
  return (
    <details className="mt-3 rounded-lg border border-slate-200 p-3">
      <summary className="cursor-pointer text-sm font-medium text-brand-600">+ {title}</summary>
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2" encType={multipart ? "multipart/form-data" : undefined}>
        <input type="hidden" name="userId" value={uid} />
        {children}
        <div className="sm:col-span-2"><button className="btn-primary">Lưu</button></div>
      </form>
    </details>
  );
}

export default async function ProfileView({ userId }: { userId: number }) {
  const u = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      profile: true, department: true,
      qualifications: { orderBy: { year: "desc" } },
      certificates: { include: { file: true }, orderBy: { issuedAt: "desc" } },
      workHistory: { orderBy: { fromYear: "desc" } },
      publications: { orderBy: { year: "desc" } },
      courseCerts: { include: { course: true }, orderBy: { issuedAt: "desc" } },
      projectsLed: true,
      projectRoles: { include: { project: true } },
    },
  });
  const departments = await db.department.findMany({ orderBy: { name: "asc" } });
  const p = u.profile;
  const now = new Date();

  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="h2 mb-4">Thông tin chung</h2>
        <form action={updateProfile} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="userId" value={u.id} />
          <Field label="Họ và tên"><input name="fullName" defaultValue={u.fullName} className="input" required /></Field>
          <Field label="Email"><input value={u.email} disabled className="input bg-slate-50" /></Field>
          <Field label="Điện thoại"><input name="phone" defaultValue={u.phone ?? ""} className="input" /></Field>
          <Field label="Giới tính">
            <select name="gender" defaultValue={p?.gender ?? ""} className="input"><option value="">—</option><option>Nam</option><option>Nữ</option></select>
          </Field>
          <Field label="Ngày sinh"><input type="date" name="birthDate" defaultValue={toInputDate(p?.birthDate)} className="input" /></Field>
          <Field label="Khoa / Phòng">
            <select name="departmentId" defaultValue={u.departmentId ?? ""} className="input">
              <option value="">— Ngoài bệnh viện —</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Học hàm, học vị"><input name="title" defaultValue={p?.title ?? ""} placeholder="VD: TS.BS, ThS.BS, BSCKII" className="input" /></Field>
          <Field label="Chức vụ"><input name="position" defaultValue={p?.position ?? ""} className="input" /></Field>
          <Field label="Chuyên ngành"><input name="specialty" defaultValue={p?.specialty ?? ""} className="input" /></Field>
          <Field label="Đơn vị / Địa chỉ"><input name="address" defaultValue={p?.address ?? ""} className="input" /></Field>
          <Field label="ORCID"><input name="orcid" defaultValue={p?.orcid ?? ""} className="input" /></Field>
          <div className="sm:col-span-2 lg:col-span-3"><Field label="Giới thiệu ngắn"><textarea name="bio" defaultValue={p?.bio ?? ""} rows={3} className="input" /></Field></div>
          <div><button className="btn-primary">Lưu thông tin</button></div>
        </form>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Bằng cấp</h2>
        <table className="tbl">
          <thead><tr><th>Bằng</th><th>Chuyên ngành</th><th>Nơi đào tạo</th><th>Năm</th><th></th></tr></thead>
          <tbody>
            {u.qualifications.map((q) => <tr key={q.id}><td>{q.degree}</td><td>{q.major}</td><td>{q.school}</td><td>{q.year}</td><td><Del uid={u.id} kind="qualification" id={q.id} /></td></tr>)}
            {!u.qualifications.length && <tr><td colSpan={5} className="text-slate-500">Chưa có.</td></tr>}
          </tbody>
        </table>
        <AddBox title="Thêm bằng cấp" action={addQualification} uid={u.id}>
          <Field label="Bằng"><input name="degree" required placeholder="Bác sĩ, Thạc sĩ, Tiến sĩ, CKI..." className="input" /></Field>
          <Field label="Chuyên ngành"><input name="major" required className="input" /></Field>
          <Field label="Nơi đào tạo"><input name="school" required className="input" /></Field>
          <Field label="Năm tốt nghiệp"><input name="year" type="number" className="input" /></Field>
        </AddBox>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Chứng chỉ</h2>
        <table className="tbl">
          <thead><tr><th>Tên chứng chỉ</th><th>Nơi cấp</th><th>Số</th><th>Ngày cấp</th><th>Hết hạn</th><th>Tệp</th><th></th></tr></thead>
          <tbody>
            {u.certificates.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td><td>{c.issuer}</td><td>{c.number}</td><td>{fmtDate(c.issuedAt)}</td>
                <td className={c.expiresAt && c.expiresAt < now ? "text-red-600" : ""}>{fmtDate(c.expiresAt)}</td>
                <td>{c.file && <a className="link" target="_blank" href={`/api/files/${c.file.id}?view=1`}>Xem</a>}</td>
                <td><Del uid={u.id} kind="certificate" id={c.id} /></td>
              </tr>
            ))}
            {!u.certificates.length && <tr><td colSpan={7} className="text-slate-500">Chưa có.</td></tr>}
          </tbody>
        </table>
        <AddBox title="Thêm chứng chỉ" action={addCertificate} uid={u.id} multipart>
          <Field label="Tên chứng chỉ"><input name="name" required placeholder="Chứng chỉ hành nghề, CME, ngoại ngữ..." className="input" /></Field>
          <Field label="Nơi cấp"><input name="issuer" className="input" /></Field>
          <Field label="Số hiệu"><input name="number" className="input" /></Field>
          <Field label="Ngày cấp"><input name="issuedAt" type="date" className="input" /></Field>
          <Field label="Ngày hết hạn"><input name="expiresAt" type="date" className="input" /></Field>
          <UploadField label="Bản scan" />
        </AddBox>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Quá trình công tác, đào tạo, hợp tác quốc tế</h2>
        <table className="tbl">
          <thead><tr><th>Loại</th><th>Thời gian</th><th>Nơi</th><th>Nội dung</th><th></th></tr></thead>
          <tbody>
            {u.workHistory.map((w) => <tr key={w.id}><td>{WORK_KIND[w.kind] ?? w.kind}</td><td>{w.fromYear}{w.toYear ? ` – ${w.toYear}` : ""}</td><td>{w.place}</td><td>{w.content}</td><td><Del uid={u.id} kind="work" id={w.id} /></td></tr>)}
            {!u.workHistory.length && <tr><td colSpan={5} className="text-slate-500">Chưa có.</td></tr>}
          </tbody>
        </table>
        <AddBox title="Thêm quá trình" action={addWork} uid={u.id}>
          <Field label="Loại"><select name="kind" className="input">{Object.entries(WORK_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Nơi"><input name="place" required className="input" /></Field>
          <Field label="Từ năm"><input name="fromYear" type="number" className="input" /></Field>
          <Field label="Đến năm"><input name="toYear" type="number" className="input" /></Field>
          <div className="sm:col-span-2"><Field label="Nội dung"><input name="content" className="input" /></Field></div>
        </AddBox>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Công trình khoa học, bài báo</h2>
        <table className="tbl">
          <thead><tr><th>Tên</th><th>Tạp chí / Hội nghị</th><th>Năm</th><th>Tác giả</th><th></th></tr></thead>
          <tbody>
            {u.publications.map((x) => <tr key={x.id}><td>{x.url ? <a className="link" href={x.url} target="_blank">{x.title}</a> : x.title}</td><td>{x.journal}</td><td>{x.year}</td><td>{x.authors}</td><td><Del uid={u.id} kind="publication" id={x.id} /></td></tr>)}
            {!u.publications.length && <tr><td colSpan={5} className="text-slate-500">Chưa có.</td></tr>}
          </tbody>
        </table>
        <AddBox title="Thêm công trình" action={addPublication} uid={u.id}>
          <div className="sm:col-span-2"><Field label="Tên công trình"><input name="title" required className="input" /></Field></div>
          <Field label="Tạp chí / Hội nghị"><input name="journal" className="input" /></Field>
          <Field label="Năm"><input name="year" type="number" className="input" /></Field>
          <Field label="Tác giả"><input name="authors" className="input" /></Field>
          <Field label="Đường dẫn (DOI/URL)"><input name="url" type="url" className="input" /></Field>
        </AddBox>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="h2 mb-3">Khoá học đã hoàn thành (giấy chứng nhận)</h2>
          <ul className="space-y-1 text-sm">
            {u.courseCerts.map((c) => <li key={c.id}><a className="link" href={`/chung-nhan/${c.number}`} target="_blank">{c.course.title}</a> · {fmtDate(c.issuedAt)}</li>)}
            {!u.courseCerts.length && <li className="text-slate-500">Chưa có.</li>}
          </ul>
        </div>
        <div className="card">
          <h2 className="h2 mb-3">Đề tài nghiên cứu</h2>
          <ul className="space-y-1 text-sm">
            {u.projectsLed.map((x) => <li key={x.id}><a className="link" href={`/app/de-tai/${x.id}`}>{x.code}: {x.title}</a> (chủ nhiệm)</li>)}
            {u.projectRoles.map((m) => <li key={m.id}><a className="link" href={`/app/de-tai/${m.projectId}`}>{m.project.code}: {m.project.title}</a> ({m.role})</li>)}
            {!u.projectsLed.length && !u.projectRoles.length && <li className="text-slate-500">Chưa có.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
