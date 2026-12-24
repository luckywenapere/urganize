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
import { open, signIn as startSession } from './cdp.mjs';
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
const REL = `/home?release=${DEMO_RELEASE}`;
const W = 390;
const H = 620;
const DPR = 980 / 390;

const page = await open({ width: W, height: H, dpr: DPR });
// Remember who is signed in and which page is open, so a dropped session can be put back.
let account = null; let lastUrl = '/home'; let relogins = 0;
const signIn = async (p, email) => { account = email; await startSession(p, email); };
const openUrl = page.go;
page.go = (url) => { lastUrl = url; return openUrl(url); };
// Give up (and close Chrome) well before run.mjs would stop this take.
const deadline = setTimeout(async () => {
  console.error(`${TAKE}: took too long`);
  await page.close();
  process.exit(1);
}, Number(process.env.TAKE_MINUTES || 12) * 60 * 1000);
deadline.unref();
await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });

// Runs in every document: the touch dot, no dev badge, the production address
// in place of the local one, and less on screen than a real visit.
await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `
(() => {
  // One tab, one user: a sign-in lock left behind by a fast reload would hold the page on its placeholders.
  try { navigator.locks.request = async (name, options, fn) => (fn || options)({ name, mode: 'exclusive' }); } catch (e) {}
  // The cookie question is already answered (no), so it never covers a take.
  try { localStorage.setItem('urganize.theme','light'); localStorage.setItem('urganize.consent', JSON.stringify({ v: 1, choice: 'rejected', at: Date.now() - 1000 })); } catch (e) {}
  const css = 'nextjs-portal{display:none!important}' +
    '#__tap{position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
    'background:rgba(13,18,14,.22);border:3px solid rgba(255,255,255,.95);box-shadow:0 4px 18px rgba(0,0,0,.25);' +
    'pointer-events:none;z-index:2147483647;opacity:0;transition:transform .5s cubic-bezier(.3,.7,.2,1),opacity .25s;}' +
    '#__tap.down{animation:__press .38s ease-out}' +
    '@keyframes __press{0%{scale:1}40%{scale:.72;background:rgba(13,18,14,.38)}100%{scale:1}}';
  const swap = (root) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      if (n.nodeValue.includes(${JSON.stringify(APP_URL)})) n.nodeValue = n.nodeValue.split(${JSON.stringify(APP_URL)}).join('https://urganize.co');
      // Curator money lines stay out of videos (agreed in #908).
      const t = n.nodeValue.trim(), el = n.parentElement;
      if (el && (/^₦[0-9,]+ for your reply$/.test(t) || t === 'Paid on reply')) {
        const chip = el.closest('span,div,p,small') || el; chip.style.visibility = 'hidden';
      }
    }
    // This video is only about pitching a curator: the AI chat bar, its
    // disclaimer and the Spotify and Apple Music editors section are hidden.
    const inp = document.querySelector('input[aria-label="Message Chappi"]');
    if (inp && !location.pathname.includes('/chappi')) {
      let a = inp;
      while (a && a !== document.body && getComputedStyle(a).position !== 'fixed') a = a.parentElement;
      (a && a !== document.body ? a : inp.closest('form') || inp.parentElement).style.display = 'none';
    }
    for (const e of document.querySelectorAll('p,span,div,small')) {
      if (e.children.length === 0 && (e.textContent || '').trim().startsWith('Chappi can get things wrong')) e.style.display = 'none';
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
const taps = [];
let capturing = false;
let lastFrameAt = 0;
let t0 = 0;
page.on((msg) => {
  if (msg.method !== 'Page.screencastFrame') return;
  const { data, sessionId } = msg.params;
  page.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  lastFrameAt = Date.now();
  if (!capturing) return;
  // When Chrome painted it, not when it reached us: on a busy laptop those can
  // be seconds apart, and the clip would run behind the taps.
  const painted = msg.params.metadata?.timestamp ? msg.params.metadata.timestamp * 1000 : Date.now();
  const t = Math.max(0, (painted - t0) / 1000);
  const file = String(frames.length).padStart(5, '0') + '.jpg';
  fs.writeFileSync(path.join(DIR, file), Buffer.from(data, 'base64'));
  frames.push({ file, t });
});
async function keepFrames() {
  // Chrome only sends a frame when something repaints. A 1px dot that flickers
  // between two invisible shades keeps frames coming on a still screen.
  await page.evaluate(`(() => { if (window.__tick) return 1; const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;pointer-events:none;z-index:2147483646';
    document.body.appendChild(d); let k = 0;
    window.__tick = () => { k ^= 1; d.style.background = k ? 'rgba(0,0,0,.01)' : 'rgba(0,0,0,.02)'; requestAnimationFrame(window.__tick); };
    requestAnimationFrame(window.__tick); return 1; })()`);
}
const SCREENCAST = { format: 'jpeg', quality: 92, maxWidth: 980, maxHeight: 1558, everyNthFrame: 1 };
// After a page load the camera can stay on the old page and film nothing.
// Point it at this page again until pictures really arrive.
let starting = false;
let nudging = false;
async function liveCamera() {
  const had = frames.length;
  starting = true; // the watchdog keeps out while this runs
  while (nudging) await sleep(50);
  try {
  for (let go = 1; go <= 8; go++) {
    await page.send('Page.stopScreencast').catch(() => {});
    await page.send('Page.bringToFront').catch(() => {});
    await page.send('Page.startScreencast', SCREENCAST).catch(() => {}); // 'already active' is fine
    await keepFrames();
    for (let i = 0; i < 60 && frames.length < had + 5; i++) await sleep(50);
    if (frames.length >= had + 5) { console.log(`${TAKE}: camera live (start ${go})`); return; }
  }
  throw new Error(`${TAKE}: the camera films nothing`);
  } finally { starting = false; lastFrameAt = Date.now(); }
}
// The camera sometimes stops by itself on a busy laptop. Start it again as soon as pictures stop coming.
let nudged = 0;
setInterval(async () => {
  if (!capturing || starting || nudging || Date.now() - lastFrameAt < 500 || Date.now() - nudged < 1500) return;
  nudging = true; nudged = Date.now();
  await page.send('Page.stopScreencast').catch(() => {});
  if (capturing) await page.send('Page.startScreencast', SCREENCAST).catch(() => {});
  await keepFrames().catch(() => {});
  nudging = false;
}, 150).unref();
async function startCapture() {
  t0 = Date.now();
  capturing = true;
  await liveCamera();
}
async function stopCapture() {
  const end = (Date.now() - t0) / 1000;
  capturing = false;
  await page.send('Page.stopScreencast');
  fs.writeFileSync(path.join(DIR, 'take.json'), JSON.stringify({ end, frames, markers, taps }, null, 1));
  console.log(TAKE, 'frames', frames.length, 'seconds', end.toFixed(1));
  // A busy laptop films a slideshow: taps land before the screen has caught up.
  // Throw that take away (run.mjs tries again) rather than put it in a video.
  const gaps = frames.slice(1).map((f, i) => ({ at: f.t, gap: f.t - frames[i].t }));
  const resume = markers.find((m) => m.id === 'resume')?.t ?? 0;
  const picked = markers.find((m) => m.id === 'picked')?.t ?? Infinity;
  const tapped = markers.find((m) => m.id === 'tapped')?.t ?? Infinity; // the page load after it is never shown
  // Only the parts run.mjs puts on screen count (its windows, a touch wider).
  const shown = (t) => t < tapped && (t < picked - 0.35 || t > resume - 0.9);
  const bad = gaps.filter((g) => g.gap > 0.12 && shown(g.at - g.gap / 2)
    && taps.some((p) => g.at > p.t - 0.8 && g.at - g.gap < p.t + 0.6)); // a still screen may pause; a moving one may not
  const slow = bad.reduce((sum, g) => sum + g.gap, 0);
  for (const g of bad) console.log(`${TAKE}: still for ${g.gap.toFixed(2)}s at ${g.at.toFixed(1)}s`);
  // 'tapped' is where the video cuts away, so only the picture before it matters (the gap check covers that).
  const unseen = TAKE === 'pick' ? ['landed', 'tapped', 'start'] : ['landed', 'tapped']; // the song clip begins 2 s before the sheet
  const late = markers.filter((m) => !unseen.includes(m.id) && !(m.t >= picked && m.t < resume) && !frames.some((f) => f.t >= m.t && f.t < m.t + 0.5)).map((m) => m.id);
  const behind = late.length > 0;
  console.log(`${TAKE}: ${slow.toFixed(1)}s of stutter`);
  if (behind) console.log(`${TAKE}: nothing on screen for ${late.join(', ')}; marks ${markers.map((m) => `${m.id} ${m.t.toFixed(1)}`).join(', ')}; last frame ${frames.at(-1)?.t.toFixed(1)}`);
  if (slow > Number(process.env.MAX_STUTTER || 1.5) || bad.some((g) => g.gap > 0.6) || behind) { // one long freeze shows more than a few short ones
    fs.rmSync(path.join(DIR, 'take.json'), { force: true }); // so --reuse-takes never picks up a rejected take
    throw new Error(`${TAKE}: too choppy to use (${slow.toFixed(1)}s of stutter${behind ? ', screen behind the taps' : ''})`);
  }
  if (frames.length < 3) throw new Error(`${TAKE}: only ${frames.length} frames were captured`);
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
  // Where the tap landed, as a share of the screen: the edit pushes in on it.
  if (capturing) taps.push({ t: (Date.now() - t0) / 1000, x: (at.x / W) * 100, y: (at.y / H) * 100 });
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
  // The app may scroll inside a panel rather than the page: scroll whichever holds the element.
  await page.evaluate(`new Promise(res => { const el = (${findExpr}); if (!el) return res(0);
    let box = el.parentElement;
    while (box && box !== document.body) {
      const o = getComputedStyle(box).overflowY;
      if ((o === 'auto' || o === 'scroll') && box.scrollHeight > box.clientHeight + 2) break;
      box = box.parentElement;
    }
    const scroller = box && box !== document.body ? box : document.scrollingElement;
    const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
    const start = scroller.scrollTop, target = Math.max(0, start + el.getBoundingClientRect().top - top - ${offset});
    const t0 = performance.now(); const ease = p => p < .5 ? 2*p*p : 1 - Math.pow(-2*p + 2, 2) / 2;
    const step = (now) => { const p = Math.min(1, (now - t0) / ${ms}); scroller.scrollTop = start + (target - start) * ease(p); p < 1 ? requestAnimationFrame(step) : res(1); };
    requestAnimationFrame(step); })`);
  await sleep(150);
}
async function typeInto(findExpr, text, perChar = 45) {
  await page.evaluate(`(() => { const el = (${findExpr}); el.focus(); return 1; })()`);
  for (const ch of text) { await page.send('Input.insertText', { text: ch }); await sleep(perChar); }
}
// Open the pitch page; if it sticks on its placeholders, load it again.
async function openPitch() {
  for (let load = 1; ; load++) {
    // Never load it on top of itself: that can lock the page for good. Step through a tiny page of the app first
    // (the camera follows that). A locked page needs a blank one, which gives it a fresh process.
    const between = load === 1 ? APP_URL + '/manifest.webmanifest' : 'about:blank';
    await Promise.race([page.send('Page.navigate', { url: between }).catch(() => {}), sleep(15_000)]);
    await sleep(1000);
    const went = await Promise.race([
      page.go(REL + '&scene=pitch&curator=' + SLUG).then(() => 'ok', (error) => error.message),
      sleep(60_000).then(() => 'no answer'),
    ]);
    if (went !== 'ok') throw new Error(`${TAKE}: the page locked up (${went})`);
    try { await waitFor(`document.body.innerText.includes('Version 1')`, load < 4 ? 50_000 : undefined); return; }
    catch (error) { if (load >= 4) throw error; console.log(`${TAKE}: page stuck, loading it again (${load})`); }
  }
}
async function waitFor(expr, ms = Number(process.env.WAIT_SECONDS || 180) * 1000) {
  console.log(`${TAKE}: waiting for ${expr.slice(0, 90)}`);
  const s = Date.now();
  while (Date.now() - s < ms) {
    // A slow start can drop the session: sign in again and go back to the same page.
    if (account && relogins < 3 && await Promise.race([page.evaluate("location.pathname === '/login'").catch(() => false), sleep(20_000)])) {
      relogins++;
      console.log(`${TAKE}: signed out, signing in again (${relogins})`);
      await startSession(page, account); await openUrl(lastUrl);
    }
    if (await Promise.race([page.evaluate(`!!(${expr})`).catch(() => false), sleep(20_000)])) return;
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
    await openPitch();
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
      await openPitch();
      await sleep(1800);
      await scrollToEl(heading('Send to curators'), 70, 10);
      await sleep(900);
    }
    await liveCamera(); // the page was loaded again off camera
    await sleep(1300); // the video starts 0.9 s before 'resume'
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
    await page.go('/chappi');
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
    const box = `document.querySelector('[aria-label="Message Chappi"]:not(label)')`;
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
