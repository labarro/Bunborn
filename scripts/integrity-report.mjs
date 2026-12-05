// Read-only integrity observation (04/12). Asks the public /api/integrity endpoint (cached per
// window on the worker, one windowed query over records_real_at) for 24 h, 72 h and 7 days and
// saves what it got next to the audit baseline. Never declares a window that has not passed since
// the deploy: windows still open are reported as "em andamento".
// Usage: node scripts/integrity-report.mjs [production|homologation] [deployISO]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
const env = process.argv[2] ?? 'production';
const base = env === 'production' ? 'https://bunborn.devbarros.com' : 'https://bunborn-homologation.luiisaugustoobad.workers.dev';
const deploy = process.argv[3] ? Date.parse(process.argv[3]) : null;
const baseline = existsSync('artifacts/integrity/baseline-2026-12-01.json') ? JSON.parse(readFileSync('artifacts/integrity/baseline-2026-12-01.json', 'utf8')) : null;
const out = { env, at: new Date().toISOString(), deploy: deploy ? new Date(deploy).toISOString() : null, windows: {} };
for (const hours of [24, 72, 168]) {
  const res = await fetch(`${base}/api/integrity?hours=${hours}`, { headers: { accept: 'application/json' } });
  if (!res.ok) { out.windows[hours] = { erro: res.status }; continue; }
  const data = await res.json();
  const complete = deploy ? Date.now() - deploy >= hours * 3600000 : null;
  out.windows[hours] = { ...data, janela: complete === null ? 'sem data de deploy' : complete ? 'completa desde o deploy' : 'em andamento (inclui período anterior ao deploy)' };
}
if (baseline) out.baseline = baseline;
mkdirSync('artifacts/integrity', { recursive: true });
const file = `artifacts/integrity/report-${env}-${out.at.slice(0, 16).replace(/[:T]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(out, null, 1));
for (const [h, w] of Object.entries(out.windows)) console.log(h + 'h', w.janela ?? '', w.decisoes ?? '', 'decisões', JSON.stringify(w.taxa ?? w));
console.log('salvo em', file);
