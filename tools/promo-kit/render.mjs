// Turns one curator's takes into their kit files (issue #1526).
//   node render.mjs video    scene.html rendered frame by frame (exact 30 fps),
//                            with the music, into video.mp4
//   node render.mjs images   story.png (9:16) and post.png (1:1)
// Reads <kit>/kit.json, written by run.mjs. One Chrome per call: several
// renders in one Chrome have hung before.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { connect } from './cdp.mjs';
import { ASSETS, HERE, WORK, chromeFlags, chromePath, escHtml, freePort, killTree, fileUrl, fillTemplate, sleep } from './lib.mjs';

const MODE = process.argv[2];
const KIT = JSON.parse(fs.readFileSync(process.env.KIT, 'utf8'));
const FPS = 30;
const PORT = await freePort();
const profile = path.join(WORK, 'chrome', `${MODE}-${process.pid}-${Date.now()}`);
fs.mkdirSync(profile, { recursive: true });

const values = {
  M: JSON.stringify(KIT.m),
  NAME: escHtml(KIT.name),
  SLUG: KIT.slug,
  PHOTO: KIT.photo,
  WORDMARK: fileUrl(path.join(ASSETS, 'wordmark.png')),
  TAKES: fileUrl(path.join(KIT.out, 'takes')),
};
const page = (template) => {
  const file = path.join(KIT.out, `_${template}`);
  fs.writeFileSync(file, fillTemplate(fs.readFileSync(path.join(HERE, template), 'utf8'), values));
  return file;
};

const chrome = spawn(chromePath(), [...chromeFlags(PORT, profile), ...(MODE === 'video' ? ['--window-size=1080,1920'] : []),
  '--force-device-scale-factor=1', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { killTree(chrome); process.exit(1); });
const { ws, send, evaluate } = await connect(PORT);
console.log(`${MODE}: Chrome is up`);
await send('Page.enable');
await send('Page.bringToFront').catch(() => {});
const ready = async () => {
  await evaluate('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))');
  await evaluate('window.fitAll && fitAll(); 1');
};

try {
  if (MODE === 'video') {
    await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: fileUrl(page('scene.html')) });
    await sleep(1500);
    await ready();
    const duration = await evaluate('window.DURATION');
    const framesDir = path.join(KIT.out, 'frames');
    fs.rmSync(framesDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir);
    const count = Math.round(duration * FPS);
    for (let k = 0; k < count; k++) {
      await evaluate(`Promise.resolve(render(${k / FPS})).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))`);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 94, captureBeyondViewport: false });
      fs.writeFileSync(path.join(framesDir, `f${String(k).padStart(5, '0')}.jpg`), Buffer.from(shot.data, 'base64'));
      if (k % 150 === 0) console.log('frame', k, '/', count);
    }
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(framesDir, 'f%05d.jpg'),
      '-i', path.join(ASSETS, 'music.m4a'),
      '-filter_complex', `[1:a]atrim=0:${duration},asetpts=PTS-STARTPTS,volume=0.8,afade=t=in:st=0:d=0.3,afade=t=out:st=${duration - 2.5}:d=2.5[a]`,
      '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', String(duration), path.join(KIT.out, 'video.mp4')], { stdio: 'inherit' });
    fs.rmSync(framesDir, { recursive: true, force: true });
    console.log('video done', KIT.slug);
  } else if (MODE === 'images') {
    for (const [template, out, height] of [['story.html', 'story.png', 1920], ['post.html', 'post.png', 1080]]) {
      await send('Emulation.setDeviceMetricsOverride', { width: 1080, height, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: fileUrl(page(template)) });
      await sleep(1500);
      console.log(`${MODE}: ${template} loaded`);
      await ready();
      console.log(`${MODE}: ${template} ready`);
      await sleep(300);
      const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true });
      fs.writeFileSync(path.join(KIT.out, out), Buffer.from(shot.data, 'base64'));
    }
    console.log('images done', KIT.slug);
  } else {
    throw new Error('Usage: node render.mjs video|images');
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  try { ws.close(); } catch {}
  console.log(`${MODE}: closing`);
  killTree(chrome);
  await sleep(500);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exit(process.exitCode ?? 0);
}
