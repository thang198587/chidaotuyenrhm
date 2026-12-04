import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  gray: "bg-slate-100 text-slate-700",
  blue: "bg-brand-100 text-brand-700",
  green: "bg-emerald-100 text-emerald-700",
  yellow: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
} as const;

export function Badge({ children, tone = "gray" }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function statusTone(s: string): keyof typeof TONES {
  if (["ACTIVE", "APPROVED", "OPEN", "COMPLETED", "ONGOING"].includes(s)) return "green";
  if (["PENDING", "REGISTERED", "REVIEWING", "ACCEPTANCE", "DRAFT"].includes(s)) return "yellow";
  if (["LOCKED", "REJECTED", "CANCELLED"].includes(s)) return "red";
  return "gray";
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, href }: { label: string; value: ReactNode; href?: string }) {
  const body = (
    <div className="card">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-3xl font-bold text-navy">{value}</div>
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{body}</Link> : body;
}

export function Flash({ msg, error }: { msg?: string; error?: string }) {
  if (error) return <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>;
  if (msg) return <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{msg}</div>;
  return null;
}

export function FileList({ files, canDelete, deleteAction }: {
  files: { id: number; originalName: string; size: number; mimeType: string }[];
  canDelete?: boolean;
  deleteAction?: (fd: FormData) => Promise<void>;
}) {
  if (!files.length) return <p className="text-sm text-slate-500">Chưa có tệp đính kèm.</p>;
  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
          <span className="truncate">
            <a className="link" href={`/api/files/${f.id}?view=1`} target="_blank">{f.originalName}</a>
            <span className="ml-2 text-xs text-slate-400">{Math.max(1, Math.round(f.size / 1024))} KB</span>
          </span>
          <span className="flex shrink-0 gap-2">
            <a className="btn-secondary btn-sm" href={`/api/files/${f.id}`}>Tải về</a>
            {canDelete && deleteAction && (
              <form action={deleteAction}>
                <input type="hidden" name="fileId" value={f.id} />
                <button className="btn-secondary btn-sm text-red-600">Xoá</button>
              </form>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function UploadField({ label = "Tệp đính kèm" }: { label?: string }) {
  return (
    <Field label={label} hint="PDF, Word, Excel, PowerPoint, ảnh, video; tối đa 50 MB mỗi tệp">
      <input type="file" name="files" multiple className="input" />
    </Field>
  );
}
