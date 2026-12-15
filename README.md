# Phần mềm Quản lý Thông tin – Phòng ĐT-QLNCKH&HTQT

Ứng dụng web quản lý đào tạo, nghiên cứu khoa học và hợp tác quốc tế cho Bệnh viện Răng Hàm Mặt Trung ương Hà Nội.

## Chức năng

| Module | Nội dung |
| --- | --- |
| Người dùng & phân quyền | Đăng ký (người ngoài viện, chờ duyệt), đăng nhập, khoá tạm sau 5 lần sai, 4 vai trò, **thêm mới và sửa người dùng** (họ tên, email, điện thoại, khoa/phòng, vai trò, trạng thái, học hàm, chức vụ, đặt mật khẩu), cấp/đặt lại mật khẩu, danh mục khoa/phòng |
| Hồ sơ cá nhân | Lý lịch khoa học: thông tin chung, bằng cấp, chứng chỉ (cảnh báo sắp hết hạn), quá trình công tác/đào tạo/HTQT, công trình khoa học |
| Khoá học & hội thảo | Tạo/sửa/huỷ, đăng ký và duyệt học viên, tài liệu theo quyền, lịch học, điểm danh bằng QR hoặc mã, bảng điểm danh |
| Kiểm tra trực tuyến | Ngân hàng câu hỏi trắc nghiệm, đếm giờ, tự nộp khi hết giờ, xáo đề, chấm tự động, xem đáp án |
| Giấy chứng nhận | Tự xét điều kiện (có mặt ≥ 80%, đạt bài kiểm tra), cấp số, trang in và xác thực công khai |
| Đề tài NCKH | Đăng ký → Xét duyệt → Thực hiện → Nghiệm thu → Hoàn thành, mốc tiến độ (cảnh báo quá hạn), thành viên, hồ sơ, lịch sử xử lý |
| Tài liệu HTQT | Thoả thuận, công văn, biểu mẫu, báo cáo; đối tác; phân quyền xem; xem trước PDF |
| Tìm kiếm nâng cao | Một ô tìm cho khoá học, đề tài, tài liệu, người dùng; lọc loại và thời gian; xuất Excel |
| Báo cáo & nhật ký | Thống kê theo năm, xuất Excel; nhật ký mọi thao tác (ai, lúc nào, IP); thông báo trong hệ thống |
| Trang công khai | Khoá học, đề tài đã công bố, thông tin HTQT, đối tác, biểu mẫu tải về |

Vai trò: **Quản trị hệ thống** (toàn quyền, xem nhật ký), **Cán bộ phòng** (quản lý mọi nghiệp vụ), **Giảng viên** (quản lý lớp mình phụ trách, đăng ký và chủ nhiệm đề tài), **Học viên** (đăng ký học, điểm danh, làm bài).

## Công nghệ

Next.js 15 (giao diện và máy chủ trong một ứng dụng), PostgreSQL 16, Prisma, Tailwind CSS. Mật khẩu băm bằng bcrypt, phiên đăng nhập bằng cookie ký số (HttpOnly). Tệp lưu trên ổ đĩa máy chủ (thư mục `UPLOAD_DIR`), tối đa 50 MB/tệp, kiểm tra quyền trước mỗi lần tải.

## Chạy thử trên máy (môi trường phát triển)

Yêu cầu: Node.js 20+ và PostgreSQL 14+.

```bash
cp .env.example .env          # sửa DATABASE_URL, SESSION_SECRET
npm install
npx prisma migrate deploy     # tạo bảng
npm run db:seed               # (tuỳ chọn) dữ liệu mẫu
npm run dev                   # mở http://localhost:3000
```

Tài khoản mẫu (mật khẩu chung `Matkhau@123`): `admin@rhm.vn` (quản trị), `canbo@rhm.vn` (cán bộ phòng), `gv.lan@rhm.vn` (giảng viên), `hocvien1@gmail.com` (học viên). **Không chạy seed trên máy chủ thật.**

## Đưa lên internet nhanh (Render, miễn phí để chạy thử)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/thang198587/chidaotuyenrhm)

1. Bấm nút trên, đăng nhập Render bằng tài khoản GitHub.
2. Render đọc `render.yaml` và tạo sẵn ứng dụng web + CSDL PostgreSQL. Nhập **ADMIN_EMAIL** và **ADMIN_PASSWORD** (≥ 8 ký tự) cho tài khoản quản trị đầu tiên, bấm **Apply**.
3. Chờ 5–10 phút để build. Link công khai có dạng `https://qltt-rhm.onrender.com` (xem ở trang dịch vụ `qltt-rhm`). Đăng nhập bằng email/mật khẩu vừa nhập, rồi thêm người dùng khác ở mục **Người dùng**.

Giới hạn gói miễn phí: ứng dụng ngủ sau 15 phút không ai truy cập (lần mở sau chờ khoảng 1 phút); CSDL miễn phí hết hạn sau 30 ngày (nâng lên gói trả phí để giữ dữ liệu); tệp tải lên bị mất khi ứng dụng khởi động lại. Dùng chính thức lâu dài nên chuyển sang gói trả phí hoặc máy chủ riêng như mục dưới.

## Cài đặt trên máy chủ (Docker)

1. Máy chủ Linux có Docker và Docker Compose (VD: 4 CPU, 8 GB RAM, 200 GB SSD).
2. Tạo file `.env` từ `.env.example`, đặt `DB_PASSWORD` và `SESSION_SECRET` (`openssl rand -base64 48`).
3. Đặt chứng chỉ SSL vào `deploy/certs/fullchain.pem` và `deploy/certs/privkey.pem` (Let's Encrypt hoặc chứng chỉ của bệnh viện).
4. Chạy `docker compose up -d --build`. Ứng dụng tự tạo bảng khi khởi động.
5. Tạo tài khoản quản trị đầu tiên:
   ```bash
   docker compose exec app node -e "const b=require('bcryptjs');const{PrismaClient}=require('@prisma/client');new PrismaClient().user.create({data:{email:'admin@benhvien.vn',fullName:'Quản trị',role:'ADMIN',status:'ACTIVE',passwordHash:b.hashSync('DoiMatKhauNgay1',12)}}).then(()=>process.exit())"
   ```
   Đăng nhập và đổi mật khẩu ngay.

Sao lưu: dịch vụ `backup` chạy lúc 01:00 mỗi đêm, lưu CSDL và tệp vào `./backups`, giữ 30 ngày. Nên chép thư mục này sang nơi khác (NAS/Object Storage). Khôi phục CSDL: `pg_restore -h db -U qltt -d qltt --clean db-YYYYMMDD-HHMM.dump`.

Mở rộng: chạy thêm bản sao `app` và khai báo trong `upstream` của `deploy/nginx.conf` để cân bằng tải.

## Giả định đã dùng (cần phòng xác nhận)

- Khoảng vài trăm người dùng; máy chủ đặt tại cloud trong nước hoặc phòng máy của viện (chạy được cả hai).
- Người ngoài viện tự đăng ký, cán bộ phòng duyệt; cán bộ trong viện do phòng cấp tài khoản.
- Quy trình đề tài 5 bước như trên; giảng viên trở lên được đăng ký đề tài.
- Bài kiểm tra chỉ trắc nghiệm, mỗi người làm một lần; điểm thang 10.
- Quên mật khẩu: liên hệ phòng để được cấp lại (chưa gửi email).
- Giao diện tiếng Việt; chưa có thanh toán online.

## Chưa làm (đề xuất giai đoạn sau)

- Gửi email thông báo (cần máy chủ SMTP của bệnh viện) và tự đặt lại mật khẩu qua email.
- Xác thực 2 lớp (OTP) cho tài khoản quản trị.
- Nhập dữ liệu cũ hàng loạt từ Excel.
- Câu hỏi tự luận, xem trước Word/Excel trên trình duyệt, kho file MinIO, công cụ tìm kiếm Meilisearch.
- Giao diện tiếng Anh, màu sắc/logo chính thức của bệnh viện.

## Cấu trúc mã nguồn

```
prisma/schema.prisma   Mô hình dữ liệu (≈25 bảng)
prisma/seed.ts         Dữ liệu mẫu
src/app/(public)       Trang công khai, đăng nhập, đăng ký
src/app/app            Các trang sau khi đăng nhập
src/app/actions        Xử lý nghiệp vụ (server actions)
src/app/api            Tải tệp, xuất Excel
src/lib                Phân quyền, phiên, tệp, tìm kiếm, tiện ích
deploy/                Nginx, sao lưu
```

## Bản dùng thử trên web

`index.html` ở thư mục gốc là bản mô phỏng chạy hoàn toàn trên trình duyệt (dữ liệu mẫu, không lưu). Nó được đăng qua GitHub Pages: https://thang198587.github.io/chidaotuyenrhm/
