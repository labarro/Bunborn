// Real calls to every external knowledge source and feed (01/12). Read-only, no keys, no creature
// involved. Usage: node scripts/run-ts.mjs scripts/knowledge-smoke.ts [out.json]
import { writeFileSync } from 'node:fs';
import { search, openDocument, readFeed, sourceIds, feedIds, routeQuery, type SourceId } from '../worker/knowledge';

const queries: Record<SourceId, string> = {
  wikipedia: 'arco-íris', wikipedia_en: 'rainbow', wikidata: 'Machado de Assis', wikcionario: 'saudade', wikisource: 'O Alienista',
  openlibrary: 'Dom Casmurro', gutenberg: 'Dickens', arxiv: 'light dispersion prism', crossref: 'rainbow optics', europepmc: 'sleep memory consolidation',
  doaj: 'pigment color', arte_aic: 'rain', arte_met: 'sunflowers', commons: 'rainbow', nasa_imagens: 'nebula',
};
const out: Record<string, unknown> = { at: new Date().toISOString(), sources: {}, documents: {}, feeds: {}, routing: {} };
for (const id of sourceIds) {
  const t = Date.now();
  try {
    const r = await search(id, queries[id], Date.now());
    const first = r.results[0];
    (out.sources as Record<string, unknown>)[id] = { ok: r.results.length > 0, n: r.results.length, failed: r.failed, ms: Date.now() - t, first: first && { title: first.title, url: first.url, doc: first.doc, license: first.license, excerpt: first.excerpt.slice(0, 120) } };
    if (first?.doc) {
      const t2 = Date.now();
      try {
        const d = await openDocument(first.doc);
        (out.documents as Record<string, unknown>)[id] = { ok: d.sections.length > 0, doc: first.doc, title: d.meta.title, sections: d.sections.length, chars: d.sections.reduce((a, s) => a + s.text.length, 0), license: d.meta.license, note: d.meta.note, firstSection: d.sections[0]?.title, sample: d.sections[0]?.text.slice(0, 140), ms: Date.now() - t2 };
      } catch (e) { (out.documents as Record<string, unknown>)[id] = { ok: false, doc: first.doc, error: String(e instanceof Error ? e.message : e) }; }
    }
  } catch (e) { (out.sources as Record<string, unknown>)[id] = { ok: false, error: String(e instanceof Error ? e.message : e), ms: Date.now() - t }; }
}
for (const id of feedIds) {
  try { const items = await readFeed(id, null); (out.feeds as Record<string, unknown>)[id] = { ok: items.length > 0, n: items.length, first: items[0] && { title: items[0].title, published: items[0].published, url: items[0].url } }; }
  catch (e) { (out.feeds as Record<string, unknown>)[id] = { ok: false, error: String(e instanceof Error ? e.message : e) }; }
}
for (const q of ['Como surgiram os movimentos modernistas?', 'Por que determinados pigmentos apresentam cores diferentes?', 'Como funciona uma câmera fotográfica?', 'Quais descobertas astronômicas ocorreram recentemente?', 'Como construir um instrumento musical?', 'o que significa saudade'])
  (out.routing as Record<string, unknown>)[q] = routeQuery(q);
writeFileSync(process.argv[2] ?? 'artifacts/knowledge/smoke.json', JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out.sources as Record<string, { ok: boolean; n?: number; error?: string; ms: number }>)) console.log('busca', k.padEnd(13), v.ok ? `ok ${v.n} (${v.ms} ms)` : 'FALHA ' + v.error);
for (const [k, v] of Object.entries(out.documents as Record<string, { ok: boolean; sections?: number; chars?: number; error?: string }>)) console.log('doc  ', k.padEnd(13), v.ok ? `ok ${v.sections} seções, ${v.chars} chars` : 'FALHA ' + v.error);
for (const [k, v] of Object.entries(out.feeds as Record<string, { ok: boolean; n?: number; error?: string }>)) console.log('feed ', k.padEnd(14), v.ok ? `ok ${v.n}` : 'FALHA ' + v.error);
console.log(out.routing);
