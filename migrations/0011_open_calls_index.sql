-- 30/11: the orphan-reservation check scanned the whole `calls` table (and, per budget row, every call
-- of that model) before each decision: ~10k rows read per call, growing every day, until the account
-- hit D1's free daily read limit and the site went down. Calls still open (actual_tokens NULL) are
-- almost always zero, so a partial index over them makes the check an index probe. Additive only.
CREATE INDEX IF NOT EXISTS calls_open ON calls(model, day, at) WHERE actual_tokens IS NULL;
