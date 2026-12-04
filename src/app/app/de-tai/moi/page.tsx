import { requireUser, atLeast } from "@/lib/auth";
import { db } from "@/lib/db";
import ProjectForm from "@/components/ProjectForm";
import { PageHeader } from "@/components/ui";

export default async function Page() {
  const u = await requireUser("LECTURER");
  const lecturers = await db.user.findMany({ where: { role: { in: ["LECTURER", "STAFF", "ADMIN"] }, status: "ACTIVE" }, orderBy: { fullName: "asc" } });
  return (<div className="max-w-3xl"><PageHeader title="Đăng ký đề tài NCKH" subtitle="Hồ sơ sẽ được gửi tới phòng ĐT-QLNCKH&HTQT để xét duyệt" /><ProjectForm staff={atLeast(u.role, "STAFF")} lecturers={lecturers} /></div>);
}
