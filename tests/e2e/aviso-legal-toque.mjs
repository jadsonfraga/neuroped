import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from '../../scripts/lib/browser-audit-runtime.mjs';

let browser;
let server;
before(async () => {
  server = await startStaticServer(ensureClientBuild(process.cwd(), 'open'), { port: 0 });
  browser = await chromium.launch(auditBrowserLaunchOptions());
});
after(async () => {
  await browser?.close();
  await server?.close();
});

test('link dos termos no aviso inicial oferece alvo de toque de 44 px no celular', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await page.goto(`${server.origin}/#/`);
    const dialog = page.getByRole('dialog', { name: 'Aviso importante' });
    const link = dialog.getByRole('link', { name: 'Ler os Termos de Uso e Aviso Legal completos' });
    await link.waitFor();
    const box = await link.boundingBox();
    assert.ok(box && box.height >= 44, `altura do alvo: ${box?.height}px`);
    await link.click();
    await page.waitForURL(/#\/termos$/);
  } finally {
    await context.close();
  }
});
