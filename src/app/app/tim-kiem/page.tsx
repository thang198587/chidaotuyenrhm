import Link from "next/link";
import { requireUser, atLeast } from "@/lib/auth";
import { globalSearch, type SearchParams } from "@/lib/search";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/format";

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const u = await requireUser();
  const sp = await searchParams;
  const hits = await globalSearch(u, sp);
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v).map(([k, v]) => [k === "type" ? "kind" : k, String(v)])).toString();
  return (
    <div className="max-w-5xl">
      <PageHeader title="Tìm kiếm nâng cao" subtitle="Tìm trên khoá học, đề tài, tài liệu HTQT và người dùng (có hỗ trợ tìm một phần từ)" />
      <form className="card mb-4 grid gap-3 sm:grid-cols-6">
        <input name="q" defaultValue={sp.q} placeholder="Nhập từ khoá..." autoFocus className="input sm:col-span-2" />
        <select name="type" defaultValue={sp.type ?? ""} className="input">
          <option value="">Tất cả</option><option value="course">Khoá học, hội thảo</option><option value="project">Đề tài NCKH</option><option value="document">Tài liệu HTQT</option>
          {atLeast(u.role, "STAFF") && <option value="user">Người dùng</option>}
        </select>
        <input name="from" type="date" defaultValue={sp.from} className="input" title="Từ ngày" />
        <input name="to" type="date" defaultValue={sp.to} className="input" title="Đến ngày" />
        <button className="btn-primary">Tìm</button>
      </form>
      {sp.q && (
        <div className="mb-3 flex items-center justify-between text-sm">
          <span>{hits.length} kết quả cho “{sp.q}”</span>
          {hits.length > 0 && <a className="btn-secondary btn-sm" href={`/api/export?type=search&${qs}`}>Xuất Excel</a>}
        </div>
      )}
      {sp.q ? (hits.length ? (
        <ul className="card divide-y divide-slate-100 p-0">
          {hits.map((h, i) => (
            <li key={i} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="blue">{h.kind}</Badge><Link className="link font-medium" href={h.href}>{h.title}</Link></div>
              <div className="mt-1 text-xs text-slate-500">{h.sub}{h.date ? ` · ${fmtDate(h.date)}` : ""}</div>
            </li>
          ))}
        </ul>
      ) : <Empty>Không tìm thấy kết quả.</Empty>) : <Empty>Nhập từ khoá để bắt đầu tìm kiếm.</Empty>}
    </div>
  );
}
