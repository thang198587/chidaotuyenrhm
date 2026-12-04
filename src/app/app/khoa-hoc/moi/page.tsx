import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import CourseForm from "@/components/CourseForm";
import { Flash, PageHeader } from "@/components/ui";

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser("STAFF");
  const lecturers = await db.user.findMany({ where: { role: { in: ["LECTURER", "STAFF", "ADMIN"] }, status: "ACTIVE" }, orderBy: { fullName: "asc" } });
  return (<div className="max-w-3xl"><PageHeader title="Tạo khoá học / hội thảo" /><Flash error={(await searchParams).error} /><CourseForm lecturers={lecturers} canAssign /></div>);
}
