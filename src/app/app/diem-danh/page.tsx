import { requireUser } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { checkin } from "@/app/actions/courses";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; msg?: string; error?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Điểm danh" subtitle="Quét mã QR tại lớp hoặc nhập mã do giảng viên cung cấp" />
      <Flash msg={sp.msg} error={sp.error} />
      <form action={checkin} className="card space-y-4">
        <input name="code" defaultValue={sp.code} required placeholder="Mã điểm danh (8 ký tự)" className="input text-center font-mono text-xl uppercase tracking-widest" />
        <button className="btn-primary w-full">Xác nhận có mặt</button>
      </form>
    </div>
  );
}
