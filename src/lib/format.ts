export const fmtDate = (d?: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "";
export const fmtDateTime = (d?: Date | string | null) =>
  d ? new Date(d).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }) : "";
export const toInputDate = (d?: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");
export const toInputDateTime = (d?: Date | null) => {
  if (!d) return "";
  const x = new Date(new Date(d).getTime() + 7 * 3600_000); // giờ Việt Nam
  return x.toISOString().slice(0, 16);
};
/** Ô nhập datetime-local được hiểu là giờ Việt Nam (UTC+7). */
export const fromInputDateTime = (s: string) => new Date(s + ":00+07:00");
export const fmtSize = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

export const COURSE_TYPE: Record<string, string> = { COURSE: "Khoá đào tạo", CONFERENCE: "Hội nghị", WORKSHOP: "Hội thảo" };
export const COURSE_STATUS: Record<string, string> = {
  DRAFT: "Nháp", OPEN: "Đang mở đăng ký", ONGOING: "Đang diễn ra", FINISHED: "Đã kết thúc", CANCELLED: "Đã huỷ",
};
export const PROJECT_LEVEL: Record<string, string> = { BASE: "Cấp cơ sở", MINISTRY: "Cấp Bộ", STATE: "Cấp Nhà nước", INTL: "Hợp tác quốc tế" };
export const PROJECT_STATUS: Record<string, string> = {
  REGISTERED: "Đăng ký", REVIEWING: "Đang xét duyệt", APPROVED: "Đang thực hiện",
  ACCEPTANCE: "Đang nghiệm thu", COMPLETED: "Đã nghiệm thu", REJECTED: "Không được duyệt",
};
export const DOC_CATEGORY: Record<string, string> = {
  AGREEMENT: "Thoả thuận hợp tác", OFFICIAL: "Công văn", FORM: "Biểu mẫu", REPORT: "Báo cáo", OTHER: "Khác",
};
export const ENROLL_STATUS: Record<string, string> = { PENDING: "Chờ duyệt", APPROVED: "Đã duyệt", REJECTED: "Từ chối" };
export const USER_STATUS: Record<string, string> = { PENDING: "Chờ duyệt", ACTIVE: "Hoạt động", LOCKED: "Đã khoá" };
