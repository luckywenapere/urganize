// Makes promo kits for curators (issue #1526). See README.md.
//
//   node tools/promo-kit/run.mjs --pending      every live curator with a playlist and no kit yet (the nightly job)
//   node tools/promo-kit/run.mjs --slug <slug>  one curator, even if they already have a kit
//   node tools/promo-kit/run.mjs --demo         the demo curator only; reads and writes nothing in production
//
//   --check       with --pending: only count who needs a kit (reads production, films nothing)
//   --reuse-takes keep takes already filmed in the work folder (for re-running after a failure)
//   --no-upload   make the files but do not upload them
//   --max <n>     at most n curators in one run (default 5)
//
// Needs: local Supabase running with every migration and supabase/local/seed.sql,
// the stand-in AI (ai-standin.mjs) and the local app on port 3100 (see README.md).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  APP_URL, DEMO_CURATOR, HERE, WORK, initialsPhoto, isSlug, isUuid, localSql, localUpload, prodDownload,
  prodList, prodSelect, prodUploadKitFile, fileUrl, sqlLit,
} from './lib.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const MODE = flag('--demo') ? 'demo' : option('--slug') ? 'slug' : flag('--pending') ? 'pending' : null;
if (!MODE) throw new Error('Usage: node run.mjs --pending | --slug <slug> | --demo  [--no-upload] [--max <n>]');
const UPLOAD = MODE !== 'demo' && !flag('--no-upload');
const MAX = Math.max(1, Number(option('--max') || 5));
const KIT_FILES = [['video.mp4', 'video/mp4'], ['story.png', 'image/png'], ['post.png', 'image/png']];
const SONG_PATH = 'songs/353797b8-a82f-40f4-bf36-43e52b9979b2/f146a68e-42e6-4ff9-827c-1de1b0abb43b-Harmattan-Gold.mp3';

// Filming needs a quiet computer: wait until it is, up to QUIET_MINUTES, then film anyway.
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const busy = () => {
  const read = () => os.cpus().reduce((sum, { times }) => [sum[0] + times.idle, sum[1] + times.idle + times.user + times.sys + times.irq], [0, 0]);
  const a = read(); pause(8000); const b = read();
  return 1 - (b[0] - a[0]) / (b[1] - a[1]);
};
const waitForQuiet = () => {
  const until = Date.now() + Number(process.env.QUIET_MINUTES || 0) * 60_000;
  let calm = 0; let said = false;
  while (Date.now() < until && calm < 2) {
    const load = busy(); const free = os.freemem() / 1024 ** 2;
    calm = load < 0.5 && free > 900 ? calm + 1 : 0;
    if (!calm && !said) { said = true; console.log(`waiting for a quiet computer (${Math.round(load * 100)}% busy, ${Math.round(free)} MB free)`); }
  }
};
const node = (script, scriptArgs, env = {}, timeoutMinutes = 15) => {
  const result = spawnSync(process.execPath, [path.join(HERE, script), ...scriptArgs], {
    stdio: 'inherit', env: { ...process.env, ...env }, timeout: timeoutMinutes * 60 * 1000,
  });
  if (result.status !== 0) throw new Error(`${script} ${scriptArgs.join(' ')} failed (${result.status ?? result.signal})`);
};
const retry = async (label, attempts, fn) => {
  for (let attempt = 1; ; attempt++) {
    try { return await fn(); } catch (error) {
      console.log(`${label}: attempt ${attempt} failed: ${error.message}`);
      if (attempt >= attempts) throw error;
    }
  }
};
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

// ── Who needs a kit ─────────────────────────────────────────────────────────
const DEMO = {
  userId: DEMO_CURATOR, name: 'Soundwave Spotlight', slug: 'soundwave-spotlight',
  bio: 'Discover the next wave of African music with Soundwave Spotlight.', photoPath: null,
  playlist: { name: 'Soundwave Spotlight Playlist', platform: 'apple_music', genres: ['afrobeats', 'afro pop', 'alternative'],
    follower_count: null, url: 'https://music.apple.com/ng/playlist/soundwave-spotlight-playlist/pl.u-zPyLmVLCeGbLk6v' },
};

async function curatorsFromProduction(onlySlug) {
  const filter = onlySlug ? `&slug=eq.${encodeURIComponent(onlySlug)}` : '';
  const profiles = await prodSelect('curator_profiles',
    `select=user_id,display_name,bio,photo_path,slug,published_at&published_at=not.is.null&slug=not.is.null${filter}&order=published_at.asc`);
  const playlists = await prodSelect('curator_playlists',
    'select=curator_user_id,name,platform,genres,follower_count,url,created_at&order=created_at.asc');
  const out = [];
  for (const p of profiles) {
    const playlist = playlists.find((pl) => pl.curator_user_id === p.user_id);
    if (!playlist || !isSlug(p.slug) || !isUuid(p.user_id) || !(p.display_name || '').trim()) continue;
    out.push({ userId: p.user_id, name: p.display_name.trim(), slug: p.slug, bio: p.bio || '', photoPath: p.photo_path, playlist });
  }
  return out;
}

async function hasKit(curator) {
  const listed = await prodList(`curator/${curator.userId}/promo/${curator.slug}`);
  const names = new Set((listed || []).map((entry) => entry.name));
  return KIT_FILES.every(([file]) => names.has(file));
}

// ── The demo, ready to film ─────────────────────────────────────────────────
/** Ask the app for every page the takes visit, so each is built before filming starts. */
async function warmApp(slug) {
  const pages = ['/manifest.webmanifest', `/pitch/${slug}`, '/home', '/chappi',
    `/home?release=00000000-0000-4000-a000-000000000031&scene=pitch&curator=${slug}`];
  for (const page of pages) {
    const started = Date.now();
    try {
      const res = await fetch(APP_URL + page, { signal: AbortSignal.timeout(15 * 60 * 1000) });
      await res.arrayBuffer();
      console.log(`warm ${page}: ${res.status} in ${Math.round((Date.now() - started) / 1000)}s`);
    } catch (error) {
      console.log(`warm ${page}: ${error.message}`);
    }
  }
}

async function prepareDemo() {
  localSql(fs.readFileSync(path.join(HERE, 'demo.sql'), 'utf8'));
  // The song on the rollout: a quiet test tone, since only its name is seen.
  const song = path.join(WORK, 'song.mp3');
  if (!fs.existsSync(song)) {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=40', '-af', 'volume=0.2',
      '-c:a', 'libmp3lame', '-b:a', '192k', song]);
  }
  await localUpload(SONG_PATH, fs.readFileSync(song), 'audio/mpeg');
  localSql(`update public.song_files set audio_bytes = ${fs.statSync(song).size} where id = 'd5906def-485d-44bf-8a10-2a9c803b9ea4';`);
}

const RESET_SQL = `begin;
delete from public.pitch_desk_answers;
delete from public.pitch_desk_questions;
delete from public.curator_earnings;
delete from public.curator_strikes;
delete from public.pitch_payments;
delete from public.playlist_pitches;
delete from public.credit_ledger where workspace_id = '00000000-0000-4000-a000-000000000010'
  and dedupe_key not in ('trial:00000000-0000-4000-a000-000000000010', 'video-demo-topup');
delete from public.urgans_conversations_folded;
delete from public.urgans_conversations;
commit;`;
// The curator's answer, for the last take. Only 'added' or 'passed' shows a reply.
const ANSWER_SQL = `update public.playlist_pitches set status = 'added',
  curator_reply = 'Love the hook and the warm keys. The second verse drags a little, but it fits our Friday mix.',
  updated_at = now() where status in ('new', 'listened');`;

/** The demo curator (c1) becomes this curator: name, bio, photo, link and one free playlist. */
async function dress(curator) {
  const dir = path.join(WORK, 'kits', curator.slug);
  if (!flag('--reuse-takes')) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'takes'), { recursive: true });

  let photoUrl = initialsPhoto(curator.name);
  let localPhoto = null;
  if (curator.photoPath && MODE !== 'demo') {
    try {
      const raw = path.join(dir, 'photo-raw');
      fs.writeFileSync(raw, await prodDownload(curator.photoPath));
      const photo = path.join(dir, 'photo.jpg');
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-vf',
        "scale='if(gt(iw,ih),-2,600)':'if(gt(iw,ih),600,-2)',crop=600:600", '-frames:v', '1', '-q:v', '2', photo]);
      fs.rmSync(raw);
      localPhoto = `curator/${DEMO_CURATOR}/photo/kit-${curator.slug}.jpg`;
      await localUpload(localPhoto, fs.readFileSync(photo), 'image/jpeg');
      photoUrl = fileUrl(photo);
    } catch (error) {
      console.log(`${curator.slug}: photo unusable, using initials (${error.message})`);
    }
  }

  const pl = curator.playlist;
  const genres = Array.isArray(pl.genres) && pl.genres.length ? `array[${pl.genres.map(sqlLit).join(',')}]::text[]` : `'{}'::text[]`;
  const out = localSql(`begin;
update public.curator_profiles set display_name = ${sqlLit(curator.name)}, bio = ${sqlLit(curator.bio)}, slug = ${sqlLit(curator.slug)},
  published_at = now(), photo_path = ${sqlLit(localPhoto)} where user_id = '${DEMO_CURATOR}';
update public.profiles set name = ${sqlLit(curator.name)} where id = '${DEMO_CURATOR}';
update public.playlist_pitches set playlist_id = null where playlist_id in (select id from public.curator_playlists where curator_user_id = '${DEMO_CURATOR}');
delete from public.curator_playlists where curator_user_id = '${DEMO_CURATOR}';
insert into public.curator_playlists (curator_user_id, name, platform, genres, follower_count, url, credit_price)
values ('${DEMO_CURATOR}', ${sqlLit(pl.name)}, ${sqlLit(pl.platform)}, ${genres}, ${Number.isFinite(pl.follower_count) ? pl.follower_count : 'null'}, ${sqlLit(pl.url)}, 0);
commit;
select id from public.curator_playlists where curator_user_id = '${DEMO_CURATOR}';`);
  const playlistId = out.trim().split(/\s+/).pop();
  if (!isUuid(playlistId)) throw new Error('could not set up the playlist');
  const current = { name: curator.name, slug: curator.slug, playlistName: pl.name, playlistId, dir, photoUrl };
  fs.writeFileSync(path.join(WORK, 'current.json'), JSON.stringify(current, null, 1));
  return current;
}

/** Frames plus their times -> a constant 30 fps clip (each frame shows the newest capture at that moment). */
function clip(dir, take) {
  const takeDir = path.join(dir, 'takes', take);
  const take_ = JSON.parse(fs.readFileSync(path.join(takeDir, 'take.json'), 'utf8'));
  const seq = path.join(takeDir, 'seq');
  fs.rmSync(seq, { recursive: true, force: true });
  fs.mkdirSync(seq);
  const count = Math.round(take_.end * 30);
  let k = 0;
  for (let i = 0; i < count; i++) {
    const t = i / 30;
    while (k + 1 < take_.frames.length && take_.frames[k + 1].t <= t) k++;
    fs.copyFileSync(path.join(takeDir, take_.frames[k].file), path.join(seq, String(i).padStart(5, '0') + '.jpg'));
  }
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-i', path.join(seq, '%05d.jpg'),
    '-vf', 'scale=980:1558:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium',
    path.join(dir, 'takes', `${take}.mp4`)]);
  fs.rmSync(takeDir, { recursive: true, force: true });
  return take_;
}

async function makeKit(curator) {
  const current = await dress(curator);
  await warmApp(curator.slug);
  const { dir } = current;
  const takes = {};
  const filmed = (take) => flag('--reuse-takes') && fs.existsSync(path.join(dir, 'takes', take, 'take.json'));
  for (const take of ['team', 'pick', 'ai']) {
    if (filmed(take)) continue;
    await retry(`${curator.slug} ${take}`, 8, () => {
      if (process.env.QUIET_MINUTES) waitForQuiet();
      localSql(RESET_SQL); // after the wait, so nothing can land in the chat in between
      node('record.mjs', [take], {}, 14);
    });
  }
  if (!filmed('answer')) {
    localSql(ANSWER_SQL);
    await retry(`${curator.slug} answer`, 4, () => { waitForQuiet(); node('record.mjs', ['answer'], {}, 10); });
  }
  for (const take of ['team', 'pick', 'ai', 'answer']) {
    const t = clip(dir, take);
    takes[take] = { end: t.end, taps: t.taps || [], ...Object.fromEntries(t.markers.map((m) => [m.id, m.t])) };
  }
  const { team, pick, ai, answer } = takes;
  for (const [take, need] of [['team', ['tapped']], ['pick', ['sheet', 'picked', 'resume']], ['ai', ['typing']]]) {
    for (const marker of need) if (typeof takes[take][marker] !== 'number') throw new Error(`${take} has no ${marker} marker`);
  }
  // Each clip window starts and stops at the same moments in every kit,
  // measured from the take's markers rather than fixed times.
  const m = {
    v1a: Math.max(0, team.tapped - 2.6), v1b: team.tapped - 0.15,
    v3a: Math.max(0, pick.sheet - 2.0), v3b: pick.picked - 0.35, // stops before picking steps the history back
    v2a: Math.max(0, pick.resume - 0.9), v2b: pick.end - 0.3,
    v6a: Math.max(0, ai.typing - 0.2), v6b: ai.end - 0.6,
    v5b: answer.end - 0.2,
    taps: { v1: team.taps, v3: pick.taps, v2: pick.taps, v6: ai.taps, v5: [{ t: 2.6, x: 50, y: 88, ease: 2.2, hold: 30 }] },
  };
  const kitFile = path.join(dir, 'kit.json');
  fs.writeFileSync(kitFile, JSON.stringify({ name: curator.name, slug: curator.slug, photo: current.photoUrl, out: dir, m }, null, 1));
  await retry(`${curator.slug} video`, 3, () => node('render.mjs', ['video'], { KIT: kitFile }, 40));
  await retry(`${curator.slug} images`, 3, () => node('render.mjs', ['images'], { KIT: kitFile }, 5));

  // Checks before anything leaves this machine.
  for (const [file] of KIT_FILES) {
    const size = fs.existsSync(path.join(dir, file)) ? fs.statSync(path.join(dir, file)).size : 0;
    if (size < 20_000) throw new Error(`${file} is missing or too small (${size} bytes)`);
  }
  const length = seconds(path.join(dir, 'video.mp4'));
  if (!(length > 35 && length < 50)) throw new Error(`video is ${length}s long`);
  // A contact sheet to look at: two frames a second.
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, 'video.mp4'), '-vf', 'fps=2,scale=135:-1,tile=21x4',
    '-frames:v', '1', path.join(dir, 'sheet.jpg')]);
  for (const name of fs.readdirSync(dir)) if (name.startsWith('_')) fs.rmSync(path.join(dir, name));
  return { dir, length };
}

// ── Run ─────────────────────────────────────────────────────────────────────
let targets;
if (MODE === 'demo') targets = [DEMO];
else if (MODE === 'slug') {
  const slug = option('--slug');
  if (!isSlug(slug)) throw new Error('Not a valid slug.');
  targets = await curatorsFromProduction(slug);
  if (!targets.length) throw new Error(`No live curator with a playlist has the link ${slug}.`);
} else {
  const all = await curatorsFromProduction();
  targets = [];
  for (const curator of all) if (!(await hasKit(curator))) targets.push(curator);
  console.log(`${all.length} live curators with a playlist; ${targets.length} without a kit.`);
  if (flag('--check')) {
    for (const curator of targets) console.log(`  needs a kit: ${curator.slug}`);
    // On GitHub, tell the next steps whether there is anything to film.
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${targets.length}\n`);
    process.exit(0);
  }
}
const skipped = targets.slice(MAX).map((c) => c.slug);
targets = targets.slice(0, MAX);
if (!targets.length) {
  console.log('Nobody needs a kit.');
  fs.writeFileSync(path.join(WORK, 'summary.json'), JSON.stringify({ made: [], failed: [], skipped }, null, 1));
  process.exit(0);
}

await prepareDemo();
const made = [];
const failed = [];
for (const curator of targets) {
  console.log(`\n── ${curator.name} (${curator.slug}) ──`);
  try {
    const { dir, length } = await makeKit(curator);
    if (UPLOAD) {
      for (const [file, type] of KIT_FILES) {
        await prodUploadKitFile(curator.userId, curator.slug, file, fs.readFileSync(path.join(dir, file)), type);
      }
      console.log(`${curator.slug}: uploaded`);
    }
    made.push({ slug: curator.slug, name: curator.name, seconds: Number(length.toFixed(1)), uploaded: UPLOAD });
  } catch (error) {
    console.log(`${curator.slug}: FAILED: ${error.message}`);
    failed.push({ slug: curator.slug, error: error.message });
  }
}
fs.writeFileSync(path.join(WORK, 'summary.json'), JSON.stringify({ made, failed, skipped }, null, 1));
console.log('\nMade:', made.map((k) => k.slug).join(', ') || 'none');
if (skipped.length) console.log('Left for the next run:', skipped.join(', '));
if (failed.length) {
  console.log('Failed:', failed.map((k) => `${k.slug} (${k.error})`).join('; '));
  process.exit(1);
}
