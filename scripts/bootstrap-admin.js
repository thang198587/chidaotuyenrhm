/* Tạo tài khoản quản trị đầu tiên khi CSDL chưa có người dùng nào.
   Đọc ADMIN_EMAIL và ADMIN_PASSWORD từ biến môi trường; nếu thiếu thì bỏ qua.
   Chạy tự động mỗi lần khởi động (xem Dockerfile); đã có người dùng thì không làm gì. */
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

(async () => {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const db = new PrismaClient();
  try {
    if ((await db.user.count()) > 0) return;
    if (!email || password.length < 8) {
      console.warn("[bootstrap] Chưa có người dùng. Đặt ADMIN_EMAIL và ADMIN_PASSWORD (>= 8 ký tự) để tạo tài khoản quản trị đầu tiên.");
      return;
    }
    await db.user.create({
      data: {
        email, fullName: "Quản trị hệ thống", role: "ADMIN", status: "ACTIVE",
        passwordHash: bcrypt.hashSync(password, 12), profile: { create: {} },
      },
    });
    console.log(`[bootstrap] Đã tạo tài khoản quản trị ${email}`);
  } finally {
    await db.$disconnect();
  }
})().catch((e) => { console.error("[bootstrap] Lỗi:", e.message); });
