# Văn hiến Kinh Bắc

Website độc lập về văn hóa, lịch sử, di sản và nghệ thuật Kinh Bắc. **Hiện ở giai đoạn phát triển, chưa xác nhận URL production.**

## Chạy cục bộ

```sh
npm install
npm run check
npm test
npm run dev
```

Cloudflare Pages Advanced Mode dùng `site/_worker.js` và thư mục xuất bản `site`. V1.0 là website công khai chỉ đọc, **không sử dụng D1 hoặc R2**, không có đăng nhập hay CMS.

## SEO và nội dung

- Đường dẫn bài viết `/bai-viet/:slug/`, trả nội dung HTML từ Worker.
- `/robots.txt` và `/sitemap.xml` trả theo origin request, tránh trỏ sang tên miền chưa xác minh.
- Bài mẫu đều là bài giới thiệu dự án, **không được xem là tài liệu lịch sử đã thẩm định**.

## An toàn tài nguyên

Không dùng tài nguyên của `Ndyen/daitrach-oi`, đặc biệt là database `daitrach-db`, Pages project `daitrach-oi`, tài khoản và secret. Giai đoạn quản trị, cộng tác và thư viện số phải được phát triển riêng.

## Bàn giao

Xem [docs/BAN-GIAO-ANTIGRAVITY.md](docs/BAN-GIAO-ANTIGRAVITY.md) để chạy thử, cấu hình Cloudflare gói Free, kiểm thử production và triển khai các giai đoạn tiếp theo.

## Hệ thống CMS V1.1 (đã viết mã, chưa cấp binding Cloudflare)
- API D1 xác thực, đăng ký thành viên, bootstrap quản trị, phân quyền, bài viết, nguồn tham khảo, địa danh, tiếp nhận tư liệu và upload R2 riêng.
- Giao diện biên tập `/quan-tri/` hoạt động sau khi cấu hình D1 riêng, migration và secret khởi tạo admin.
- Migrations `0001_initial.sql`, `0002_categories.sql`, `0003_request_limits.sql`.
- `npm test` có bài kiểm tra API tích hợp bằng SQLite `node:sqlite` (Node.js 22+); không cần bí mật Cloudflare khi chạy local.
- Không tự ý triển khai CMS production trước khi kiểm thử Wrangler và cấu hình bảo mật.
- Xem [docs/CMS-API.md](docs/CMS-API.md) và [docs/BAN-GIAO-ANTIGRAVITY.md](docs/BAN-GIAO-ANTIGRAVITY.md).

## Cộng đồng và biên tập bổ sung
- Bình luận, yêu thích bài đã xuất bản, kiểm duyệt bởi biên tập viên.
- Biên tập nguồn, gắn nguồn tham khảo vào bài; chặn xuất bản bài khảo cứu khi thiếu nguồn.
- Quản trị quyền thành viên, cập nhật giấy phép tư liệu và quyền công bố R2.
- Xem [Bảng nghiệm thu V1.1](docs/NGHIEM-THU-V11.md).
