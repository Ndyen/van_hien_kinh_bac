-- Văn hiến Kinh Bắc: schema riêng cho D1. KHÔNG CHẠY trên daitrach-db.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member','editor','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('region','district','village','heritage','other')),
  parent_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  traditional_name TEXT NOT NULL DEFAULT '',
  modern_name TEXT NOT NULL DEFAULT '',
  location_note TEXT NOT NULL DEFAULT '',
  latitude REAL,
  longitude REAL,
  editorial_status TEXT NOT NULL DEFAULT 'draft' CHECK (editorial_status IN ('draft','review','published','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180)
);
CREATE INDEX IF NOT EXISTS idx_places_parent ON places(parent_id);
CREATE INDEX IF NOT EXISTS idx_places_kind_status ON places(kind,editorial_status);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_credit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','archived')),
  content_type TEXT NOT NULL DEFAULT 'research' CHECK (content_type IN ('research','oral_history','legend','news','editorial')),
  source_status TEXT NOT NULL DEFAULT 'unverified' CHECK (source_status IN ('unverified','partly_verified','verified')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_at TEXT,
  CHECK(length(title) BETWEEN 1 AND 250),
  CHECK(length(slug) BETWEEN 1 AND 120)
);
CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status,published_at);
CREATE INDEX IF NOT EXISTS idx_articles_category_status ON articles(category_id,status);
CREATE INDEX IF NOT EXISTS idx_articles_place_status ON articles(place_id,status);

CREATE TABLE IF NOT EXISTS references_catalog (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  creator TEXT NOT NULL DEFAULT '',
  publication_year INTEGER,
  publisher TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  archive_ref TEXT NOT NULL DEFAULT '',
  source_kind TEXT NOT NULL CHECK (source_kind IN ('primary','secondary','oral','visual','other')),
  verification_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS article_references (
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  reference_id TEXT NOT NULL REFERENCES references_catalog(id) ON DELETE RESTRICT,
  citation_note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (article_id,reference_id)
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK (bytes >= 0),
  original_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  creator_credit TEXT NOT NULL DEFAULT '',
  owner_credit TEXT NOT NULL DEFAULT '',
  license_name TEXT NOT NULL DEFAULT '',
  rights_note TEXT NOT NULL DEFAULT '',
  source_reference_id TEXT REFERENCES references_catalog(id) ON DELETE SET NULL,
  uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'private' CHECK (status IN ('private','review','public','removed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_media_status ON media(status);

CREATE TABLE IF NOT EXISTS article_media (
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media(id) ON DELETE RESTRICT,
  role TEXT NOT NULL DEFAULT 'inline' CHECK (role IN ('cover','inline','attachment')),
  display_order INTEGER NOT NULL DEFAULT 0,
  caption TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (article_id,media_id)
);

CREATE TABLE IF NOT EXISTS revisions (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  editor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  snapshot_json TEXT NOT NULL,
  change_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(article_id,version)
);
CREATE INDEX IF NOT EXISTS idx_revisions_article ON revisions(article_id,version DESC);

CREATE TABLE IF NOT EXISTS contributions (
  id TEXT PRIMARY KEY,
  submitter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  submission_json TEXT NOT NULL,
  contact_consent INTEGER NOT NULL DEFAULT 0 CHECK (contact_consent IN (0,1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_review','accepted','rejected')),
  reviewer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_contributions_status ON contributions(status,created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type,entity_id,created_at);
