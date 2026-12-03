-- Văn hiến Kinh Bắc V1.2: hồ sơ cá nhân, ảnh đại diện, ảnh bài viết (D1) và video YouTube.
-- CHỈ ÁP DỤNG cho database độc lập `van-hien-kinh-bac-db`.

ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN hometown TEXT NOT NULL DEFAULT '';

ALTER TABLE articles ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE articles ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_images_uploader ON images(uploaded_by);
