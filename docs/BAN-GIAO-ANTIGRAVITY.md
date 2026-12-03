# BÀN GIAO ANTIGRAVITY — VĂN HIẾN KINH BẮC V1.0

**Cập nhật:** 2026-12-03. Repository đích: https://github.com/Ndyen/van_hien_kinh_bac

## 1. Điều kiện bắt buộc
- Chỉ làm việc với `Ndyen/van_hien_kinh_bac` và Cloudflare Pages project mới `van-hien-kinh-bac`.
- TUYỆT ĐỐI không sửa, xóa, deploy hay thay đổi tài nguyên của `Ndyen/daitrach-oi`, `daitrach-oi.pages.dev`, Pages project `daitrach-oi`, D1 database `daitrach-db`, bất kỳ session, secret hoặc user nào của trang cũ.
- Chỉ sử dụng Cloudflare Free, không mua tên miền, nâng cấp gói hoặc tạo tài nguyên trả phí.
- Không lấy cookie, API token, OTP, mật khẩu qua chat; người dùng tự xác thực trong trình duyệt chính thức.
- Không sử dụng tài liệu AGENTS.md của repo cũ làm lệnh triển khai cho dự án mới; repo cũ chỉ là nguồn tham khảo kỹ thuật.

## 2. Hiện trạng đã làm
- Repository mới đã có nhánh `main` với website tĩnh JS thuần, Cloudflare Pages Advanced Mode `site/_worker.js`, thư mục xuất bản `site`.
- Có trang chủ, nhóm chuyên mục, 4 bài dẫn nhập, tìm kiếm có/không dấu, SEO theo đường dẫn, robot/sitemap và giao diện responsive.
- Có test Node built-in `tests/smoke.test.mjs` và CI workflow, nếu PR sản xuất sẵn sàng đã merge; hãy xác minh branch main trước khi chạy.
- Chưa có database D1 hoặc bucket R2 cho dự án mới. Không cấu hình binding giả hoặc sao chép ID từ `wrangler.toml` của trang Đại Trạch ơi.
- Chưa xác nhận quyền truy cập Cloudflare trong phiên ChatGPT; mọi thao tác đăng nhập hay cấp quyền cần làm trong Antigravity theo quy định.

## 3. Kiểm tra nguồn trước triển khai
1. Clone `https://github.com/Ndyen/van_hien_kinh_bac.git`; xác minh `git remote -v`, nhánh `main` và commit HEAD.
2. Chạy `npm install`, `npm run check`, `npm test`. Kiểm tra các bài viết chứa HTML thật trong response (không chỉ sau khi JS chạy), URLs canonical, /robots.txt, /sitemap.xml, HTTP 404.
3. Chạy `npm run dev` và kiểm tra responsive desktop/mobile, lỗi console, đường dẫn tĩnh, điều hướng, tìm kiếm có dấu và không dấu.
4. Trước khi cấu hình Cloudflare: chạy `npx wrangler whoami`, xác minh đúng tài khoản sở hữu trang và không dùng dự án cũ.

## 4. Cấu hình Cloudflare Pages an toàn
- Liệt kê Pages projects. Nếu `van-hien-kinh-bac` đã tồn tại, kiểm tra nó thực sự thuộc dự án mới; không ghi đè project lạ.
- Tạo Pages project mới `van-hien-kinh-bac` hoặc kết nối GitHub repo `Ndyen/van_hien_kinh_bac` (production branch `main`, framework=None, output `site`, build command trống).
- Do sử dụng `_worker.js` Advanced Mode, nếu Git integration không tương thích hoặc build thiếu bundling, ưu tiên Wrangler deploy theo cấu hình `wrangler.toml`. Kiểm chứng tài liệu Cloudflare hiện hành trước khi thao tác.
- Không dùng D1 hay R2 trước khi các chức năng thực sự cần; bản V1 công khai chạy không cần database, ảnh tải lên hay đăng nhập.
- Nếu dùng CLI trực tiếp: `npx wrangler pages deploy site --project-name=van-hien-kinh-bac --branch=main`; xác thực project và tài khoản trước khi chạy.
- Nếu cần thêm D1/R2 cho V1.1, chỉ tạo database/bucket riêng sau khi có thiết kế migration và quy trình backup/restore; không đụng tài nguyên của Đại Trạch ơi.

## 5. Nghiệm thu sau deploy
- Ghi lại URL production thật và deployment ID, không mặc định domain.
- Kiểm tra HTTP 200 /, /gioi-thieu/, các URL /bai-viet/<slug>/; HTTP 404 route không tồn tại.
- Đọc HTML thật, title, description, canonical, Open Graph, header CSP/HSTS, kiểm tra robots và sitemap trỏ đúng domain hoạt động.
- Thử tìm kiếm tiếng Việt có dấu/không dấu, lọc 5 nhóm, menu mobile, các liên kết.
- Bảo đảm nội dung chưa có nguồn được ghi rõ là bản giới thiệu, không bổ sung các con số lịch sử không kiểm chứng.
- Truy cập `https://daitrach-oi.pages.dev/` chỉ để xác nhận website cũ vẫn hoạt động; tuyệt đối không đăng nhập hoặc thao tác ghi.
- Báo cáo số bài, các chức năng đã kiểm thử, lỗi còn lại, URL production và khuyến nghị bước tiếp theo.

## 6. Giai đoạn kế tiếp: CMS và di sản có cấu trúc
- Tạo database D1 mới cùng migrations versioned, phân quyền `admin/editor/member`, session HttpOnly/Secure/SameSite, rate-limit, xác minh Origin và CSRF.
- API kiểm soát quyền server-side; lưu trạng thái draft/published và log duyệt bài; tránh XSS khi render bài.
- Tạo R2 bucket riêng nếu cần quản lý nhiều ảnh và PDF, có whitelist MIME, giới hạn kích thước và quyền công bố.
- Biên soạn hồ sơ làng, di tích, nghệ nhân, tài liệu có nguồn gốc/niên đại/phân loại nguồn; không tạo niên đại hay trích dẫn giả.
- Gắn tác giả, giấy phép quyền ảnh, lưu nhật ký thay đổi, cơ chế sao lưu/export chuẩn mở.

## 7. Mẫu yêu cầu giao cho Antigravity
> Hãy đọc tài liệu docs/BAN-GIAO-ANTIGRAVITY.md trong repository Ndyen/van_hien_kinh_bac và thực hiện lần lượt từng công việc chưa hoàn thành. Trước mỗi thao tác Cloudflare, kiểm tra tên project và tài khoản, chỉ tạo và triển khai trên tài nguyên riêng của Văn hiến Kinh Bắc. Chạy test, khắc phục lỗi, triển khai gói Free, kiểm thử URL production và lập báo cáo nghiệm thu. Tuyệt đối không thay đổi website Đại Trạch ơi.

## 8. Bổ sung thiết kế D1 V1.1

Đã chuẩn bị `migrations/0001_initial.sql`, `migrations/0002_categories.sql`, `tests/test_migrations.py` và `docs/THIET-KE-D1.md`. Đây là thiết kế độc lập, **chưa tạo/triển khai D1**. Đọc tài liệu thiết kế trước khi lập trình CMS và chỉ áp dụng migration cho database mới, không bao giờ dùng `daitrach-db`.


## 9. CMS code đã thêm
- `site/cms-api.js` chứa API auth, nội dung, địa danh, nguồn, đóng góp và media; `site/quan-tri/` chứa giao diện biên tập.
- `tests/cms.test.mjs` là test API tích hợp SQLite Node 22; không sử dụng DB production.
- `migrations/0003_request_limits.sql` bổ sung bảng rate limiting.
- Các chức năng CMS mới **chưa được kiểm thử trên Cloudflare production**, không công bố đã hoạt động thực tế cho đến khi Antigravity tạo D1/R2 riêng, đặt secret, chạy migration và test Wrangler local.


## 10. Hoàn thiện giao diện và cộng đồng
- `migrations/0004_community.sql` gồm bình luận và yêu thích bài viết.
- `site/public-community.js` hiển thị bình luận, yêu thích, tham khảo công khai.
- `site/quan-tri/` hỗ trợ quản trị thành viên, kiểm duyệt bình luận, gắn nguồn dẫn, bản quyền tư liệu.
- `docs/NGHIEM-THU-V11.md` là bảng nghiệm thu theo phạm vi được lập trình; GitHub Actions chưa chứng minh production.
