import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url = process.env.LUNAR_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, {waitUntil: 'load'});
await page.locator('canvas').waitFor();

const check = (name) => console.log('PASS', name);
const inspector = page.locator('.inspector');

// Apollo package: default selection is a bearing ball, so the guided card must explain it.
await page.getByRole('button', {name: 'Apollo A7LB', exact: false}).first().click();
await page.locator('#tree-ball-03 button').last().click();
await page.waitForTimeout(400);

assert.ok(await inspector.locator('.guide-card').isVisible(), 'guided card visible by default');
const guideText = await inspector.locator('.guide-card').innerText();
assert.match(guideText, /One ball in the wrist rotation bearing/, 'per-component explanation');
assert.match(guideText, /Electrical role/i, 'electrical role labelled');
assert.match(await inspector.innerText(), /Bearing ball · instance ball-03/, 'kind label is specific, not the parent joint');
check('Guided card explains the selected component in plain language');

// The instant test bench must produce usable results without running a simulation.
const bench = inspector.locator('.test-bench');
const checks = bench.locator('.bench-check');
assert.equal(await checks.count(), 5, 'five instant checks');
assert.match(await bench.innerText(), /Continuity to reference/);
assert.match(await bench.innerText(), /Best case, everything closed/);
assert.ok(await bench.getByRole('button', {name: 'Re-run quick tests'}).isEnabled());
check('Instant test bench reports continuity, drive, settling, best case and contact states');

// Breadcrumb navigates up the assembly without touching the tree.
await inspector.locator('.breadcrumb').getByRole('button', {name: 'Rotation bearing'}).click();
await page.waitForTimeout(300);
assert.match(await inspector.locator('h3').first().innerText(), /Rotation bearing/);
check('Breadcrumb navigates to the parent assembly');

// Expert mode hides the prose but keeps every control.
await page.getByRole('button', {name: 'Guided', exact: true}).click();
assert.ok(await inspector.locator('.guide-card').isHidden(), 'guide card hidden in expert mode');
assert.equal(await inspector.getByRole('button', {name: 'Run full model'}).count(), 1);
await page.getByRole('button', {name: 'Expert', exact: true}).click();
assert.ok(await inspector.locator('.guide-card').isVisible());
check('Guided / Expert toggle swaps prose for raw view');

// Surface patches keep their measured readouts and add a test bench.
await page.locator('#tree-tip button').last().click();
await page.waitForTimeout(400);
for (const id of ['patch-charge', 'patch-area', 'patch-density']) {
  assert.equal(await page.getByTestId(id).count(), 1, `${id} readout preserved`);
}
assert.match(await bench.innerText(), /tip/);
check('Surface patch readouts and patch bench intact');

// Unmapped parts say so instead of inventing a test.
await page.locator('#tree-spacer-01 button').last().click();
await page.waitForTimeout(400);
assert.match(await bench.innerText(), /No electrical node here/);
assert.ok(await bench.getByRole('button', {name: 'Re-run quick tests'}).isDisabled());
check('Unmapped parts are reported as insulating, with the test disabled');

assert.deepEqual(errors, []);
console.log('inspector guide: all checks passed');
await browser.close();
