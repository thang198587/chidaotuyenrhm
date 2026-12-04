import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { COURSE_TYPE, fmtDate } from "@/lib/format";
import PrintButton from "@/components/PrintButton";

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const c = await db.courseCertificate.findUnique({
    where: { number: decodeURIComponent((await params).number) },
    include: { user: true, course: true },
  });
  if (!c) notFound();
  return (
    <div className="mx-auto my-8 max-w-3xl">
      <div className="no-print mb-4 flex justify-end"><PrintButton /></div>
      <div className="border-8 border-double border-brand-700 bg-white p-12 text-center">
        <div className="text-sm uppercase tracking-wide">Bộ Y tế</div>
        <div className="font-semibold uppercase">Bệnh viện Răng Hàm Mặt Trung ương Hà Nội</div>
        <div className="mt-10 text-3xl font-bold uppercase text-brand-700">Giấy chứng nhận</div>
        <p className="mt-6">Chứng nhận Ông/Bà</p>
        <p className="mt-2 text-2xl font-semibold text-navy">{c.user.fullName}</p>
        <p className="mt-6">Đã hoàn thành {COURSE_TYPE[c.course.type].toLowerCase()}</p>
        <p className="mt-2 text-xl font-semibold">“{c.course.title}”</p>
        <p className="mt-2 text-sm">Từ ngày {fmtDate(c.course.startDate)} đến ngày {fmtDate(c.course.endDate)}{c.course.creditHours ? ` · ${c.course.creditHours} tiết` : ""}</p>
        <div className="mt-12 flex justify-between text-sm">
          <span>Số: {c.number}</span>
          <span>Hà Nội, ngày {fmtDate(c.issuedAt)}</span>
        </div>
        <p className="mt-6 text-xs text-slate-500">Xác thực giấy chứng nhận tại địa chỉ: /chung-nhan/{c.number}</p>
      </div>
    </div>
  );
}
