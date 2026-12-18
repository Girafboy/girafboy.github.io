// Run after building the site. See docs/giraffe-states.md for the commands.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

async function exercise(browser) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, timezoneId: 'UTC' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const root = path.resolve(process.argv[2] || 'public');
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    return route.fulfill({ path: path.join(root, url.pathname === '/' ? 'index.html' : url.pathname) });
  });
  const noon = Date.parse('2026-12-19T12:00:00Z');
  await page.clock.install({ time: new Date(noon - 10000) });
  await page.clock.pauseAt(new Date(noon));
  await page.goto('http://localhost/');
  await page.locator('.giraffe-edge[data-phase]').waitFor({ state: 'attached', timeout: 5000 });
  const run = ms => page.clock.runFor(ms);
  const hero = page.locator('.giraffe');
  const edge = page.locator('.giraffe-edge');
  const check = async (element, phase) => assert.equal(await element.getAttribute('data-phase'), phase);
  const face = () => hero.locator('[data-piece="face"]').getAttribute('transform');
  const pose = () => edge.locator('svg > g').getAttribute('transform');
  const click = locator => locator.evaluate(node => node.click());
  const scroll = y => page.evaluate(top => {
    window.scrollTo({ top, behavior: 'instant' });
    window.dispatchEvent(new Event('scroll'));
  }, y);
  const hidden = hidden => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { value, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

  // Reading does not postpone the first meal. Off-screen time preserves it.
  await run(4700);
  await page.mouse.move(290, 305);
  await check(hero, 'idle');
  await run(1050);
  await check(hero, 'lower');
  const down = await face();
  await scroll(1900);
  await run(3000);
  await scroll(0);
  await run(16);
  assert.equal(await face(), down);
  await click(hero);
  await check(hero, 'lift');
  assert.equal(await face(), down);
  await run(200);
  const nod = await face();
  await click(hero);
  assert.equal(await face(), nod);
  await click(hero);
  assert(await page.locator('.giraffe-talk.answer').isVisible());
  await run(1600);
  await check(hero, 'idle');
  console.log('PASS interrupted grazing, offscreen resume and repeated taps');

  // Touch before the horns have finished appearing. No jump to fully extended.
  const y = await page.locator('#publications').evaluate(e => e.offsetTop - 84);
  await scroll(y);
  await run(1140);
  await check(edge, 'hint');
  const horns = await pose();
  await click(edge.locator('button'));
  await run(16);
  await check(edge, 'pull');
  const x = s => Number(s.split('(')[1].split(' ')[0]);
  assert(Math.abs(x(horns) - x(await pose())) < 2);
  await run(300);
  await check(edge, 'away');
  await hidden(true);
  await run(4000);
  await check(edge, 'away');
  await hidden(false);
  await run(2250);
  await check(edge, 'rise');
  const rising = await pose();
  await page.evaluate(() => document.querySelector('#citation').showModal());
  await run(3400);
  assert.equal(await pose(), rising);
  await page.evaluate(() => document.querySelector('#citation').close());
  await run(16);
  assert.equal(await pose(), rising);
  await run(900);
  await check(edge, 'watch');
  await click(edge.locator('button'));
  await run(1200);
  await check(edge, 'caught');
  const tilt = await pose();
  await page.keyboard.press('Escape');
  await run(32);
  await check(edge, 'leave');
  assert((await pose()).endsWith(tilt));
  await run(1000);
  await check(edge, 'shadow');
  await run(2500);
  await check(edge, 'shadow');
  console.log('PASS early tap, hidden tab, citation dialog, exit while tilted and stale timers');

  // Change the local hour mid-bite, wake the giraffe while it lifts its head.
  await scroll(0);
  await page.clock.fastForward(6000); // Finish the paused three-tap reply first.
  await page.clock.fastForward(60000);
  await run(1900);
  await check(hero, 'chew');
  const bite = await face();
  await page.clock.setSystemTime(new Date('2026-12-19T23:05:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await check(hero, 'lift');
  assert.equal(await face(), bite);
  await click(hero);
  await run(1700);
  await check(hero, 'awake');
  await run(11500);
  await check(hero, 'sleep');
  await page.clock.setSystemTime(new Date('2026-12-20T06:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await run(1600);
  await check(hero, 'idle');
  assert.equal(await hero.locator('[data-piece="grass"]').getAttribute('opacity'), '0');
  assert.equal(await hero.locator('[data-piece="hat"]').getAttribute('opacity'), '0');
  assert.deepEqual(errors, []);
  console.log('PASS dusk, tap while lifting, sleep and dawn');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
