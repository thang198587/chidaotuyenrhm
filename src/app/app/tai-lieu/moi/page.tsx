import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import DocumentForm from "@/components/DocumentForm";
import { PageHeader } from "@/components/ui";

export default async function Page() {
  await requireUser("STAFF");
  return (<div className="max-w-3xl"><PageHeader title="Thêm tài liệu HTQT" /><DocumentForm partners={await db.partner.findMany({ orderBy: { name: "asc" } })} /></div>);
}
