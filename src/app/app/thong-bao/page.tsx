import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

async function markAll() {
  "use server";
  const u = await requireUser();
  await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/app", "layout");
}

export default async function Page() {
  const u = await requireUser();
  const items = await db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="max-w-3xl">
      <PageHeader title="Thông báo" actions={<form action={markAll}><button className="btn-secondary">Đánh dấu đã đọc tất cả</button></form>} />
      {items.length ? (
        <ul className="card divide-y divide-slate-100 p-0">
          {items.map((n) => (
            <li key={n.id} className={`px-4 py-3 text-sm ${n.readAt ? "text-slate-500" : "font-medium"}`}>
              {n.link ? <Link className="link" href={n.link}>{n.message}</Link> : n.message}
              <div className="text-xs text-slate-400">{fmtDateTime(n.createdAt)}</div>
            </li>
          ))}
        </ul>
      ) : <Empty>Chưa có thông báo.</Empty>}
    </div>
  );
}
