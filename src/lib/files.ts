import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { db } from "./db";

const MAX_SIZE = 50 * 1024 * 1024; // 50 MB / file
const ALLOWED = /^(application\/pdf|image\/|video\/|audio\/|text\/plain|application\/(msword|vnd\.openxmlformats-officedocument\.|vnd\.ms-excel|vnd\.ms-powerpoint|zip))/;

function dir() {
  return path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
}

export type Attach = { courseId?: number; projectId?: number; documentId?: number };

/** Lưu các file upload từ form (field name "files"). Trả về danh sách id. */
export async function saveUploads(form: FormData, uploaderId: number, attach: Attach) {
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const ids: number[] = [];
  if (!files.length) return ids;
  await mkdir(dir(), { recursive: true });
  for (const f of files) {
    if (f.size > MAX_SIZE) throw new Error(`File "${f.name}" vượt quá 50 MB`);
    const mime = f.type || "application/octet-stream";
    if (!ALLOWED.test(mime)) throw new Error(`Định dạng không được phép: ${f.name}`);
    const ext = path.extname(f.name).toLowerCase().replace(/[^.a-z0-9]/g, "");
    const storedName = crypto.randomUUID() + ext;
    await writeFile(path.join(dir(), storedName), Buffer.from(await f.arrayBuffer()));
    const rec = await db.fileAsset.create({
      data: { originalName: f.name, storedName, mimeType: mime, size: f.size, uploaderId, ...attach },
    });
    ids.push(rec.id);
  }
  return ids;
}

export async function readStored(storedName: string) {
  return readFile(path.join(dir(), path.basename(storedName)));
}

export async function deleteFile(id: number) {
  const f = await db.fileAsset.delete({ where: { id } });
  await unlink(path.join(dir(), f.storedName)).catch(() => {});
}
