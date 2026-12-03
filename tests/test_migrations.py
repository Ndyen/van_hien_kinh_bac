"""Kiểm thử offline SQLite các migration D1, không kết nối tài khoản Cloudflare."""
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def create_db():
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript((ROOT / "migrations/0001_initial.sql").read_text(encoding="utf-8"))
    db.executescript((ROOT / "migrations/0002_categories.sql").read_text(encoding="utf-8"))
    db.executescript((ROOT / "migrations/0003_request_limits.sql").read_text(encoding="utf-8"))
    db.executescript((ROOT / "migrations/0004_community.sql").read_text(encoding="utf-8"))
    db.executescript((ROOT / "migrations/0005_profile_media_social.sql").read_text(encoding="utf-8"))
    return db

class MigrationsTest(unittest.TestCase):
    def test_tables_exist(self):
        with create_db() as db:
            names = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            required = {"users", "sessions", "categories", "places", "articles", "references_catalog",
                        "article_references", "media", "article_media", "revisions", "contributions", "audit_logs", "request_limits", "article_comments", "article_likes", "images"}
            self.assertTrue(required.issubset(names))

    def test_seed_categories_idempotent(self):
        with create_db() as db:
            db.executescript((ROOT / "migrations/0002_categories.sql").read_text(encoding="utf-8"))
            self.assertEqual(db.execute("SELECT count(*) FROM categories").fetchone()[0], 5)

    def test_foreign_keys_prevent_orphans(self):
        with create_db() as db:
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("""INSERT INTO articles (id, slug, title, body, category_id)
                           VALUES ('a','article','Article','Body','missing')""")

    def test_status_enforced(self):
        with create_db() as db:
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("""INSERT INTO articles (id, slug, title, body, category_id, status)
                           VALUES ('a','article','Article','Body','lich-su','published_without_review')""")

    def test_source_types_and_rights_separate(self):
        with create_db() as db:
            db.execute("""INSERT INTO references_catalog (id,title,source_kind)
                          VALUES ('src','Tư liệu địa phương','oral')""")
            db.execute("""INSERT INTO media (id,r2_key,mime_type,bytes,status,source_reference_id)
                          VALUES ('m','test/photo.jpg','image/jpeg',1024,'private','src')""")
            row = db.execute("SELECT status,source_reference_id FROM media WHERE id='m'").fetchone()
            self.assertEqual(row, ("private", "src"))

    def test_no_user_or_content_seeded(self):
        with create_db() as db:
            for table in ["users", "articles", "media", "sessions"]:
                self.assertEqual(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0], 0)

if __name__ == "__main__":
    unittest.main()
