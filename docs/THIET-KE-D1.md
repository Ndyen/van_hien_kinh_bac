# Thiết kế dữ liệu V1.1: cơ sở dữ liệu D1 độc lập

## Mục tiêu và ranh giới

Migrations trong `migrations/` **chỉ dành cho cơ sở dữ liệu mới** `van-hien-kinh-bac-db` (tên đề xuất), không được chạy trên `daitrach-db`. Chưa có database nào được tạo. V1.0 website công khai không cần binding DB, nên các migration chưa được tích hợp vào runtime.

### Nhóm bảng

| Nhóm | Bảng | Quy tắc |
| --- | --- | --- |
| Tài khoản | users, sessions | Token phiên chỉ lưu dưới dạng băm; mật khẩu có salt |
| Nội dung | categories, articles, revisions | Trạng thái draft/review/published/archived, lịch sử phiên bản |
| Không gian di sản | places | Phân loại địa danh, quan hệ cha-con và ghi chú địa danh theo thời kỳ |
| Nguồn dẫn | references_catalog, article_references | Tách tài liệu gốc, tài liệu thứ cấp, truyền khẩu và hình ảnh |
| Tư liệu | media, article_media | Chỉ lưu R2 key và thông tin quyền sở hữu, không đưa ảnh Base64 vào D1 |
| Cộng đồng | contributions | Dữ liệu gửi lên phải được kiểm duyệt trước khi xuất bản |
| Theo dõi | audit_logs | Nhật ký hoạt động phục vụ rà soát thay đổi |

### Nguyên tắc phân biệt tư liệu

- `source_kind` thể hiện loại nguồn, không mặc định giá trị xác thực.
- `source_status` là trạng thái biên tập, không tự động suy diễn từ số lượng nguồn.
- `content_type` phân biệt bài khảo cứu, ký ức truyền khẩu, truyền tích, tin tức và bài giới thiệu.
- `license_name` và `rights_note` phải được xử lý trước khi chuyển media thành public.
- Không tạo bảng/ghi dữ liệu lịch sử mẫu khi chưa kiểm chứng.

## Kiểm thử hiện có

`python -m unittest discover -s tests -p 'test_migrations.py' -v`

Lệnh này kiểm tra migration trên SQLite in-memory, cấu trúc bảng, foreign keys, check constraints, category seed idempotent, và không tạo tài khoản hay bài đăng mặc định. Đây là **kiểm thử tương thích sơ bộ**, không thay thế `wrangler d1 migrations apply ... --local`.

## Quy trình dành cho Antigravity trước khi bật CMS

1. Đăng nhập Cloudflare theo phiên riêng của thầy; kiểm tra đúng Cloudflare account và kiểm tra xem database `van-hien-kinh-bac-db` đã tồn tại chưa.
2. Tạo D1 **riêng**, không tái sử dụng database ID của Đại Trạch ơi.
3. Thử migration ở môi trường local bằng Wrangler trước, kiểm tra ràng buộc và trạng thái dữ liệu sau khi chạy.
4. Đối chiếu thứ tự migrations; chỉ chạy trên remote sau khi backup và xác nhận tên, ID database đúng dự án.
5. Bổ sung binding DB vào `wrangler.toml` bằng **database_id thực** được Cloudflare cấp.
6. Thiết kế xác thực và phân quyền API server-side, giới hạn tần suất, kiểm tra Origin/CSRF, audit và kiểm thử quyền trước khi bật tính năng người dùng.
7. Tạo R2 bucket riêng khi đã có luồng upload kiểm soát MIME, kích thước, tác quyền và kiểm duyệt.

## Lưu ý bảo mật

Schema không tự bảo vệ ứng dụng. Mọi thao tác ghi phải qua backend có xác thực và kiểm tra vai trò người dùng. Không công khai session token, salt/hash, thông tin người gửi tư liệu hoặc media chưa duyệt. Tuyệt đối không chuyển dữ liệu thành viên Đại Trạch ơi sang.
