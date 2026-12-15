import Link from "next/link";
import type { Department, Profile, Role, User } from "@prisma/client";
import { ROLE_LABEL } from "@/lib/auth";
import { Field } from "@/components/ui";
import { USER_STATUS } from "@/lib/format";

/** Biểu mẫu dùng chung cho thêm mới và sửa người dùng. */
export default function UserForm({ action, user, departments, roles, lockRoleStatus, cancelHref }: {
  action: (fd: FormData) => Promise<void>;
  user?: User & { profile: Profile | null };
  departments: Department[];
  roles: Role[];
  lockRoleStatus?: boolean;
  cancelHref: string;
}) {
  const edit = !!user;
  const p = user?.profile;
  return (
    <form action={action} className="card grid gap-4 sm:grid-cols-2">
      {user && <input type="hidden" name="id" value={user.id} />}
      <h2 className="h2 sm:col-span-2">Thông tin tài khoản</h2>
      <Field label="Họ và tên *"><input name="fullName" required defaultValue={user?.fullName} className="input" /></Field>
      <Field label="Email đăng nhập *"><input name="email" type="email" required defaultValue={user?.email} className="input" /></Field>
      <Field label="Số điện thoại"><input name="phone" defaultValue={user?.phone ?? ""} className="input" /></Field>
      <Field label="Khoa/Phòng">
        <select name="departmentId" defaultValue={user?.departmentId ?? ""} className="input">
          <option value="">—</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </Field>
      {lockRoleStatus ? (
        <p className="text-sm text-slate-500 sm:col-span-2">Bạn không thể tự đổi vai trò hoặc trạng thái của chính mình.</p>
      ) : (
        <>
          <Field label="Vai trò">
            <select name="role" defaultValue={user?.role ?? "LECTURER"} className="input">
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </Field>
          <Field label="Trạng thái">
            <select name="status" defaultValue={user?.status ?? "ACTIVE"} className="input">
              {Object.entries(USER_STATUS).filter(([k]) => edit || k !== "PENDING").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </>
      )}
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isExternal" defaultChecked={user?.isExternal ?? false} /> Người ngoài bệnh viện
      </label>
      <Field label={edit ? "Đặt mật khẩu mới" : "Mật khẩu"} hint={edit ? "Để trống nếu không đổi. Tối thiểu 8 ký tự, có chữ và số." : "Để trống để hệ thống tạo mật khẩu tạm. Tối thiểu 8 ký tự, có chữ và số."}>
        <input name="password" type="password" autoComplete="new-password" className="input" />
      </Field>

      <h2 className="h2 mt-2 sm:col-span-2">Thông tin chuyên môn</h2>
      <Field label="Học hàm, học vị" hint="VD: TS.BS, ThS.BS, BSCKII"><input name="title" defaultValue={p?.title ?? ""} className="input" /></Field>
      <Field label="Chức vụ"><input name="position" defaultValue={p?.position ?? ""} className="input" /></Field>
      <Field label="Chuyên ngành"><input name="specialty" defaultValue={p?.specialty ?? ""} className="input" /></Field>

      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary">{edit ? "Lưu thay đổi" : "Thêm người dùng"}</button>
        <Link href={cancelHref} className="btn-secondary">Huỷ</Link>
      </div>
    </form>
  );
}
