# Nghiệm thu chức năng và bàn giao triển khai — V1.1

## 1. Những phần đã lập trình

**Website công khai**
- Trang chủ responsive, 5 chuyên mục và bài giới thiệu mẫu;
- Đường dẫn riêng cho bài viết, HTML trên máy chủ, title/description/canonical/OG;
- Sitemap, robots và HTTP security headers;
- Danh sách bài xuất bản trong D1 hiện trên trang chủ khi DB được cấu hình;
- Đọc bài viết D1 qua URL riêng, thảo luận và yêu thích sau đăng nhập.

**Hệ thống quản trị**
- Trang \`/quan-tri/\` dùng CSS và JavaScript thuần;
- Khởi tạo quản trị lần đầu bằng secret đã cấp (chỉ một lần, yêu cầu mật khẩu mạnh);
- Đăng ký thành viên, đăng nhập/đăng xuất, session HttpOnly;
- Phân quyền member/editor/admin, quản trị thành viên và thu hồi session khi khóa/chuyển quyền;
- Tạo, sửa, duyệt, xuất bản/lưu trữ bài viết và lưu lịch sử sửa;
- Hồ sơ địa danh, tài liệu tham khảo, gắn nguồn vào bài viết;
- Tiếp nhận và kiểm duyệt tư liệu, bình luận; yêu thích bài viết;
- Tải ảnh/PDF lên R2 riêng theo chế độ private, quản lý giấy phép, chỉ admin được công khai tư liệu.

**Dữ liệu**
- \`migrations/0001_initial.sql\`: 12 bảng CMS và metadata văn hóa;
- \`0002_categories.sql\`: 5 danh mục;
- \`0003_request_limits.sql\`: rate limiting;
- \`0004_community.sql\`: bình luận và yêu thích.

## 2. Chất lượng và kiểm thử

Github Actions chạy Node.js 22 và SQLite test, cùng Python \`unittest\`.
Bộ test kiểm tra cấu trúc migrations, xác thực, ràng buộc nguồn khi xuất bản, quản trị quyền, bình luận, media private và các đường dẫn web.
**Kết quả green trên Github không tương đương nghiệm thu trên Cloudflare.**

## 3. Những việc còn phụ thuộc Antigravity / Cloudflare

1. Kiểm tra đúng tài khoản Cloudflare, kiểm tra có project \`van-hien-kinh-bac\` hay chưa;
2. Tạo Pages project độc lập trên gói Free, output \`site\`, nhánh \`main\`;
3. Tạo D1 riêng, chạy migrations theo thứ tự bằng \`wrangler d1 migrations apply\` hoặc lệnh \`d1 execute\` cẩn trọng sau backup; lưu ID thật vào \`wrangler.toml\`;
4. Tạo bucket R2 riêng nếu cần tính năng upload, xem giới hạn Free và cấu hình binding \`MEDIA\`;
5. Đặt secret \`ADMIN_BOOTSTRAP_TOKEN\` trực tiếp trong dashboard, khởi tạo tài khoản admin mạnh từ UI \`/quan-tri/\`, sau đó gỡ secret;
6. Kiểm thử đường dẫn, dữ liệu D1, đăng nhập, phân quyền, đăng/sửa/xuất bản bài, bình luận, tư liệu, trình duyệt mobile;
7. Kiểm tra URL HTTPS thật, sitemap, canonical, Google indexing, robots, CSP và lịch sử deploy;
8. Tạo backup và phương án phục hồi D1/R2 khi có dữ liệu thực.

## 4. Ràng buộc tuyệt đối

- Không xóa hoặc sửa bất kỳ tài nguyên nào của **daitrach-oi**;
- Không tái sử dụng D1 ID \`62abe22e-7faf-4b7e-b548-24e8348e75be\`;
- Không dùng chung tài khoản, secrets, session, bài đăng hoặc dữ liệu cá nhân;
- Không nâng cấp gói Cloudflare, mua tên miền hoặc phát sinh chi phí;
- Không nhập API token/OTP/mật khẩu vào chat hoặc commit.

## 5. Chức năng chưa nằm trong phạm vi nghiệm thu V1.1

Trợ lý AI nghiên cứu văn hóa, bản đồ tương tác, thư viện full-text, mobile app, đồng bộ danh bạ, đa ngôn ngữ, phân quyền biên tập theo từng địa bàn, pipeline OCR/bản quyền và ứng dụng kết nối cơ sở tư liệu quốc gia. Đây là **giai đoạn sau**, không được báo cáo đã hoàn thành.

## 6. Quy trình kiểm thử

\`\`\`sh
npm install
npm run check
npm test
python -m unittest discover -s tests -p 'test_migrations.py' -v
npm run dev
\`\`\`

Chạy tests xong phải kiểm tra thủ công \`/\`, \`/gioi-thieu/\`, \`/bai-viet/ve-mien-kinh-bac/\`, \`/quan-tri/\`, \`/robots.txt\`, \`/sitemap.xml\`. Mọi kiểm thử database và Cloudflare phải sử dụng tài nguyên **riêng**.
