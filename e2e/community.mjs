// Editing, deleting, answered questions, notifications, reading list, search, moderation and phones.
import { chromium } from 'playwright-core';

const base = process.argv[2];
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
const errors = [];
const step = (s) => console.log('✓', s);
const shot = (p, name) => p.screenshot({ path: new URL(`./${name}.png`, import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1') });
const PASS = 'a very long passphrase 7';
const person = async (name, handle, viewport = { width: 1440, height: 900 }) => {
  const p = await (await b.newContext({ viewport })).newPage();
  p.setDefaultTimeout(8_000);
  p.on('pageerror', (e) => errors.push(`${handle}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${handle}: ${m.text().slice(0, 200)}`));
  await p.goto(`${base}/join`);
  await p.fill('input[autocomplete=name]', name);
  await p.fill('input[autocomplete=username]', handle);
  await p.fill('input[type=email]', `${handle}@example.org`);
  await p.fill('input[type=password]', PASS);
  await p.click('button.btn--block');
  await p.waitForURL(`**/u/${handle}`);
  return p;
};

try {
  const hira = await person('Hira Malik', 'hira'); // first account, so the admin
  const omar = await person('Omar Siddiqui', 'omar', { width: 390, height: 844 }); // on a phone

  // Unfinished drafts survive a reload.
  await hira.goto(`${base}/submit`);
  const title = 'Committee savings among textile workers';
  await hira.fill('form input.input >> nth=0', title);
  await hira.waitForFunction(() => localStorage.getItem('lyceum-draft'));
  await hira.reload();
  await hira.waitForFunction((t) => document.querySelector('form input.input')?.value === t, title);
  await hira.fill('form textarea >> nth=0', 'I study how textile workers borrow from each other between wage cycles, using interviews and a small survey of forty households.');
  await hira.click('form button.btn--lg');
  await hira.waitForURL(/\/workshop\/\d+$/);
  const paper = hira.url();
  step('draft survived a reload and was shared');

  await omar.goto(paper);
  await omar.click('text=Save for later');
  await omar.waitForSelector('text=On your reading list');
  await omar.fill('.respond textarea', 'Forty households is thin. What does @hira think?');
  await omar.click('.respond button.btn--sm');
  await omar.waitForSelector('.resp__card');
  await omar.click('.resp__card >> text=Edit');
  await omar.fill('.editbox textarea', 'Forty households is thin for a claim about prevalence.');
  await omar.click('.editbox button.btn--sm');
  await omar.waitForSelector('.resp__card .edited');
  await omar.goto(`${base}/saved`);
  await omar.click(`text=${title}`);
  await omar.waitForURL(paper);
  // The title animates in; make sure it ends up fully visible.
  await omar.waitForFunction((t) => {
    const el = document.querySelector('.paper__title');
    return el?.textContent.replace(/\s+/g, ' ').trim().endsWith(t) && [...el.querySelectorAll('span')].every((x) => getComputedStyle(x).opacity === '1');
  }, title);
  const overflow = await omar.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (overflow > 0) throw new Error(`Phone layout is ${overflow}px too wide`);
  await shot(omar, 'phone-paper');
  step('phone: saved for later, responded and edited');

  await hira.goto(`${base}/rooms`);
  await hira.waitForSelector('.nav__count');
  await hira.click('a[aria-label^=Notifications]');
  await hira.waitForSelector('.hit.is-new >> text=responded to your work');
  await hira.waitForSelector('.nav__count', { state: 'detached' });
  await shot(hira, 'notifications');
  step('author was notified, and the badge cleared');

  // Live room: ask, answer, edit, delete, with the other person watching.
  await hira.goto(`${base}/rooms/thesis-clinic`);
  await omar.goto(`${base}/rooms/thesis-clinic`);
  await hira.waitForSelector('text=Live ·');
  await omar.waitForSelector('text=Live ·');
  await omar.click('.kindpick.kind--question');
  await omar.fill('.composer textarea', 'How long should chapter two be?');
  await omar.click('.composer .btn');
  const q = (p) => p.locator('.msg', { hasText: 'How long should chapter two be?' });
  await q(hira).getByRole('button', { name: 'Useful', exact: true }).click();
  await q(omar).locator('.votes__score', { hasText: '1' }).waitFor();
  step('votes update live for others');
  await q(omar).getByText('Mark answered').click();
  await q(hira).getByText('✓ Answered').waitFor();
  await shot(hira, 'room');
  await q(omar).getByText('Delete', { exact: true }).click();
  await q(omar).locator('.linkish--danger').click();
  await q(hira).waitFor({ state: 'detached' });
  step('question answered, then deleted, live for others');

  await omar.click('button[aria-label="Your account"]');
  await omar.locator('.account__menu').waitFor();
  await shot(omar, 'phone-menu');
  await omar.click('.account__menu >> text=Sign out');
  await omar.waitForSelector('text=You’re listening');
  step('phone: signed out from the menu');

  await hira.goto(`${base}/search?q=textile`);
  await hira.waitForSelector(`.hit >> text=${title}`);
  await shot(hira, 'search');
  step('search finds the work');

  const mara = await person('Mara Voss', 'mara');
  await mara.goto(paper);
  await mara.click('.resp__card >> text=Report');
  await mara.click('text=Off topic');
  await mara.waitForSelector('text=Reported');
  await hira.goto(`${base}/moderation`);
  await hira.waitForSelector('.report-card >> text=Off topic');
  await shot(hira, 'moderation');
  await hira.click('text=Hide post');
  await hira.waitForSelector('text=All clear.');
  await mara.reload();
  await mara.waitForSelector('text=Hidden while a moderator reviews it.');
  await hira.fill('.inline-form input', '@mara');
  await hira.click('.inline-form button');
  await hira.waitForSelector('text=@mara · moderator');
  step('admin hid a reported post and appointed a moderator');

  await mara.goto(`${base}/settings`);
  await mara.fill('input[autocomplete=current-password]', PASS);
  await mara.fill('input[autocomplete=new-password]', 'an even longer phrase 8');
  await mara.click('form button.btn--sm');
  await mara.waitForSelector('text=Other devices have been signed out');
  await shot(mara, 'settings');
  step('password changed');

  if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
  console.log('no browser errors');
} finally {
  await b.close();
}
