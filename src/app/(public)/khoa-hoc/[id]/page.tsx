import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Badge } from "@/components/ui";
import { COURSE_STATUS, COURSE_TYPE, fmtDate } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const c = await db.course.findFirst({ where: { id: Number((await params).id), isPublic: true }, include: { lecturer: true } });
  if (!c || c.status === "DRAFT") notFound();
  return (
    <div className="card max-w-3xl">
      <div className="mb-2 flex gap-2"><Badge tone="blue">{COURSE_TYPE[c.type]}</Badge><Badge>{COURSE_STATUS[c.status]}</Badge></div>
      <h1 className="h1">{c.title}</h1>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-500">Thời gian</dt><dd>{fmtDate(c.startDate)} – {fmtDate(c.endDate)}</dd></div>
        <div><dt className="text-slate-500">Địa điểm</dt><dd>{c.location || "—"}</dd></div>
        <div><dt className="text-slate-500">Giảng viên phụ trách</dt><dd>{c.lecturer?.fullName || "—"}</dd></div>
        <div><dt className="text-slate-500">Số tiết / giờ CME</dt><dd>{c.creditHours ?? "—"}</dd></div>
      </dl>
      {c.description && <p className="mt-4 whitespace-pre-line text-sm">{c.description}</p>}
      {c.status === "OPEN" && <Link href={`/app/khoa-hoc/${c.id}`} className="btn-primary mt-6">Đăng nhập để đăng ký tham gia</Link>}
    </div>
  );
}
