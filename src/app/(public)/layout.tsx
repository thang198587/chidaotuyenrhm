import Link from "next/link";
import { currentUser } from "@/lib/auth";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="leading-tight">
            <div className="text-xs uppercase tracking-wide text-brand-100">Bệnh viện Răng Hàm Mặt Trung ương Hà Nội</div>
            <div className="font-semibold">Phòng Đào tạo – QL NCKH &amp; Hợp tác quốc tế</div>
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/#khoa-hoc" className="hover:text-brand-100">Đào tạo &amp; hội thảo</Link>
            <Link href="/#de-tai" className="hover:text-brand-100">Đề tài NCKH</Link>
            <Link href="/#htqt" className="hover:text-brand-100">Hợp tác quốc tế</Link>
            <Link href="/#bieu-mau" className="hover:text-brand-100">Biểu mẫu</Link>
            {u ? (
              <Link href="/app" className="rounded-lg bg-brand-500 px-3 py-1.5 font-medium hover:bg-brand-600">Vào hệ thống</Link>
            ) : (
              <Link href="/dang-nhap" className="rounded-lg bg-brand-500 px-3 py-1.5 font-medium hover:bg-brand-600">Đăng nhập</Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Phòng ĐT-QLNCKH&amp;HTQT · Bệnh viện Răng Hàm Mặt Trung ương Hà Nội
      </footer>
    </div>
  );
}
