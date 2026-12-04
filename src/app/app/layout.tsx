import Link from "next/link";
import { requireUser, ROLE_LABEL, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import { logout } from "@/app/actions/auth";
import type { Role } from "@prisma/client";

const NAV: { href: string; label: string; min: Role }[] = [
  { href: "/app", label: "Bảng điều khiển", min: "LEARNER" },
  { href: "/app/ho-so", label: "Hồ sơ cá nhân", min: "LEARNER" },
  { href: "/app/khoa-hoc", label: "Khoá học & hội thảo", min: "LEARNER" },
  { href: "/app/de-tai", label: "Đề tài NCKH", min: "LEARNER" },
  { href: "/app/tai-lieu", label: "Tài liệu HTQT", min: "LEARNER" },
  { href: "/app/tim-kiem", label: "Tìm kiếm", min: "LEARNER" },
  { href: "/app/nguoi-dung", label: "Người dùng", min: "STAFF" },
  { href: "/app/bao-cao", label: "Báo cáo thống kê", min: "STAFF" },
  { href: "/app/nhat-ky", label: "Nhật ký hệ thống", min: "ADMIN" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const unread = await db.notification.count({ where: { userId: u.id, readAt: null } });
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="no-print bg-navy text-slate-200 md:w-64 md:shrink-0">
        <div className="border-b border-white/10 px-5 py-4">
          <Link href="/" className="block text-xs uppercase tracking-wide text-brand-100">BV Răng Hàm Mặt TW Hà Nội</Link>
          <div className="font-semibold text-white">ĐT-QLNCKH&amp;HTQT</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col">
          {NAV.filter((n) => atLeast(u.role, n.min)).map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-white/10">{n.label}</Link>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center justify-end gap-4 border-b border-slate-200 bg-white px-6 py-3 text-sm">
          <Link href="/app/thong-bao" className="relative text-slate-600 hover:text-brand-600">
            Thông báo{unread > 0 && <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{unread}</span>}
          </Link>
          <span className="text-slate-600"><b>{u.fullName}</b> · {ROLE_LABEL[u.role]}</span>
          <form action={logout}><button className="btn-secondary btn-sm">Đăng xuất</button></form>
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
