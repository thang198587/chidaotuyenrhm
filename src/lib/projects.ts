import type { ProjectStatus, ResearchProject, ProjectMember } from "@prisma/client";
import { atLeast, type CurrentUser } from "./auth";

/** Các bước chuyển trạng thái hợp lệ và ai được thực hiện. */
export const TRANSITIONS: { from: ProjectStatus; to: ProjectStatus; label: string; by: "STAFF" | "LEADER" }[] = [
  { from: "REGISTERED", to: "REVIEWING", label: "Đưa ra hội đồng xét duyệt", by: "STAFF" },
  { from: "REVIEWING", to: "APPROVED", label: "Phê duyệt, cho thực hiện", by: "STAFF" },
  { from: "REVIEWING", to: "REJECTED", label: "Không duyệt", by: "STAFF" },
  { from: "REJECTED", to: "REGISTERED", label: "Nộp lại hồ sơ", by: "LEADER" },
  { from: "APPROVED", to: "ACCEPTANCE", label: "Đề nghị nghiệm thu", by: "LEADER" },
  { from: "ACCEPTANCE", to: "APPROVED", label: "Yêu cầu bổ sung", by: "STAFF" },
  { from: "ACCEPTANCE", to: "COMPLETED", label: "Nghiệm thu đạt", by: "STAFF" },
];

type P = ResearchProject & { members: ProjectMember[] };
export const isLeader = (p: P, u: CurrentUser) => p.leaderId === u.id;
export const canView = (p: P, u: CurrentUser) => atLeast(u.role, "STAFF") || isLeader(p, u) || p.members.some((m) => m.userId === u.id);
export const canEditInfo = (p: P, u: CurrentUser) => atLeast(u.role, "STAFF") || (isLeader(p, u) && ["REGISTERED", "REJECTED"].includes(p.status));
export const canWork = (p: P, u: CurrentUser) => atLeast(u.role, "STAFF") || isLeader(p, u);

export function allowedTransitions(p: P, u: CurrentUser) {
  const staff = atLeast(u.role, "STAFF");
  return TRANSITIONS.filter((t) => t.from === p.status && (staff || (t.by === "LEADER" && isLeader(p, u))));
}
