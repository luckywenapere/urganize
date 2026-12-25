// Builds mock.html: the picture that shows when an artist's song or page link is shared.
// Run: node build.js (no packages needed). Names and pictures are made up.
const fs = require('fs');
const path = require('path');
const APP = path.join(__dirname, '../../../apps/web');
const b64 = (p) => fs.readFileSync(path.join(APP, p)).toString('base64');

// ---------- stand-in art (drawn, not a real person) ----------
const svgUri = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`;
const grain = '<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .16 0"/></filter>';
const art = (inner, w = 400, h = 400) => svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${grain}</defs>${inner}<rect width="${w}" height="${h}" filter="url(#n)"/></svg>`);
const A = {
  honest: art('<defs><radialGradient id="a" cx=".68" cy=".3" r=".75"><stop stop-color="#ffb07a"/><stop offset=".35" stop-color="#e0562f"/><stop offset=".75" stop-color="#7a1230"/><stop offset="1" stop-color="#2a0a18"/></radialGradient></defs><rect width="400" height="400" fill="url(#a)"/><circle cx="272" cy="124" r="62" fill="#ffe0bd"/><path d="M0 292C90 250 150 330 240 290s110-40 160-20v130H0Z" fill="#2a0a18" opacity=".72"/>'),
  bridge: art(`<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#0d3b4f"/><stop offset=".55" stop-color="#2f8f94"/><stop offset="1" stop-color="#f0c98a"/></linearGradient></defs><rect width="400" height="400" fill="url(#a)"/><g fill="#08202b">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${20 + i * 58}" y="226" width="12" height="${70 + i * 6}"/>`).join('')}<path d="M0 214h400v16H0z"/></g><path d="M0 306c70-14 130 14 200 0s130 14 200 0v94H0z" fill="#0b2c3a"/>`),
  midnight: art('<rect width="400" height="400" fill="#15123a"/><circle cx="200" cy="190" r="118" fill="#e9e3ff"/><circle cx="246" cy="164" r="112" fill="#15123a"/><path d="M0 330h400v70H0z" fill="#3a2f86"/>'),
  owambe: art(`<rect width="400" height="400" fill="#c98a1b"/>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (r + c) % 2 ? `<circle cx="${50 + c * 100}" cy="${50 + r * 100}" r="42" fill="#17402b"/><circle cx="${50 + c * 100}" cy="${50 + r * 100}" r="18" fill="#f3dfb0"/>` : `<path d="M${50 + c * 100} ${8 + r * 100}l42 42-42 42-42-42z" fill="#7d2a1d"/>`).join('')).join('')}`),
  // The artist's picture: someone seen from behind against a stage light.
  face: art('<defs><radialGradient id="a" cx=".6" cy=".3" r=".8"><stop stop-color="#ffd2a0"/><stop offset=".28" stop-color="#f07a3d"/><stop offset=".62" stop-color="#8b1f33"/><stop offset="1" stop-color="#240a1a"/></radialGradient><linearGradient id="b" x1="1" x2="0"><stop stop-color="#7a2430"/><stop offset=".3" stop-color="#2b0c18"/><stop offset="1" stop-color="#16060f"/></linearGradient></defs><rect width="600" height="720" fill="url(#a)"/><path d="M60 720c6-150 70-214 168-236 26-6 34-22 34-52h92c0 30 8 46 34 52 98 22 158 86 166 236Z" fill="url(#b)"/><path d="M208 300c-6-104 40-158 100-158s106 54 100 158c12-2 16 12 12 28-4 18-10 28-20 28-14 52-48 82-92 82s-78-30-92-82c-10 0-16-10-20-28-4-16 0-30 12-28Z" fill="url(#b)"/><path d="M330 146c50 12 82 62 78 154 12-2 16 12 12 28-4 18-10 28-20 28-6 24-16 42-30 56" fill="none" stroke="#ffb877" stroke-width="5" stroke-linecap="round" opacity=".75"/><path d="M400 446c84 22 134 80 142 220" fill="none" stroke="#ff9a5c" stroke-width="4" stroke-linecap="round" opacity=".45"/>', 600, 720),
};

const LOGO = `data:image/png;base64,${b64('public/images/urganize-logo.png')}`;
const TODAY = `data:image/jpeg;base64,${b64('public/opengraph-image.jpg')}`;
const font = ['Regular 400', 'Medium 500', 'SemiBold 600', 'Bold 700'].map((x) => x.split(' ')).map(([n, w]) => `@font-face{font-family:"DM Sans";font-weight:${w};src:url(data:font/ttf;base64,${b64(`assets/fonts/DMSans-${n}.ttf`)})}`).join('');
const play = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M8 5.6v12.8a.9.9 0 0 0 1.37.77l10.2-6.4a.9.9 0 0 0 0-1.54L9.37 4.83A.9.9 0 0 0 8 5.6Z" fill="currentColor"/></svg>';

// ---------- the pictures, drawn at their real size: 1200 x 630 ----------
const size = (t, big, mid, small) => (t.length <= 9 ? big : t.length <= 18 ? mid : small);
const Back = (k) => `<div class="blur ${k ? '' : 'plain'}" ${k ? `style="background-image:var(--${k})"` : ''}></div><div class="shade"></div>`;
const Logo = `<img class="logo" src="${LOGO}" alt="Urganize">`;
const Play = `<span class="play">${play}Play</span>`;
const Card = (label, inner) => `<div class="card" role="img" aria-label="${label}">${inner}</div>`;
const Song = (title, artist, k) => Card(`${title} by ${artist}`, k
  ? `${Back(k)}<div class="cover pic" style="background-image:var(--${k})"></div><div class="words"><b style="font-size:${size(title, 116, 84, 64)}px">${title}</b><i>${artist}</i>${Play}</div>${Logo}`
  : `${Back()}<div class="words wide"><b style="font-size:${size(title, 200, 148, 108)}px">${title}</b><i>${artist}</i>${Play}</div>${Logo}`);
const Fan = (covers) => `<div class="fan">${covers.map((c) => `<div class="pic" style="background-image:var(--${c})"></div>`).join('')}</div>`;
const Artist = (name, line, { face, covers = [] }) => Card(name, face
  ? `${Back(face)}<div class="face pic" style="background-image:var(--${face})"></div><div class="words left"><b style="font-size:${size(name, 164, 100, 78)}px">${name}</b><i>${line}</i>${Play}</div>${Logo}`
  : `${Back(covers[0])}${covers.length ? Fan(covers) : ''}<div class="words left"><b style="font-size:${size(name, 164, 100, 78)}px">${name}</b><i>${line}</i>${Play}</div>${Logo}`);

// ---------- a chat bubble, 300px wide like a phone ----------
const Chat = (pic, title, desc, msg, link) => `<div class="bubble"><div class="mini">${pic}</div><div class="meta"><strong>${title}</strong><span>${desc}</span><small>urganize.co</small></div><p>${msg} <u>${link}</u></p></div>`;
const now = `<img src="${TODAY}" alt="The Urganize advert that shows today" style="width:1200px;height:630px;display:block">`;
const honest = Song('Honest', 'Dorian', 'honest');
const dorian = Artist('Dorian', 'Afro-soul from Lagos', { face: 'face' });
const nophoto = Artist('Dorian', 'Afro-soul from Lagos', { covers: ['honest', 'bridge', 'midnight'] });
const nocover = Song('Owambe Love', 'Dorian');
const Fig = (t, n, inner) => `<figure><figcaption><h3>${t}</h3><p>${n}</p></figcaption>${inner}</figure>`;
const Big = (c) => `<div class="big">${c}</div>`;

const html = `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link previews for artists</title><style>${font}
:root{${Object.entries(A).map(([k, v]) => `--${k}:url("${v}")`).join(';')};--bg:#f6f3ec;--ink:#1a1611;--soft:#554f46;--chat:#efe7dc;--mine:#d9fdd3;--meta:#cbf1c4;--link:#0b63a5}
[data-theme=dark]{--bg:#0c0c0d;--ink:#f5efe4;--soft:#b5afa5;--chat:#101a1f;--mine:#14503c;--meta:#0f4231;--link:#8fd0f5}
*{box-sizing:border-box;margin:0}body{background:var(--bg);color:var(--ink);font:400 16px/1.5 "DM Sans",sans-serif}main{max-width:1240px;margin:auto;padding:40px 20px 56px}
header{display:flex;justify-content:space-between;gap:20px;align-items:start}h1{font-size:34px;line-height:1.15;letter-spacing:-.02em}h2{font-size:22px;letter-spacing:-.02em;margin:44px 0 18px}h3{font-size:17px}figcaption p,header p{color:var(--soft)}figcaption{margin-bottom:12px}
button{font:600 15px "DM Sans";min-height:44px;padding:0 18px;border-radius:99px;border:1px solid var(--soft);background:none;color:var(--ink)}
.chats{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}.chats figure>.bubble{margin:0 auto}.chat{background:var(--chat);border-radius:18px;padding:20px 12px;display:flex;justify-content:center}
.bubble{width:300px;background:var(--mine);border-radius:12px;padding:4px;font-size:15px;line-height:1.35}.mini{width:292px;height:153.3px;overflow:hidden;border-radius:9px 9px 0 0}.mini>*{transform:scale(.24334);transform-origin:0 0}
.meta{background:var(--meta);border-radius:0 0 9px 9px;padding:8px 10px;display:grid}.meta span{font-size:13px;opacity:.85}.meta small{font-size:12px;opacity:.75}.bubble p{padding:7px 8px 6px}.bubble u{color:var(--link);overflow-wrap:anywhere}
.bigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:28px}.big{aspect-ratio:1200/630;overflow:hidden;border-radius:14px}.big>.card{transform-origin:0 0}
.card{position:relative;width:1200px;height:630px;overflow:hidden;color:#fff;background:#120a0e}.pic{background-size:cover;background-position:center}
.blur{position:absolute;inset:-120px;background-size:cover;background-position:center;filter:blur(110px) saturate(1.5) brightness(.8)}.plain{inset:0;filter:none;background:radial-gradient(95% 130% at 85% 105%,#5fbf84,#1f6b45 42%,#0c2a1c 88%)}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,4,8,.3),rgba(8,4,8,.5))}
.cover{position:absolute;left:64px;top:64px;width:502px;height:502px;border-radius:22px;box-shadow:0 34px 70px -14px rgba(0,0,0,.65)}
.words{position:absolute;left:624px;right:56px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.words.wide,.words.left{left:72px}.words.left{right:520px}
.words b{font-weight:700;line-height:1;letter-spacing:-.03em;text-wrap:balance}.words i{font-style:normal;font-weight:500;font-size:52px;line-height:1.2;margin-top:18px}
.play{display:inline-flex;align-items:center;gap:12px;height:84px;padding:0 40px 0 32px;border-radius:99px;background:#fff;color:#000;font-weight:600;font-size:36px;margin-top:38px}
.face{position:absolute;right:0;top:0;width:700px;height:630px;background-position:50% 22%;-webkit-mask-image:linear-gradient(90deg,transparent,#000 45%);mask-image:linear-gradient(90deg,transparent,#000 45%)}
.logo{position:absolute;right:48px;bottom:40px;height:34px;filter:drop-shadow(0 1px 8px rgba(0,0,0,.5))}
.fan div{position:absolute;width:340px;height:340px;border-radius:20px;box-shadow:0 24px 50px -10px rgba(0,0,0,.6)}.fan div:nth-child(1){z-index:3;left:660px;top:170px}.fan div:nth-child(2){z-index:2;left:735px;top:128px;transform:rotate(7deg) scale(.92)}.fan div:nth-child(3){z-index:1;left:800px;top:98px;transform:rotate(14deg) scale(.84)}
</style></head><body><main><header><div><p>Mock v1 · 25 December 2026 · issue #1845</p><h1>What people see when an artist shares a link</h1><p>Dorian and these songs are made up. The picture is made from the artist’s own cover and photo.</p></div><button onclick="const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark'">Light / dark</button></header>
<h2>In a chat, at phone size</h2><div class="chats">
${Fig('Today', 'A song link shows our advert.', `<div class="chat">${Chat(now, 'Urganize: The operating system for independent music careers', 'Urganize is the operating system for independent music careers.', 'My new song', 'urganize.co/dorian/honest')}</div>`)}
${Fig('New: a song', 'The cover, the name and Play.', `<div class="chat">${Chat(honest, 'Honest by Dorian', 'Play it on Urganize.', 'My new song', 'urganize.co/dorian/honest')}</div>`)}
${Fig('New: the artist page', 'Their photo and their name.', `<div class="chat">${Chat(dorian, 'Dorian', 'Afro-soul from Lagos. Play the songs.', 'All my music', 'urganize.co/dorian')}</div>`)}
</div><h2>Up close</h2><div class="bigs">
${Fig('Song', 'Colours come from the cover.', Big(honest))}${Fig('Artist page', 'Photo fades into its own colours.', Big(dorian))}
${Fig('Artist page, no photo', 'Their covers take its place.', Big(nophoto))}${Fig('Song, no cover', 'The song name fills the picture.', Big(nocover))}
</div></main><script>const fit=()=>document.querySelectorAll('.big').forEach((b)=>{b.firstElementChild.style.transform='scale('+b.clientWidth/1200+')'});addEventListener('resize',fit);fit()</script></body></html>`;
fs.writeFileSync(path.join(__dirname, 'mock.html'), html);
