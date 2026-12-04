import { notFound, redirect } from "next/navigation";
import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import DocumentForm from "@/components/DocumentForm";
import { Badge, FileList, Flash, PageHeader } from "@/components/ui";
import { DOC_CATEGORY, fmtDate } from "@/lib/format";
import { deleteDocFile, deleteDocument } from "@/app/actions/documents";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string; edit?: string }> }) {
  const u = await requireUser();
  const d = await db.intlDocument.findUnique({ where: { id: Number((await params).id) }, include: { partner: true, files: true } });
  if (!d) notFound();
  if (!atLeast(u.role, d.minRole)) redirect("/khong-co-quyen");
  const sp = await searchParams;
  const staff = atLeast(u.role, "STAFF");
  if (staff && sp.edit) {
    return (<div className="max-w-3xl"><PageHeader title="Sửa tài liệu" /><DocumentForm doc={d} partners={await db.partner.findMany({ orderBy: { name: "asc" } })} /></div>);
  }
  return (
    <div className="max-w-4xl">
      <PageHeader title={d.title} subtitle={[DOC_CATEGORY[d.category], d.number, fmtDate(d.issuedAt)].filter(Boolean).join(" · ")}
        actions={staff && <>
          <a className="btn-secondary" href={`?edit=1`}>Sửa</a>
          <form action={deleteDocument}><input type="hidden" name="id" value={d.id} /><button className="btn-danger">Xoá</button></form>
        </>} />
      <Flash msg={sp.msg} />
      <div className="card space-y-4">
        <div className="flex flex-wrap gap-2">
          {d.partner && <Badge tone="blue">{d.partner.name} · {d.partner.country}</Badge>}
          {d.isPublic && <Badge tone="green">Công khai</Badge>}
        </div>
        {d.summary && <p className="whitespace-pre-line text-sm">{d.summary}</p>}
        <div><h2 className="h2 mb-2">Tệp đính kèm</h2><FileList files={d.files} canDelete={staff} deleteAction={deleteDocFile} /></div>
        {d.files.filter((f) => f.mimeType === "application/pdf").slice(0, 1).map((f) => (
          <iframe key={f.id} src={`/api/files/${f.id}?view=1`} className="h-[70vh] w-full rounded-lg border" title={f.originalName} />
        ))}
      </div>
    </div>
  );
}
