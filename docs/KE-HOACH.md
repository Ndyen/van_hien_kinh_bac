# Kế hoạch triển khai và nghiệm thu V1.0

## Mục tiêu hoàn thiện hiện tại
- [x] Website công khai dựa trên JavaScript thuần và Cloudflare Pages.
- [x] 5 nhóm nội dung; tìm kiếm tiếng Việt có dấu và không dấu.
- [x] 4 bài dẫn nhập, có URL độc lập, meta cho bot, canonical và sitemap.
- [x] Thiết lập độc lập không sử dụng D1 của Đại Trạch ơi.
- [ ] Kiểm thử tự động trên Wrangler local, desktop và mobile.
- [ ] Cấu hình Cloudflare Pages project và xác minh URL thực tế.
- [ ] Thay sitemap/robots canonical theo domain đã xác minh.
- [ ] Thiết kế sơ đồ dữ liệu D1 và R2 riêng cho tính năng CMS.
- [ ] Nâng cấp xác thực, quản trị, đóng góp tư liệu và kiểm duyệt.
- [ ] Bổ sung tài liệu có nguồn đã được kiểm chứng, quyền ảnh và bản quyền.

## Kiểm thử nghiệm thu cần làm
1. `npm install`; `npm run check`; `npm run dev`.
2. Truy cập /, /gioi-thieu/, từng /bai-viet/<slug>/ và URL không tồn tại.
3. Xác thực trang bài viết có h1 và nội dung trong HTML trả về, không phụ thuộc JavaScript.
4. Kiểm tra dấu tiếng Việt, tìm kiếm không dấu, lọc chuyên mục trên điện thoại.
5. Đọc header CSP, kiểm tra links ngoài, và crawler đọc sitemap.
6. Chỉ deploy lên Cloudflare project mới sau khi đã xác minh tài khoản và tên project.

## Nguyên tắc bảo toàn
- Không thao tác với repository, Pages project, D1 hoặc secrets của Đại Trạch ơi.
- Không copy dữ liệu tài khoản, session hoặc tư liệu chưa có quyền sử dụng.
- Không nhập DB ID giả vào wrangler.toml.
- Nội dung dẫn nhập không thay thế nghiên cứu có nguồn.
