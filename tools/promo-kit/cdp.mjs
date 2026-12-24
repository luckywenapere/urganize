// A small Chrome DevTools Protocol driver for filming the local app (issue #1526).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_URL, PASSWORD, WORK, chromeFlags, chromePath, freePort, killTree, local, sleep } from './lib.mjs';

/** Connect to a headless Chrome started with chromeFlags(port, profile). */
export async function connect(port) {
  let target;
  for (let i = 0; i < 400 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners) fn(msg);
    }
  });
  // Every command gets an answer in time, or fails with its name, so
  // a stuck browser shows up in the log instead of hanging the take.
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    // A page load can wait on the dev server building that page for the first time.
    const seconds = method === 'Page.navigate' || method === 'Runtime.evaluate' ? 300 : 90;
    const timer = setTimeout(() => {
      pending.delete(n);
      reject(new Error(`${method} got no answer in ${seconds}s`));
    }, seconds * 1000);
    pending.set(n, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return { ws, send, evaluate, on: (fn) => listeners.push(fn) };
}

/** Open the app on a phone-size screen, in the app's light theme. */
export async function open({ width = 390, height = 844, dpr = 2 } = {}) {
  const port = await freePort();
  // A fresh folder each time: Windows can hold the last one for a moment after Chrome stops.
  const profile = path.join(WORK, 'chrome', `app-${process.pid}-${Date.now()}`);
  fs.mkdirSync(profile, { recursive: true });
  // No graphics chip: on a busy laptop it can stop drawing mid-take while the page keeps working.
  const proc = spawn(chromePath(), [...chromeFlags(port, profile), '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  const { ws, send, evaluate, on } = await connect(port);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass: true });
  // The app warms its other tabs in the background. The video never shows them,
  // and building them on the dev server can take minutes, so they stay out.
  await send('Network.setBlockedURLs', { urls: ['/team', '/sessions', '/account'].map((p) => `${APP_URL}${p}?*`).concat(`${APP_URL}/api/team-chat/unread*`) });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const page = {
    send, evaluate, sleep, on,
    async go(url) {
      console.log(`go ${url}`);
      await evaluate(`try{localStorage.setItem('urganize.theme','light')}catch(e){}; 1`).catch(() => {});
      await send('Page.navigate', { url: url.startsWith('http') ? url : APP_URL + url });
      await sleep(1500);
    },
    // Wait until visible text includes `text` (slow first compiles allowed).
    async waitText(text, ms = 300000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        const ok = await evaluate(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`).catch(() => false);
        if (ok) return;
        await sleep(500);
      }
      throw new Error('timed out waiting for: ' + text);
    },
    // Click the last visible element whose text (or aria-label) matches exactly.
    async click(text) {
      const ok = await evaluate(`(() => {
        const want = ${JSON.stringify(text)};
        const els = [...document.querySelectorAll('button, a, [role=button], [role=menuitem], [role=tab], label, input[type=checkbox], [role=checkbox], [role=option]')];
        const m = els.filter(e => (e.innerText||'').trim() === want || e.getAttribute('aria-label') === want)
          .filter(e => e.offsetParent !== null || e.getClientRects().length);
        if (!m.length) return false;
        m[m.length - 1].scrollIntoView({block:'center'}); m[m.length - 1].click(); return true;
      })()`);
      if (!ok) throw new Error('nothing to click: ' + text);
      await sleep(700);
    },
    async top() { await evaluate(`window.scrollTo(0,0); 1`); await sleep(300); },
    async close() {
      try { ws.close(); } catch {}
      killTree(proc);
      await sleep(500);
      try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    },
  };
  // If this process is stopped, take its Chrome with it.
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { killTree(proc); process.exit(1); });
  process.on('exit', () => killTree(proc));
  return page;
}

/** Sign in to the LOCAL app with a password grant, as a normal sign-in would store it. */
export async function signIn(page, email) {
  const { url, anon } = local();
  let session = {};
  for (let i = 0; i < 6 && !session.access_token; i++) {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    }).catch(() => null);
    session = res ? await res.json().catch(() => ({})) : {};
    if (!session.access_token) await sleep(5000);
  }
  if (!session.access_token) throw new Error('sign-in failed for ' + email);
  console.log(`signed in as ${email}`);
  await page.send('Storage.clearDataForOrigin', { origin: APP_URL, storageTypes: 'all' });
  await page.send('Network.clearBrowserCookies').catch(() => {});
  await page.send('Page.navigate', { url: APP_URL + '/manifest.webmanifest' });
  await sleep(1500);
  // The app's auth client keeps the session under sb-<first part of the host>-auth-token.
  const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
  await page.evaluate(`localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify(session))}); localStorage.setItem('urganize.theme','light'); 1`);
}
