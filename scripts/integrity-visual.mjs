// Chromium review of the integrity interface on the DISPOSABLE homologation creature (read-only:
// opens tabs and looks, never sends messages, never changes settings). Five widths from 320 px to
// 1920 px; reports console errors, page errors and horizontal overflow per screen.
// Usage: node scripts/integrity-visual.mjs   → artifacts/integrity/visual/*.png + report.json
import { chromium } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { encryptedGeneratedSecrets } from './private-secrets.mjs';
import { baseFor } from './remote-client.mjs';
const secrets = await encryptedGeneratedSecrets();
const dir = 'artifacts/integrity/visual';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const widths = [320, 390, 768, 1440, 1920];
const tabs = ['Diário', 'Personalidade', 'Projetos', 'Interesses', 'Acervo', 'Mundo', 'Monitoramento'];
const report = [];
for (const width of widths) {
  const mobile = width < 900;
  const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 1000 }, isMobile: mobile, hasTouch: mobile });
  const expires = String(Date.now() + 3600000);
  const value = expires + '.' + createHmac('sha256', secrets.homologation.session).update(expires).digest('hex');
  await context.addCookies([{ name: 'observador', value, domain: new URL(baseFor('homologation')).hostname, path: '/', httpOnly: true, secure: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(baseFor('homologation'));
  await page.locator('canvas').first().waitFor({ timeout: 30000 }).catch(() => undefined);
  const look = async (name) => {
    await page.waitForTimeout(1800);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await page.screenshot({ path: `${dir}/${width}-${name}.png`, fullPage: false });
    report.push({ width, screen: name, overflow, errors: [...errors] });
    errors.length = 0;
  };
  await look('casa');
  for (const tab of tabs) {
    const nav = page.getByRole('button', { name: 'Abrir navegação' });
    if (await nav.isVisible().catch(() => false)) await nav.click();
    const button = page.getByRole('button', { name: tab, exact: true }).first();
    if (!(await button.count())) { report.push({ width, screen: tab, missing: true }); continue; }
    await button.click();
    await look(tab.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase());
  }
  await context.close();
}
await browser.close();
await writeFile(`${dir}/report.json`, JSON.stringify({ checkedAt: new Date().toISOString(), report }, null, 1));
const bad = report.filter((r) => r.overflow || r.missing || r.errors?.length);
console.log(`${report.length} telas, ${bad.length} com problema`);
for (const r of bad) console.log(JSON.stringify(r).slice(0, 300));
