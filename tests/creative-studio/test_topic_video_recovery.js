'use strict';

// Recovery of a Topic Video job, in real Chrome against a stand-in relay.
// Every result here is SIMULATED: no Kaggle account is used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { ROOT, RELAY, serve, bundle, fakeRelay } = require('./topic_video_fixture');

const OUT = process.env.TOPIC_OUTPUT || path.join(ROOT, 'output', 'topic-video');
const KEY = 'abcdef0123456789abcdef0123456789';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, origin } = await serve();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  const problems = [];

  async function scenario(name, run) {
    const state = { requests: [], status: 'none', result: () => bundle() };
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await fakeRelay(context, state);
    const open = async (language = '') => {
      const page = await context.newPage();
      page.on('pageerror', error => problems.push(`${name}: ${error.message}`));
      page.on('console', message => {
        if (/Content Security Policy/.test(message.text())) problems.push(`${name}: ${message.text()}`);
      });
      await page.goto(`${origin}${language}/creative-studio/`, { waitUntil: 'load' });
      await page.locator('#cs-btn-topic').waitFor();
      return page;
    };
    try {
      await run({ context, state, open, posts: () => state.requests.filter(r => r.method === 'POST').length });
      results.push(['PASS', name]);
    } catch (error) {
      results.push(['FAIL', name, error.message.split('\n')[0]]);
    }
    await context.close();
  }

  const status = page => page.locator('#cs-topic-create-status');
  const says = (page, pattern, timeout = 30000) => page.waitForFunction(
    source => new RegExp(source).test(document.getElementById('cs-topic-create-status').textContent), pattern.source, { timeout });
  const wake = page => page.evaluate(() => window.dispatchEvent(new Event('online')));

  /** Fills the form and starts a job that stops after loading, so no voice is made. */
  async function submit(page, { keep = false } = {}) {
    await page.locator('#cs-btn-topic').click();
    await page.locator('#cs-topic-create > summary').click();
    await page.locator('#cs-topic-subject').fill('understanding compound interest');
    await page.locator('#cs-topic-user').fill('tester');
    await page.locator('#cs-topic-key').fill(KEY);
    await page.locator('#cs-topic-relay').fill(RELAY);
    await page.locator('#cs-topic-auto').uncheck();
    if (keep) await page.locator('#cs-topic-keep').check();
    await page.locator('#cs-topic-create-start').click();
  }
  const running = async (page, state) => {
    await says(page, /queued/);
    state.status = 'running';
    await wake(page);
    await says(page, /running/);
  };
  const finish = async (page, state) => {
    state.status = 'complete';
    await wake(page);
    await says(page, /Loaded below/);
  };

  await scenario('1 stages run in order, and no full bar without a video', async ({ state, open, posts }) => {
    const page = await open();
    await submit(page);
    await running(page, state);
    assert.equal(await page.locator('#cs-topic-stages [data-stage="load"]').getAttribute('data-state'), 'now');
    assert.ok(await page.locator('#cs-topic-progress').evaluate(bar => bar.value < 1));
    await finish(page, state);
    assert.equal(await page.locator('#cs-topic-progress').isVisible(), false);
    assert.equal(await page.locator('#cs-topic-lines li').count(), 8);
    assert.equal(posts(), 1);
    assert.ok(state.requests.every(r => !r.url.includes(KEY)), 'the key must never be in an address');
  });

  for (const [name, at] of [['queued', 'queued'], ['running', 'running'], ['finished', 'complete']]) {
    await scenario(`2 tab closed while ${name}, key remembered: reconnects, one job`, async ({ state, open, posts }) => {
      let page = await open();
      await submit(page, { keep: true });
      await says(page, /queued/);
      await page.close();
      state.status = at;
      page = await open();
      await says(page, at === 'complete' ? /Loaded below/ : new RegExp(at));
      if (at !== 'complete') await finish(page, state);
      assert.equal(posts(), 1);
    });
  }

  await scenario('3 renderer crash: reconnects, one job', async ({ context, state, open, posts }) => {
    const page = await open();
    await submit(page, { keep: true });
    await running(page, state);
    const session = await context.newCDPSession(page);
    const crashed = new Promise(resolve => page.once('crash', resolve));
    session.send('Page.crash').catch(() => {});
    await crashed;
    const next = await open();
    await says(next, /running/);
    await finish(next, state);
    assert.equal(posts(), 1);
  });

  await scenario('4 key not kept: nothing stored for later, user asked for it', async ({ context, state, open, posts }) => {
    const page = await open();
    await submit(page);
    await says(page, /queued/);
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert.ok(!stored.includes(KEY));
    await page.close();
    // A new tab has no session storage, like a browser started again.
    const next = await open();
    await next.locator('#cs-btn-topic').click();
    await says(next, /is unfinished/);
    assert.equal(await next.locator('#cs-topic-key').inputValue(), '');
    await next.locator('#cs-topic-key').fill(KEY);
    state.status = 'complete';
    await next.locator('#cs-topic-create-check').click();
    await says(next, /Loaded below/);
    assert.equal(posts(), 1);
  });

  await scenario('4b kept key can be removed', async ({ open }) => {
    const page = await open();
    await submit(page, { keep: true });
    await says(page, /queued/);
    await page.locator('#cs-topic-forget-key').click();
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
    assert.ok(!stored.includes(KEY));
  });

  await scenario('5 failed job: error shown, restart sends the same settings once', async ({ state, open, posts }) => {
    const page = await open();
    await submit(page);
    await running(page, state);
    state.status = 'error';
    await wake(page);
    await says(page, /stopped the job/);
    await page.locator('#cs-topic-create-again').click();
    await says(page, /queued/);
    assert.equal(posts(), 2);
  });

  await scenario('6 network outage: bounded retries, then recovery', async ({ state, open, posts }) => {
    const page = await open();
    await submit(page);
    await running(page, state);
    state.offline = true;
    await wake(page);
    await says(page, /did not work/);
    const before = state.requests.length;
    await page.waitForTimeout(4000);
    assert.ok(state.requests.length - before <= 1, 'retries must wait between attempts');
    state.offline = false;
    await finish(page, state);
    assert.equal(posts(), 1);
  });

  await scenario('6b outage before submitting: nothing is started', async ({ state, open, posts }) => {
    const page = await open();
    state.offline = true;
    await submit(page);
    await says(page, /Nothing was started/);
    assert.equal(posts(), 0);
  });

  await scenario('6c refused submission: the earlier record is kept', async ({ state, open }) => {
    const page = await open();
    state.refuse = 429;
    await submit(page);
    await says(page, /quota/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('anyconverter-topic-job')));
    assert.ok(!saved.topic || saved.done, 'a job that never started must not be followed');
  });

  const unusable = {
    'no result file': () => null,
    'empty result': () => ({ stories: [], files: {} }),
    'script error': () => ({ stories: [{ topic: 'x', error: 'The writer did not produce enough script' }], files: {} }),
    'corrupt picture data': () => ({ ...bundle(), files: { 'living.png': '***not base64***' } }),
    'no script lines': () => ({ stories: [{ topic: 'x', beats: [] }], files: {} })
  };
  for (const [name, result] of Object.entries(unusable)) {
    await scenario(`7 completed with ${name}: not reported as success`, async ({ state, open }) => {
      const page = await open();
      state.result = result;
      await submit(page);
      await says(page, /queued/);
      state.status = 'complete';
      await wake(page);
      await says(page, /Start the job again|Start it again|damaged|no result/);
      assert.equal(await page.locator('#cs-topic-create-again').isVisible(), true);
      assert.notEqual(await page.locator('#cs-topic-stages [data-stage="done"]').getAttribute('data-state'), 'now');
    });
  }

  await scenario('8 two tabs: one follows, the other takes over when it closes', async ({ state, open, posts }) => {
    const first = await open();
    await submit(first, { keep: true });
    await says(first, /queued/);
    const second = await open();
    await says(second, /Another tab is already following/);
    const polls = state.requests.length;
    await wake(second);
    await second.waitForTimeout(1000);
    assert.equal(state.requests.length, polls, 'the waiting tab must not poll');
    await first.close();
    await says(second, /queued/);
    await finish(second, state);
    assert.equal(posts(), 1);
  });

  await scenario('8b two tabs: the waiting one does not repeat a finished job', async ({ state, open }) => {
    const first = await open();
    await submit(first, { keep: true });
    await says(first, /queued/);
    const second = await open();
    await says(second, /Another tab is already following/);
    await finish(first, state);
    await says(second, /The other tab made the video/);
    assert.equal(state.requests.filter(r => r.path === '/kaggle/topic/result').length, 1);
  });

  await scenario('page refresh while running keeps the one job', async ({ state, open, posts }) => {
    const page = await open();
    await submit(page);
    await running(page, state);
    await page.reload();
    await says(page, /running/);
    await finish(page, state);
    assert.equal(posts(), 1);
  });

  // Spanish and Danish: translated, and no sideways scrolling on narrow screens.
  for (const [language, word] of [['/es', 'Crear a partir de un tema'], ['/da', 'Lav ud fra et emne']]) {
    await scenario(`${language.slice(1)} interface is translated and fits narrow screens`, async ({ open }) => {
      const page = await open(language);
      await page.locator('#cs-btn-topic').click();
      for (const id of ['#cs-topic-create > summary', '#cs-topic-direct > summary', '#cs-topic-own > summary']) await page.locator(id).click();
      const text = await page.locator('#cs-topic-dialog').innerText();
      assert.ok(text.includes(word), 'translated heading');
      const english = ['Create from a topic', 'Kaggle user name', 'Check my job', 'Generate voice', 'Female voice', 'Waiting for'];
      assert.deepEqual(english.filter(phrase => text.includes(phrase)), []);
      for (const width of [360, 390, 768, 1024, 1280, 1440, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.locator('#cs-topic-dialog').evaluate(node => node.scrollWidth - node.clientWidth);
        assert.ok(overflow <= 1, `${width}px scrolls sideways by ${overflow}px`);
        if ([360, 1280].includes(width)) await page.screenshot({ path: path.join(OUT, `topic-${language.slice(1)}-${width}.png`) });
      }
    });
  }

  await browser.close();
  server.close();
  for (const row of results) console.log(row.join(' | '));
  const failed = results.filter(row => row[0] === 'FAIL').length;
  console.log(`${results.length - failed}/${results.length} simulated scenarios passed`);
  if (problems.length) console.log('Page problems:\n' + [...new Set(problems)].join('\n'));
  process.exit(failed || problems.length ? 1 : 0);
})();
