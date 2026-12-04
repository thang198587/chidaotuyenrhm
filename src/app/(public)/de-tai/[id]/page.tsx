import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Badge } from "@/components/ui";
import { PROJECT_LEVEL, fmtDate } from "@/lib/format";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const p = await db.researchProject.findFirst({
    where: { id: Number((await params).id), isPublic: true, status: "COMPLETED" },
    include: { leader: true, members: { include: { user: true } } },
  });
  if (!p) notFound();
  return (
    <div className="card max-w-3xl">
      <div className="mb-2 flex gap-2"><Badge tone="blue">{PROJECT_LEVEL[p.level]}</Badge><Badge tone="green">Đã nghiệm thu</Badge></div>
      <h1 className="h1">{p.title}</h1>
      <p className="mt-1 text-sm text-slate-500">Mã đề tài {p.code} · {fmtDate(p.startDate)} – {fmtDate(p.endDate)}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div><dt className="text-slate-500">Chủ nhiệm</dt><dd>{p.leader.fullName}</dd></div>
        <div><dt className="text-slate-500">Thành viên</dt><dd>{p.members.map((m) => m.user.fullName).join(", ") || "—"}</dd></div>
        {p.summary && <div><dt className="text-slate-500">Tóm tắt</dt><dd className="whitespace-pre-line">{p.summary}</dd></div>}
        {p.result && <div><dt className="text-slate-500">Kết quả nghiệm thu</dt><dd>{p.result}</dd></div>}
      </dl>
    </div>
  );
}
