"use client";
import { useActionState } from "react";
import Link from "next/link";
import { login, register } from "@/app/actions/auth";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <input type="hidden" name="next" value={next || ""} />
      <label className="block"><span className="label">Email</span><input name="email" type="email" required className="input" autoComplete="username" /></label>
      <label className="block"><span className="label">Mật khẩu</span><input name="password" type="password" required className="input" autoComplete="current-password" /></label>
      <button disabled={pending} className="btn-primary w-full">{pending ? "Đang đăng nhập..." : "Đăng nhập"}</button>
      <p className="text-center text-sm text-slate-500">
        Chưa có tài khoản? <Link href="/dang-ky" className="link">Đăng ký</Link>
        <br />Quên mật khẩu: liên hệ phòng ĐT-QLNCKH&amp;HTQT để được cấp lại.
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  if (state?.ok) return <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{state.ok}</div>;
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <label className="block"><span className="label">Họ và tên *</span><input name="fullName" required className="input" /></label>
      <label className="block"><span className="label">Email *</span><input name="email" type="email" required className="input" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Số điện thoại</span><input name="phone" className="input" /></label>
        <label className="block"><span className="label">Đơn vị công tác</span><input name="workplace" className="input" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Mật khẩu *</span><input name="password" type="password" required minLength={8} className="input" /></label>
        <label className="block"><span className="label">Nhập lại mật khẩu *</span><input name="confirm" type="password" required className="input" /></label>
      </div>
      <p className="text-xs text-slate-500">Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số.</p>
      <button disabled={pending} className="btn-primary w-full">{pending ? "Đang gửi..." : "Đăng ký"}</button>
      <p className="text-center text-sm text-slate-500">Đã có tài khoản? <Link href="/dang-nhap" className="link">Đăng nhập</Link></p>
    </form>
  );
}
