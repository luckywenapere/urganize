// Redraw the per-page share cards in public/share/.
//
//   node apps/homepage/scripts/generate-share-cards.mjs            every card below
//   node apps/homepage/scripts/generate-share-cards.mjs features   one card
//
// WHY THIS SCRIPT EXISTS. Each main page has its own share card: the page's
// real H1 over a small slice of the product, in the app's light theme, with
// the made-up Northline Music demo team (#964). The first set was drawn from a
// mock outside the repo, so when three H1s changed on 2026-11-15 (#1299) there
// was nothing to re-run. This is the source for the cards whose words have
// changed since; a card not listed in CARDS keeps the file it has.
//
// Same tools as generate-og-image.mjs: real HTML, screenshotted by Chromium
// through Playwright, which is not a repo dependency. Make
// `require('playwright')` resolve (NODE_PATH or a global install) and set
// CHROME_PATH to a Chrome binary when Playwright's own download is missing.
//
// AFTER RUNNING IT: bump SHARE_CARDS_VERSION in lib/seo.ts and keep each
// card's alt there in step with its words, or WhatsApp and X keep the old
// picture. The headline here is typed by hand to match the page's H1.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('[share] playwright is not installed; see the note at the top of this file.');
  process.exit(1);
}

const HERE = dirname(fileURLToPath(import.meta.url));
const HOMEPAGE = join(HERE, '..');
const FONTS = join(HOMEPAGE, '..', 'web', 'assets', 'fonts');
const url = (path) => pathToFileURL(path).href;

const avatar = (initials, color) => `<i class="av" style="background:${color}">${initials}</i>`;
const cover = (color) => `<i class="cover" style="background:${color}"></i>`;
const bar = (done, total) =>
  `<span class="bar"><b style="width:${Math.round((done / total) * 100)}%"></b></span><span class="mono">${done}/${total}</span>`;

const CARDS = {
  features: {
    path: 'urganize.co/features',
    lead: 'One plan.',
    accent: 'Every task has an owner.',
    body: `
      <div class="crumb">Rollouts <span>›</span> <strong>Iyawo Mi</strong> <em>Hadiza Moon</em></div>
      <div class="row head" style="grid-template-columns:1fr 190px 170px"><span>Activity</span><span>Owner</span><span>Due</span></div>
      ${[
        ['Lock the master file', 'DO', '#14643a', 'Dami', 'Done', true],
        ['Brief designer on cover art', 'ZB', '#7a1f3a', 'Zainab', 'Fri 20 Nov'],
        ['Book the venue for the launch show', 'TA', '#1f3a7a', 'Tobi', 'Mon 23 Nov'],
        ['Pitch to playlist curators', 'DO', '#14643a', 'Dami', 'Wed 25 Nov'],
      ]
        .map(
          ([task, initials, color, name, due, done]) =>
            `<div class="row" style="grid-template-columns:1fr 190px 170px"><span class="task ${done ? 'done' : ''}"><i class="check"></i>${task}</span><span class="who">${avatar(initials, color)}${name}</span><span class="muted">${due}</span></div>`,
        )
        .join('')}`,
  },
  'for-managers': {
    path: 'urganize.co/for-managers',
    lead: 'Every artist’s plan.',
    accent: 'One screen, not five chats.',
    body: `
      <div class="row head" style="grid-template-columns:1fr 200px 250px"><span>Rollout</span><span>Release date</span><span>Progress</span></div>
      ${[
        ['Love Letters from Yaba', 'Yaba Kid', '#2a2a78', 'Dec 12, 2026', 14, 17],
        ['Iyawo Mi', 'Hadiza Moon', '#7a1f3a', 'Dec 11, 2026', 13, 17],
        ['Ife Mi', 'Temi Ivory', '#1f5a6e', 'Jan 9, 2027', 4, 13],
        ['Owambe Weather', 'Lagoon Theory', '#3a5a1c', 'Nov 27, 2026', 17, 19],
      ]
        .map(
          ([title, artist, color, date, done, total]) =>
            `<div class="row tall" style="grid-template-columns:1fr 200px 250px"><span class="rollout">${cover(color)}<span><strong>${title}</strong><em>${artist}</em></span></span><span>${date}</span><span class="progress">${bar(done, total)}</span></div>`,
        )
        .join('')}`,
  },
  'for-executives': {
    path: 'urganize.co/for-executives',
    lead: 'Your whole roster.',
    accent: 'Every task tracked.',
    body: `
      <div class="crumb"><strong>Artists</strong> <em>7 artists · 10 rollouts</em></div>
      <div class="row head" style="grid-template-columns:1fr 230px 120px 120px"><span>Artist</span><span>Next up</span><span>Date</span><span>Status</span></div>
      ${[
        ['KG', '#14643a', 'Kanmi Gold', 'Harmattan Gold', '18 Dec', 'On plan'],
        ['HM', '#7a1f3a', 'Hadiza Moon', 'Iyawo Mi', '11 Dec', 'On plan'],
        ['LT', '#3a5a1c', 'Lagoon Theory', 'Launch show, Lagos', '27 Nov', '2 late'],
        ['TI', '#1f5a6e', 'Temi Ivory', 'Ife Mi', '9 Jan', 'On plan'],
      ]
        .map(
          ([initials, color, name, next, date, status]) =>
            `<div class="row" style="grid-template-columns:1fr 230px 120px 120px"><span class="who"><span>${avatar(initials, color)}</span><strong>${name}</strong></span><span>${next}</span><span class="muted">${date}</span><span><b class="pill ${status === 'On plan' ? '' : 'late'}">${status}</b></span></div>`,
        )
        .join('')}`,
  },
  // The five below were drawn outside this script until 2026-12-25 (#1491), in
  // the old serif and with the old urganize.app address. Same words, same slice.
  'for-ai-artists': {
    path: 'urganize.co/for-ai-artists',
    lead: 'You can make a song in an hour.',
    accent: 'Releasing one still takes weeks.',
    body: `
      <div class="crumb between"><span class="flat"><strong>Nkem</strong> <em>Chi Velvet</em></span><b class="day"><em>Release day</em> Fri 21 Nov</b></div>
      <div class="cols">${[
        ['Week 3', ['Choose the distributor', 'Upload track and metadata']],
        ['Week 2', ['Cover art final approved', 'Pitch to playlists']],
        ['Week 1', ['Prepare release-day posts']],
        ['Release day', ['Post the drop'], true],
      ]
        .map(
          ([week, tasks, last]) =>
            `<div class="col ${last ? 'last' : ''}"><em>${week}</em>${tasks.map((task) => `<p>${task}</p>`).join('')}</div>`,
        )
        .join('')}</div>`,
  },
  'for-curators': {
    path: 'urganize.co/for-curators',
    lead: 'People pitch you all day.',
    accent: 'Answer in one tap.',
    body: `
      <div class="inbox"><div class="side"><p><strong>Pitches</strong> <b class="count">12</b></p>${[
        ['Iyawo Mi', 'Hadiza Moon', true],
        ['Ife Mi', 'Temi Ivory'],
        ['Owambe Weather', 'Lagoon Theory'],
      ]
        .map(([title, artist, on]) => `<div class="pitch ${on ? 'on' : ''}"><strong>${title}</strong><em>${artist}</em></div>`)
        .join('')}</div><div class="open">
        <div class="rollout">${cover('#7a1f3a')}<span><strong>Iyawo Mi</strong><em>Hadiza Moon · from Northline Music</em></span></div>
        <p>Afro-soul single, out 21 Nov. Slow and warm, made for your Sunday list.</p>
        <div class="who"><b class="btn">Listened</b><b class="btn yes">Added</b><b class="btn">Passed</b></div>
      </div></div>`,
  },
  guides: {
    path: 'urganize.co/guides',
    lead: 'Plan a music release,',
    accent: 'step by step.',
    body: [
      ['Week 8', 'Choose the distributor', 'Manager', true],
      ['Week 7', 'Brief the designer on cover art', 'Designer', true],
      ['Week 4', 'Pitch to playlist curators', 'Manager'],
      ['Week 1', 'Queue the release-day posts', 'Publicist'],
      ['Release day', 'Post the drop', 'Everyone'],
      ['Week +1', 'Compile first-week stats', 'Manager'],
    ]
      .map(
        ([week, task, role, done]) =>
          `<div class="row" style="grid-template-columns:130px 1fr auto"><span class="muted">${week}</span><span class="task ${done ? 'done' : ''}"><i class="check"></i>${task}</span><span><b class="pill plain">${role}</b></span></div>`,
      )
      .join(''),
  },
  'guide-how-to-plan-a-music-release': {
    path: 'urganize.co/guides/how-to-plan-a-music-release',
    lead: 'How to plan a music release',
    accent: 'in 11 weeks.',
    body: `
      <div class="who">${[
        ['Pre-release', '8 weeks', true],
        ['Release', 'Drop day'],
        ['Post-release', '3 weeks'],
      ]
        .map(([phase, length, on]) => `<span class="phase ${on ? 'on' : ''}"><strong>${phase}</strong> <em>${length}</em></span>`)
        .join('')}</div>
      <div class="weeks">${['W8', 'W7', 'W6', 'W5', 'W4', 'W3', 'W2', 'W1', 'Release', '+1', '+2', '+3'].map((w) => `<span>${w}</span>`).join('')}</div>
      ${[
        ['Distributor chosen', 0],
        ['Cover art briefed', 1],
        ['Playlist pitches out', 4],
        ['Drop day', 8, true],
        ['First-week stats', 9],
      ]
        .map(
          ([label, week, drop]) =>
            `<div class="stone ${drop ? 'drop' : ''}" style="margin-left:${(week / 12) * 100}%"><i></i>${label}</div>`,
        )
        .join('')}`,
  },
  pricing: {
    path: 'urganize.co/pricing',
    lead: 'Pay for the roster,',
    accent: 'not the headcount.',
    body: `
      <b class="toast">One plan covers the whole team</b>
      <div class="crumb between"><span class="flat"><strong>Northline Music</strong> <b class="pill">Pro</b></span><em>7 artists</em></div>
      <div class="row head" style="grid-template-columns:1fr 230px 110px"><span>Person</span><span>Role</span><span>Artists</span></div>
      ${[
        ['DO', '#14643a', 'Dami Okafor', 'Manager', 'All 7'],
        ['TA', '#1f3a7a', 'Tobi Adeyemi', 'A&amp;R', 'All 7'],
        ['ZB', '#7a1f3a', 'Zainab Bello', 'Designer', '4'],
        ['KO', '#7a5a14', 'Kelechi Obi', 'Publicist', '3'],
      ]
        .map(
          ([initials, color, name, role, artists]) =>
            `<div class="row" style="grid-template-columns:1fr 230px 110px"><span class="who">${avatar(initials, color)}<strong>${name}</strong></span><span class="muted">${role}</span><span class="muted">${artists}</span></div>`,
        )
        .join('')}`,
  },
};

const page = ({ path, lead, accent, body }) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:YS;src:url(${url(join(FONTS, 'DMSans-Bold.ttf'))})}
@font-face{font-family:SM;src:url(${url(join(FONTS, 'DMSans-Regular.ttf'))})}
@font-face{font-family:SG;font-weight:400;src:url(${url(join(FONTS, 'DMSans-Regular.ttf'))})}
@font-face{font-family:SG;font-weight:500;src:url(${url(join(FONTS, 'DMSans-Medium.ttf'))})}
*{margin:0;box-sizing:border-box;font-style:normal}
body{width:1200px;height:630px;overflow:hidden;background:#f5f0e6;color:#1a1611;font-family:SG;font-size:17px}
.top{display:flex;justify-content:space-between;align-items:center;padding:38px 64px 0}
.top img{height:30px;filter:brightness(0)}
.top span{font-family:SM;font-size:15px;color:#6a665f}
h1{margin-top:30px;text-align:center;font-family:YS;font-weight:400;font-size:62px;line-height:1.02;letter-spacing:-.01em}
h1 span{display:block;color:#14643a}
.card{position:absolute;left:120px;right:120px;top:262px;height:460px;padding:24px 28px;border-radius:22px;background:#faf5ec;border:1px solid #e4dccb;box-shadow:0 20px 60px rgba(26,22,17,.08)}
.crumb{margin-bottom:14px;color:#4b4740}.crumb span{margin:0 8px;color:#6a665f}.crumb strong{font-weight:500;color:#1a1611;margin-right:8px}.crumb em{color:#6a665f}
.row{display:grid;align-items:center;height:52px;border-bottom:1px solid #e4dccb}
.row.tall{height:70px}
.row.head{height:36px;font-size:14px;color:#6a665f}
.row strong{font-weight:500}
.muted{color:#6a665f}.mono{font-family:SM;font-size:14px;color:#6a665f;margin-left:12px}
.task{display:flex;align-items:center;gap:14px;font-weight:500}
.task.done{font-weight:400;color:#4b4740}
.check{width:20px;height:20px;border-radius:50%;border:1.5px solid #b9b1a0}
.task.done .check{background:#14643a;border-color:#14643a}
.who{display:flex;align-items:center;gap:10px}
.av{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;color:#f5f0e6;font-size:11px;font-weight:500}
.rollout{display:flex;align-items:center;gap:12px}.rollout span{display:flex;flex-direction:column;line-height:1.3}.rollout em{color:#6a665f}
.cover{width:44px;height:44px;border-radius:6px}
.progress{display:flex;align-items:center}
.bar{display:block;width:150px;height:6px;border-radius:3px;background:#e4dccb}.bar b{display:block;height:6px;border-radius:3px;background:#14643a}
.pill{display:inline-block;padding:3px 10px;border-radius:999px;background:#d9e8dc;color:#14643a;font-size:14px;font-weight:500}
.pill.late{background:#f3e2bd;color:#7a4a00}
.pill.plain{background:#ece5d7;color:#4b4740}
.crumb.between{display:flex;justify-content:space-between;align-items:center}.crumb .flat{margin:0}
.day{padding:7px 14px;border-radius:12px;border:1px solid #b9b1a0;color:#1a1611;font-size:16px;font-weight:500}.day em{margin-right:6px}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.col{height:270px;padding:14px;border-radius:14px;background:#ece5d7}.col em{display:block;margin-bottom:12px;color:#6a665f;font-size:15px}
.col p{margin-bottom:10px;padding:11px 12px;border-radius:10px;background:#faf5ec;font-size:16px;font-weight:500;line-height:1.3}
.col.last{background:#d9e8dc}.col.last em{color:#14643a;font-weight:500}
.inbox{display:grid;grid-template-columns:270px 1fr;margin:-24px -28px;height:460px}
.side{padding:24px 16px;border-right:1px solid #e4dccb;background:#ece5d7;border-radius:22px 0 0 0}.side>p{padding:0 12px 14px}
.side strong,.open strong{font-weight:500}
.count{margin-left:6px;padding:2px 8px;border-radius:999px;background:#faf5ec;color:#6a665f;font-size:13px;font-weight:500}
.pitch{display:flex;flex-direction:column;padding:10px 12px;border-radius:12px;line-height:1.35}.pitch em{color:#6a665f}.pitch.on{background:#faf5ec}
.open{padding:28px 32px}.open p{margin:22px 0;color:#4b4740;font-size:18px;line-height:1.5}
.btn{padding:9px 20px;border-radius:999px;border:1px solid #d8cfbd;font-weight:500}.btn.yes{background:#14643a;border-color:#14643a;color:#f5f0e6}
.phase{padding:10px 16px;border-radius:12px;border:1px solid #e4dccb}.phase strong{font-weight:500}.phase em{margin-left:4px;color:#6a665f}.phase.on{background:#d9e8dc;border-color:#14643a}
.weeks{display:grid;grid-template-columns:repeat(12,1fr);margin-top:18px;padding-bottom:12px;border-bottom:1px solid #e4dccb;color:#6a665f;font-size:14px}
.stone{display:flex;align-items:center;gap:10px;margin-top:16px;white-space:nowrap}.stone i{width:9px;height:9px;transform:rotate(45deg);background:#4f9a6c}.stone.drop{font-weight:500}.stone.drop i{background:#c9962c}
.toast{position:absolute;right:-20px;top:-22px;padding:12px 20px;border-radius:14px;background:#1a1611;color:#f5f0e6;font-size:15px;font-weight:500}
</style></head><body>
<div class="top"><img src="${url(join(HOMEPAGE, 'public', 'images', 'urganize-logo.png'))}"><span>${path}</span></div>
<h1>${lead}<span>${accent}</span></h1>
<div class="card">${body}</div>
</body></html>`;

const only = process.argv.slice(2);
const names = only.length ? only : Object.keys(CARDS);
const dir = mkdtempSync(join(tmpdir(), 'urganize-share-'));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const name of names) {
    if (!CARDS[name]) throw new Error(`[share] no card called ${name}`);
    const htmlPath = join(dir, `${name}.html`);
    writeFileSync(htmlPath, page(CARDS[name]));
    await tab.goto(url(htmlPath), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    const target = join(HOMEPAGE, 'public', 'share', `${name}.jpg`);
    writeFileSync(target, await tab.screenshot({ type: 'jpeg', quality: 88 }));
    console.log(`[share] wrote ${target}`);
  }
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}

console.log('[share] now bump SHARE_CARDS_VERSION in apps/homepage/lib/seo.ts and check each alt');
