import { headers } from "next/headers";
import { db } from "./db";

export async function audit(userId: number | null, action: string, entity: string, entityId?: string | number, detail?: string) {
  let ip: string | undefined;
  try {
    const h = await headers();
    ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined;
  } catch {}
  await db.auditLog.create({
    data: { userId, action, entity, entityId: entityId?.toString(), detail, ip },
  });
}

export async function notify(userId: number, message: string, link?: string) {
  await db.notification.create({ data: { userId, message, link } });
}
