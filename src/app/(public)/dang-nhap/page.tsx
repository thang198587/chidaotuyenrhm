import { LoginForm } from "@/components/AuthForms";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md card">
      <h1 className="h1 mb-1">Đăng nhập</h1>
      <p className="mb-5 text-sm text-slate-500">Hệ thống quản lý thông tin ĐT-QLNCKH&amp;HTQT</p>
      <LoginForm next={next} />
    </div>
  );
}
