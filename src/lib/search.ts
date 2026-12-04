import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { atLeast, visibleRoles, type CurrentUser } from "./auth";
import { COURSE_TYPE, DOC_CATEGORY, PROJECT_STATUS } from "./format";

export type SearchParams = { q?: string; type?: string; from?: string; to?: string };
export type Hit = { kind: string; title: string; sub: string; date: Date | null; href: string };

/** Tìm kiếm chung trên mọi loại dữ liệu mà người dùng được phép xem. */
export async function globalSearch(u: CurrentUser, sp: SearchParams): Promise<Hit[]> {
  const q = sp.q?.trim();
  if (!q) return [];
  const ci = { contains: q, mode: "insensitive" as const };
  const range = (from?: string, to?: string) => (from || to ? { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to + "T23:59:59") } : {}) } : undefined);
  const dr = range(sp.from, sp.to);
  const staff = atLeast(u.role, "STAFF");
  const want = (t: string) => !sp.type || sp.type === t;
  const hits: Hit[] = [];

  if (want("course")) {
    const where: Prisma.CourseWhereInput = { AND: [
      { OR: [{ title: ci }, { code: ci }, { description: ci }, { location: ci }] },
      staff ? {} : { OR: [{ status: { not: "DRAFT" } }, { lecturerId: u.id }] },
      dr ? { startDate: dr } : {},
    ] };
    for (const c of await db.course.findMany({ where, take: 50, orderBy: { startDate: "desc" } }))
      hits.push({ kind: COURSE_TYPE[c.type], title: c.title, sub: c.code + (c.location ? ` · ${c.location}` : ""), date: c.startDate, href: `/app/khoa-hoc/${c.id}` });
  }
  if (want("project")) {
    const where: Prisma.ResearchProjectWhereInput = { AND: [
      { OR: [{ title: ci }, { code: ci }, { summary: ci }, { field: ci }, { leader: { fullName: ci } }] },
      staff ? {} : { OR: [{ leaderId: u.id }, { members: { some: { userId: u.id } } }, { isPublic: true, status: "COMPLETED" }] },
      dr ? { startDate: dr } : {},
    ] };
    for (const p of await db.researchProject.findMany({ where, include: { leader: true }, take: 50 }))
      hits.push({ kind: "Đề tài NCKH", title: p.title, sub: `${p.code} · ${p.leader.fullName} · ${PROJECT_STATUS[p.status]}`, date: p.startDate, href: `/app/de-tai/${p.id}` });
  }
  if (want("document")) {
    const where: Prisma.IntlDocumentWhereInput = { AND: [
      { OR: [{ title: ci }, { summary: ci }, { number: ci }, { partner: { name: ci } }, { files: { some: { originalName: ci } } }] },
      { minRole: { in: visibleRoles(u.role) } },
      dr ? { issuedAt: dr } : {},
    ] };
    for (const d of await db.intlDocument.findMany({ where, include: { partner: true }, take: 50 }))
      hits.push({ kind: DOC_CATEGORY[d.category], title: d.title, sub: [d.number, d.partner?.name].filter(Boolean).join(" · "), date: d.issuedAt, href: `/app/tai-lieu/${d.id}` });
  }
  if (want("user") && staff) {
    const where: Prisma.UserWhereInput = { AND: [
      { OR: [{ fullName: ci }, { email: ci }, { phone: ci }, { profile: { specialty: ci } }, { department: { name: ci } }] },
      dr ? { createdAt: dr } : {},
    ] };
    for (const x of await db.user.findMany({ where, include: { department: true, profile: true }, take: 50 }))
      hits.push({ kind: "Người dùng", title: x.fullName, sub: [x.email, x.department?.name, x.profile?.specialty].filter(Boolean).join(" · "), date: x.createdAt, href: `/app/nguoi-dung/${x.id}` });
  }
  return hits;
}
