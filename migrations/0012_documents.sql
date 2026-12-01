-- 01/12 ("A World Beyond"): cache of legally readable documents she opens, split into sections.
-- A cache, not her history: her reading progress, notes and questions are records. Sections are read
-- one at a time by primary key (cheap reads); the meter keeps the cache bounded. Additive only.
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT,
  url TEXT NOT NULL,
  language TEXT,
  license TEXT NOT NULL,
  published TEXT,
  note TEXT,
  sections INTEGER NOT NULL,
  pending TEXT NOT NULL DEFAULT '[]',
  bytes INTEGER NOT NULL,
  fetched_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS document_sections (
  doc_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (doc_id, idx)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS document_meter (id INTEGER PRIMARY KEY CHECK (id = 1), bytes INTEGER NOT NULL);
INSERT OR IGNORE INTO document_meter VALUES (1, 0);
