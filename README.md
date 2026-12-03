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
