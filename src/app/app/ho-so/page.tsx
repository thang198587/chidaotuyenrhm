import { requireUser } from "@/lib/auth";
import ProfileView from "@/components/ProfileView";
import { Field, Flash, PageHeader } from "@/components/ui";
import { changePassword } from "@/app/actions/profile";

export default async function Page({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const u = await requireUser();
  const sp = await searchParams;
  return (
    <div>
      <PageHeader title="Hồ sơ cá nhân" subtitle="Lý lịch khoa học điện tử của bạn" />
      <Flash msg={sp.msg} error={sp.error} />
      <ProfileView userId={u.id} />
      <section className="card mt-6 max-w-xl">
        <h2 className="h2 mb-3">Đổi mật khẩu</h2>
        <form action={changePassword} className="grid gap-3">
          <Field label="Mật khẩu hiện tại"><input type="password" name="current" required className="input" /></Field>
          <Field label="Mật khẩu mới" hint="Tối thiểu 8 ký tự, gồm chữ và số"><input type="password" name="password" required minLength={8} className="input" /></Field>
          <div><button className="btn-primary">Đổi mật khẩu</button></div>
        </form>
      </section>
    </div>
  );
}
