import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser, atLeast, ROLE_LABEL } from "@/lib/auth";
import { canManageCourse, courseProgress } from "@/lib/courses";
import { globalSearch } from "@/lib/search";
import { audit } from "@/lib/audit";
import { COURSE_STATUS, COURSE_TYPE, DOC_CATEGORY, ENROLL_STATUS, PROJECT_LEVEL, PROJECT_STATUS, USER_STATUS, fmtDate } from "@/lib/format";

type Row = (string | number | null | undefined)[];

function sheet(wb: ExcelJS.Workbook, name: string, header: string[], rows: Row[]) {
  const ws = wb.addWorksheet(name);
  ws.addRow(header).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD6EAF5" } };
  rows.forEach((r) => ws.addRow(r));
  ws.columns.forEach((c, i) => { c.width = Math.min(60, Math.max(10, header[i].length + 4, ...rows.map((r) => String(r[i] ?? "").length + 2))); });
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return new NextResponse("Vui lòng đăng nhập", { status: 401 });
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type");
  const staff = atLeast(u.role, "STAFF");
  const wb = new ExcelJS.Workbook();
  wb.creator = "QLTT ĐT-QLNCKH&HTQT";
  let filename = "du-lieu";

  if (type === "users" && staff) {
    const users = await db.user.findMany({ include: { department: true, profile: true }, orderBy: { fullName: "asc" } });
    sheet(wb, "Người dùng", ["Họ tên", "Email", "Điện thoại", "Vai trò", "Khoa/Phòng", "Học hàm/học vị", "Chuyên ngành", "Trạng thái", "Ngày tạo"],
      users.map((x) => [x.fullName, x.email, x.phone, ROLE_LABEL[x.role], x.department?.name, x.profile?.title, x.profile?.specialty, USER_STATUS[x.status], fmtDate(x.createdAt)]));
    filename = "nguoi-dung";
  } else if (type === "courses" && staff) {
    const cs = await db.course.findMany({ include: { lecturer: true, _count: { select: { enrollments: { where: { status: "APPROVED" } }, certificates: true } } }, orderBy: { startDate: "desc" } });
    sheet(wb, "Khoá học", ["Mã", "Tên", "Loại", "Bắt đầu", "Kết thúc", "Địa điểm", "Giảng viên", "Số tiết", "Học viên", "GCN đã cấp", "Trạng thái"],
      cs.map((c) => [c.code, c.title, COURSE_TYPE[c.type], fmtDate(c.startDate), fmtDate(c.endDate), c.location, c.lecturer?.fullName, c.creditHours, c._count.enrollments, c._count.certificates, COURSE_STATUS[c.status]]));
    filename = "khoa-hoc";
  } else if (type === "course") {
    const c = await db.course.findUnique({ where: { id: Number(sp.get("id")) } });
    if (!c || !canManageCourse(c, u)) return new NextResponse("Không có quyền", { status: 403 });
    const rows = await courseProgress(c.id);
    const quizNames = rows[0]?.scores.map((s) => s.quiz.title) ?? [];
    sheet(wb, "Học viên", ["STT", "Họ tên", "Email", "Đăng ký", "Số buổi có mặt", ...quizNames, "Đủ điều kiện", "Số GCN"],
      rows.map((r, i) => [i + 1, r.enrollment.user.fullName, r.enrollment.user.email, ENROLL_STATUS[r.enrollment.status], `${r.attended}/${r.totalSessions}`, ...r.scores.map((s) => s.sub?.score ?? ""), r.eligible ? "Có" : "Không", r.cert?.number]));
    filename = `khoa-hoc-${c.code}`;
  } else if (type === "projects" && staff) {
    const ps = await db.researchProject.findMany({ include: { leader: true, members: { include: { user: true } } }, orderBy: { code: "asc" } });
    sheet(wb, "Đề tài", ["Mã", "Tên đề tài", "Cấp", "Lĩnh vực", "Chủ nhiệm", "Thành viên", "Bắt đầu", "Kết thúc", "Kinh phí (đ)", "Trạng thái", "Kết quả"],
      ps.map((p) => [p.code, p.title, PROJECT_LEVEL[p.level], p.field, p.leader.fullName, p.members.map((m) => m.user.fullName).join(", "), fmtDate(p.startDate), fmtDate(p.endDate), p.budget ? Number(p.budget) : null, PROJECT_STATUS[p.status], p.result]));
    filename = "de-tai-nckh";
  } else if (type === "documents" && staff) {
    const ds = await db.intlDocument.findMany({ include: { partner: true, _count: { select: { files: true } } }, orderBy: { issuedAt: "desc" } });
    sheet(wb, "Tài liệu HTQT", ["Tiêu đề", "Loại", "Số hiệu", "Ngày", "Đối tác", "Quốc gia", "Số tệp", "Công khai"],
      ds.map((d) => [d.title, DOC_CATEGORY[d.category], d.number, fmtDate(d.issuedAt), d.partner?.name, d.partner?.country, d._count.files, d.isPublic ? "Có" : ""]));
    filename = "tai-lieu-htqt";
  } else if (type === "search") {
    const hits = await globalSearch(u, { q: sp.get("q") ?? "", type: sp.get("kind") ?? undefined, from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined });
    sheet(wb, "Kết quả tìm kiếm", ["Loại", "Tiêu đề", "Chi tiết", "Ngày"], hits.map((h) => [h.kind, h.title, h.sub, fmtDate(h.date)]));
    filename = "ket-qua-tim-kiem";
  } else if (type === "report" && staff) {
    const year = Number(sp.get("year") || new Date().getFullYear());
    const from = new Date(`${year}-01-01`), to = new Date(`${year + 1}-01-01`);
    const cs = await db.course.findMany({ where: { startDate: { gte: from, lt: to } }, include: { _count: { select: { enrollments: { where: { status: "APPROVED" } }, certificates: true } } } });
    sheet(wb, `Đào tạo ${year}`, ["Mã", "Tên", "Loại", "Bắt đầu", "Học viên", "GCN", "Số tiết"], cs.map((c) => [c.code, c.title, COURSE_TYPE[c.type], fmtDate(c.startDate), c._count.enrollments, c._count.certificates, c.creditHours]));
    const ps = await db.researchProject.findMany({ where: { OR: [{ startDate: { gte: from, lt: to } }, { endDate: { gte: from, lt: to } }] }, include: { leader: true } });
    sheet(wb, `NCKH ${year}`, ["Mã", "Tên", "Cấp", "Chủ nhiệm", "Trạng thái", "Kết quả"], ps.map((p) => [p.code, p.title, PROJECT_LEVEL[p.level], p.leader.fullName, PROJECT_STATUS[p.status], p.result]));
    filename = `bao-cao-${year}`;
  } else {
    return new NextResponse("Không có quyền hoặc loại dữ liệu không hợp lệ", { status: 403 });
  }

  await audit(u.id, "EXPORT", type!, sp.get("id") ?? undefined);
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
