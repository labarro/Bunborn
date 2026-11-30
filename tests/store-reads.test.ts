// 30/11: read-cost fixes after D1's free daily read limit was hit. Disposable in-memory databases only.
import { afterEach, describe, expect, it } from 'vitest';
import { born } from '../shared/domain';
import { Store, entry } from '../worker/store';
import { database } from './database';

const opened: ReturnType<typeof database>[] = [];
afterEach(() => opened.splice(0).forEach((d) => d.sqlite.close()));
const full = (d: ReturnType<typeof database>, kind: string, limit: number) =>
  (d.sqlite.prepare('SELECT entity_id FROM records WHERE seq IN (SELECT MAX(seq) FROM records WHERE kind=? GROUP BY entity_id) ORDER BY seq DESC LIMIT ?').all(kind, limit) as { entity_id: string }[]).map((r) => r.entity_id);

describe('latest() reads a window and stays exact', () => {
  it('matches the full GROUP BY for logs (window) and for entities with many versions (fallback)', async () => {
    const d = database();
    opened.push(d);
    const s = born(0);
    const ins = d.sqlite.prepare('INSERT INTO records(id,entity_id,kind,category,content,data,real_at,virtual_at,importance,confidence,associations,origin) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
    let t = 0;
    const put = (kind: string, entityId: string) => { const e = entry(s, kind, 'x', {}, { entityId, realAt: ++t }); ins.run(e.id, e.entityId, e.kind, e.category, e.content, '{}', e.realAt, 0, 0.5, 1, '[]', 'motor'); };
    for (let i = 0; i < 300; i++) put('atividade', 'a' + i);
    // 5 interests with 60 versions each, interleaved: the window of the newest rows has < limit entities.
    for (let v = 0; v < 60; v++) for (let i = 0; i < 5; i++) put('interesse', 'i' + ((i + v) % 5));
    put('interesse', 'i9');
    for (let v = 0; v < 80; v++) put('interesse', 'i' + (v % 5));
    const store = new Store(d.db);
    for (const [kind, limit] of [['atividade', 24], ['atividade', 60], ['interesse', 12], ['interesse', 3], ['ausente', 5]] as const) {
      const got = (await store.latest(kind, limit)).map((r) => r.entityId);
      expect(new Set(got)).toEqual(new Set(full(d, kind, limit)));
      expect(got.length).toBe(full(d, kind, limit).length);
    }
  });
  it('the orphan check settles nothing (and touches nothing) when no reservation is open', async () => {
    const d = database();
    opened.push(d);
    const store = new Store(d.db);
    const id = await store.reserve('m', '2026-11-30', 1000, 10, 10, 100);
    await store.reconcileOrphans(1000 + 60000);
    expect((d.sqlite.prepare('SELECT actual_tokens FROM calls WHERE id=?').get(id!) as { actual_tokens: number | null }).actual_tokens).toBeNull();
    await store.reconcileOrphans(1000 + 11 * 60000);
    expect((d.sqlite.prepare('SELECT actual_tokens,status FROM calls WHERE id=?').get(id!) as { status: string }).status).toBe('orfa_conservadora');
    expect((d.sqlite.prepare("SELECT tokens FROM budgets WHERE model='m'").get() as { tokens: number }).tokens).toBe(100);
  });
});
