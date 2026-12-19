// From the repository root, run node tests/reading-desk.browser.cjs with Playwright and Chrome.
// Requests are intercepted in an isolated browser context. No live site or user profile is touched.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const issue = '2026-12-16-day3.md';

async function check(browser, width) {
  const ctx = await browser.newContext({
    viewport: { width, height: 860 }, locale: 'ko-KR', serviceWorkers: 'block', hasTouch: width < 500,
  });
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const base = 'http://localhost/study/';
    await p.route('**/*', async route => {
      const url = route.request().url();
      if (url.startsWith(base)) {
        const file = new URL(url).pathname.slice(7) || 'index.html';
        if (file === 'briefings/index.json') return route.fulfill({json:{files:[{file:issue}]}});
        if (file === 'assets/podcast-listen.json') return route.fulfill({json:{episodes:[]}});
        if (file === 'briefings/' + issue || file === 'index.html' || /^assets\/[\w./-]+$/.test(file)) {
          if (fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path:file });
        }
      }
      return route.fulfill({status:404,body:''});
    });
    await p.goto(base + '?date=2026-12-16');
    await p.locator('.item.v3-cur').waitFor();
    await p.evaluate(() => document.fonts.ready);
    const fit = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const tab = async hash => {
      await p.locator('.specialty-nav [href="' + hash + '"]:visible').first().click();
      await p.locator(hash + ':visible').first().waitFor();
      await fit();
    };
    await fit();
    await p.waitForSelector('.rd-meter', {state:'attached'});
    assert.equal(await p.locator('.rd-glyph + .rd-glyph').count(), 0);
    const cells = await p.locator('.rd-meter').evaluateAll(nodes => nodes.map(node => {
      const td = node.closest('td');
      const cap = Number(td.previousElementSibling.textContent);
      return Math.abs(parseFloat(node.firstChild.style.width) - 100 * Number(td.textContent) / cap) < .001;
    }));
    assert.ok(cells.length && cells.every(Boolean));
    await tab('#self-check');
    const quiz = p.locator('.quiz:visible').first();
    const answer = quiz.locator('.quiz-a');
    assert.equal(await answer.isVisible(), false);
    await quiz.locator('.quiz-toggle').click();
    assert.equal(await answer.isVisible(), true);
    await quiz.locator('.quiz-toggle').click();
    assert.equal(await answer.isVisible(), false);
    await tab('#recall-card');
    const count = () => p.locator('.rd-pin:visible').count();
    const all = p.locator('.rd-all'), saved = p.locator('.rd-saved'), pin = p.locator('.rd-pin').first();
    await pin.waitFor();
    const original = await count();
    assert.ok(original > 1);
    await saved.click();
    assert.equal(await count(), 0);
    assert.ok(await p.locator('.rd-empty').isVisible());
    await all.click();
    await pin.click();
    await saved.click();
    assert.equal(await count(), 1);
    await p.reload();
    await pin.waitFor({state:'attached'});
    await tab('#recall-card');
    assert.equal(await pin.getAttribute('aria-pressed'), 'true');
    await saved.click();
    await pin.click();
    assert.equal(await count(), 0);
    await all.click();
    assert.equal(await count(), original);
    // Direct links can select the last chip before the icons or the reading font load.
    await p.goto(base + '#recall-card');
    await p.locator('.rd-pin').first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    const active = p.locator('.specialty-nav a[aria-current=true]:visible');
    assert.equal(await active.getAttribute('href'), '#recall-card');
    const bounds = await active.evaluate(el => {
      const r = el.getBoundingClientRect(), nav = el.parentElement.getBoundingClientRect();
      return [r.left, r.right, nav.left, nav.right];
    });
    assert.ok(bounds[0] >= bounds[2] - 1 && bounds[1] <= bounds[3] + 1, JSON.stringify(bounds));
    await fit();
    assert.deepEqual(errors, []);
    console.log('PASS',width);
  } finally { await ctx.close(); }
}
(async () => {
  const browser = await chromium.launch({headless:true, channel:'chrome'});
  try { for (const width of [320,390,1024,1440]) await check(browser, width); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
