// Films one take of the pitching flow on the local app, as a live screencast of
// a phone-size screen (issue #1526). run.mjs calls it once per take:
//   team    the curator's page, tapping "Pitch to <name>"
//   pick    picking the song in the pitch composer, then sending
//   ai      asking Chappi to pitch, and approving its card
//   answer  the curator's answer on the rollout
// Usage: node record.mjs <take>   (reads WORK/current.json)
// Writes frames and take.json (frame times plus markers) to <kit>/takes/<take>/.
import fs from 'node:fs';
import path from 'node:path';
import { open, signIn } from './cdp.mjs';
import { APP_URL, DEMO_RELEASE, WORK, sleep } from './lib.mjs';

const TAKE = process.argv[2];
if (!['team', 'pick', 'ai', 'answer'].includes(TAKE)) throw new Error('take?');
const CUR = JSON.parse(fs.readFileSync(path.join(WORK, 'current.json'), 'utf8'));
const NAME = CUR.name;
const SLUG = CUR.slug;
const PITCH_TO = `Pitch to ${NAME}`;
const DIR = path.join(CUR.dir, 'takes', TAKE);
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });
const REL = `/dashboard?release=${DEMO_RELEASE}`;
const W = 390;
const H = 620;
const DPR = 980 / 390;

const page = await open({ width: W, height: H, dpr: DPR });
// Give up (and close Chrome) well before run.mjs would stop this take.
const deadline = setTimeout(async () => {
  console.error(`${TAKE}: took too long`);
  await page.close();
  process.exit(1);
}, Number(process.env.TAKE_MINUTES || 12) * 60 * 1000);
deadline.unref();
await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });

// Runs in every document: the touch dot, no dev badge, the production address
// in place of the local one, and less on screen than a real visit.
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
(() => {
  const css = 'nextjs-portal{display:none!important}' +
    '#__tap{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
    'background:rgba(13,18,14,.22);border:3px solid rgba(255,255,255,.95);box-shadow:0 4px 18px rgba(0,0,0,.25);' +
    'pointer-events:none;z-index:2147483647;opacity:0;transition:transform .5s cubic-bezier(.3,.7,.2,1),opacity .25s;}' +
    '#__tap.down{animation:__press .38s ease-out}' +
    '@keyframes __press{0%{scale:1}40%{scale:.72;background:rgba(13,18,14,.38)}100%{scale:1}}';
  const swap = (root) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      if (n.nodeValue.includes(${JSON.stringify(APP_URL)})) n.nodeValue = n.nodeValue.split(${JSON.stringify(APP_URL)}).join('https://studio.urganize.app');
      // Curator money lines stay out of videos (agreed in #908).
      const t = n.nodeValue.trim(), el = n.parentElement;
      if (el && (/^₦[0-9,]+ for your reply$/.test(t) || t === 'Paid on reply')) {
        const chip = el.closest('span,div,p,small') || el; chip.style.visibility = 'hidden';
      }
    }
    // This video is only about pitching a curator: the AI chat bar, its
    // disclaimer and the Spotify and Apple Music editors section are hidden.
    const inp = document.querySelector('input[aria-label="Message AI"]');
    if (inp && !location.pathname.includes('/urgans')) {
      let a = inp;
      while (a && a !== document.body && getComputedStyle(a).position !== 'fixed') a = a.parentElement;
      (a && a !== document.body ? a : inp.closest('form') || inp.parentElement).style.display = 'none';
    }
    for (const e of document.querySelectorAll('p,span,div,small')) {
      if (e.children.length === 0 && (e.textContent || '').trim().startsWith('AI can get things wrong')) e.style.display = 'none';
    }
    for (const h of document.querySelectorAll('h2,h3,h4')) {
      if ((h.textContent || '').trim() !== 'Spotify & Apple Music') continue;
      let box = h.parentElement;
      while (box && box.parentElement && !(box.textContent || '').includes('Pitch to their editors')) box = box.parentElement;
      if (box && !(box.textContent || '').includes('Send to curators')) box.style.display = 'none';
    }
  };
  const boot = () => {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    const d = document.createElement('div'); d.id = '__tap'; document.body.appendChild(d);
    swap(document.body);
    new MutationObserver(() => swap(document.body)).observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();` });

// ── capture ──
const frames = [];
const markers = [];
let capturing = false;
let t0 = 0;
page.on((msg) => {
  if (msg.method !== 'Page.screencastFrame') return;
  const { data, sessionId } = msg.params;
  page.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  if (!capturing) return;
  const t = (Date.now() - t0) / 1000;
  const file = String(frames.length).padStart(5, '0') + '.jpg';
  fs.writeFileSync(path.join(DIR, file), Buffer.from(data, 'base64'));
  frames.push({ file, t });
});
async function startCapture() {
  t0 = Date.now();
  capturing = true;
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 980, maxHeight: 1558, everyNthFrame: 1 });
  // A frame now, even if nothing repaints.
  await page.evaluate(`document.body.style.outline='0px solid transparent'; requestAnimationFrame(()=>document.body.style.outline=''); 1`);
}
async function stopCapture() {
  const end = (Date.now() - t0) / 1000;
  capturing = false;
  await page.send('Page.stopScreencast');
  fs.writeFileSync(path.join(DIR, 'take.json'), JSON.stringify({ end, frames, markers }, null, 1));
  console.log(TAKE, 'frames', frames.length, 'seconds', end.toFixed(1));
  if (frames.length < 10) throw new Error(`${TAKE}: only ${frames.length} frames were captured`);
}
const mark = (id) => { markers.push({ id, t: (Date.now() - t0) / 1000 }); console.log('mark', id, markers.at(-1).t.toFixed(1)); };

// ── gestures ──
// Find the element (a JS expression returning it), move the dot over it, press, click.
async function tap(findExpr, { click = true } = {}) {
  const at = await page.evaluate(`(() => { const el = (${findExpr}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  if (!at) throw new Error('tap target missing: ' + findExpr);
  await page.evaluate(`(() => { const d = document.getElementById('__tap'); d.style.opacity = 1; d.style.transform = 'translate(${at.x}px, ${at.y}px)'; return 1; })()`);
  await sleep(620);
  await page.evaluate(`(() => { const d = document.getElementById('__tap'); d.classList.remove('down'); void d.offsetWidth; d.classList.add('down'); return 1; })()`);
  await sleep(170);
  if (click) await page.evaluate(`(() => { const el = (${findExpr}); el.click(); return 1; })()`);
  await sleep(320);
  await page.evaluate(`(() => { document.getElementById('__tap').style.opacity = 0; return 1; })()`);
}
// Park the dot somewhere (start of a take) without pressing.
async function dotAt(x, y) {
  await page.evaluate(`(() => { const d = document.getElementById('__tap'); d.style.transition = 'none'; d.style.transform = 'translate(${x}px, ${y}px)'; d.style.opacity = 0; void d.offsetWidth; d.style.transition = ''; return 1; })()`);
}
const byText = (t, sel = 'button,a,[role=button],[role=menuitem],label') =>
  `[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => (e.innerText||'').trim() === ${JSON.stringify(t)} || e.getAttribute('aria-label') === ${JSON.stringify(t)}).filter(e => e.getClientRects().length).pop()`;
const containing = (t, sel = 'button,label,[role=checkbox]') =>
  `[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => (e.innerText||'').includes(${JSON.stringify(t)})).filter(e => e.getClientRects().length).pop()`;
const heading = (t) => `[...document.querySelectorAll('h1,h2,h3,h4,p,span')].find(e => (e.innerText||'').trim() === ${JSON.stringify(t)})`;

// Smoothly scroll so `findExpr` sits `offset` px from the top of the screen.
async function scrollToEl(findExpr, offset = 110, ms = 900) {
  await page.evaluate(`new Promise(res => { const el = (${findExpr}); if (!el) return res(0);
    const start = window.scrollY, target = Math.max(0, start + el.getBoundingClientRect().top - ${offset});
    const t0 = performance.now(); const ease = p => p < .5 ? 2*p*p : 1 - Math.pow(-2*p + 2, 2) / 2;
    const step = (now) => { const p = Math.min(1, (now - t0) / ${ms}); window.scrollTo(0, start + (target - start) * ease(p)); p < 1 ? requestAnimationFrame(step) : res(1); };
    requestAnimationFrame(step); })`);
  await sleep(150);
}
async function typeInto(findExpr, text, perChar = 45) {
  await page.evaluate(`(() => { const el = (${findExpr}); el.focus(); return 1; })()`);
  for (const ch of text) { await page.send('Input.insertText', { text: ch }); await sleep(perChar); }
}
async function waitFor(expr, ms = Number(process.env.WAIT_SECONDS || 180) * 1000) {
  console.log(`${TAKE}: waiting for ${expr.slice(0, 90)}`);
  const s = Date.now();
  while (Date.now() - s < ms) {
    if (await page.evaluate(`!!(${expr})`).catch(() => false)) return;
    await sleep(300);
  }
  // Keep a picture of the stuck screen for whoever reads the log.
  try {
    const shot = await page.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(path.join(CUR.dir, `stuck-${TAKE}.png`), Buffer.from(shot.data, 'base64'));
    console.log(`${TAKE}: stuck screen saved, url ${await page.evaluate('location.href').catch(() => '?')}`);
  } catch {}
  throw new Error('timed out: ' + expr);
}

try {
  if (TAKE === 'team') {
    await signIn(page, 'owner@test.localhost');
    const PAGE = '/pitch/' + SLUG;
    const ready = `document.body.innerText.includes('Story, credits, bio') && document.body.innerText.includes('Send to 1')`;
    // Off camera: walk the whole path once so every page is warm.
    await page.go(PAGE); await page.waitText(PITCH_TO); await sleep(2500);
    await page.click(PITCH_TO); await waitFor(ready); await sleep(2000);
    // The take starts on the curator's page, as an artist arriving from their post.
    await page.go(PAGE); await page.waitText(PITCH_TO); await sleep(4000);
    await page.top();
    await dotAt(200, 420);
    await sleep(800);
    await startCapture();
    mark('open');
    await sleep(2200);
    await scrollToEl(byText(PITCH_TO, 'a,button'), 380, 1400);
    await sleep(900);
    await tap(byText(PITCH_TO, 'a,button'));
    mark('tapped');
    await waitFor(ready, 60000);
    mark('landed');
    await sleep(1500);
    await stopCapture();
  }

  if (TAKE === 'pick') {
    // The song is already on the rollout: pick it, then send.
    await signIn(page, 'owner@test.localhost');
    await page.go(REL + '&scene=pitch&curator=' + SLUG);
    // Picking a song closes the sheet with a history step back; give it a page to land on.
    await waitFor('document.body.innerText.includes("Version 1")');
    await page.go(REL + '&scene=pitch&curator=' + SLUG);
    await waitFor(`document.body.innerText.includes('Version 1')`);
    await sleep(2500);
    await scrollToEl(heading('Send to curators'), 70, 10);
    await sleep(800);
    await dotAt(200, 300);
    await startCapture();
    mark('start');
    await sleep(1600);
    await tap(containing('Change', 'button'));
    await waitFor(`document.body.innerText.includes('Which song?')`, 20000);
    mark('sheet');
    await sleep(2200);
    await tap(`[...document.querySelectorAll('button,label,[role=radio],[role=button]')].filter(e => (e.innerText||'').includes('Harmattan Gold') && (e.innerText||'').includes('Version 1')).filter(e => e.getClientRects().length).pop()`);
    mark('picked');
    await sleep(900);
    // Picking steps the history back; come back to the composer off camera (cut in the edit).
    if (!(await page.evaluate("location.href.includes('scene=pitch')"))) {
      await page.go(REL + '&scene=pitch&curator=' + SLUG);
      await waitFor(`document.body.innerText.includes('Version 1')`);
      await sleep(1800);
      await scrollToEl(heading('Send to curators'), 70, 10);
      await sleep(900);
    }
    mark('resume');
    await sleep(1400);
    await tap(containing('Send to', 'button'));
    await waitFor(`document.body.innerText.includes('Sent to 1')`, 30000);
    mark('sent');
    await sleep(3400);
    await stopCapture();
  }

  if (TAKE === 'ai') {
    // Pitch by asking: the assistant proposes the pitch, the artist approves the card.
    await signIn(page, 'owner@test.localhost');
    await page.go('/dashboard/urgans');
    await waitFor(`document.body.innerText.includes('What do you need?')`);
    await sleep(6000);
    await waitFor(`document.body.innerText.includes('What do you need?')`);
    await sleep(2000);
    // Off camera: close the invite-your-team banner so the chat leads.
    await page.evaluate(`(() => { const t=[...document.querySelectorAll('p,span,div')].find(e => e.children.length===0 && (e.textContent||'').trim().startsWith('Get more out of Urganize')); let c=t; for (let i=0;i<4&&c;i++){ c=c.parentElement; const b=c&&[...c.querySelectorAll('button')].find(x => !(x.innerText||'').trim()); if (b) { b.click(); break; } } return 1; })()`);
    await sleep(800);
    await dotAt(200, 560);
    await startCapture();
    mark('start');
    await sleep(1200);
    const box = `document.querySelector('[aria-label="Message AI"]:not(label)')`;
    await tap(box, { click: false });
    mark('typing');
    await typeInto(box, `Pitch Harmattan Gold to ${NAME}`, 55);
    await sleep(700);
    mark('ask');
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: String.fromCharCode(13) });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await waitFor(`[...document.querySelectorAll('button')].some(b => (b.innerText||'').trim() === 'Send pitch')`, 60000);
    mark('card');
    await sleep(2600);
    await tap(byText('Send pitch', 'button'));
    mark('approved');
    await waitFor(`document.body.innerText.includes('Done.')`, 60000);
    mark('done');
    await sleep(3600);
    await stopCapture();
  }

  if (TAKE === 'answer') {
    await signIn(page, 'owner@test.localhost');
    await page.go(REL + '&scene=pitch&curator=' + SLUG);
    await waitFor(`document.body.innerText.includes('Love the hook')`);
    await sleep(1500);
    // Off camera: un-pick the curator, or a sticky 'Send to 1' bar sits over the answer.
    await page.evaluate(`(() => { const el = [...document.querySelectorAll('button,label,[role=checkbox]')].filter(e => (e.innerText||'').includes(${JSON.stringify(CUR.playlistName)})).pop(); el && el.click(); return 1; })()`);
    await waitFor(`!document.body.innerText.includes('Send to 1')`, 10000);
    await sleep(2500);
    await scrollToEl(heading('Send to curators'), 90, 10);
    await sleep(800);
    await dotAt(200, 420);
    await startCapture();
    mark('answer');
    await sleep(1200);
    await scrollToEl(heading('Answers'), 120, 1200);
    await sleep(5000);
    await stopCapture();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await page.close();
  // Nothing else should keep this process alive once the take is saved.
  process.exit(process.exitCode ?? 0);
}
