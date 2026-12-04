import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canManageCourse } from "@/lib/courses";
import { fmtDateTime } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const ss = await db.courseSession.findUnique({ where: { id: Number((await params).id) }, include: { course: true } });
  if (!ss) notFound();
  if (!canManageCourse(ss.course, u)) redirect("/khong-co-quyen");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const url = `${origin}/app/diem-danh?code=${ss.checkinCode}`;
  const qr = await QRCode.toDataURL(url, { width: 420, margin: 1 });
  return (
    <div className="mx-auto max-w-xl text-center">
      <h1 className="h1">{ss.course.title}</h1>
      <p className="mt-1 text-slate-500">{ss.title} · {fmtDateTime(ss.startsAt)}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="Mã QR điểm danh" className="mx-auto my-6 rounded-xl border bg-white p-4" />
      <p className="text-sm text-slate-500">Hoặc nhập mã</p>
      <p className="font-mono text-5xl font-bold tracking-widest text-navy">{ss.checkinCode}</p>
    </div>
  );
}
