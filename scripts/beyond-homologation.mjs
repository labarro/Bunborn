// Runs tests/beyond.live.test.ts with real calls on a DISPOSABLE copy of the latest production backup.
// Keys come from DPAPI into the child environment only (never printed or written).
// Usage: node scripts/beyond-homologation.mjs [backupFile] [out]
import { spawn } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { readGemini, readProviderKey } from './private-secrets.mjs';
const dir = resolve(process.cwd(), '.wrangler/private/backups');
const latest = readdirSync(dir).filter((f) => f.endsWith('.backup.json')).map((f) => ({ f, t: statSync(resolve(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t)[0].f;
const read = process.argv.includes('--read');
const [backup = resolve(dir, latest), out = resolve(process.cwd(), 'artifacts/beyond/homologation.json')] = process.argv.slice(2).filter((a) => a !== '--read');
const env = { ...process.env, BENCH: '1', BEYOND_BACKUP: backup, BEYOND_OUT: out, BEYOND_READ: read ? '1' : '0', BENCH_GEMINI: (await readGemini()).key, BENCH_GROQ: (await readProviderKey('groq')) ?? '', BENCH_NVIDIA: (await readProviderKey('nvidia')) ?? '' };
const child = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', read ? 'tests/beyond-read.live.test.ts' : 'tests/beyond.live.test.ts', '--reporter=dot', '--testTimeout=3600000', '--silent=false'], { env, stdio: 'inherit', windowsHide: true });
child.on('exit', (code) => process.exit(code ?? 1));
