// Builds docs/mocks/epk-import/mock.html (bring in an EPK from a link, issue 1651) from shadcn/ui (new-york) class strings,
// the app's tokens, lucide icons, and Tailwind compiled inline.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0, then: node build.js
const OUT = path.join(__dirname, 'mock.html');
const missing = new Set();
function ic(name, cls = 'size-4') {
  const p = path.join(__dirname, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) { missing.add(name); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('class="lucide', `aria-hidden="true" class="shrink-0 ${cls} lucide`)
    .replace(/\n\s*/g, ' ').trim();
}

// ---------- shadcn/ui (new-york) primitives ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const btnV = {
  default: 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
  outline: 'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
};
const btnS = { default: 'h-9 px-4 py-2', sm: 'h-8 rounded-md px-3 text-xs', lg: 'h-11 rounded-md px-8 text-[15px]', icon: 'h-9 w-9' };
const Button = (label, { v = 'default', s = 'default', icon, iconRight, cls = '' } = {}) =>
  `<button class="${btnBase} ${btnV[v]} ${btnS[s]} ${cls}">${icon ? ic(icon) : ''}${label}${iconRight ? ic(iconRight) : ''}</button>`;

const badgeV = {
  default: 'border-transparent bg-primary text-primary-foreground shadow',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  outline: 'text-foreground border-border',
  success: 'border-transparent bg-primary/15 text-primary',
  warn: 'border-transparent bg-warn/15 text-warn',
};
const Badge = (label, v = 'secondary', icon) =>
  `<span class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${badgeV[v]}">${icon ? ic(icon, 'size-3') : ''}${label}</span>`;

// The app's card over the wallpaper: shadcn Card's shape with the 60% glass fill.
const Card = (inner, cls = '') => `<div class="glass-card rounded-xl text-card-foreground ${cls}">${inner}</div>`;
const CardHeader = (title, desc, right = '') =>
  `<div class="flex items-start justify-between gap-3 p-4 pb-2"><div class="flex flex-col gap-0.5"><div class="font-semibold leading-none tracking-tight">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>${right}</div>`;

const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="block h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;

const Progress = (pct, cls = '') =>
  `<div class="relative h-1.5 w-full overflow-hidden rounded-full bg-primary/15 ${cls}"><div class="h-full bg-primary" style="width:${pct}%"></div></div>`;

const Separator = (cls = '') => `<div class="h-px w-full shrink-0 bg-border ${cls}"></div>`;

const tones = {
  AB: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  KO: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  TV: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  DJ: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
};
const Avatar = (i, size = 'h-7 w-7 text-[11px]') =>
  `<span class="relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${tones[i] || 'bg-muted text-muted-foreground'}">${i}</span>`;

const Input = (value, { placeholder = '', icon, cls = '', suffix = '' } = {}) =>
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input/60 bg-card/50 px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-9 w-full items-center rounded-lg bg-muted p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ${i === active ? 'bg-background text-foreground shadow' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : v === 'danger' ? 'border-danger/40 bg-danger/[.08] [&_svg]:text-danger' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};



function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 wp text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="glass-bar flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
    ${bottom ? `<div class="glass-bar shrink-0 border-t border-border px-4 pb-6 pt-3">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}


// ---------- form pieces ----------
const Radio = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-primary shadow"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span></span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-full border border-input shadow-sm"></span>`;

// A choice row: the whole row is the tap target (48px).
const Choice = (label, on, kind = 'radio', sub = '') =>
  `<label class="flex min-h-[48px] items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[15px] ${on ? 'border-primary bg-primary/[.10]' : 'border-input/60 bg-card/50'}">${kind === 'radio' ? Radio(on) : Checkbox(on)}<span class="flex-1"><span class="block">${label}</span>${sub ? `<span class="block text-[12.5px] text-muted-foreground">${sub}</span>` : ''}</span></label>`;

const Textarea = (value, placeholder, { rows = 3, cls = '' } = {}) =>
  `<div class="w-full rounded-md border border-input/60 bg-card/50 px-3 py-2 text-[15px] leading-relaxed shadow-sm ${cls}" style="min-height:${rows * 26 + 18}px"><span class="${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span></div>`;

const Q = (n, title, body, { required = false, hint = '', error = '' } = {}) =>
  `<fieldset class="glass-card flex flex-col gap-3 rounded-xl p-4 sm:p-5 ${error ? 'ring-1 ring-danger/70' : ''}">
    <legend class="float-left mb-3 flex w-full items-baseline gap-2 text-[16px] font-semibold leading-snug"><span class="font-mono text-[12px] text-muted-foreground">${n}</span><span>${title}${required ? ' <span class="text-danger" aria-hidden="true">*</span>' : ' <span class="font-normal text-muted-foreground">(optional)</span>'}</span></legend>
    ${hint ? `<div class="-mt-2 text-[13px] text-muted-foreground">${hint}</div>` : ''}
    ${body}
    ${error ? `<div class="flex items-center gap-1.5 text-[13px] font-medium text-danger">${ic('circle-alert', 'size-3.5')}${error}</div>` : ''}
  </fieldset>`;

// The real wordmark (apps/web/public/images/urganize-logo.png): cream, inverted on light like .app-wordmark.
const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
function Shell({ inner, footer = '', phone = false, url = 'urganize.co/feedback' }) {
  if (phone) return Phone(inner, { bottom: footer });
  return `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
    <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
    ${inner}
  </div>`;
}

const Screen = (label, note, body, cls = '') => `<figure class="flex min-w-0 flex-col gap-3 ${cls}"><figcaption class="${cls.includes('phone') ? 'min-h-[60px]' : ''}"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">${label}</div><div class="max-w-[375px] text-[12.5px] leading-relaxed text-zinc-500">${note}</div></figcaption>${body}</figure>`;
// ---------- EPK import screens (issue 1651) ----------
const Field = (label, inner) => `<div class="flex flex-col gap-1.5">${Label(label)}${inner}</div>`;

// The phone's app top: back, release name, the Pitch this! tab.
const AppTop = (sub = 'Pitch this!') => `<div class="flex items-center gap-2 pt-2">
  <span class="grid h-11 w-11 place-items-center rounded-md text-muted-foreground">${ic('chevron-left', 'size-5')}</span>
  <div class="min-w-0 flex-1"><div class="truncate text-[15px] font-semibold">Ada Sky, “Lagos Rain”</div><div class="text-[12.5px] text-muted-foreground">${sub}</div></div>
</div>`;

// One row in "What curators read", as the app draws it today.
const KitRow = (title, value, done, extra = '') => `<li class="flex min-h-[56px] items-center gap-3 border-b border-border py-2.5 last:border-0">
  <span class="grid h-6 w-6 shrink-0 place-items-center rounded-full ${done ? 'bg-primary/15 text-primary' : 'border border-input/70'}">${done ? ic('check', 'size-3.5') : ''}</span>
  <span class="min-w-0 flex-1"><span class="block text-[14.5px] font-semibold">${title}</span><span class="block truncate text-[13px] text-muted-foreground">${value}</span></span>${extra}${ic('chevron-right', 'size-4 text-muted-foreground')}</li>`;

// The new card: one input, one action.
const ImportCard = (value = '', { busy = false } = {}) => Card(`<div class="flex flex-col gap-3 p-4">
  <div class="flex items-start gap-3"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">${ic('download', 'size-4')}</span>
    <div><div class="text-[15px] font-semibold leading-snug">Already have an EPK?</div><div class="text-[13px] leading-relaxed text-muted-foreground">Paste the link. We copy what is in it into this kit, so you don’t type it again.</div></div></div>
  ${Input(value, { placeholder: 'https://', icon: 'link' })}
  ${busy ? Button('Reading the page…', { s: 'lg', cls: 'w-full opacity-80', icon: 'loader-circle' }) : Button('Bring it in', { s: 'lg', cls: 'w-full' })}
  <div class="text-[12px] text-muted-foreground">Works with most web pages, Linktree, Notion and Bandcamp. Not with Canva or PDFs yet.</div>
</div>`);

// Screen 1: Pitch this!, kit still empty, import card on top.
const s1 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop()}
  ${ImportCard('adasky.com/epk')}
  <div class="px-1 pt-1"><div class="font-display text-[20px]">What curators read</div><div class="text-[13px] text-muted-foreground">Goes with every pitch. 0 of 3 done.</div></div>
  ${Card(`<ul class="px-4">${KitRow('The story', 'Not written yet', false)}${KitRow('Who made it', 'Not added yet', false)}${KitRow('About Ada Sky', 'Not written yet', false)}</ul>`)}
</div>`);

// Screen 2: reading, step list so nothing feels stuck.
const Step = (t, state) => `<li class="flex min-h-[40px] items-center gap-3 text-[14.5px]">${state === 'done' ? `<span class="grid h-6 w-6 place-items-center rounded-full bg-primary/15 text-primary">${ic('check', 'size-3.5')}</span>` : state === 'now' ? `<span class="grid h-6 w-6 place-items-center rounded-full text-primary">${ic('loader-circle', 'size-4')}</span>` : `<span class="h-6 w-6 rounded-full border border-input/60"></span>`}<span class="${state === 'todo' ? 'text-muted-foreground' : ''}">${t}</span></li>`;
const s2 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop()}
  ${Card(`<div class="flex flex-col gap-4 p-5">
    <div><div class="font-display text-[22px] leading-tight">Reading adasky.com/epk</div><div class="mt-1 text-[13.5px] text-muted-foreground">About 20 seconds. You can leave this page; we’ll let you know.</div></div>
    ${Progress(55)}
    <ul class="flex flex-col">${Step('Opened the page', 'done')}${Step('Found the bio and contact', 'done')}${Step('Copying photos', 'now')}${Step('Links, press quotes and numbers', 'todo')}</ul>
    ${Button('Cancel', { v: 'ghost', cls: 'h-11 w-full' })}
  </div>`)}
</div>`);

// The review list: each thing found, ticked, with where it goes.
const FOUND = [
  ['user-round', 'Bio', 'Ada Sky is a Lagos singer and writer whose songs mix highlife guitar…', 'About Ada Sky', true, ''],
  ['mail', 'Contact', 'bookings@adasky.com', 'About Ada Sky', true, ''],
  ['image', '4 press photos', '', 'Photos', true, 'photos'],
  ['users', 'Credits for “Lagos Rain”', 'Tobi K. (producer), Femi Bass (mix), +2', 'Who made it', true, ''],
  ['link', '6 links', 'Spotify, Apple Music, YouTube, Instagram, TikTok, Audiomack', 'Links', true, ''],
  ['quote', '2 press quotes', '“A voice built for rainy evenings.” Pulse NG', 'Press', true, ''],
  ['chart-no-axes-column', 'Numbers', '120K monthly listeners · 48K on Instagram', 'Numbers', false, 'old'],
];
const PhotoStrip = () => `<div class="mt-2 flex gap-1.5">${['#8a6a4f', '#4f6a8a', '#6a8a4f', '#8a4f6a'].map((c) => `<span class="h-12 w-12 rounded-md" style="background:linear-gradient(135deg,${c},rgba(0,0,0,.35))"></span>`).join('')}</div>`;
const FoundRow = ([icon, title, sub, dest, on, kind]) => `<label class="flex gap-3 border-b border-border py-3 last:border-0">
  <span class="block shrink-0 pt-0.5">${Checkbox(on)}</span>
  <span class="min-w-0 flex-1">
    <span class="flex items-center gap-2 text-[14.5px] font-semibold">${ic(icon, 'size-4 text-muted-foreground')}${title}</span>
    ${sub ? `<span class="mt-0.5 block text-[13px] leading-snug text-muted-foreground line-clamp-2">${sub}</span>` : ''}
    ${kind === 'photos' ? PhotoStrip() : ''}
    ${kind === 'old' ? `<span class="mt-1.5 block">${Badge('From March 2026. May be old', 'warn', 'clock')}</span>` : ''}
    <span class="mt-1.5 block text-[12px] text-muted-foreground">Goes to <b class="font-medium text-foreground/80">${dest}</b></span>
  </span></label>`;

// Screen 3: check what was found.
const s3 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop('Bring in your EPK')}
  <div class="px-1"><div class="font-display text-[22px] leading-tight">We found 7 things</div><div class="mt-1 text-[13.5px] text-muted-foreground">Untick anything you don’t want. You can change it all later.</div></div>
  <div class="relative">${Card(`<div class="px-4">${FOUND.map(FoundRow).join('')}</div>`)}</div>
</div>`, { bottom: `<div class="flex flex-col gap-2"><div class="text-center text-[12.5px] font-medium text-muted-foreground">6 of 7 ticked · scroll to see all</div>${Button('Add 6 to the kit', { s: 'lg', cls: 'w-full' })}<div class="text-center text-[12px] text-muted-foreground">Nothing is shared until you share the kit.</div></div>` });

// Screen 4: a clash with what the team already wrote.
const Pick = (title, body, on) => `<label class="flex gap-3 rounded-lg border p-3.5 ${on ? 'border-primary bg-primary/[.10]' : 'border-input/60 bg-card/50'}">${Radio(on)}<span class="min-w-0 flex-1"><span class="block text-[14px] font-semibold">${title}</span><span class="mt-0.5 block text-[13px] leading-snug text-muted-foreground">${body}</span></span></label>`;
const s4 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop('Bring in your EPK')}
  <div class="px-1"><div class="font-display text-[22px] leading-tight">You already wrote a bio</div><div class="mt-1 text-[13.5px] text-muted-foreground">Which one should the kit use?</div></div>
  ${Card(`<div class="flex flex-col gap-2.5 p-4">
    ${Pick('Keep yours', 'Ada Sky makes rainy-day highlife from Lagos. Her 2025 EP “Tide” reached…', true)}
    ${Pick('Use the one from your EPK', 'Ada Sky is a Lagos singer and writer whose songs mix highlife guitar with soft R&B…', false)}
  </div>`)}
  <div class="px-1 text-[12.5px] text-muted-foreground">We never write over your words without asking.</div>
</div>`, { bottom: Button('Next', { s: 'lg', cls: 'w-full', iconRight: 'arrow-right' }) });

// Screen 5: done, back in Pitch this!.
const s5 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop()}
  ${Alert('Added from your EPK', '6 things are in the kit. Check them before you pitch.', { icon: 'circle-check', v: 'success' })}
  <div class="px-1 pt-1"><div class="font-display text-[20px]">What curators read</div><div class="text-[13px] text-muted-foreground">Goes with every pitch. 2 of 3 done.</div></div>
  ${Card(`<ul class="px-4">${KitRow('The story', 'Not written yet', false)}${KitRow('Who made it', 'Tobi K., Femi Bass, +2', true, Badge('New', 'success'))}${KitRow('About Ada Sky', 'Ada Sky is a Lagos singer and writer…', true, Badge('New', 'success'))}</ul>`)}
  ${Card(`<div class="flex items-center gap-3 p-4"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">${ic('book-open', 'size-4')}</span><div class="min-w-0 flex-1"><div class="text-[14.5px] font-semibold">Also in the press kit</div><div class="text-[13px] text-muted-foreground">4 photos, 6 links, 2 press quotes</div></div>${ic('chevron-right', 'size-4 text-muted-foreground')}</div>`)}
  ${Button('Undo', { v: 'ghost', cls: 'h-11 self-start', icon: 'undo-2' })}
</div>`);

// Screen 6: could not read the link.
const s6 = Phone(`<div class="flex h-full flex-col gap-3 overflow-hidden">
  ${AppTop()}
  ${Card(`<div class="flex flex-col gap-4 p-5">
    <span class="grid h-11 w-11 place-items-center rounded-full bg-warn/15 text-warn">${ic('file-question', 'size-5')}</span>
    <div><div class="font-display text-[22px] leading-tight">We couldn’t read this link</div><div class="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">canva.com/design/… is a Canva design. We can’t read those yet. Nothing was added to the kit.</div></div>
    <div class="rounded-lg bg-muted/60 p-3.5 text-[13.5px] leading-relaxed"><div class="font-medium">What you can try</div><ul class="mt-1 list-disc pl-5 text-muted-foreground"><li>A link to the artist’s website or Linktree</li><li>Fill the kit in yourself. It takes about 5 minutes.</li></ul></div>
    ${Field('Another link', Input('', { placeholder: 'https://', icon: 'link' }))}
    ${Button('Try this link', { s: 'lg', cls: 'w-full' })}
    ${Button('Fill it in myself', { v: 'ghost', cls: 'h-11 w-full' })}
  </div>`)}
</div>`);

// Desktop: review on the left, the Urganize kit it becomes on the right.
const PreviewKit = () => `<div class="glass-card overflow-hidden rounded-xl">
  <div class="h-28" style="background:linear-gradient(135deg,#4f6a8a,#8a6a4f)"></div>
  <div class="-mt-9 flex flex-col gap-4 p-5">
    <span class="h-[72px] w-[72px] rounded-full border-4 border-[rgb(var(--card))]" style="background:linear-gradient(135deg,#8a6a4f,#2a2420)"></span>
    <div><div class="font-display text-[26px] leading-tight">Ada Sky</div><div class="text-[13.5px] text-muted-foreground">Singer and writer · Lagos</div></div>
    <p class="text-[14px] leading-relaxed">Ada Sky is a Lagos singer and writer whose songs mix highlife guitar with soft R&amp;B. Her new single “Lagos Rain” is out 30 January.</p>
    ${PhotoStrip()}
    <div class="flex flex-wrap gap-1.5">${['Spotify', 'Apple Music', 'YouTube', 'Instagram', 'TikTok', 'Audiomack'].map((l) => Badge(l, 'outline')).join('')}</div>
    <blockquote class="border-l-2 border-primary pl-3 text-[14px] italic">“A voice built for rainy evenings.”<span class="not-italic text-muted-foreground"> Pulse NG</span></blockquote>
    ${Separator()}
    <div class="flex items-center gap-2 text-[13.5px]">${ic('mail', 'size-4 text-muted-foreground')}bookings@adasky.com</div>
  </div></div>`;
const desk = Shell({
  url: 'urganize.co/drops/lagos-rain',
  inner: `<div class="glass-bar flex items-center justify-between border-b border-border px-6 py-3.5"><div class="flex items-center gap-2 text-[13px] text-muted-foreground">Lagos Rain ${ic('chevron-right', 'size-3.5')} Pitch this! ${ic('chevron-right', 'size-3.5')}<span class="font-medium text-foreground">Bring in your EPK</span></div>${Logo()}</div>
  <div class="grid gap-6 p-6 lg:grid-cols-[1fr_380px]">
    <div class="flex flex-col gap-4">
      <div><div class="font-display text-[28px] leading-tight">We found 7 things on adasky.com/epk</div><div class="mt-1 text-[14px] text-muted-foreground">Untick anything you don’t want. The right side shows how it will look.</div></div>
      ${Card(`<div class="px-5">${FOUND.map(FoundRow).join('')}</div>`)}
      <div class="glass-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-4"><span class="text-[13px] text-muted-foreground">Nothing is shared until you share the kit.</span><div class="flex gap-2">${Button('Cancel', { v: 'ghost', s: 'lg', cls: 'px-5' })}${Button('Add 6 to the kit', { s: 'lg' })}</div></div>
    </div>
    <div class="flex flex-col gap-2"><div class="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Preview, in Urganize design</div>${PreviewKit()}</div>
  </div>`,
});

const decisions = [
  ['Where it lives', 'Inside “Pitch this!” on a release, above “What curators read”. The standalone press kit stays hidden, as decided on 17 Oct.'],
  ['What it fills', 'The 3 rows curators read (bio, contact, credits) and the rest of the artist’s press kit: photos, links, press quotes, numbers. The public kit page shows it all in Urganize design.'],
  ['Nothing is written over', 'If the team already wrote something, we ask which to keep. Nothing is shared until they share the kit. One tap undoes the whole import.'],
  ['How it reads the page', 'We open the link and the AI picks out each part. Photos are copied into Urganize, so the kit doesn’t break if their old site goes down.'],
];
const uiChanges = [
  ['One box, one button', 'Paste and go. No form to fill before you see anything.'],
  ['You see where each thing goes', 'Every item says which part of the kit it fills, and you can untick it.'],
  ['A dead end gets a way out', 'If a link can’t be read, we say why in plain words and offer the next step.'],
];
const asks = [
  ['Yes or no on this mock.', 'If yes, I build it behind a switch that starts off and show you before it goes live.'],
  ['Photos:', 'copy them into Urganize (recommended), or only link to the old site?'],
  ['Cost:', 'free to bring in an EPK (recommended, we pay the small AI cost), or use the team’s credits?'],
];

const BODY = `
  <header class="mx-auto max-w-[1040px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v1 · 22 Dec 2026 · issue #1651</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="font-display mt-4 text-[36px] leading-tight text-zinc-900 dark:text-zinc-50">Bring in an EPK from a link</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">The team pastes the link to the press kit they already have. Urganize reads it and fills its own kit, in Urganize design. The artist, song and every name below are made up.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What makes it easy</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mx-auto mt-16 max-w-[1240px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a phone</h2>
    <div class="flex flex-wrap justify-center gap-8">
      ${Screen('1. Paste the link', 'New card at the top of “Pitch this!” while the kit is empty. Once the kit has content, it shrinks to one line: “Bring in an EPK”.', s1, 'phone')}
      ${Screen('2. Reading', 'Steps tick off so it never looks stuck. They can leave the page.', s2, 'phone')}
      ${Screen('3. Check what we found', 'Each thing says where it goes. Old numbers get a warning and start unticked.', s3, 'phone')}
      ${Screen('4. A clash', 'Only shows if the team already wrote that part. Theirs is picked by default.', s4, 'phone')}
      ${Screen('5. Done', 'Back in “Pitch this!” with new parts marked. Undo is one tap.', s5, 'phone')}
      ${Screen('6. Link can’t be read', 'Says why, adds nothing, and offers two ways forward.', s6, 'phone')}
    </div>
  </section>

  <section class="mx-auto mt-20 max-w-[1040px]">
    <h2 class="mb-6 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">On a computer</h2>
    ${Screen('7. Check what we found, with a preview', 'The same list, and beside it the kit as curators will see it.', desk)}
  </section>

  <section class="mx-auto mt-20 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured:</b> “Pitch this!” today has 3 rows (The story, Who made it, About the artist), and the artist kit has 12 fixed parts, read from the code.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> which sites we can read. Web pages, Linktree and Notion should work; Canva and PDFs probably won’t at first. I will test real links before building.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> about 20 seconds to read a page. The artist, song, numbers and quotes are made up.</li>
    </ul>
  </section>
`;
const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>EPK import mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the app's palette (apps/web/app/globals.css), as shadcn names. */
/* Tokens: apps/web/app/globals.css, the app over its wallpaper (light = day picture, dark = night sky). */
:root, [data-theme="light"] {
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 44 40 34;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --stroke: 26 22 17; --input: 127 122 115; --ring: 20 100 58;
  --warn: 166 98 10; --danger: 150 26 26;
  --glass: rgb(250 245 236 / 0.6);
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 214 211 203;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --stroke: 245 240 230; --input: 150 150 148; --ring: 127 217 154;
  --warn: 240 185 92; --danger: 255 170 160;
  --glass: rgba(13, 18, 14, 0.5);
}
/* The app's card over the wallpaper: 60% fill, blurred (globals.css, data-home-chat-box). */
.glass-card { background: var(--glass); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); border: 1px solid rgb(var(--stroke) / 0.08); box-shadow: 0 6px 16px rgba(26, 22, 17, 0.06); }
.glass-bar { background: rgb(var(--background) / 0.42); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px); }
[data-theme="dark"] .glass-bar { background: rgba(6, 9, 10, 0.34); }
[data-theme="light"] .app-wordmark { filter: invert(1); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
${BODY}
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
    fontFamily: { display: ['"DM Sans"', 'system-ui', 'sans-serif'], mono: ['"DM Mono"', 'monospace'] },
    colors: { ...Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','input','ring','warn','danger'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])), border: 'rgb(var(--stroke) / 0.12)' },
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
const cssIn = html.match(/<style>([\s\S]*?)<\/style>/)[1];
fs.writeFileSync(path.join(__dirname, 'in.css'), cssIn);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
// Real app images, embedded so the mock works offline.
const PUB = path.join(__dirname, '../../../apps/web/public/images');
const uri = (f, mime) => `data:${mime};base64,${fs.readFileSync(path.join(PUB, f)).toString('base64')}`;
const A = { logo: uri('urganize-logo.png', 'image/png'), day: uri('wallpapers/day.webp', 'image/webp'), night: uri('wallpapers/night-sky.webp', 'image/webp') };
const wp = `<style>.wp{background-size:cover;background-position:center}[data-theme="light"] .wp{background-image:linear-gradient(rgba(245,240,230,.25),rgba(245,240,230,.58) 45%,rgba(245,240,230,.7)),url('${A.day}')}[data-theme="dark"] .wp{background-image:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${A.night}')}</style>`;
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>${wp}`).split('__LOGO__').join(A.logo));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
