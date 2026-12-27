import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ build: { outDir: process.env.AIRPORT_WEB_DIR || 'dist' }, preview: { host: '127.0.0.1', port: 0, strictPort: true } });
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
let browser;
const start = Date.now();
const samples = [];

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-background-networking', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
  });
  for (const width of [320, 390, 768, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width <= 390 });
    const errors = [], external = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      external.push(url.href);
      return route.abort();
    });
    try {
      const loaded = performance.now();
      await page.goto(origin);
      const summary = page.locator('#game-summary');
      const notice = page.getByRole('status');
      const authorize = page.locator('#authorize-next');
      const restart = page.getByRole('button', { name: 'Jogar novamente' });
      const startButton = page.getByRole('button', { name: 'Iniciar partida', exact: true });
      await startButton.waitFor({ timeout: 15_000 });
      await page.waitForFunction(() => !document.querySelector('#pause-game')?.disabled);
      samples.push([width, (performance.now() - loaded).toFixed(1)]);
      assert.equal(await authorize.isDisabled(), true);
      const readySummary = await summary.textContent();
      if (width === 320) {
        await page.waitForTimeout(3300);
        assert.equal(await summary.textContent(), readySummary);
        assert.match(await notice.textContent(), /Iniciar partida/);
        assert.equal(await authorize.isDisabled(), true);
        await page.keyboard.press('r'); // No progress to discard or start accidentally.
        assert.equal(await startButton.isVisible(), true);
      }
      if (width <= 390) await startButton.tap();
      else { await startButton.focus(); await page.keyboard.press('Space'); }
      await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
      assert.equal(await authorize.evaluate(el => document.activeElement === el), true);
      await page.locator('canvas').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.ok((await authorize.boundingBox()).height >= 44);
      assert.match(await summary.textContent(), /Pousos 0\/8 · Incidentes 0\/3 · Pontos 0/);

      // A player must be able to stop the timed arcade game and return to it.
      if (width === 320 || width === 768) {
        const pause = page.getByRole('button', { name: 'Pausar partida' });
        await pause.waitFor({ timeout: 2000 });
        assert.ok((await pause.boundingBox()).height >= 44);
        if (width === 320) await pause.tap();
        else { await pause.focus(); await page.keyboard.press('Space'); }
        assert.match(await notice.textContent(), /PAUSA/);
        assert.equal(await authorize.isDisabled(), true);
        assert.equal(await authorize.textContent(), 'Partida pausada');
        const frozen = await summary.textContent();
        const canvas = await page.locator('canvas').boundingBox();
        await page.mouse.click(canvas.x + canvas.width * 0.04, canvas.y + canvas.height * 238 / 640);
        await page.waitForTimeout(3300);
        assert.equal(await summary.textContent(), frozen);
        assert.match(await notice.textContent(), /PAUSA/);
        const resume = page.getByRole('button', { name: 'Continuar partida' });
        if (width === 320) await resume.tap();
        else { await resume.focus(); await page.keyboard.press('Space'); }
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
      }

      if (width === 768) {
        // Losing focus is an interruption: returning must not silently resume.
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        assert.match(await notice.textContent(), /PAUSA/);
        assert.equal(await authorize.isDisabled(), true);
        const frozen = await summary.textContent();
        await page.waitForTimeout(3300);
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        assert.equal(await summary.textContent(), frozen);
        assert.equal(await authorize.isDisabled(), true);
        await page.getByRole('button', { name: 'Continuar partida' }).click();
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
        // Also exercise the document visibility path without a physical device.
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        });
        assert.match(await notice.textContent(), /PAUSA/);
        assert.equal(await authorize.isDisabled(), true);
        await page.getByRole('button', { name: 'Continuar partida' }).click();
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
      }

      // A native button must work even when the small radar is hard to tap.
      if (width === 320) {
        // The first aircraft enters near (40,238) in the 1000×640 game.
        const canvas = await page.locator('canvas').boundingBox();
        assert.ok(canvas);
        await page.touchscreen.tap(canvas.x + canvas.width * 0.052, canvas.y + canvas.height * 238 / 640);
      } else if (width <= 390) await authorize.tap();
      else { await authorize.focus(); await page.keyboard.press('Space'); }
      await page.waitForFunction(() => document.querySelector('#game-message')?.textContent.includes('Voo 1 autorizado'));
      assert.equal(await authorize.isDisabled(), true);
      assert.equal(await restart.isVisible(), false);

      if (width === 320 || width === 768) {
        await page.getByRole('button', { name: 'Pausar partida' }).click();
        const beforeRestart = await summary.textContent();
        await Promise.all([
          page.waitForEvent('dialog', { timeout: 2000 }).then(d => d.dismiss()),
          page.keyboard.press('r')
        ]);
        assert.equal(await summary.textContent(), beforeRestart);
        assert.equal(await authorize.isDisabled(), true);
        assert.match(await notice.textContent(), /PAUSA/);
        const confirm = page.waitForEvent('dialog').then(d => d.accept());
        if (width === 320) await page.getByRole('button', { name: 'Reiniciar partida' }).tap();
        else await page.keyboard.press('r');
        await confirm;
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
        assert.equal(await page.getByRole('button', { name: 'Pausar partida' }).isEnabled(), true);
        assert.match(await summary.textContent(), /Pousos 0\/8 · Incidentes 0\/3 · Pontos 0/);
      }
      if (width === 390) {
        // Complete an actual fictional mission in real Chromium, not a mocked scene.
        const deadline = Date.now() + 58_000;
        while (!(await restart.isVisible()) && Date.now() < deadline) {
          if (await authorize.isEnabled()) await authorize.tap();
          else await page.waitForTimeout(80);
        }
        await restart.waitFor({ timeout: 2000 });
        assert.match(await notice.textContent(), /MISSÃO CUMPRIDA/);
        assert.equal(await restart.evaluate(el => document.activeElement === el), true, 'Result must focus replay action');
        assert.equal(await authorize.textContent(), 'Partida encerrada');
        assert.equal(await page.getByRole('button', { name: 'Pausar partida' }).isDisabled(), true);
        assert.match(await summary.textContent(), /Pousos 8\/8 · Incidentes 0\/3 · Pontos 1350/);
        const completed = await summary.textContent();
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        assert.match(await notice.textContent(), /MISSÃO CUMPRIDA/);
        assert.equal(await summary.textContent(), completed);
        await page.locator('canvas').tap({ position: { x: 50, y: 50 } });
        assert.equal(await summary.textContent(), completed);
        await restart.tap();
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
        assert.equal(await authorize.evaluate(el => document.activeElement === el), true, 'Replay must restore focus');
        assert.match(await summary.textContent(), /Pousos 0\/8 · Incidentes 0\/3 · Pontos 0/);
        assert.equal(await restart.isVisible(), false);
      }
      if (width === 1280) {
        // Confirmed R restart, then no actions: failed mission is also reachable.
        const confirm = page.waitForEvent('dialog').then(d => d.accept());
        await page.keyboard.press('r');
        await confirm;
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
        await restart.waitFor({ timeout: 30_000 });
        assert.match(await notice.textContent(), /MISSÃO ENCERRADA/);
        assert.match(await summary.textContent(), /Incidentes 3\/3/);
        assert.equal(await authorize.isDisabled(), true);
        await page.keyboard.press('r');
        await page.getByRole('button', { name: 'Autorizar voo 1' }).waitFor();
        assert.match(await summary.textContent(), /Pousos 0\/8 · Incidentes 0\/3 · Pontos 0/);
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      console.log(`Chromium ${width}px: touch/keyboard, readable status, no overflow or external requests`);
    } finally { await page.close(); }
  }
  console.log('Navigation-to-ready samples (ms; not a device benchmark):', JSON.stringify(samples));
  console.log(`Verified complete victory / failure / explicit restart in ${((Date.now()-start)/1000).toFixed(1)}s`);
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
}
