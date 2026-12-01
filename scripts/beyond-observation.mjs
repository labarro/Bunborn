// Read-only observation of "A World Beyond" in production (01/12). No goals: it reports what happened.
// Cheap for D1: aggregate queries over the records_real_at index for the window only.
// Usage: node scripts/beyond-observation.mjs <hours=24> [since=ISO of the deploy]
// Output: artifacts/beyond/observation-<hours>h.json. Never declares periods that have not passed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const hours = Number(process.argv[2] ?? 24);
const since = process.argv[3] ? Date.parse(process.argv[3]) : Date.now() - hours * 3600000;
const until = since + hours * 3600000;
if (until > Date.now()) { console.log(`A janela de ${hours} h ainda não terminou (termina em ${new Date(until).toISOString()}).`); process.exit(0); }
const sql = (q) => JSON.parse(execFileSync(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'bunborn-production', '--remote', '--json', '--config', 'wrangler.production.jsonc', '--command', q], { encoding: 'utf8', maxBuffer: 20e6, windowsHide: true }))[0].results;
const w = `real_at >= ${since} AND real_at < ${until}`;
const kinds = sql(`SELECT kind, COUNT(*) AS n FROM records WHERE ${w} GROUP BY kind ORDER BY n DESC`);
const sources = sql(`SELECT json_extract(data,'$.source') AS fonte, COUNT(*) AS n FROM records WHERE ${w} AND kind='pesquisa' GROUP BY 1 ORDER BY n DESC`);
const actions = sql(`SELECT value AS acao, COUNT(*) AS n FROM records, json_each(json_extract(records.data,'$.proposed')) WHERE ${w} AND kind='intencao' GROUP BY 1 ORDER BY n DESC`);
const refusals = sql(`SELECT json_extract(data,'$.code') AS codigo, COUNT(*) AS n FROM records WHERE ${w} AND kind='erro_ferramenta' GROUP BY 1 ORDER BY n DESC LIMIT 20`);
const trips = sql(`SELECT content FROM records WHERE ${w} AND kind IN ('viagem','descoberta','invencao','teste_invencao','livro','construcao','receita') ORDER BY seq LIMIT 80`);
const intents = sql(`SELECT content FROM records WHERE ${w} AND kind='intencao' ORDER BY seq`).map((r) => r.content);
// Repetition indicator: share of intentions whose first 4 words repeat another one in the window.
const heads = intents.map((t) => t.toLowerCase().split(/\s+/).slice(0, 4).join(' '));
const repeated = heads.filter((h, i) => heads.indexOf(h) !== i).length;
const out = { window: { hours, since: new Date(since).toISOString(), until: new Date(until).toISOString() }, kinds, sources, actions, refusals, worldEvents: trips.map((r) => r.content), intentions: intents.length, repeatedOpenings: intents.length ? Math.round((repeated / intents.length) * 100) / 100 : null, note: 'Observação sem metas: conta o que ela fez; nada aqui é enviado à criatura.' };
mkdirSync('artifacts/beyond', { recursive: true });
writeFileSync(`artifacts/beyond/observation-${hours}h.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ kinds: kinds.slice(0, 15), sources, repeatedOpenings: out.repeatedOpenings }, null, 1));
