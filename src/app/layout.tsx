import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quản lý Thông tin ĐT-QLNCKH&HTQT | BV Răng Hàm Mặt TW Hà Nội",
  description: "Phần mềm quản lý đào tạo, nghiên cứu khoa học và hợp tác quốc tế",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
