import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser, atLeast } from "@/lib/auth";
import { readStored } from "@/lib/files";

const INLINE = /^(application\/pdf|image\/|video\/|audio\/|text\/plain)/;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const f = await db.fileAsset.findUnique({
    where: { id },
    include: { document: true, course: { include: { enrollments: true } }, project: { include: { members: true } }, certificates: true },
  });
  if (!f) return new NextResponse("Không tìm thấy", { status: 404 });
  const u = await currentUser();

  let allowed = false;
  if (f.document?.isPublic) allowed = true;
  else if (u) {
    const staff = atLeast(u.role, "STAFF");
    if (staff || f.uploaderId === u.id) allowed = true;
    else if (f.document) allowed = atLeast(u.role, f.document.minRole);
    else if (f.course) allowed = f.course.lecturerId === u.id || f.course.enrollments.some((e) => e.userId === u.id && e.status === "APPROVED");
    else if (f.project) allowed = f.project.leaderId === u.id || f.project.members.some((m) => m.userId === u.id);
    else if (f.certificates.length) allowed = f.certificates.some((c) => c.userId === u.id);
  }
  if (!allowed) return new NextResponse(u ? "Không có quyền" : "Vui lòng đăng nhập", { status: u ? 403 : 401 });

  const data = await readStored(f.storedName);
  const view = new URL(req.url).searchParams.has("view") && INLINE.test(f.mimeType);
  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `${view ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.originalName)}`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
