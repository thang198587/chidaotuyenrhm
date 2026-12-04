import { RegisterForm } from "@/components/AuthForms";

export default function Page() {
  return (
    <div className="mx-auto max-w-lg card">
      <h1 className="h1 mb-1">Đăng ký tài khoản</h1>
      <p className="mb-5 text-sm text-slate-500">Dành cho học viên, hội thảo viên ngoài bệnh viện. Cán bộ trong viện được phòng cấp tài khoản trực tiếp.</p>
      <RegisterForm />
    </div>
  );
}
