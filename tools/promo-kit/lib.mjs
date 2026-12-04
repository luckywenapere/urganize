// Shared helpers for the promo kit maker (issue #1526). See README.md.
//
// Two databases are involved and they never mix:
//   LOCAL       the demo the video is filmed in (Supabase in Docker on this
//               machine or the GitHub runner). Written freely.
//   PRODUCTION  read for the curator's name, photo and first playlist, and
//               written in exactly one place: the curator's own kit folder in
//               storage (curator/<user_id>/promo/<slug>/).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..', '..');
export const WORK = process.env.PROMO_KIT_WORK || path.join(HERE, '.work');
export const ASSETS = path.join(HERE, 'assets');
export const BUCKET = 'release-assets';
export const DB_CONTAINER = 'supabase_db_urganize-local';
export const APP_PORT = process.env.LOCAL_TEST_PORT || '3100';
export const APP_URL = `http://localhost:${APP_PORT}`;
// The demo curator every kit is filmed as, then dressed as the real one.
export const DEMO_CURATOR = '00000000-0000-4000-a000-0000000000c1';
export const DEMO_RELEASE = '00000000-0000-4000-a000-000000000031';
export const PASSWORD = 'Local-rz4BgKBeRTFyxF';

fs.mkdirSync(WORK, { recursive: true });

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const fileUrl = (p) => pathToFileURL(p).href;
export const isSlug = (s) => typeof s === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60;
export const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s || '');
export const sqlLit = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
export const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Fill {{TOKEN}} placeholders in one pass, so a name can never be read as a token. */
export function fillTemplate(html, values) {
  return html.replace(/\{\{([A-Z]+)\}\}/g, (match, key) => (key in values ? values[key] : match));
}

export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = process.platform === 'win32'
    ? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe']
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH.');
  return found;
}

/** A debugging port nobody else is using, so a Chrome left behind is never reused. */
export async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
    server.on('error', reject);
  });
}

/** Flags every headless Chrome here starts with. Linux runners have no usable sandbox. */
export function chromeFlags(port, profile) {
  const flags = [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--headless=new',
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio'];
  if (process.platform === 'linux') flags.push('--no-sandbox', '--disable-dev-shm-usage');
  return flags;
}

/** Stop a Chrome and every process it started (Windows leaves children behind otherwise). */
export function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  else proc.kill('SIGKILL');
}

export function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npx', ...opts });
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited with ${result.status}`);
  return result;
}

// ── Local ───────────────────────────────────────────────────────────────────
let localCache = null;
export function local() {
  if (localCache) return localCache;
  const result = spawnSync('npx', ['-y', 'supabase@2', 'status', '-o', 'json'], {
    cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32',
  });
  const text = result.stdout || '';
  const start = text.indexOf('{');
  if (result.status !== 0 || start < 0) throw new Error('Local Supabase is not running: ' + (result.stderr || text).slice(0, 400));
  const status = JSON.parse(text.slice(start, text.lastIndexOf('}') + 1));
  const url = status.API_URL;
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error('Refusing: local Supabase URL is not local: ' + url);
  localCache = { url, anon: status.ANON_KEY, service: status.SERVICE_ROLE_KEY };
  return localCache;
}

/** Run SQL on the LOCAL database only (the Docker container), and return its rows as text. */
export function localSql(sql) {
  return execFileSync('docker', ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-d', 'postgres', '-q', '-X', '-tA', '-v', 'ON_ERROR_STOP=1'],
    { input: sql, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

export async function localUpload(objectPath, body, contentType) {
  const { url, service } = local();
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST', headers: { Authorization: `Bearer ${service}`, apikey: service, 'content-type': contentType, 'x-upsert': 'true' }, body,
  });
  if (!res.ok) throw new Error(`local upload ${objectPath}: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

// ── Production ──────────────────────────────────────────────────────────────
let prodCache = null;
/**
 * The production Supabase URL and service key. On GitHub they come from the
 * repository secrets. On Oyin's laptop they are looked up with his Supabase
 * access token, as the earlier hand-run scripts did.
 */
export async function prod() {
  if (prodCache) return prodCache;
  let url = process.env.PROD_SUPABASE_URL || '';
  let key = process.env.PROD_SUPABASE_SERVICE_ROLE_KEY || '';
  if ((!url || !key) && process.platform === 'win32') {
    const ref = process.env.PROD_SUPABASE_REF || 'jsueloedjwpfiyzfoutv';
    const token = execFileSync('powershell.exe', ['-NoProfile', '-Command',
      "[Environment]::GetEnvironmentVariable('SUPABASE_ACCESS_TOKEN','User')"]).toString().trim();
    if (token) {
      const keys = await (await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`,
        { headers: { Authorization: `Bearer ${token}` } })).json();
      key = keys.find?.((k) => k.name === 'service_role')?.api_key || '';
      url = `https://${ref}.supabase.co`;
    }
  }
  if (!url || !key) throw new Error('Production is not configured: set PROD_SUPABASE_URL and PROD_SUPABASE_SERVICE_ROLE_KEY.');
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) throw new Error('PROD_SUPABASE_URL does not look like a Supabase project URL.');
  prodCache = { url, key };
  return prodCache;
}

async function prodFetch(pathAndQuery, init = {}) {
  const { url, key } = await prod();
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url + pathAndQuery, {
        ...init, headers: { Authorization: `Bearer ${key}`, apikey: key, ...(init.headers || {}) },
      });
      if (res.status >= 500 && attempt < 4) throw new Error('server ' + res.status);
      return res;
    } catch (error) {
      if (attempt >= 4) throw error;
      await sleep(2000 * attempt);
    }
  }
}

/** A read-only select on production through the REST API. */
export async function prodSelect(table, query) {
  const res = await prodFetch(`/rest/v1/${table}?${query}`);
  if (!res.ok) throw new Error(`read ${table}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function prodList(prefix) {
  const res = await prodFetch(`/storage/v1/object/list/${BUCKET}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prefix, limit: 50, offset: 0 }),
  });
  if (!res.ok) throw new Error(`list ${prefix}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function prodDownload(objectPath) {
  const res = await prodFetch(`/storage/v1/object/${BUCKET}/${objectPath}`);
  if (!res.ok) throw new Error(`download ${objectPath}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** The ONLY production write: one file into a curator's own kit folder. */
export async function prodUploadKitFile(userId, slug, file, body, contentType) {
  if (!isUuid(userId) || !isSlug(slug) || !['video.mp4', 'story.png', 'post.png'].includes(file)) {
    throw new Error('Refusing an upload outside a promo kit folder.');
  }
  const objectPath = `curator/${userId}/promo/${slug}/${file}`;
  const res = await prodFetch(`/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST', headers: { 'content-type': contentType, 'x-upsert': 'true' }, body,
  });
  if (!res.ok) throw new Error(`upload ${objectPath}: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

/** A round photo stand-in for a curator with no photo: their initials. */
export function initialsPhoto(name) {
  const letters = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'U';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#1d4a2f"/>`
    + `<text x="300" y="300" dy=".35em" text-anchor="middle" font-family="DM Sans, Arial, sans-serif" font-size="230" font-weight="700" fill="#f5f0e6">${escHtml(letters)}</text></svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
