-- Chỉ chạy sau 0001_initial.sql trong D1 mới của Văn hiến Kinh Bắc.
INSERT OR IGNORE INTO categories (id,title,description,sort_order) VALUES
 ('lich-su','Lịch sử','Khảo cứu lịch sử Kinh Bắc',10),
 ('di-san','Di sản','Di tích, kiến trúc và tín ngưỡng',20),
 ('lang-que','Làng quê','Làng Việt và ký ức cộng đồng',30),
 ('nghe-thuat','Nghệ thuật','Quan họ, tranh dân gian, nghề thủ công',40),
 ('thu-vien','Thư viện','Sách và tư liệu số',50);
