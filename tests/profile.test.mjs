import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import jsQR from 'jsqr';
import { steps, sourceLink } from '../src/pixora.js';

const url = process.env.PROFILE_URL || new URL('../dist/index.html', import.meta.url).href;
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'] });
});
after(async () => browser?.close());

async function profile(t, opts = {}, prepare) {
  const page = await browser.newPage({ colorScheme: 'light', reducedMotion: 'reduce', ...opts });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0,200)); });
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(8000);
  if (prepare) await prepare(page);
  const response = await page.goto(url);
  assert.ok(response.ok());
  await page.evaluate(() => document.fonts.ready);
  return page;
}

test('identity and actions fit from a small phone through desktop', async t => {
  const page = await profile(t);
  const ids = await page.locator('[id]').evaluateAll(els => els.map(el => el.id));
  assert.equal(new Set(ids).size, ids.length, 'all element IDs must be unique');
  assert.equal(await page.locator('.skills li').count(),3);
  assert.match(await page.locator('time').innerText(), /^\d{2}:\d{2} IST$/);
  for (const [width,height] of [[320,568],[360,740],[390,844],[430,932],[600,800],
    [760,1024],[768,1024],[820,730],[926,680],[1024,768],[1366,768],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const result = await page.evaluate(() => {
      const bounds = s => document.querySelector(s).getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth &&
        bounds('.github').right <= bounds('nav').right + 1 &&
        bounds('.skills li:last-child').right <= bounds('.skills').right + 1 &&
        bounds('#name').bottom < bounds('.skills').top &&
        bounds('nav').bottom <= bounds('.identity').bottom &&
        bounds('.place').right <= bounds('#share-button').left;
    });
    assert.ok(result, 'overflow at ' + width);
  }
});

test('theme follows system preference until the first manual override, then persists', async t => {
  const page = await profile(t, { colorScheme: 'dark' });
  const theme = page.getByRole('switch');
  assert.equal(await theme.getAttribute('aria-checked'), 'true');
  await theme.click();
  await page.reload();
  assert.equal(await theme.getAttribute('aria-checked'),'false');
  await theme.press('Space');
  assert.equal(await theme.getAttribute('aria-checked'),'true');
});

test('project links, Escape and focus return', async t => {
  const page = await profile(t);
  await page.locator('#projects').click();
  assert.ok(await page.locator('#work').isVisible());
  const links = await page.locator('#work a').evaluateAll(els => els.map(el => el.href));
  assert.deepEqual(links, ['Pixora','TaskForge','Sweet-Glucose-Tracker']
    .map(project => 'https://github.com/bhupendra700/' + project));
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#projects:focus').count());
});

async function readQR(page) {
  const picture = await page.locator('#qr').evaluate(el => ({
    rgba: Array.from(el.getContext('2d').getImageData(0,0,el.width,el.height).data),
    width: el.width, height: el.height
  }));
  return jsQR(new Uint8ClampedArray(picture.rgba), picture.width, picture.height)?.data;
}

test('QR decodes to the published URL and clipboard copies the same link', async t => {
  const page = await profile(t, {permissions:['clipboard-write','clipboard-read'], viewport:{width:320,height:568}});
  await page.locator('#share-button').click();
  assert.ok(await page.locator('#share').isVisible());
  assert.ok(await page.locator('#share').evaluate(el => el.scrollWidth <= el.clientWidth));
  const link = await page.locator('#address').inputValue();
  assert.equal(link, 'https://bhupendra-yadav.netlify.app/');
  assert.equal(await readQR(page), link);
  await page.locator('#copy').click();
  await page.getByText('Link copied', {exact:true}).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link);
  await page.locator('#share .close').click();
  assert.ok(!await page.locator('#share').isVisible());
});

test('reduced motion, keyboard, pointer rotation and pause controls', async t => {
  const page = await profile(t);
  const canvas = page.locator('#knot');
  const button = page.locator('#pause');
  assert.equal(await button.getAttribute('aria-label'), 'Play rotation');
  const original = await canvas.screenshot();
  await canvas.press('ArrowLeft');
  assert.ok(!original.equals(await canvas.screenshot()));
  await canvas.press('Home');
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect.x + 110,rect.y + 150);
  await page.mouse.down();
  await page.mouse.move(rect.x + 190,rect.y + 125,{steps:3});
  await page.mouse.up();
  assert.ok(!original.equals(await canvas.screenshot()));
  await button.click();
  assert.equal(await button.getAttribute('aria-label'), 'Pause rotation');
  const a = await canvas.screenshot();
  assert.ok(!a.equals(await canvas.screenshot()));
  await button.click();
  assert.equal(await button.getAttribute('aria-label'), 'Play rotation');
});

test('no WebGL or clipboard permissions still leaves usable content', async t => {
  const page = await profile(t, {}, p => p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : original.call(this,type,...args);
    };
    Object.defineProperty(navigator,'clipboard',{value:undefined});
  }));
  assert.ok(await page.locator('.poster').isVisible());
  assert.ok(await page.locator('.poster').evaluate(img => img.naturalWidth > 0));
  assert.ok(await page.locator('#pause').isHidden());
  await page.locator('#share-button').click();
  await page.locator('#copy').click();
  assert.ok(await page.locator('#address').evaluate(el => el.selectionEnd === el.value.length));
  await page.keyboard.press('Escape');
  await page.locator('#share').waitFor({state:'hidden'});
  await page.locator('[data-step="2"]').click();
  await page.reload();
  assert.equal(await page.locator('#source-link').getAttribute('href'), sourceLink(steps[2]));
  assert.ok(await page.locator('#hint').isHidden());
  await page.locator('#simulate').click();
  assert.ok(await page.locator('#hint').isVisible());
  assert.ok(await page.locator('#pause').isHidden());
});

test('each skill shows its code, permanent link and matching line numbers', async t => {
  const page = await profile(t);
  const open = page.locator('#show-code');
  await open.press('Enter');
  for (const [i,step] of steps.entries()) {
    if (i) await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('.skills button:focus').innerText(), step.skill);
    assert.equal(await page.locator('[aria-pressed=true]').innerText(), step.skill);
    assert.equal(await page.locator('#example-heading').innerText(), step.title);
    assert.equal(await page.locator('#source-link').getAttribute('href'), sourceLink(step));
    const rows = page.locator('#excerpts .active .code-line');
    assert.deepEqual(await rows.allTextContents(), step.lines);
    assert.deepEqual(await rows.evaluateAll(els => els.map(el => +el.dataset.number)),
      step.lines.map((_,n) => step.start+n));
    assert.equal(new URL(page.url()).hash, '#pixora/' + step.id);
  }
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#show-code:focus').count());
  assert.equal(new URL(page.url()).hash, '');
});

test('a shared step survives QR, Escape, reload and browser navigation', async t => {
  const page = await profile(t, {viewport:{width:390,height:844}});
  await page.locator('[data-step="1"]').click();
  await page.locator('#next-step').click();
  await page.locator('#share-button').click();
  const link = 'https://bhupendra-yadav.netlify.app/#pixora/mongodb';
  assert.equal(await page.locator('#address').inputValue(), link);
  assert.equal(await readQR(page), link);
  await page.keyboard.press('Escape');
  await page.locator('#share').waitFor({state:'hidden'});
  assert.ok(await page.locator('#walkthrough').isVisible());
  await page.reload();
  assert.equal(await page.locator('#example-heading').innerText(), steps[2].title);
  await page.goBack();
  await page.locator('#show-code').waitFor();
  await page.goForward();
  await page.locator('#walkthrough').waitFor();
  assert.equal(await page.locator('#example-heading').innerText(), steps[2].title);
  await page.locator('#profile-back').click();
  assert.equal(await page.locator('#share-button').innerText(),'Share profile');
});

test('tapping the three loops changes steps and a drag only rotates', async t => {
  const page = await profile(t,{viewport:{width:1440,height:900}});
  await page.locator('#show-code').click();
  const box = await page.locator('#knot').boundingBox();
  const point = (x,y) => [box.x + box.width*x, box.y + box.height*y];
  for (const [x,y,i] of [[.16,.48,2],[.67,.75,1],[.55,.28,0]]) {
    await page.mouse.click(...point(x,y));
    assert.equal(await page.locator('[aria-pressed=true]').innerText(), steps[i].skill);
  }
  await page.mouse.move(...point(.4,.5));
  await page.mouse.down();
  await page.mouse.move(...point(.16,.48),{steps:3});
  await page.mouse.up();
  assert.equal(await page.locator('[aria-pressed=true]').innerText(),steps[0].skill);
});

test('local save demo can pause, resume, finish and replay without sending data', async t => {
  const page = await profile(t, {viewport:{width:320,height:568}});
  const requests = [];
  page.on('request', req => { if (['xhr','fetch'].includes(req.resourceType())) requests.push(req.url()); });
  await page.clock.install();
  await page.locator('#show-code').click();
  const run = page.locator('#simulate');
  await run.click();
  await run.click();
  await page.clock.fastForward(4000);
  assert.equal(await run.innerText(),'Resume demo');
  assert.equal(await page.locator('[aria-pressed=true]').innerText(),'React');
  await run.click();
  for (const expected of ['Node.js','MongoDB']) {
    await page.clock.fastForward(3500);
    assert.equal(await page.locator('[aria-pressed=true]').innerText(),expected);
  }
  await page.clock.fastForward(3500);
  assert.equal(await run.innerText(),'Replay save');
  await run.click();
  assert.equal(await page.locator('[aria-pressed=true]').innerText(),'React');
  await page.locator('#share-button').click();
  await page.clock.fastForward(4000);
  assert.equal(await run.innerText(),'Resume demo');
  assert.deepEqual(requests,[]);
});

test('phone, tablet and desktop keep controls stationary across the three steps', async t => {
  const page = await profile(t);
  await page.locator('#show-code').click();
  for (const width of [320,360,390,430,600,760,768,820,926,1024,1366,1920]) {
    await page.setViewportSize({width,height:844});
    const tops = [];
    for (const button of await page.locator('.skills button').all()) {
      await button.click();
      const fits = await page.evaluate(() => {
        const fitsWidth = sel => {
          const el = document.querySelector(sel);
          return el.scrollWidth <= el.clientWidth + 1;
        };
        return ['html','.skills','.step-actions','.file','#excerpts'].every(fitsWidth);
      });
      assert.ok(fits, 'overflow at ' + width);
      tops.push((await page.locator('#simulate').boundingBox()).y);
    }
    assert.ok(Math.max(...tops) - Math.min(...tops) < 1,'controls moved at ' + width);
  }
});
