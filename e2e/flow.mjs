import { chromium as pw } from 'playwright-core';
// Usage: CHROME=/path/to/chrome node e2e/flow.mjs http://localhost:8080
const CHROME = process.env.CHROME;
const base = process.argv[2];
const b = await pw.launch(CHROME ? { executablePath: CHROME } : { channel: 'chrome' });
const errors = [];
const mk = async () => { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push('pageerror ' + e.message)); p.on('console', (m) => m.type() === 'error' && errors.push('console ' + m.text().slice(0, 200))); return p; };
const step = (s) => console.log('✓', s);
const tag = Date.now().toString(36).slice(-5);

// Listener (no account) opens the room first.
const listener = await mk();
await listener.goto(base + '/rooms/interpretability', { waitUntil: 'networkidle' });

const a = await mk();
await a.goto(base + '/join', { waitUntil: 'networkidle' });
await a.fill('input[autocomplete=name]', 'Hira Malik');
await a.fill('input[autocomplete=username]', 'hira_' + tag);
await a.fill('input[type=email]', `hira_${tag}@example.org`);
await a.fill('input[type=password]', 'a very long passphrase 7');
await a.click('button.btn--block');
await a.waitForURL(/\/u\/hira_/);
step('registered and landed on profile');

await a.goto(base + '/rooms/interpretability', { waitUntil: 'networkidle' });
await a.click('button.kindpick.kind--evidence');
await a.fill('.composer textarea', 'Path patching on head 0.4 restores most of the copying score in my runs.');
await a.keyboard.press('Enter');
await a.waitForSelector('text=Path patching on head 0.4');
step('posted a tagged message in a live room');
await listener.waitForSelector('text=Path patching on head 0.4', { timeout: 8000 });
step('signed-out listener saw it arrive live');

await a.fill('.composer textarea', 'you are an idiot');
await a.keyboard.press('Enter');
await a.waitForSelector('.form-error');
step('abusive message blocked before sending: ' + (await a.textContent('.form-error')));

await a.goto(base + '/submit', { waitUntil: 'networkidle' });
await a.fill('form input.input >> nth=0', 'Informal credit networks among Lahore textile workers ' + tag);
await a.fill('form textarea >> nth=0', 'I study how textile workers in Lahore borrow from each other between wage cycles, using 40 interviews and a small survey. Early results suggest committee savings schemes matter more than shop credit.');
await a.fill('form textarea >> nth=1', 'Is 40 interviews enough for the claims in section 2?');
await a.click('form button.btn--lg');
await a.waitForURL(/\/workshop\/\d+/);
step('shared a draft in the Workshop');
const paperUrl = a.url();

const r = await mk();
await r.goto(base + '/join', { waitUntil: 'networkidle' });
await r.fill('input[autocomplete=name]', 'Omar Siddiqui');
await r.fill('input[autocomplete=username]', 'omar_' + tag);
await r.fill('input[type=email]', `omar_${tag}@example.org`);
await r.fill('input[type=password]', 'another long passphrase 9');
await r.click('button.btn--block');
await r.waitForURL(/\/u\/omar_/);
await r.goto(paperUrl, { waitUntil: 'networkidle' });
await r.click('.respond button.kindpick.kind--objection');
await r.fill('.respond textarea', 'Forty interviews can support the mechanism, but not the claim about prevalence in section 2.');
await r.click('.respond button.btn--sm');
await r.waitForSelector('.resp__card');
await r.click('.paper__vote .votes__btn >> nth=0');
await r.waitForTimeout(500);
step('second member responded with an objection and voted: score ' + (await r.textContent('.paper__vote .votes__score')));

await a.goto(paperUrl, { waitUntil: 'networkidle' });
await a.click('.resp__card button.linkish:has-text("Reply")');
await a.fill('.respond--reply textarea', 'Fair point. I will reframe section 2 as mechanism, not prevalence.');
await a.click('.respond--reply button.btn--sm');
await a.waitForSelector('.resp-list--nested .resp__card');
step('author replied in a nested thread');
await a.screenshot({ path: './e2e/flow-paper.png', fullPage: true });
await listener.screenshot({ path: './e2e/flow-room.png' });
console.log(errors.length ? errors.join('\n') : 'no browser errors');
await b.close();
if (errors.length) process.exitCode = 1;
