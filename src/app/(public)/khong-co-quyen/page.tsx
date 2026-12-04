import Link from "next/link";
export default function Page() {
  return (
    <div className="mx-auto max-w-md card text-center">
      <h1 className="h1 mb-2">Không có quyền truy cập</h1>
      <p className="mb-4 text-sm text-slate-500">Tài khoản của bạn không được phép xem trang này.</p>
      <Link href="/app" className="btn-primary">Về trang chính</Link>
    </div>
  );
}
