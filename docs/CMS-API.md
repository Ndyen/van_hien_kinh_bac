# Cloudflare CMS API V1.1

**Không chạy migration hoặc binding trên database \`daitrach-db\`.** Database của dự án mới phải tên riêng, ID riêng.

## Bindings

- \`DB\`: Cloudflare D1 mới, khởi tạo từ migrations/0001, 0002, 0003.
- \`MEDIA\`: bucket R2 mới, chỉ cần nếu triển khai tải tư liệu.
- \`ADMIN_BOOTSTRAP_TOKEN\`: secret chuỗi ngẫu nhiên dài, dùng đúng một lần để khởi tạo admin. Không đưa vào Git hoặc báo cáo.

## API đã viết

Các phần mở rộng: quản trị quyền thành viên, gắn tài liệu tham khảo vào bài viết, bình luận, yêu thích, kiểm duyệt, khai báo quyền sử dụng media và xuất bản.

- \`GET /api/health\`, \`/api/categories\`, \`/api/places\`, \`/api/articles\`, \`/api/articles/:slug\`.
- \`GET /api/session\`, \`POST /api/auth/register\`, \`/api/auth/login\`, \`/api/auth/logout\`.
- \`POST /api/auth/bootstrap\` với secret header \`X-Bootstrap-Token\`, chỉ khi chưa có admin.
- \`GET/POST /api/editor/articles\`, \`PATCH /api/editor/articles/:uuid\`, \`POST .../:uuid/review|publish|archive\`.
- \`POST /api/contributions\`, \`GET /api/editor/contributions\`, \`PATCH /api/editor/contributions/:uuid\`.
- \`POST /api/editor/references\`, \`POST /api/editor/places\`, \`POST /api/editor/places/:uuid/publish\`.
- \`PUT /api/editor/media\`, \`GET /api/media/:uuid\`, \`POST /api/editor/media/:uuid/publish\`.

## An toàn

- Same-origin required on all mutations, session Cookie HttpOnly/SameSite Strict/Secure for HTTPS.
- PBKDF2-SHA256 100k iterations (giới hạn tối đa của Cloudflare Workers Web Crypto); SHA-256 of random session token stored in D1.
- Server-side roles, 12+ ký tự member, 16+ ký tự bootstrap admin; rate limits per IP hash for login/registration/submission.
- Content defaults to draft; role editor không được publish. Bài research không được xuất bản nếu nguồn ở trạng thái unverified.
- Uploaded media starts private; PDF / JPEG / PNG / WebP magic bytes validated; R2 object accessible only through checked API.
- Published media requires rights metadata, UI quản trị có form khai báo giấy phép và căn cứ quyền sử dụng; vẫn cần kiểm tra hồ sơ giấy tờ thực tế trước khi công bố.
- Roles admin/editor cấp bằng thao tác D1 được kiểm soát trong giai đoạn này; tuyệt đối không mở API tự nâng vai trò.

## Cần triển khai/kiểm thử trước production

1. Kiểm tra \`npm run check && npm test\`, thử \`wrangler pages dev site --d1 DB\` với local database và migration.
2. Khởi tạo D1 mới, áp migrations có backup, bổ sung database_id thật vào wrangler.toml.
3. Đặt ADMIN_BOOTSTRAP_TOKEN qua Cloudflare Secret, chỉ nhập ở dashboard/CLI riêng. Sử dụng bootstrap một lần rồi gỡ secret.
4. Xây dựng/kiểm thử UI quản trị CMS và hoàn thiện quản lý giấy phép ảnh.
5. Rà soát threat model, rate limit distributed, input sanitization, max request bytes và logic permissions.
6. Không quảng bá CMS đã sẵn sàng trước khi thực hiện các bước trên.
