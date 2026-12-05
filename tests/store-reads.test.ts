// 30/11: read-cost fixes after D1's free daily read limit was hit. Disposable in-memory databases only.
import { afterEach, describe, expect, it } from 'vitest';
import { born } from '../shared/domain';
import { Store, entry } from '../worker/store';
import { database } from './database';

const opened: ReturnType<typeof database>[] = [];
afterEach(() => opened.splice(0).forEach((d) => d.sqlite.close()));
const full = (d: ReturnType<typeof database>, kind: string, limit: number) =>
  (d.sqlite.prepare('SELECT entity_id FROM records WHERE seq IN (SELECT MAX(seq) FROM records WHERE kind=? GROUP BY entity_id) ORDER BY seq DESC LIMIT ?').all(kind, limit) as { entity_id: string }[]).map((r) => r.entity_id);

describe('system outage freezes her time (01/12, user decision)', () => {
  it('a 5 h outage leaves body, activity and virtual time as they were, and is recorded', async () => {
    const { tick } = await import('../worker/engine');
    const d = database();
    opened.push(d);
    const env = { DB: d.db, ENVIRONMENT_ID: 'tool-tests', MIN_DECISION_MINUTES: '0', FREE_TIER_CONFIRMED: 'true', AI_PROVIDERS: 'gemini', ENVIRONMENT: 'test' } as never;
    const store = new Store(d.db);
    const t0 = Date.now();
    const s = born(t0);
    s.decisions = 30; s.activity.until = 0; s.nextDecisionAt = t0 + 10 * 3600000;
    s.needs = { ...s.needs, fome: 10, sede: 10, sono: 20 };
    const token = await store.acquire(t0);
    await store.commit(token!, s, [entry(s, 'nascimento', 'Nascimento DESCARTÁVEL de teste.', {}, { importance: 1 })], [], true);
    await store.release(token!);
    await tick(env, t0 + 5 * 3600000);
    const after = (await store.state())!;
    expect(after.virtualMinutes - s.virtualMinutes).toBeCloseTo(s.multiplier, 5); // one normal minute
    expect(after.needs.fome).toBeLessThan(15);
    expect(after.needs.sede).toBeLessThan(15);
    const note = (await store.records('interrupcao')).at(-1)!;
    expect(note.data).toMatchObject({ frozen: true });
    expect(Number(note.data.realMinutes)).toBeCloseTo(299, 0);
    // That tick had no cognition (no key in tests) and she was idle: from now on her time waits too
    // (04/12, cognitive unavailability), and nothing is invented while it waits.
    expect(after.cognitiveHold).toBeTruthy();
    await tick(env, t0 + 5 * 3600000 + 180000);
    expect((await store.state())!.virtualMinutes - after.virtualMinutes).toBeCloseTo(0, 5);
  });
});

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
