/* Dữ liệu mẫu để dùng thử. Chạy: npm run db:seed (chỉ dùng cho môi trường thử nghiệm). */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const db = new PrismaClient();
const day = (offset: number, h = 8) => { const d = new Date(); d.setUTCHours(h - 7, 0, 0, 0); d.setUTCDate(d.getUTCDate() + offset); return d; };

function tinyPdf(text: string) {
  const body = `BT /F1 18 Tf 72 720 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

async function file(name: string, text: string, uploaderId: number, attach: Record<string, number>) {
  const dir = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
  await mkdir(dir, { recursive: true });
  const storedName = crypto.randomUUID() + ".pdf";
  const buf = tinyPdf(text);
  await writeFile(path.join(dir, storedName), buf);
  return db.fileAsset.create({ data: { originalName: name, storedName, mimeType: "application/pdf", size: buf.length, uploaderId, ...attach } });
}

async function main() {
  if (await db.user.count()) { console.log("CSDL đã có dữ liệu, bỏ qua seed."); return; }
  const pw = await bcrypt.hash("Matkhau@123", 12);
  const deps = await Promise.all(["Phòng ĐT-QLNCKH&HTQT", "Khoa Phẫu thuật Hàm mặt", "Khoa Chỉnh nha", "Khoa Răng trẻ em", "Khoa Nha chu", "Khoa Phục hình"].map((name) => db.department.create({ data: { name } })));
  const mk = (email: string, fullName: string, role: "ADMIN" | "STAFF" | "LECTURER" | "LEARNER", dep?: number, title?: string, specialty?: string, isExternal = false) =>
    db.user.create({ data: { email, fullName, role, status: "ACTIVE", passwordHash: pw, departmentId: dep, isExternal, profile: { create: { title, specialty } } } });

  const admin = await mk("admin@rhm.vn", "Quản trị hệ thống", "ADMIN", deps[0].id);
  const staff = await mk("canbo@rhm.vn", "Nguyễn Thị Hoa", "STAFF", deps[0].id, "ThS", "Quản lý đào tạo");
  const gv1 = await mk("gv.lan@rhm.vn", "Trần Văn Lân", "LECTURER", deps[1].id, "TS.BS", "Phẫu thuật hàm mặt");
  const gv2 = await mk("gv.mai@rhm.vn", "Lê Thị Mai", "LECTURER", deps[2].id, "ThS.BS", "Chỉnh nha");
  const gv3 = await mk("gv.duc@rhm.vn", "Phạm Minh Đức", "LECTURER", deps[4].id, "BSCKII", "Nha chu");
  const hv = await Promise.all([
    mk("hocvien1@gmail.com", "Hoàng Văn An", "LEARNER", undefined, "BS", "Răng hàm mặt", true),
    mk("hocvien2@gmail.com", "Đỗ Thị Bình", "LEARNER", undefined, "BS", "Răng hàm mặt", true),
    mk("hocvien3@gmail.com", "Vũ Quang Huy", "LEARNER", deps[3].id, "BS"),
  ]);
  await db.user.create({ data: { email: "cho.duyet@gmail.com", fullName: "Ngô Thị Chờ", role: "LEARNER", status: "PENDING", isExternal: true, passwordHash: pw, profile: { create: {} } } });

  await db.qualification.createMany({ data: [
    { userId: gv1.id, degree: "Tiến sĩ", major: "Răng Hàm Mặt", school: "Đại học Y Hà Nội", year: 2015 },
    { userId: gv1.id, degree: "Bác sĩ", major: "Răng Hàm Mặt", school: "Đại học Y Hà Nội", year: 2005 },
    { userId: gv2.id, degree: "Thạc sĩ", major: "Chỉnh nha", school: "Đại học Y Dược TP.HCM", year: 2018 },
  ] });
  await db.certificate.createMany({ data: [
    { userId: gv1.id, name: "Chứng chỉ hành nghề khám chữa bệnh", issuer: "Bộ Y tế", number: "000123/BYT-CCHN", issuedAt: day(-2000), expiresAt: day(40) },
    { userId: gv2.id, name: "IELTS 7.0", issuer: "British Council", issuedAt: day(-500), expiresAt: day(230) },
  ] });
  await db.workHistory.createMany({ data: [
    { userId: gv1.id, kind: "CONG_TAC", fromYear: 2006, place: "Bệnh viện RHM TW Hà Nội", content: "Bác sĩ điều trị, Khoa Phẫu thuật Hàm mặt" },
    { userId: gv1.id, kind: "HTQT", fromYear: 2019, toYear: 2019, place: "Đại học Osaka, Nhật Bản", content: "Thực tập sinh phẫu thuật chỉnh hình xương hàm (6 tháng)" },
  ] });
  await db.publication.create({ data: { userId: gv1.id, title: "Đánh giá kết quả phẫu thuật chỉnh hình xương hàm dưới lùi", journal: "Tạp chí Y học Việt Nam", year: 2023, authors: "Trần Văn Lân, Lê Thị Mai" } });

  // Khoá học
  const c1 = await db.course.create({ data: {
    code: "DT-2026-01", title: "Cập nhật kỹ thuật cấy ghép Implant nha khoa", type: "COURSE", status: "ONGOING", isPublic: true,
    location: "Hội trường tầng 5", startDate: day(-3), endDate: day(10), capacity: 40, creditHours: 24, lecturerId: gv1.id,
    description: "Khoá đào tạo liên tục cho bác sĩ RHM.\n- Chẩn đoán, lập kế hoạch điều trị\n- Kỹ thuật phẫu thuật đặt Implant\n- Phục hình trên Implant",
  } });
  const c2 = await db.course.create({ data: {
    code: "HT-2026-02", title: "Hội thảo Chỉnh nha không mắc cài", type: "WORKSHOP", status: "OPEN", isPublic: true,
    location: "Phòng họp A", startDate: day(20), endDate: day(21), capacity: 80, creditHours: 8, lecturerId: gv2.id,
    description: "Hội thảo khoa học về khay chỉnh nha trong suốt, có báo cáo viên quốc tế.",
  } });
  await db.course.create({ data: {
    code: "HN-2026-03", title: "Hội nghị Răng Hàm Mặt toàn quốc 2026", type: "CONFERENCE", status: "FINISHED", isPublic: true,
    location: "Trung tâm Hội nghị Quốc gia", startDate: day(-60), endDate: day(-58), creditHours: 16,
  } });
  await db.course.create({ data: { code: "DT-2027-01", title: "Điều trị nha chu không phẫu thuật (dự thảo)", status: "DRAFT", startDate: day(60), endDate: day(64), lecturerId: gv3.id } });

  for (const u of hv) await db.enrollment.create({ data: { courseId: c1.id, userId: u.id, status: "APPROVED" } });
  await db.enrollment.create({ data: { courseId: c2.id, userId: hv[0].id, status: "PENDING" } });
  const s1 = await db.courseSession.create({ data: { courseId: c1.id, title: "Buổi 1: Lý thuyết", startsAt: day(-3, 8), endsAt: day(-3, 11), checkinCode: "IMPL0001" } });
  const s2 = await db.courseSession.create({ data: { courseId: c1.id, title: "Buổi 2: Thực hành", startsAt: day(0, 8), endsAt: day(0, 23), checkinCode: "IMPL0002" } });
  await db.attendance.createMany({ data: [{ sessionId: s1.id, userId: hv[0].id }, { sessionId: s1.id, userId: hv[1].id }, { sessionId: s1.id, userId: hv[2].id }, { sessionId: s2.id, userId: hv[0].id }] });
  const quiz = await db.quiz.create({ data: { courseId: c1.id, title: "Kiểm tra cuối khoá", durationMin: 15, passScore: 5, published: true } });
  const qs: [string, string[], number][] = [
    ["Thời gian lành thương tích hợp xương thông thường của Implant hàm dưới là?", ["2–4 tuần", "2–4 tháng", "6–12 tháng", "Ngay lập tức"], 1],
    ["Khoảng cách tối thiểu an toàn từ Implant tới ống răng dưới là?", ["0,5 mm", "2 mm", "5 mm", "10 mm"], 1],
    ["Phim nào thường dùng để đánh giá thể tích xương trước cấy ghép?", ["Phim cận chóp", "Phim cắn", "CBCT", "Phim sọ nghiêng"], 2],
  ];
  for (const [i, [content, options, correct]] of qs.entries()) await db.question.create({ data: { quizId: quiz.id, content, options, correct, order: i } });
  await db.submission.create({ data: { quizId: quiz.id, userId: hv[1].id, submittedAt: new Date(), score: 6.7, answers: {} } });
  await file("Chuong-trinh-khoa-Implant.pdf", "Chuong trinh khoa hoc Implant", staff.id, { courseId: c1.id });

  // Đề tài
  const mkProject = async (code: string, title: string, leaderId: number, status: "REGISTERED" | "REVIEWING" | "APPROVED" | "ACCEPTANCE" | "COMPLETED", extra: object = {}) => {
    const p = await db.researchProject.create({ data: { code, title, leaderId, status, level: "BASE", ...extra,
      history: { create: [{ toStatus: "REGISTERED", actorName: "Hệ thống", note: "Đăng ký đề tài" }, ...(status !== "REGISTERED" ? [{ fromStatus: "REGISTERED" as const, toStatus: status, actorName: staff.fullName }] : [])] } } });
    return p;
  };
  const p1 = await mkProject("NCKH-2026-001", "Đánh giá hiệu quả điều trị khe hở môi vòm miệng bằng kỹ thuật mới", gv1.id, "APPROVED",
    { field: "Phẫu thuật hàm mặt", startDate: day(-200), endDate: day(165), budget: "150000000", objectives: "Đánh giá kết quả phẫu thuật trên 60 bệnh nhân.", summary: "Nghiên cứu can thiệp lâm sàng, theo dõi 12 tháng." });
  await db.projectMember.createMany({ data: [{ projectId: p1.id, userId: gv2.id, role: "Thư ký" }, { projectId: p1.id, userId: gv3.id, role: "Thành viên" }] });
  await db.milestone.createMany({ data: [
    { projectId: p1.id, title: "Hoàn thành đề cương chi tiết", dueDate: day(-150), doneAt: day(-152) },
    { projectId: p1.id, title: "Báo cáo tiến độ giữa kỳ", dueDate: day(-5) },
    { projectId: p1.id, title: "Báo cáo tổng kết", dueDate: day(150) },
  ] });
  await file("Thuyet-minh-de-tai-001.pdf", "Thuyet minh de tai NCKH-2026-001", gv1.id, { projectId: p1.id });
  await mkProject("NCKH-2026-002", "Tỷ lệ sâu răng ở trẻ 6–12 tuổi tại Hà Nội", gv3.id, "REGISTERED", { field: "Răng trẻ em", startDate: day(30), endDate: day(395) });
  await mkProject("NCKH-2026-003", "Ứng dụng AI phân tích phim sọ nghiêng trong chỉnh nha", gv2.id, "REVIEWING", { field: "Chỉnh nha", level: "MINISTRY" });
  await mkProject("NCKH-2025-007", "Đánh giá kết quả điều trị viêm nha chu bằng laser", gv3.id, "COMPLETED",
    { field: "Nha chu", isPublic: true, startDate: day(-500), endDate: day(-30), result: "Nghiệm thu đạt loại Xuất sắc", summary: "Nghiên cứu trên 80 bệnh nhân viêm nha chu mạn tính." });

  // Hợp tác quốc tế
  const pa = await db.partner.create({ data: { name: "Đại học Osaka", country: "Nhật Bản", website: "https://www.osaka-u.ac.jp" } });
  const pb = await db.partner.create({ data: { name: "Đại học Quốc gia Seoul", country: "Hàn Quốc" } });
  const d1 = await db.intlDocument.create({ data: { title: "Biên bản ghi nhớ hợp tác đào tạo với Đại học Osaka", number: "MOU-2025-03", category: "AGREEMENT", issuedAt: day(-300), partnerId: pa.id, isPublic: true, summary: "Trao đổi bác sĩ nội trú, hợp tác nghiên cứu phẫu thuật chỉnh hình xương hàm giai đoạn 2025–2030." } });
  await file("MOU-Osaka-2025.pdf", "MOU Osaka 2025", staff.id, { documentId: d1.id });
  await db.intlDocument.create({ data: { title: "Công văn cử đoàn công tác Hàn Quốc", number: "125/BV-ĐT", category: "OFFICIAL", issuedAt: day(-40), partnerId: pb.id, minRole: "STAFF" } });
  const f1 = await db.intlDocument.create({ data: { title: "Mẫu đơn đăng ký đề tài NCKH cấp cơ sở", category: "FORM", isPublic: true } });
  await file("Mau-dang-ky-de-tai.pdf", "Mau don dang ky de tai", staff.id, { documentId: f1.id });
  const f2 = await db.intlDocument.create({ data: { title: "Mẫu báo cáo kết quả đoàn ra", category: "FORM", isPublic: true } });
  await file("Mau-bao-cao-doan-ra.pdf", "Mau bao cao doan ra", staff.id, { documentId: f2.id });

  await db.notification.create({ data: { userId: staff.id, message: "Tài khoản mới chờ duyệt: Ngô Thị Chờ", link: "/app/nguoi-dung?status=PENDING" } });
  console.log("Đã tạo dữ liệu mẫu. Mật khẩu chung: Matkhau@123", { admin: admin.email, staff: staff.email });
}

main().finally(() => db.$disconnect());
