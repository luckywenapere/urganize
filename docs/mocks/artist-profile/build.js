// Builds docs/mocks/artist-profile/mock.html (an artist's public page at urganize.co/<name>):
// the app's tokens, shadcn/ui (new-york) shapes, icons drawn here, Tailwind and the font compiled inline.
// Setup once in this folder: echo '{"private":true}' > package.json; npm i --no-save tailwindcss@3.4.17 @fontsource-variable/dm-sans, then: node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const OUT = path.join(__dirname, 'mock.html');

// ---------- icons: one set, drawn for this mock (24 grid, 1.75 line, round ends) ----------
const G = {
  play: '<path d="M8 5.6v12.8a.9.9 0 0 0 1.37.77l10.2-6.4a.9.9 0 0 0 0-1.54L9.37 4.83A.9.9 0 0 0 8 5.6Z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/>',
  bars: '<path d="M6 10v8M12 5v13M18 12v6" stroke-width="2.6"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.500H5Z"/><path d="M10 20.500h4"/>',
  chat: '<path d="M12 4a8 8 0 0 0-6.9 12L4 20l4.1-1.100A8 8 0 1 0 12 4Z"/><path d="M9 10.500h6M9 13.500h4"/>',
  pin: '<path d="M9 4h6l-.8 5.6 3 3.4H6.8l3-3.4L9 4Z"/><path d="M12 13v7"/>',
  lock: '<rect x="5.2" y="10.6" width="13.6" height="9.6" rx="2.4"/><path d="M8.2 10.6V8a3.8 3.8 0 0 1 7.6 0v2.6"/>',
  next: '<path d="M6 6.4v11.2a.8.8 0 0 0 1.24.67l8.5-5.6a.8.8 0 0 0 0-1.34l-8.5-5.6A.8.8 0 0 0 6 6.4Z" fill="currentColor"/><path d="M18.5 6v12"/>',
  prev: '<path d="M18 6.4v11.2a.8.8 0 0 1-1.24.67l-8.5-5.6a.8.8 0 0 1 0-1.34l8.5-5.6A.8.8 0 0 1 18 6.4Z" fill="currentColor"/><path d="M5.5 6v12"/>',
  share: '<path d="M12 14.5V3.8"/><path d="m8 7.6 4-4 4 4"/><path d="M6.5 11H6a1.8 1.8 0 0 0-1.8 1.8v5.9A1.8 1.8 0 0 0 6 20.5h12a1.8 1.8 0 0 0 1.8-1.8v-5.9A1.8 1.8 0 0 0 18 11h-.5"/>',
  copy: '<rect x="8.8" y="8.8" width="11.4" height="11.4" rx="2.4"/><path d="M5.6 15.2A1.8 1.8 0 0 1 3.8 13.4V6.2a2.4 2.4 0 0 1 2.4-2.4h7.2a1.8 1.8 0 0 1 1.8 1.8"/>',
  check: '<path d="m5 12.6 4.6 4.6L19 7.4"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  left: '<path d="M19 12H5.4M11 6l-6 6 6 6"/>',
  camera: '<path d="M4 9.2A2.2 2.2 0 0 1 6.2 7h1.3l1.3-2.2h6.4L16.5 7h1.300A2.2 2.2 0 0 1 20 9.200v7.600a2.2 2.2 0 0 1-2.2 2.200H6.200A2.2 2.2 0 0 1 4 16.800Z"/><circle cx="12" cy="12.9" r="3.2"/>',
  save: '<path d="M12 4v11"/><path d="m7.5 10.8 4.5 4.5 4.5-4.5"/><path d="M5 19.800h14"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.800v5"/><path d="M12 16.200v.01"/>',
  plus: '<path d="M12 5.500v13M5.5 12h13"/>',
  eye: '<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  signal: '<path d="M4 18v-2.500M9.3 18v-5.500M14.6 18V9.500M20 18V6"/>',
  wifi: '<path d="M4 10.500a12 12 0 0 1 16 0M7.2 14a7.2 7.2 0 0 1 9.6 0"/><path d="M12 17.700v.01"/>',
  battery: '<rect x="3" y="7.5" width="16" height="9" rx="2.6"/><rect x="5.3" y="9.8" width="11.4" height="4.4" rx="1" fill="currentColor" stroke="none"/><path d="M21.3 10.700v2.6"/>',
};
const ic = (n, cls = 'size-5') => {
  if (!G[n]) throw new Error('no icon ' + n);
  return `<svg aria-hidden="true" class="shrink-0 ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${G[n]}</svg>`;
};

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
const songs = [
  ['honest', 'Honest', '3:12', '₦508'],
  ['bridge', 'Third Mainland', '2:48', '₦508'],
  ['midnight', 'Midnight', '3:31', '₦304'],
  ['owambe', 'Owambe Love', '2:59', null],
];
const img = (k, cls, alt = '') => `<img src="@@${k}@@" alt="${alt}" class="${cls} object-cover">`;

// ---------- fan side: always dark, like the live fan page (components/fans/FanPage.tsx) ----------
const press = 'inline-flex items-center justify-center gap-2 rounded-full font-semibold';
const White = (t, icon, cls = '') => `<button class="${press} h-[52px] w-full bg-white text-[16px] text-black ${cls}">${icon ? ic(icon) : ''}${t}</button>`;
const Clear = (t, icon, cls = '') => `<button class="${press} h-12 w-full border border-white/30 bg-white/5 text-[15px] text-white ${cls}">${icon ? ic(icon) : ''}${t}</button>`;
const Round = (icon, label, cls = '') => `<button aria-label="${label}" class="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-xl ${cls}">${ic(icon)}</button>`;
const Bars = (dark) => `<div class="absolute inset-x-0 top-0 z-20 flex h-11 items-center justify-between px-7 pt-1 text-[13px] font-semibold ${dark ? 'text-white' : ''}"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-4')}${ic('wifi', 'size-4')}${ic('battery', 'size-5')}</span></div>`;
const frame = 'relative h-[780px] w-[375px] max-w-full overflow-hidden rounded-[44px] border-[10px] border-zinc-900 shadow-2xl ring-1 ring-black/10';
const Back = (k) => `<div class="absolute inset-0 overflow-hidden bg-[#1a0911]"><div class="absolute -inset-16 bg-cover bg-center blur-[48px] saturate-[1.2]" style="background-image:var(--${k})"></div><div class="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/80"></div></div>`;
const FanPhone = (inner, { back = 'face', overlay = '' } = {}) => `<div class="${frame} bg-black text-white">${Back(back)}${Bars(true)}<div class="absolute inset-0">${inner}</div>${overlay}</div>`;
const Made = (cls = '') => `<p class="flex items-center justify-center gap-2 text-[13px] text-white/70 ${cls}">Made with <img src="__LOGO__" alt="Urganize" class="h-[14px] w-auto"></p>`;

const Brand = (cls = '') => `<p class="text-center text-[13px] text-white/80 ${cls}">Free to play, thanks to <b class="font-semibold text-white">Your Brand</b></p>`;
const Bar = (pct) => `<div class="h-2 overflow-hidden rounded-full bg-white/20"><div class="h-full rounded-full bg-[#ffc896]" style="width:${pct}%"></div></div>`;
const Goal = `<button aria-label="Open the race" class="mt-4 w-full rounded-2xl border border-white/20 bg-black/30 px-4 py-3 text-left backdrop-blur-xl"><span class="flex items-center justify-between gap-2"><span class="text-[16px] font-semibold">200 more fans to back Dorian</span>${ic('right', 'size-4')}</span><span class="mt-2.5 block">${Bar(60)}</span><span class="mt-2 flex justify-between text-[13px] text-white/80"><span>Backed by Your Brand</span><span>2 days left</span></span></button>`;
const Row = ([k, t, len], on, locked) => `<li><button aria-label="${locked ? 'Open' : 'Play'} ${t}" class="flex min-h-[62px] w-full items-center gap-3 text-left"><span class="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-lg">${img(k, 'h-full w-full')}${on ? `<span class="absolute inset-0 grid place-items-center bg-black/50">${ic('bars')}</span>` : ''}</span>
  <span class="min-w-0 flex-1"><span class="block truncate text-[16px] font-semibold">${t}</span>${on || locked ? `<span class="block text-[13px] text-white/75">${on ? 'Playing' : 'Free plays used'}</span>` : ''}</span>
  <span class="flex shrink-0 items-center text-[14px] tabular-nums text-white/75">${locked ? ic('lock') : len}</span></button></li>`;
const Hero = (h = 340) => `<div class="absolute inset-x-0 top-0" style="height:${h}px;-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)">${img('face', 'h-full w-full object-[50%_30%]', 'Dorian')}</div>`;
const Head = `<div class="absolute right-4 top-12 z-10 flex gap-2">${Round('bell', 'Tell me when Dorian drops')}${Round('share', 'Share this page')}</div>`;
const Foot = `<div class="mt-auto flex items-center justify-between pb-3">${Made()}<button class="h-11 text-[13px] text-white/80 underline underline-offset-4">Report a song</button></div>`;
const Page = (on = -1, bottom = '', locked = -1) => `${Hero()}${Head}<div class="absolute inset-x-0 bottom-0 flex flex-col px-5" style="top:${locked >= 0 ? 236 : bottom ? 150 : 172}px">
  <h3 class="font-display text-[48px] leading-none">Dorian</h3><p class="mt-2 text-[15px] text-white/85">Afro-soul from Lagos</p>
  <div class="mt-5">${on < 0 ? White('Play', 'play') : White('Pause', 'pause')}${locked < 0 ? Goal : ''}</div>
  <ul class="mt-2">${(bottom ? songs.slice(0, 3) : songs).map((s, i) => Row(s, i === on, i === locked)).join('')}</ul>${bottom || Foot}</div>`;
const Mini = (line, right) => `<div class="absolute inset-x-3 bottom-4 z-10 overflow-hidden rounded-2xl border border-white/20 bg-[#2a0f18]/90 backdrop-blur-xl"><div class="flex h-[68px] items-center gap-3 pl-2.5 pr-2">${img('honest', 'h-12 w-12 rounded-lg')}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-semibold">Honest</div><div class="text-[13px] text-white/80">${line}</div></div>${right}</div><div class="h-[3px] bg-white/20"><div class="h-full w-[38%] bg-white"></div></div></div>`;

const Song = ({ pct, at, foot, lock }) => `<div class="flex h-full flex-col px-6 pb-6 pt-12"><div class="flex items-center justify-between">${Round('down', 'Back to the page', '!border-0 !bg-transparent -ml-3')}<span class="text-[14px] font-semibold">Dorian</span>${Round('share', 'Share Honest', '!border-0 !bg-transparent -mr-3')}</div>
  <div class="relative mx-auto mt-5 h-[268px] w-[268px] overflow-hidden rounded-xl shadow-[0_24px_48px_-12px_rgba(0,0,0,.6)]">${img('honest', `h-full w-full ${lock ? 'scale-110 blur-[10px]' : ''}`, 'Cover of Honest')}${lock ? `<span class="absolute inset-0 grid place-items-center bg-black/35">${ic('lock', 'size-10')}</span>` : ''}</div>
  <h3 class="font-display mt-7 text-[28px] leading-tight">Honest</h3><p class="text-[15px] text-white/80">Dorian</p>
  ${lock ? '' : `<div class="mt-5 h-1 rounded-full bg-white/25"><div class="relative h-1 rounded-full bg-white" style="width:${pct}%"><span class="absolute -right-1.5 -top-1 h-3 w-3 rounded-full bg-white"></span></div></div><div class="mt-2 flex justify-between text-[13px] tabular-nums text-white/75"><span>${at}</span><span>3:12</span></div>
  <div class="mt-1 flex items-center justify-center gap-7"><button aria-label="Song before" class="grid h-12 w-12 place-items-center">${ic('prev', 'size-6')}</button><button aria-label="Pause" class="grid h-16 w-16 place-items-center rounded-full bg-white/15">${ic('pause', 'size-7')}</button><button aria-label="Next song" class="grid h-12 w-12 place-items-center">${ic('next', 'size-6')}</button></div>`}
  <div class="mt-auto">${foot}</div></div>`;
const Keep = `<div class="flex flex-col items-center gap-2 pb-1"><button class="keep ${press} h-11 px-6 text-[15px] text-white">Keep this song</button>${Brand()}</div>`;
const Locked = `<p class="mb-5 text-[16px] leading-relaxed text-white/90">That was your third free play. Buy it and it is yours, or play every song on Urganize.</p><div class="flex flex-col gap-2.5">${White('Buy for ₦508')}${Clear('Play everything, ₦800 a month')}</div><p class="mt-3 text-center text-[13px] text-white/80">Dorian gets ₦500 when you buy.</p>`;

const Story = (w, cls = '') => { const u = (n) => `${(n * w / 270).toFixed(1)}px`; return `<div class="relative shrink-0 overflow-hidden text-white ${cls}" style="width:${w}px;height:${w * 16 / 9}px;border-radius:${u(14)}">${Back('honest')}<div class="absolute inset-0 flex flex-col items-center" style="padding:${u(66)} ${u(26)} ${u(44)}">
  ${img('honest', 'aspect-square w-full shadow-[0_24px_48px_-12px_rgba(0,0,0,.6)]').replace('<img', `<img style="border-radius:${u(10)}"`)}
  <div class="font-display w-full leading-none" style="font-size:${u(38)};margin-top:${u(20)}">Honest</div><div class="w-full text-white/85" style="font-size:${u(17)};margin-top:${u(6)}">Dorian</div>
  <div class="mt-auto w-full font-semibold" style="font-size:${u(15)}">Hear it free at<br><span style="font-size:${u(20)}">urganize.co/dorian</span></div>
  <img src="__LOGO__" alt="Urganize" class="absolute" style="height:${u(12)};right:${u(26)};top:${u(36)}"><span class="absolute font-semibold" style="font-size:${u(11)};left:${u(26)};top:${u(35)}">With Your Brand</span></div></div>`; };
const Sheet = (inner) => `<div class="absolute inset-0 z-20 bg-black/60"></div><div class="absolute inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-white/15 bg-[#1c0d14] px-5 pb-7 pt-3 text-white"><div class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/30"></div>${inner}</div>`;
const Seg = (items, on) => `<div role="tablist" class="mt-2 flex h-11 rounded-full bg-white/10 p-1">${items.map((t, i) => `<button role="tab" aria-selected="${i === on}" class="flex-1 rounded-full text-[14px] font-semibold ${i === on ? 'bg-white text-black' : 'text-white/85'}">${t}</button>`).join('')}</div>`;
// The fan's own story picture: about them, with the artist's race on it.
const FanCard = (w, cls = '') => { const u = (n) => `${(n * w / 270).toFixed(1)}px`; return `<div class="relative shrink-0 overflow-hidden text-left text-white ${cls}" style="width:${w}px;height:${w * 16 / 9}px;border-radius:${u(14)}">${Back('face')}<div class="absolute inset-x-0 top-0" style="height:58%;-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)">${img('face', 'h-full w-full object-[50%_25%]')}</div>
  <img src="__LOGO__" alt="Urganize" class="absolute" style="height:${u(12)};right:${u(22)};top:${u(30)}"><span class="absolute font-semibold" style="font-size:${u(11)};left:${u(22)};top:${u(29)}">With Your Brand</span>
  <div class="absolute inset-x-0 bottom-0" style="padding:0 ${u(22)} ${u(44)}"><div class="font-display leading-none text-[#ffc896]" style="font-size:${u(76)}">1</div><div class="font-display leading-[1.08]" style="font-size:${u(28)};margin-top:${u(8)}">Amaka is Dorian’s number 1 supporter</div><div class="font-semibold" style="font-size:${u(14)};margin-top:${u(18)}">200 more fans to back Dorian</div><div class="font-semibold" style="font-size:${u(18)};margin-top:${u(3)}">urganize.co/dorian</div></div></div>`; };
const ShareTop = (on) => `<div class="flex items-center justify-between"><h3 class="font-display text-[20px]">Share</h3>${Round('x', 'Close', '!border-0 !bg-transparent -mr-3')}</div>${Seg(['The song', 'Me'], on)}`;
const ShareEnd = `<div class="mt-4 flex flex-col gap-2.5">${White('Send on WhatsApp', 'chat')}<div class="flex gap-2.5">${Clear('Story', 'share')}${Clear('Copy link', 'copy')}</div></div>`;
const ShareSheet = Sheet(`${ShareTop(1)}<div class="mt-4 flex justify-center">${FanCard(186)}</div>${ShareEnd}`);
const TellMe = Sheet(`<div class="flex items-center justify-between"><h3 class="font-display text-[22px]">Tell me when Dorian drops</h3>${Round('x', 'Close', '!border-0 !bg-transparent -mr-3')}</div><p class="mt-1 text-[15px] leading-relaxed text-white/85">One email on release day. Nothing else.</p><label class="mt-5 block text-[14px] font-medium">Your email<span class="mt-2 flex h-[52px] items-center rounded-lg border border-white/35 bg-white/5 px-3 text-[16px] font-normal text-white/80">amaka@example.com</span></label><div class="mt-4">${White('Tell me')}</div>`);
const racers = [['face', 'Dorian', 300], ['owambe', 'Zuri Bello', 260], ['bridge', 'The Marina Boys', 190], ['midnight', 'Nkem', 140], ['honest', 'Tobi Ray', 85]];
const Race = `<div class="flex h-full flex-col px-5 pb-5 pt-12"><div class="flex items-center justify-between">${Round('left', 'Back to Dorian', '!border-0 !bg-transparent -ml-3')}<span class="text-[14px] font-semibold">2 days left</span></div>
  <h3 class="font-display mt-2 text-[30px] leading-tight">Reach 500 fans, get a video</h3><p class="mt-2 text-[15px] leading-relaxed text-white/85">Your Brand pays for the next video of every artist who gets there.</p>
  <ol class="mt-5 flex flex-col gap-[18px]">${racers.map(([k, n, c], i) => `<li class="flex items-center gap-3">${img(k, 'h-11 w-11 shrink-0 rounded-full object-[50%_30%]')}<div class="min-w-0 flex-1"><div class="mb-2 flex items-baseline justify-between"><span class="truncate text-[16px] font-semibold">${n}</span><span class="text-[13px] tabular-nums text-white/85">${c} fans</span></div>${Bar(c / 5)}</div></li>`).join('')}</ol>
  <div class="mt-auto"><p class="mb-3 text-center text-[13px] text-white/85">You are in. Your play counted for Dorian.</p>${White('Bring a friend', 'chat')}</div></div>`;
const Won = `<div class="absolute inset-x-0 top-0 h-[430px]" style="-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)">${img('face', 'h-full w-full object-[50%_30%]', 'Dorian')}</div><div class="absolute inset-x-0 bottom-0 px-6 pb-7"><h3 class="font-display text-[40px] leading-[1.02]">You got Dorian backed</h3><p class="mt-3 text-[16px] leading-relaxed text-white/90">500 fans did it. Your Brand is paying for the Honest video, and you will see it here first.</p><div class="mt-6 flex flex-col gap-2.5">${White('Tell everyone', 'chat')}${Clear('Tell me when it is out', 'bell')}</div></div>`;
const Thanks = `<div class="flex h-full flex-col px-6 pb-7 pt-16 text-center">${img('honest', 'mx-auto h-[160px] w-[160px] rounded-xl shadow-[0_24px_48px_-12px_rgba(0,0,0,.6)]', 'Cover of Honest')}<h3 class="font-display mt-8 text-[30px] leading-tight">Honest is yours</h3><p class="mt-2 text-[16px] leading-relaxed text-white/85">₦500 goes to Dorian. We also sent the song to your email.</p>
  <div class="mt-7 rounded-2xl border border-white/20 bg-white/10 p-4 text-left"><label class="flex items-start gap-3 text-[15px] leading-snug"><span class="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-[5px] bg-white text-black">${ic('check', 'size-4')}</span><span>Show my name on Dorian’s top supporters</span></label><div class="mt-3 flex h-12 items-center rounded-lg border border-white/35 bg-black/20 px-3 text-[16px]">Amaka O.</div></div><div class="mt-auto flex flex-col gap-2.5">${White('Play it now', 'play')}<div class="flex gap-2.5">${Clear('Save', 'save')}${Clear('Share', 'share')}</div><p class="text-[13px] text-white/80">It never locks. Play it here any time.</p></div></div>`;
const fans = [['Amaka O.', 4], ['Tolu', 4], ['Seyi B.', 4], ['Zainab', 3], ['Kelechi', 3], ['Dami A.', 2], ['Ifeoma', 2], ['Bayo', 2], ['Halima S.', 1], ['Chidi', 1]];
const Supporters = `<div class="flex h-full flex-col px-5 pb-5 pt-14"><h3 class="font-display text-[28px] leading-tight">Top supporters</h3><p class="mt-1 text-[15px] text-white/85">The people behind Dorian’s music.</p>
  <ol class="mt-4">${fans.map(([n, c], i) => `<li class="flex items-center gap-4 ${i < 3 ? 'h-[62px]' : 'h-[44px]'}"><span class="font-display w-8 shrink-0 tabular-nums ${i < 3 ? 'text-[34px] leading-none text-[#ffc896]' : 'text-[16px] text-white/75'}">${i + 1}</span><span class="min-w-0 flex-1 truncate font-semibold ${i < 3 ? 'text-[20px]' : 'text-[16px]'}">${n}</span><span class="text-[14px] text-white/75">${c} ${c === 1 ? 'song' : 'songs'}</span></li>`).join('')}</ol>${Made('mt-auto')}</div>`;
const Note = (rank, who, text, reply, tools = '') => `<li class="py-4"><div class="flex items-center gap-2 text-[15px] font-semibold"><span>${who}</span><span class="text-[13px] font-medium text-white/80">Top supporter ${rank}</span></div><p class="mt-1 text-[16px] leading-snug text-white/95">${text}</p>${reply ? `<div class="mt-3 border-l-2 border-[#ffc896] pl-3"><div class="text-[14px] font-semibold">Dorian</div><p class="text-[15px] leading-snug text-white/90">${reply}</p></div>` : ''}${tools}</li>`;
const Notes = `<div class="flex h-full flex-col px-5 pb-5 pt-14"><div class="flex items-center gap-3">${img('honest', 'h-14 w-14 rounded-lg')}<div><h3 class="font-display text-[24px] leading-tight">Notes on Honest</h3><p class="text-[14px] text-white/80">From Dorian’s top supporters</p></div></div>
  <div class="mt-5 flex items-center gap-1.5 text-[13px] font-semibold text-[#ffc896]">${ic('pin', 'size-4')}Pinned by Dorian</div><ul class="-mt-2 divide-y divide-white/15">${Note(1, 'Amaka O.', 'I played this the whole way from Ibadan to Lagos.', 'That road is where I wrote it. Thank you, Amaka.')}${Note(3, 'Seyi B.', 'The second verse got me. Every time.')}${Note(5, 'Kelechi', 'My mum knows all the words now.')}</ul>
  <div class="mt-auto flex h-12 items-center justify-between rounded-full border border-white/35 bg-black/25 pl-5 pr-1.5 text-[15px]"><span class="text-white/80">Leave Dorian a note</span><button class="${press} h-11 px-4 text-[14px]">Send</button></div></div>`;
const NoPage = `<div class="flex h-full flex-col items-center justify-center px-8 pb-10 text-center"><h3 class="font-display text-[28px] leading-tight">No artist here yet</h3><p class="mt-3 text-[16px] leading-relaxed text-white/85">Nobody uses urganize.co/dorain. Check the spelling and try again.</p></div>${`<div class="absolute inset-x-0 bottom-5">${Made()}</div>`}`;

// ---------- artist side: inside the app, over the wallpaper ----------
const AppPhone = (inner, bottom = '', title = 'Dorian’s page') => `<div class="${frame} wp flex flex-col text-foreground">${Bars(false)}<div class="glass-bar flex h-[96px] shrink-0 items-end px-2 pb-1"><button aria-label="Back" class="grid h-11 w-11 place-items-center">${ic('left')}</button><span class="flex h-11 items-center text-[17px] font-semibold">${title}</span></div><div class="flex-1 overflow-hidden px-4 pt-4">${inner}</div>${bottom ? `<div class="glass-bar border-t border-border px-4 pb-6 pt-3">${bottom}</div>` : ''}</div>`;
const Card = (inner, cls = '') => `<div class="glass-card rounded-xl ${cls}">${inner}</div>`;
const Main = (t, icon, cls = '') => `<button class="${press} h-12 w-full bg-primary text-[15px] text-primary-foreground ${cls}">${icon ? ic(icon) : ''}${t}</button>`;
const Line = (t, icon, cls = '') => `<button class="${press} h-12 w-full border border-input/60 bg-card/50 text-[15px] ${cls}">${icon ? ic(icon) : ''}${t}</button>`;
const Switch = (on, label) => `<button role="switch" aria-checked="${on}" aria-label="${label}" class="grid h-11 w-12 shrink-0 place-items-center"><span class="flex h-[26px] w-[44px] items-center rounded-full p-[3px] ${on ? 'justify-end bg-brand' : 'bg-input/50'}"><span class="h-5 w-5 rounded-full bg-white shadow"></span></span></button>`;
const Address = (v, bad) => `<div class="p-4"><div class="text-[14px] font-medium">Your link</div><div class="mt-2 flex h-12 items-center rounded-lg border ${bad ? 'border-danger' : 'border-input'} bg-card/50 px-3 text-[16px]"><span class="text-muted-foreground">urganize.co/</span><span class="flex-1 font-semibold">${v}</span>${bad ? `<span class="text-danger">${ic('alert')}</span>` : `<span class="text-brand">${ic('check')}</span>`}</div>
  ${bad ? `<p role="alert" class="mt-2 text-[14px] text-danger">Another artist has this one. Pick one of these or type your own.</p><div class="mt-3 flex flex-wrap gap-2">${['babyboydorian', 'dorianlagos', 'dorianmusic'].map((x) => `<button class="${press} h-11 border border-input/60 px-4 text-[14px]">${x}</button>`).join('')}</div>` : '<p class="mt-2 text-[13px] text-muted-foreground">This one is free. You can change it once later.</p>'}</div>`;
const Pick = ([k, t], line, right) => `<div class="flex min-h-[62px] items-center gap-3 pl-4 pr-3.5">${img(k, 'h-11 w-11 rounded-lg')}<div class="min-w-0 flex-1"><div class="truncate text-[15px] font-semibold">${t}</div><div class="text-[13px] text-muted-foreground">${line}</div></div>${right}</div>`;
const AddFile = `<button aria-label="Add the file for Owambe Love" class="${press} h-11 border border-input/60 px-4 text-[14px]">Add file</button>`;
const Who = `<div class="flex items-center gap-3 p-4 pb-0"><span class="relative">${img('face', 'h-16 w-16 rounded-full', 'Dorian')}</span><div class="min-w-0 flex-1"><div class="text-[17px] font-semibold">Dorian</div><div class="text-[14px] text-muted-foreground">Afro-soul from Lagos</div></div><button class="${press} h-11 border border-input/60 px-4 text-[14px]">Edit</button></div>`;
const Setup = (bad) => `<div class="flex flex-col gap-3">${Card(Who + Address('dorian', bad))}${Card(`<div class="flex items-baseline justify-between px-4 pt-3"><span class="text-[14px] font-medium">Songs on your page</span></div><div class="pb-1">${Pick(songs[0], 'Out now · On sale', Switch(true, 'Show Honest'))}${Pick(songs[1], 'Out now · On sale', Switch(true, 'Show Third Mainland'))}${bad ? '' : Pick(songs[3], 'Out now · No file yet', AddFile)}</div>`)}</div>`;
const Rights = (on) => `<label class="mb-3 flex items-start gap-3 text-[14px] leading-snug"><span class="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}">${on ? ic('check', 'size-4') : ''}</span><span>These songs are mine, or I have permission to share them here.</span></label>`;
const Live = `<div class="flex flex-col gap-3">${Card(`${Who}<div class="p-4"><div class="flex h-12 items-center gap-2 rounded-lg border border-input/60 bg-card/50 px-3 text-[16px] font-semibold"><span class="flex-1">urganize.co/dorian</span><span class="text-[13px] font-medium text-brand">Live</span></div><div class="mt-3 flex flex-col gap-2">${Main('Share your page', 'share')}<div class="flex gap-2">${Line('Copy link', 'copy')}${Line('See page', 'eye')}</div></div></div>`)}
  ${Card(`<div class="grid grid-cols-3 px-4 py-4">${[['1,214', 'Plays'], ['31', 'Bought'], ['₦15,500', 'You earned']].map(([n, l]) => `<div><div class="font-display text-[24px] leading-none">${n}</div><div class="mt-1.5 text-[13px] text-muted-foreground">${l}</div></div>`).join('')}</div>`)}
  ${Card(`<div class="py-1">${Pick(songs[0], '820 plays · 22 bought', Switch(true, 'Show Honest'))}${Pick(songs[1], '394 plays · 9 bought', Switch(true, 'Show Third Mainland'))}</div>`)}
  ${Card(`<div class="flex min-h-[62px] items-center gap-3 pl-4 pr-3.5"><div class="flex-1"><div class="text-[15px] font-semibold">Top supporters</div><div class="text-[13px] text-muted-foreground">10 fans agreed to show their name</div></div>${Switch(true, 'Show top supporters')}</div><div class="flex min-h-[62px] items-center gap-3 pl-4 pr-3.5"><div class="flex-1"><div class="text-[15px] font-semibold">Your Brand on my page</div><div class="text-[13px] text-muted-foreground">Songs stay free while this is on</div></div>${Switch(true, 'Show Your Brand on my page')}</div>`)}</div>`;

const ANote = (who, text, pinned) => Card(`<div class="p-4 pb-2"><div class="flex items-baseline justify-between gap-3"><span class="text-[15px] font-semibold">${who}</span><span class="text-[13px] text-muted-foreground">Honest</span></div><p class="mt-1 text-[15px] leading-snug">${text}</p><div class="-ml-3 mt-1 flex">${[pinned ? 'Unpin' : 'Pin', 'Reply', 'Hide'].map((t) => `<button aria-label="${t} the note from ${who}" class="${press} h-11 px-3 text-[14px]">${t}</button>`).join('')}</div></div>`);
const ANotes = `<div class="flex flex-col gap-3"><div class="px-1"><h3 class="font-display text-[22px]">Notes from fans</h3><p class="mt-0.5 text-[14px] text-muted-foreground">A hidden note leaves your page. You can bring it back.</p></div>${ANote('Amaka O.', 'I played this the whole way from Ibadan to Lagos.', true)}${ANote('Seyi B.', 'The second verse got me. Every time.')}${ANote('Kelechi', 'My mum knows all the words now.')}</div>`;
const ARace = `<div class="flex flex-col gap-3">${Card(`<div class="p-4"><div class="flex items-baseline justify-between"><span class="text-[14px] text-muted-foreground">Fans who played a song</span><span class="text-[14px] font-medium">2 days left</span></div><div class="mt-1 flex items-baseline gap-2"><span class="font-display text-[44px] leading-none">300</span><span class="text-[16px] text-muted-foreground">of 500</span></div><div class="mt-4 h-2 overflow-hidden rounded-full bg-input/30"><div class="h-full w-[60%] rounded-full bg-brand"></div></div><div class="mt-4">${Main('Ask your fans for help', 'chat')}</div></div>`)}
  ${Card(`<div class="p-4"><div class="text-[16px] font-semibold">What you get at 500</div><p class="mt-1 text-[14px] leading-relaxed text-muted-foreground">Your Brand pays for your next video. You choose who makes it from the creatives on Urganize.</p></div>`)}
  ${Card(`<div class="px-4 pt-3 text-[14px] font-medium">Who brought the most fans</div><div class="pb-3 pt-1">${[['Amaka O.', 41], ['Tolu', 27], ['Seyi B.', 19]].map(([n, c]) => `<div class="flex h-11 items-center justify-between px-4 text-[15px]"><span class="font-semibold">${n}</span><span class="text-muted-foreground">${c} fans</span></div>`).join('')}</div>`)}</div>`;
const Report = `<div class="flex flex-col gap-3">${Card(`<div class="p-4"><div class="text-[14px] text-muted-foreground">Plays with your name on them</div><div class="font-display mt-1 text-[40px] leading-none">48,200</div><div class="mt-4 h-2 overflow-hidden rounded-full bg-input/30"><div class="h-full w-[48%] rounded-full bg-brand"></div></div><div class="mt-2 flex justify-between text-[13px] text-muted-foreground"><span>of 100,000 this year</span><span>Ends 31 Jan 2028</span></div></div>`)}
  ${Card(`<div class="grid grid-cols-2 p-4">${[['18', 'Artists'], ['1,940', 'Story pictures shared']].map(([n, l]) => `<div><div class="font-display text-[24px] leading-none">${n}</div><div class="mt-1.5 text-[13px] text-muted-foreground">${l}</div></div>`).join('')}</div>`)}
  ${Card(`<div class="px-4 pt-3 text-[14px] font-medium">Most played</div><div class="pb-1">${[[0, '9,120 plays'], [2, '6,480 plays'], [1, '5,900 plays']].map(([i, l]) => Pick(songs[i], l, '')).join('')}</div>`)}<p class="px-1 text-[13px] leading-snug text-muted-foreground">Fans’ names and contacts are never shared with brands.</p></div>`;

const Desk = `<div class="relative h-[620px] w-full overflow-hidden rounded-xl border border-black/20 bg-black text-white shadow-2xl">${Back('face')}<div class="absolute inset-y-0 left-0 w-[46%]" style="-webkit-mask-image:linear-gradient(90deg,#000 65%,transparent);mask-image:linear-gradient(90deg,#000 65%,transparent)">${img('face', 'h-full w-full object-[50%_30%]', 'Dorian')}</div>
  <div class="absolute inset-y-0 right-0 flex w-[54%] flex-col px-12 pb-7 pt-10"><div class="flex items-start justify-between"><div><h3 class="font-display text-[64px] leading-none">Dorian</h3><p class="mt-3 text-[17px] text-white/85">Afro-soul from Lagos</p></div>${Round('share', 'Share this page')}</div><div class="mt-6 flex items-center gap-5"><div class="w-[180px]">${White('Play', 'play')}</div>${Brand()}</div><ul class="mt-5">${songs.map((s) => Row(s)).join('')}</ul>${Made('mt-auto !justify-start')}</div></div>`;

const Screen = (label, note, body) => `<figure class="flex min-w-0 flex-col gap-3"><figcaption class="max-w-[375px] sm:min-h-[76px]"><div class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">${note}</div></figcaption>${body}</figure>`;
const decisions = [
  ['One short link', 'urganize.co/dorian is the artist. urganize.co/dorian/honest is one song. Song links already shared keep working.'],
  ['No account for fans', 'A fan taps and hears the song. Nothing to join before the first play.'],
  ['Songs already out count', 'The artist adds the song file once and it plays on the page.'],
  ['The buy button takes its time', 'Nothing asks for money while the song starts. Halfway in, a soft button glows. It turns bold only if a song locks.'],
];
const chose = [
  ['What counts as a fan?', 'One person who plays a song past 30 seconds. Playing it again does not add to the race, and we check for fake plays.'],
  ['When does a race show?', 'Only after the brand has paid us, so we never promise a video nobody pays for.'],
  ['How does the brand show up?', 'One quiet line on the page and the song, and its name on the story picture. Nothing ever stops the music.'],
  ['Can an artist say no?', 'Yes. They turn the brand off, and their songs go back to three free plays.'],
  ['How many free plays without a brand?', 'Three for each song, the whole song each time.'],
  ['Who can leave a note?', 'Only the ten top supporters, so the page stays kind and easy to look after.'],
  ['What counts as a play?', 'Listening past 30 seconds, so a wrong tap costs nothing.'],
  ['How do we count without an account?', 'On the fan’s own phone. Someone could clear their browser and get three more. That is fine to start with.'],
  ['Who gets a name?', 'The first artist to take it. Names our own pages use, like /home, cannot be taken.'],
  ['Which songs show?', 'Only songs the artist turns on, after ticking that they have the right to share them.'],
  ['How are supporters ranked?', 'By songs bought. On a tie, whoever supported first sits higher, so early fans keep their place.'],
  ['Whose names show?', 'Only fans who tick the box after they buy. They pick the name, and the artist can turn the list off.'],
  ['When does a page go live?', 'When it has one song that plays, so a fan never lands on an empty page.'],
  ['Why is the fan page always dark?', 'So the artist’s picture gives the colour. The live fan page works this way too.'],
];

const box = 'rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900';
const h2 = 'mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50';
const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Artist pages on Urganize</title>
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 26 22 17; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 26 22 17;
  --brand: 20 100 58; --warn: 166 98 10; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 242 242 240; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 242 242 240;
  --brand: 127 217 154; --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
/* The app's card over the wallpaper: 60% fill, blurred (globals.css, data-home-chat-box). */
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
@keyframes keep { 0%, 100% { box-shadow: 0 0 14px 0 rgba(255, 176, 122, .16); } 50% { box-shadow: 0 0 34px 5px rgba(255, 176, 122, .5); } }
.keep { background: rgba(255, 214, 180, .1); border: 1px solid rgba(255, 214, 180, .32); animation: keep 4.5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .keep { animation: none; box-shadow: 0 0 24px 2px rgba(255, 176, 122, .32); } }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans Variable', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-[13px] font-semibold text-zinc-600 dark:text-zinc-400">Mock v5 · 25 Dec 2026 · issue #1832</div>
      <div class="inline-flex items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800"><button data-set="dark" class="theme-btn h-11 rounded-md px-4 font-medium">Dark</button><button data-set="light" class="theme-btn h-11 rounded-md px-4 font-medium">Light</button></div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Every artist gets a page</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">A fan sees a song on someone’s story, opens urganize.co/dorian and plays it free. Every play helps get the artist backed by a brand. “Your Brand” stands in for the company. The pictures, songs, prices and numbers here are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">${decisions.map(([t, d]) => `<div class="${box}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}</div>
  </header>
  <section id="race" class="mx-auto mt-16 max-w-[1240px]"><h2 class="${h2}">The race</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('1. A goal on the page', 'Fans see what their play does for Dorian.', FanPhone(Page()))}
    ${Screen('2. The race', 'Five artists. Everyone who reaches 500 fans wins, so nobody has to lose.', FanPhone(Race))}
    ${Screen('3. They did it', 'The fans get the credit.', FanPhone(Won))}
  </div></section>
  <section id="fan" class="mx-auto mt-16 max-w-[1240px]"><h2 class="${h2}">What a fan sees</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('4. A song is playing', 'The player stays at the bottom while they look around.', FanPhone(Page(0, '<div></div>'), { overlay: Mini('1:13 of 3:12', `<button aria-label="Pause" class="grid h-11 w-11 place-items-center">${ic('pause', 'size-6')}</button>`) }))}
    ${Screen('5. The song starts', 'Just the music. Nothing to buy on the screen.', FanPhone(Song({ pct: 9, at: '0:17', foot: Brand('pb-1') }), { back: 'honest' }))}
    ${Screen('6. Halfway in', 'A soft button fades in and glows slowly. The price shows after they tap it.', FanPhone(Song({ pct: 52, at: '1:40', foot: Keep }), { back: 'honest' }))}
    ${Screen('7. Scroll down', 'Ten names, ranked by songs bought. No amounts of money shown.', FanPhone(Supporters))}
    ${Screen('8. Notes on a song', 'Top supporters can leave a note. Dorian pinned one and replied.', FanPhone(Notes, { back: 'honest' }))}
    ${Screen('9. After they buy', 'Play comes first and it never locks. The name box starts empty.', FanPhone(Thanks, { back: 'honest' }))}
    ${Screen('10. Share', 'WhatsApp comes first, because a link there opens with one tap. Pick the song or a picture about you.', FanPhone(Page(), { overlay: ShareSheet }))}
    ${Screen('11. The fan’s own picture', 'It is about them. Only they can share it, so no name goes out without their say.', `<div class="flex h-[780px] items-center">${FanCard(340, 'shadow-2xl')}</div>`)}
    ${Screen('12. The song’s story picture', 'What friends see. The space under the name is for the link sticker.', `<div class="flex h-[780px] items-center">${Story(340, 'shadow-2xl')}</div>`)}
    ${Screen('13. Tell me when Dorian drops', 'The bell on the page. It gives fans a reason to come back.', FanPhone(Page(), { overlay: TellMe }))}
  </div></section>
  <section id="artist" class="mx-auto mt-20 max-w-[1240px]"><h2 class="${h2}">What the artist does</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('14. Set up the page', 'Pick a link and turn songs on. It opens from the artist in the app.', AppPhone(Setup(false), Rights(true) + Main('Put my page live')))}
    ${Screen('15. The name is taken', 'We offer three that are free.', AppPhone(Setup(true), Rights(false) + Main('Put my page live', '', 'opacity-50')))}
    ${Screen('16. The page is live', 'Share is the main button. Plays and sales sit under it.', AppPhone(Live))}
    ${Screen('17. The artist’s race', 'How close they are, and who is helping.', AppPhone(ARace, '', 'Your race'))}
    ${Screen('18. Notes come in', 'The artist can pin, reply or hide.', AppPhone(ANotes))}
  </div></section>
  <section id="brand" class="mx-auto mt-20 max-w-[860px]"><h2 class="${h2}">What the brand sees</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('19. Their numbers', 'One page they can open any time. Good to show when you pitch.', AppPhone(Report, '', 'Your Brand'))}
  </div></section>
  <section id="nobrand" class="mx-auto mt-20 max-w-[860px]"><h2 class="${h2}">When there is no brand</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('20. Free plays used', 'The song locks. Now Buy is bold, with the monthly plan under it.', FanPhone(Song({ lock: true, foot: Locked }), { back: 'honest' }))}
    ${Screen('21. Back on the page', 'The used song shows a lock. The others still play.', FanPhone(Page(-1, '', 0)))}
  </div></section>
  <section id="other" class="mx-auto mt-20 max-w-[860px]"><h2 class="${h2}">When something goes wrong</h2><div class="flex flex-wrap justify-center gap-8">
    ${Screen('22. The network drops', 'The song waits where it stopped.', FanPhone(Page(-1, '<div></div>'), { overlay: Mini('Your network dropped', `<button class="${press} h-11 bg-white px-4 text-[14px] text-black">Try again</button>`) }))}
    ${Screen('23. A wrong link', 'A spelling mistake never lands on someone else’s page.', FanPhone(NoPage, { back: 'midnight' }))}
  </div></section>
  <section id="desk" class="mx-auto mt-20 max-w-[1040px]"><h2 class="${h2}">On a computer</h2><div class="overflow-x-auto"><div class="min-w-[860px]">${Desk}</div></div></section>
  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="${h2}">What I chose</h2>
    <ul class="flex flex-col gap-2.5">${chose.map(([b, t]) => `<li class="${box} text-[15px] text-zinc-600 dark:text-zinc-400"><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</li>`).join('')}</ul>
    <h2 class="${h2} mt-10">What I need from you</h2>
    <p class="${box} text-[15px] text-zinc-600 dark:text-zinc-400"><b class="text-zinc-900 dark:text-zinc-100">Yes or no: build this page?</b> Yes is recommended. The page, buying and sharing come first. The race goes in once a brand has paid.</p>
    <h2 class="${h2} mt-10">Measured vs assumed</h2>
    <ul class="flex flex-col gap-2 text-[15px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured in the code:</b> song links already sit at urganize.co/artist/song, and fans can already buy a song there. The artist half on its own opens nothing today, and play stops at 30 seconds.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> a brand will pay before we have many listeners. No company has been asked. No fan has tried this.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">To check on real phones:</b> which apps show up when a fan taps Share to your story.</li>
    </ul>
  </section>
<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'dark');
  document.querySelectorAll('.theme-btn').forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute('data-set'))})});
})();
</script>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, 'src.html'), html);
const cfg = `module.exports = {
  content: ['${path.join(__dirname, 'src.html')}'],
  darkMode: ['variant', '&:is([data-theme="dark"] *)'],
  theme: { extend: {
    fontFamily: { display: ['"DM Sans Variable"', 'system-ui', 'sans-serif'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger','brand'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Real app images, embedded so the mock works offline.
const PUB = path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
const font = uri(path.join(__dirname, 'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'), 'font/woff2');
const day = uri(path.join(PUB, 'wallpapers/day.webp'), 'image/webp');
const night = uri(path.join(PUB, 'wallpapers/night-sky.webp'), 'image/webp');
const extra = `<style>@font-face{font-family:'DM Sans Variable';font-weight:100 1000;src:url(${font}) format('woff2')}:root{${Object.entries(A).map(([k, v]) => `--${k}:url("${v}")`).join(';')}}.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${night}')}</style>`;
let out = html.replace(/<style>[\s\S]*?<\/style>/, () => `<style>${css}</style>${extra}`).split('__LOGO__').join(uri(path.join(PUB, 'urganize-logo.png'), 'image/png'));
for (const [k, v] of Object.entries(A)) out = out.split(`@@${k}@@`).join(v);
fs.writeFileSync(OUT, out);
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
