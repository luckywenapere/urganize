// Builds docs/mocks/urgans-playbooks/mock.html from shadcn/ui (new-york) class strings,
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
  success: 'border-transparent bg-primary/10 text-primary',
  warn: 'border-transparent bg-warn/15 text-warn',
};
const Badge = (label, v = 'secondary', icon) =>
  `<span class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeV[v]}">${icon ? ic(icon, 'size-3') : ''}${label}</span>`;

const Card = (inner, cls = '') => `<div class="rounded-2xl border border-border bg-card text-card-foreground ${cls}">${inner}</div>`;
const CardHeader = (title, desc, right = '') =>
  `<div class="flex items-start justify-between gap-3 p-4 pb-2"><div class="flex flex-col gap-0.5"><div class="font-semibold leading-none">${title}</div>${desc ? `<div class="text-[13px] text-muted-foreground">${desc}</div>` : ''}</div>${right}</div>`;

const Checkbox = (on) => on
  ? `<span class="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border border-primary bg-primary text-primary-foreground shadow">${ic('check', 'size-3.5')}</span>`
  : `<span class="h-[18px] w-[18px] shrink-0 rounded-[5px] border border-input shadow-sm"></span>`;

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
  `<div class="flex h-10 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-[15px] shadow-sm ${cls}">${icon ? `<span class="text-muted-foreground">${ic(icon)}</span>` : ''}<span class="flex-1 truncate ${value ? '' : 'text-muted-foreground'}">${value || placeholder}</span>${suffix}</div>`;

const Label = (t, cls = '') => `<div class="text-sm font-medium leading-none ${cls}">${t}</div>`;

const Tabs = (items, active) =>
  `<div class="inline-flex h-9 w-full items-center rounded-lg bg-muted p-1 text-muted-foreground">${items.map((t, i) => `<span class="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ${i === active ? 'bg-background text-foreground shadow' : ''}">${t}</span>`).join('')}</div>`;

const ToggleGroup = (items, active) =>
  `<div class="flex flex-wrap gap-2">${items.map((t, i) => `<span class="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${i === active ? 'border-primary bg-primary/10 text-primary' : 'border-input text-foreground shadow-sm'}">${t}</span>`).join('')}</div>`;

const Alert = (title, body, { icon = 'info', v = 'default' } = {}) => {
  const tone = v === 'success' ? 'border-primary/30 bg-primary/[.07] [&_svg]:text-primary' : v === 'warn' ? 'border-warn/30 bg-warn/[.08] [&_svg]:text-warn' : 'border-border bg-card';
  return `<div class="relative flex w-full gap-3 rounded-lg border px-3.5 py-3 text-sm ${tone}">${ic(icon, 'size-4 mt-0.5')}<div>${title ? `<div class="mb-0.5 font-medium leading-snug">${title}</div>` : ''}<div class="text-[13px] leading-relaxed text-muted-foreground">${body}</div></div></div>`;
};

// ---------- app pieces ----------
function Phone(content, { bottom = '', overlay = '' } = {}) {
  return `<div class="relative flex h-[780px] w-[375px] max-w-full flex-col overflow-hidden rounded-[44px] border-[10px] border-zinc-900 bg-background text-foreground shadow-2xl ring-1 ring-black/10">
    <div class="flex h-11 shrink-0 items-center justify-between px-7 pt-1 text-[13px] font-semibold"><span>9:41</span><span class="flex items-center gap-1.5">${ic('signal', 'size-3.5')}${ic('wifi', 'size-3.5')}${ic('battery-full', 'size-4')}</span></div>
    <div class="relative flex-1 overflow-hidden px-4 pb-4">${content}</div>
    ${bottom ? `<div class="shrink-0 border-t border-border bg-background/95 px-4 pb-6 pt-3 backdrop-blur">${bottom}</div>` : ''}
    ${overlay}
  </div>`;
}
const Screen = (n, title, why, frame, w = 'w-[375px]') =>
  `<figure class="flex ${w} max-w-full flex-col gap-3"><figcaption class="min-h-[64px]"><div class="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100"><span class="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-zinc-900 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">${n}</span>${title}</div><div class="mt-1 max-w-[70ch] text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${why}</div></figcaption>${frame}</figure>`;
const Flow = (tag, title, desc, screens) =>
  `<section class="mx-auto mt-20 max-w-[1240px]"><div class="mx-auto mb-8 max-w-[880px]"><div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">${tag}</div><h2 class="mt-1 text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">${title}</h2><p class="mt-1.5 max-w-[65ch] text-[15px] text-zinc-600 dark:text-zinc-400">${desc}</p></div><div class="flex flex-wrap justify-center gap-x-8 gap-y-12">${screens.join('')}</div></section>`;

// Assistant chat header (phone)
const ChatTop = () => `<div class="flex h-11 items-center justify-between"><div class="flex items-center gap-2"><span class="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground">${ic('sparkles', 'size-3.5')}</span><span class="text-[15px] font-semibold">Assistant</span></div><button class="${btnBase} ${btnV.ghost} h-10 w-10 text-muted-foreground">${ic('ellipsis')}</button></div>`;
// Composer, user bubble and reply bubble copy ChappiConversation.tsx class for class.
const Composer = () => `<div class="flex items-center gap-1 rounded-full border border-border bg-card/70 p-1.5 backdrop-blur-2xl"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('plus', 'size-4')}</span><span class="flex-1 px-1 text-[15px] text-muted-foreground">Reply or hold to talk</span><span class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground">${ic('mic', 'size-4')}</span></div>`;
const Me = (t) => `<div class="flex justify-end"><div class="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-primary/25 bg-primary/15 px-4 py-2.5 text-sm leading-6 text-foreground">${t}</div></div>`;
const Bot = (inner, after = '', w = 'w-[92%]') => `<div class="flex flex-col gap-1.5"><div class="${w} break-words rounded-2xl rounded-bl-md border border-border bg-card px-4 py-3 text-sm leading-7 text-foreground"><div class="flex flex-col gap-2">${inner}</div></div>${after}</div>`;
const SourceRow = (area, cards) => `<div class="mt-1 border-t border-border pt-2.5">
  <div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">${ic('book-open', 'size-3.5 text-primary')}From the Urganize playbook · ${area}</div>
  <div class="mt-2 flex flex-wrap gap-1.5">${cards.map((c) => `<span class="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-background/60 px-3 text-xs font-medium text-foreground">${c}${ic('chevron-right', 'size-3 text-muted-foreground')}</span>`).join('')}</div></div>`;
const Reactions = (down = false) => `<div class="-ml-2.5 flex items-center text-muted-foreground">${[['thumbs-up', false], ['thumbs-down', down], ['copy', false]].map(([n, on]) => `<span class="grid h-10 w-10 place-items-center rounded-md ${on ? 'bg-warn/15 text-warn' : ''}">${ic(n, 'size-4')}</span>`).join('')}</div>`;
const Sheet = (inner) => `<div class="absolute inset-0 z-20 flex flex-col justify-end bg-black/50"><div class="rounded-t-3xl border-t border-border bg-background px-4 pb-8 pt-2.5"><div class="mx-auto mb-3 h-1 w-10 rounded-full bg-input"></div>${inner}</div></div>`;

const negotiationChat = (down) => `${ChatTop()}
  <div class="mt-3 flex flex-col gap-4">
    ${Me('A promoter in Abuja wants Ayo for a 20 Dec show. They offered ₦800k. Is that fair? How do I push back?')}
    ${Bot(`<p>December is the busiest month, so you have room to ask for more. Three steps:</p>
      <ol class="flex list-decimal flex-col gap-1.5 pl-5 leading-6"><li>Ask for <b>₦1.2m</b> and settle no lower than ₦1m.</li><li>Ask for <b>70% up front</b> before you confirm the date.</li><li>Get flights, hotel and the band in writing, apart from the fee.</li></ol>
      ${SourceRow('Negotiation', ['December show fees', 'Deposit first'])}`, Reactions(down))}
  </div>`;

const f1 = [
  Screen(1, 'Ask a real question', 'The answer uses our cards and says so. The source line only shows when a card was used. General answers have no line.', Phone(negotiationChat(false), { bottom: Composer() })),

  Screen(2, 'See where it came from', 'Tap a card to read it. Same five parts on every card. Who wrote it and when, so people trust it.', Phone(negotiationChat(false), {
    bottom: Composer(),
    overlay: Sheet(`
      <div class="flex items-center gap-2">${Badge('Negotiation', 'success', 'book-open')}<span class="text-xs text-muted-foreground">Card 4 of 11</span></div>
      <div class="mt-2 text-[19px] leading-snug display">December show fees</div>
      <div class="mt-3 flex flex-col gap-2.5 text-sm leading-6">
        ${[['When', 'A promoter books for 15 Dec to 2 Jan.'], ['What we do', 'Ask 40 to 50% above the artist’s usual fee. Hold one date open until the deposit lands.'], ['Why', 'Every promoter is booking the same weeks. Dates run out by late November.'], ['In Nigeria', 'Detty December pulls diaspora crowds to Lagos and Abuja. Fees there run highest.'], ['Mistakes', 'Saying yes on a call before the deposit. Leaving the band and travel out of the fee talk.']].map(([k, v]) => `<div><div class="text-xs font-medium text-muted-foreground">${k}</div><div class="mt-0.5">${v}</div></div>`).join('')}
      </div>
      ${Separator('my-3')}
      <div class="flex items-center gap-2 text-[12px] text-muted-foreground">${ic('badge-check', 'size-3.5 text-primary')}From Urganize’s own bookings · updated 12 Nov 2026</div>`),
  })),

  Screen(3, 'Say when it’s wrong', 'Tap thumbs down. One tap for the reason, an optional note. It tells you plainly that we will read it.', Phone(negotiationChat(true), {
    bottom: Composer(),
    overlay: Sheet(`
      <div class="text-[19px] display">What was off?</div>
      <div class="mt-3">${ToggleGroup(['Wrong for Nigeria', 'Out of date', 'Too general', 'Something else'], 0)}</div>
      ${Label('What would you do instead? (optional)', 'mt-4 mb-2')}
      <div class="min-h-[76px] rounded-md border border-input px-3 py-2 text-[14.5px] shadow-sm">Abuja promoters pay less than Lagos. ₦1m is the top in Abuja, even in December.</div>
      <div class="mt-3 flex gap-2 text-[12.5px] leading-snug text-muted-foreground">${ic('eye', 'size-3.5 mt-0.5')}The Urganize team will see this question, the answer and your note. Nothing else from your chat.</div>
      ${Button('Send to Urganize', { s: 'lg', cls: 'mt-4 w-full' })}`),
  })),

  Screen(4, 'A lesson after the release', 'A week after release, in the same chat. Built from what happened in the plan and the numbers. Saved for your team only, unless you tick the box.', Phone(`${ChatTop()}
    <div class="mt-2 text-center text-[12px] text-muted-foreground">Fri 29 Jan</div>
    <div class="mt-3 flex flex-col gap-4">
      ${Bot(`<p>Lagos Rain is a week old. One thing clearly worked.</p>`, '', 'w-fit max-w-[92%]')}
      ${Card(`<div class="p-4"><div class="flex items-center gap-2">${Badge('Suggested lesson', 'success', 'lightbulb')}<span class="text-xs text-muted-foreground">Promotion</span></div>
        <div class="mt-2 text-[15px] font-semibold leading-snug">Post the release day video at 6pm</div>
        <div class="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">It drove 540 link clicks, 44% of the week. The 9am teaser drove 60.</div>
        ${Separator('my-3')}
        <div class="flex items-start gap-2.5 text-[13px] leading-snug">${Checkbox(false)}<span>Also share with Urganize, with no names or numbers, so it can help other teams</span></div>
        <div class="mt-3 grid grid-cols-2 gap-2">${Button('Not now', { v: 'outline' })}${Button('Save lesson', { icon: 'check' })}</div>
      </div>`)}
    </div>`, { bottom: Composer() })),
];

// ---------- desktop admin ----------
// The admin's own kit, copied from components/admin/ui.tsx and AdminNav.tsx.
const AButton = (label, { v = 'default', s = 'default', icon } = {}) => {
  const V = { default: 'bg-primary text-primary-foreground hover:bg-primary/90', outline: 'border border-border text-foreground hover:bg-accent', ghost: 'text-muted-foreground hover:bg-accent hover:text-foreground' };
  const S = { default: 'h-10 px-4 text-sm', sm: 'h-8 px-3 text-xs' };
  return `<button class="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors ${V[v]} ${S[s]}">${icon ? ic(icon) : ''}${label}</button>`;
};
const ABadge = (label, v = 'secondary', icon) => {
  const V = { default: 'border-transparent bg-primary/10 text-primary', secondary: 'border-transparent bg-accent text-muted-foreground', outline: 'border-border text-muted-foreground', warn: 'border-transparent bg-warn/10 text-warn' };
  return `<span class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] tabular-nums ${V[v]}">${icon ? ic(icon, 'size-3') : ''}${label}</span>`;
};
const ACard = (inner, cls = '') => `<div class="rounded-2xl border border-border bg-card text-card-foreground ${cls}">${inner}</div>`;
const AField = (label) => `<div class="text-xs font-medium text-muted-foreground">${label}</div>`;
function Browser(url, content) {
  return `<div class="flex w-full flex-col overflow-hidden rounded-xl border border-zinc-300 bg-background text-foreground shadow-xl dark:border-zinc-800">
    <div class="flex h-10 shrink-0 items-center gap-3 border-b border-border bg-muted/60 px-3">
      <span class="flex gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span><span class="h-2.5 w-2.5 rounded-full bg-zinc-400/60"></span></span>
      <span class="flex min-w-0 flex-1 items-center gap-1.5 truncate rounded-md bg-background px-2.5 py-1 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span>
    </div>
    <div class="flex min-h-[600px] gap-4">
      <nav class="hidden w-56 shrink-0 flex-col p-5 pr-0 md:flex">
        <div class="mb-2 flex h-9 w-fit items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground">${ic('chevron-left')}Back to the app</div>
        ${[['Every day', [['Overview'], ['Teams'], ['Reports', 2]]], ['Content', [['Chappi'], ['Playbooks', 6, true], ['Emails']]], ['Numbers', [['Scoreboard'], ['Metrics']]]].map(([g, items]) => `<div class="mt-3"><div class="px-3 pb-1 text-xs font-semibold text-muted-foreground/80">${g}</div><div class="flex flex-col gap-0.5">${items.map(([t, n, on]) => `<div class="flex h-8 items-center gap-2 rounded-lg px-3 text-sm ${on ? 'bg-accent font-semibold text-foreground' : 'text-muted-foreground'}"><span class="flex-1">${t}</span>${n ? `<span class="rounded-full bg-red-500 px-1.5 text-[11px] font-bold leading-[17px] tabular-nums text-white">${n}</span>` : ''}</div>`).join('')}</div></div>`).join('')}
      </nav>
      <main class="min-w-0 flex-1 p-6 lg:pl-10">${content}</main>
    </div>
  </div>`;
}
const PageHead = (title, sub, right = '') => `<div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="text-[22px] display">${title}</h2><p class="mt-1 text-[13.5px] text-muted-foreground">${sub}</p></div><div class="flex gap-2">${right}</div></div>`;

const areas = [
  ['megaphone', 'Promotion', 14, 'live', 52], ['trending-up', 'Marketing', 12, 'live', 31], ['briefcase', 'Music business', 9, 'live', 18], ['handshake', 'Negotiation', 11, 'live', 23],
  ['palette', 'Design', 4, 'draft'], ['clipboard-list', 'Operations', 3, 'draft'], ['users', 'Community', 2, 'draft'], ['gem', 'Brand strategy', 0, 'empty'],
];
const AreaCard = ([i, t, n, s, used]) => ACard(`<div class="flex h-full flex-col p-4">
  <div class="flex items-start justify-between"><span class="grid h-9 w-9 place-items-center rounded-xl ${s === 'live' ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}">${ic(i)}</span>${s === 'live' ? ABadge('Live', 'default') : s === 'draft' ? ABadge('Draft', 'warn') : ABadge('Empty', 'outline')}</div>
  <div class="mt-3 font-semibold">${t}</div>
  <div class="mt-0.5 text-[13px] text-muted-foreground">${n ? `${n} cards` : 'No cards yet'}</div>
  <div class="mt-auto pt-3 text-[12.5px] ${s === 'live' ? 'text-muted-foreground' : 'text-warn'}">${s === 'live' ? `${used} answers this week` : s === 'draft' ? 'Starter cards. Needs your experience' : 'Write the first card'}</div>
</div>`, 'h-full');

const desk1 = Browser('studio.urganize.co/admin/playbooks', `
  ${PageHead('Playbooks', 'What UrgAns knows from us. A card goes live the moment you publish it. No retraining.', AButton('New card', { icon: 'plus' }))}
  <div class="mt-5">${Alert('6 things to review', '4 answers people flagged and 2 lessons teams shared. Nothing changes until you decide.', { icon: 'inbox', v: 'warn' })}</div>
  <div class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">${areas.map(AreaCard).join('')}</div>
  <div class="mt-5 text-[12.5px] text-muted-foreground">Draft and empty areas are not used in answers. UrgAns answers those from general knowledge, with no playbook line.</div>`);

const Row = (inner, first) => `<div class="${first ? '' : 'border-t border-border'} py-4">${inner}</div>`;
const desk2 = Browser('studio.urganize.co/admin/playbooks/review', `
  ${PageHead('To review', 'Flagged answers and shared lessons. Oldest first.')}
  <div class="mt-4 grid max-w-[360px] grid-flow-col gap-1 rounded-xl border border-border bg-accent/40 p-1">${[['Flagged answers', 4, true], ['Shared lessons', 2]].map(([t, n, on]) => `<span class="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-sm font-medium ${on ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}">${t}<span class="font-mono text-[11px] text-muted-foreground">${n}</span></span>`).join('')}</div>
  <div class="mt-2">
    ${Row(`<div class="flex flex-wrap items-center gap-2">${ABadge('Negotiation', 'secondary')}${ABadge('Wrong for Nigeria', 'warn', 'flag')}<span class="text-[12.5px] text-muted-foreground">A manager, Abuja · 2 hours ago</span></div>
      <div class="mt-3 grid gap-3 lg:grid-cols-3">
        <div>${AField('They asked')}<div class="mt-1 text-[14px]">A promoter in Abuja offered ₦800k for 20 Dec. Is that fair?</div></div>
        <div>${AField('UrgAns said')}<div class="mt-1 text-[14px] text-muted-foreground">Ask for ₦1.2m, settle no lower than ₦1m. 70% up front…</div><div class="mt-1 text-[12.5px] text-muted-foreground">Used: December show fees</div></div>
        <div>${AField('Their note')}<div class="mt-1 text-[14px]">Abuja promoters pay less than Lagos. ₦1m is the top in Abuja, even in December.</div></div>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">${AButton('Fix the card', { icon: 'pencil' })}${AButton('New card from this', { v: 'outline', icon: 'plus' })}${AButton('Dismiss', { v: 'ghost' })}</div>`, true)}
    ${Row(`<div class="flex flex-wrap items-center gap-2">${ABadge('Promotion', 'secondary')}${ABadge('Out of date', 'warn', 'flag')}<span class="text-[12.5px] text-muted-foreground">An artist, Lagos · yesterday</span></div>
      <div class="mt-2 text-[14px] text-muted-foreground">“Boomplay editorial pitches go through the distributor now, not by email.”</div>`)}
    ${Row(`<div class="flex flex-wrap items-center gap-2">${ABadge('Marketing', 'secondary')}${ABadge('Too general', 'warn', 'flag')}<span class="text-[12.5px] text-muted-foreground">A label, Port Harcourt · 3 days ago</span></div>
      <div class="mt-2 text-[14px] text-muted-foreground">No note.</div>`)}
  </div>
  <h3 class="mt-6 text-sm font-semibold">In the Shared lessons tab</h3>
  ${ACard(`<div class="flex flex-wrap items-start gap-4 p-4"><div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2">${ABadge('Promotion', 'secondary')}${ABadge('Shared lesson', 'outline', 'lightbulb')}<span class="text-[12.5px] text-muted-foreground">A team in Lagos · names and numbers removed</span></div><div class="mt-2 text-[15px] font-semibold">Post the release day video in the evening</div><div class="mt-0.5 text-[13.5px] text-muted-foreground">It drove most of the first week’s link clicks. A morning teaser drove far fewer.</div></div><div class="flex gap-2">${AButton('Dismiss', { v: 'ghost' })}${AButton('Add as a draft card', { icon: 'plus' })}</div></div>`, 'mt-2')}`);

const Field = (label, value, rows = 1) => `<div>${Label(label, 'mb-1.5')}<div class="${rows > 1 ? 'min-h-[64px] py-2' : 'h-9 flex items-center'} rounded-xl border border-border bg-background/60 px-3 text-[14px] leading-relaxed">${value}</div></div>`;
const desk3 = Browser('studio.urganize.co/admin/playbooks/negotiation/december-show-fees', `
  ${PageHead('December show fees', 'Negotiation · card 4 of 11 · last published 12 Nov', AButton('Save draft', { v: 'outline' }) + AButton('Publish', { icon: 'check' }))}
  <div class="mt-5 grid gap-6 lg:grid-cols-[1fr_300px]">
    <div class="flex flex-col gap-4">
      ${Field('When', 'A promoter books for 15 Dec to 2 Jan.')}
      ${Field('What we do', 'Ask 40 to 50% above the usual fee <span class="rounded bg-primary/15 px-1 text-primary">in Lagos. In Abuja and Port Harcourt, 20 to 30% above, and ₦1m is the usual top.</span> Hold one date open until the deposit lands.', 2)}
      ${Field('Why', 'Every promoter is booking the same weeks. Dates run out by late November.', 2)}
      ${Field('In Nigeria', 'Detty December pulls diaspora crowds to Lagos and Abuja. Fees there run highest.', 2)}
      ${Field('Mistakes', 'Saying yes on a call before the deposit. Leaving band and travel out of the fee talk.', 2)}
      ${Field('Where this comes from', 'Urganize’s own bookings, 2024 to 2026. Fixed after a flag from a manager in Abuja.', 2)}
    </div>
    <div class="flex flex-col gap-3">
      ${ACard(`${CardHeader('Changes', 'Since the last publish')}<div class="px-4 pb-4 text-[13px] leading-relaxed text-muted-foreground">One edit in <b class="text-foreground">What we do</b>, from a flagged answer. The person who flagged it gets a “thanks, we fixed it” note.</div>`)}
      ${ACard(`${CardHeader('Used in answers', 'Last 30 days')}<div class="px-4 pb-4"><div class="text-[26px] font-semibold tabular-nums">23</div><div class="mt-1 flex gap-3 text-[13px] text-muted-foreground"><span class="flex items-center gap-1">${ic('thumbs-up', 'size-3.5')}17</span><span class="flex items-center gap-1">${ic('thumbs-down', 'size-3.5')}2</span></div></div>`)}
    </div>
  </div>`);

const f2 = [
  Screen(5, 'Eight areas, one page', 'Four live, four drafts to fill with what we have lived through. Admin only.', desk1, 'w-[1100px]'),
  Screen(6, 'The review list', 'Every flag shows the question, the answer, the card it used and the note. Shared lessons become a draft card you can edit before it goes live.', desk2, 'w-[1100px]'),
  Screen(7, 'Fix a card, publish, done', 'The highlighted line is the fix. Publish and the next answer uses it.', desk3, 'w-[1100px]'),
];

// ================= PAGE =================
const decisions = [
  ['Cards, not retraining', 'Our know-how lives in short written cards. Fix one and the next answer uses it. Works with any AI model.'],
  ['It says where advice came from', 'An answer that uses a card shows it. You can open the card and read it.'],
  ['Nothing goes in without your yes', 'Flags and shared lessons wait in a review list. Only you publish.'],
  ['Team lessons stay with the team', 'A lesson saved after a release helps that team only, unless they tick to share it, with names and numbers removed.'],
];
const uiChanges = [
  ['Source line under the answer', 'One quiet line and a chip per card. No footnotes, no clutter.'],
  ['Thumbs down asks one thing', 'Four reasons as buttons, a note if you want. Clear about who sees it.'],
  ['Lessons arrive as a card in the chat', 'One clear choice: Save lesson or Not now.'],
  ['One card shape', 'When, What we do, Why, In Nigeria, Mistakes. Easy to write and easy to read.'],
];
const asks = [
  ['Who writes cards?', 'Only you, or the team too with your approval before publish?'],
  ['Start live with four areas', '(Promotion, Marketing, Music business, Negotiation) and keep Design, Operations, Community and Brand strategy as drafts until you fill them?'],
  ['Sharing a lesson with Urganize', 'is off by default and needs a tick. Agree?'],
  ['The playbook line', 'shows on every answer that uses a card. Agree, or only when asked?'],
  ['The starter cards', 'I can draft about 10 per area from general know-how, marked Draft. You correct them with what you have lived through before they go live.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>UrgAns playbooks mocks</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root, [data-theme="light"] {
  /* apps/web/app/globals.css, html[data-theme='light'] */
  --background: 245 240 230; --foreground: 26 22 17;
  --card: 250 245 236; --card-foreground: 26 22 17;
  --primary: 20 100 58; --primary-foreground: 245 240 230;
  --secondary: 235 230 220; --secondary-foreground: 26 22 17;
  --muted: 235 230 220; --muted-foreground: 75 71 64;
  --accent: 235 230 220; --accent-foreground: 26 22 17;
  --border: rgba(26, 22, 17, 0.09); --input: 127 122 115; --ring: 20 100 58;
  --warn: 126 72 10;
}
[data-theme="dark"] {
  /* apps/web/app/globals.css, :root:not([data-theme='light']), near-black + green (URG-256) */
  --background: 12 12 13; --foreground: 242 242 240;
  --card: 23 23 25; --card-foreground: 242 242 240;
  --primary: 127 217 154; --primary-foreground: 12 12 13;
  --secondary: 32 32 35; --secondary-foreground: 242 242 240;
  --muted: 32 32 35; --muted-foreground: 146 146 145;
  --accent: 32 32 35; --accent-foreground: 242 242 240;
  --border: rgba(242, 242, 240, 0.07); --input: 112 112 112; --ring: 127 217 154;
  --warn: 240 185 92;
}
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
.display { font-weight: 700; letter-spacing: -0.02em; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[880px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mocks v2 · 29 Nov 2026 · issue #1448</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] leading-tight display text-zinc-900 dark:text-zinc-50">UrgAns playbooks: our know-how, in every answer</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">UrgAns answers questions on promotion, marketing, music business, negotiation, design, operations, community and brand strategy from cards we write. People flag what is wrong, teams share lessons after a release, and you decide what goes in. Names and numbers are made up.</p>
    <div class="mt-8 flex flex-wrap items-center gap-2 text-sm">
      ${[['Ask', 'Any question'], ['Answer', 'Uses our cards'], ['Flag', 'If it is wrong'], ['Lesson', 'After a release'], ['You approve', 'Fix or add a card'], ['Better answer', 'Next time']].map(([t, s], i, a) => `<div class="rounded-lg border px-3 py-2 ${i === a.length - 1 ? 'border-emerald-600/40 bg-emerald-600/10' : 'border-zinc-300 bg-white dark:border-zinc-800 dark:bg-zinc-900'}"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="text-[12.5px] text-zinc-500">${s}</div></div>${i < a.length - 1 ? `<span class="text-zinc-400">${ic('arrow-right', 'size-4')}</span>` : ''}`).join('')}
    </div>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${decisions.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">Built from the app’s own parts</div>
    <div class="mt-3 rounded-xl border border-zinc-300 bg-white p-4 text-[13.5px] leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
      <ul class="flex flex-col gap-1.5">
        ${[['Tokens and fonts', 'copied from apps/web/app/globals.css: the near-black and green dark theme, the cream light theme, DM Sans with bold display headings, DM Mono for badges.'],
           ['Chat', 'the user bubble, reply bubble and composer copy ChappiConversation.tsx class for class. Chips are the app’s round chips.'],
           ['Phone pieces', 'shadcn/ui (new-york) Card, Button, Checkbox and Badge, themed through the app’s aliases, as in components/ui.'],
           ['Admin', 'the admin kit (components/admin/ui.tsx): round buttons, rounded-2xl cards, mono badges, and the real menu with its groups and red counts.'],
           ['House rules', 'sentence case labels (no code-style capitals), one main action per screen, 40px or bigger tap targets, light and dark checked.']].map(([b, t]) => `<li><b class="text-zinc-900 dark:text-zinc-100">${b}:</b> ${t}</li>`).join('')}
      </ul>
    </div>
    <div class="mt-10 text-xs font-semibold uppercase tracking-wider text-zinc-500">What’s better than today’s UI</div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      ${uiChanges.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  ${Flow('Flow 1 of 2', 'In the chat: Kemi, a manager', 'Kemi manages Ayo Banks. She asks about a show offer, checks the source, flags a mistake, and later saves a lesson from a release.', f1)}
  ${Flow('Flow 2 of 2', 'In the admin: you', 'Where the cards live, where flags and lessons wait, and how a fix goes live.', f2)}

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
    <h2 class="mt-10 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Measured vs assumed</h2>
    <ul class="mt-3 flex flex-col gap-2 text-[14.5px] text-zinc-600 dark:text-zinc-400">
      <li><b class="text-zinc-900 dark:text-zinc-100">Measured today:</b> UrgAns already saves artist facts after a confirm card and logs what it does. The planner already uses our own Nigeria pack. None of the playbook pieces exist yet.</li>
      <li><b class="text-zinc-900 dark:text-zinc-100">Assumed:</b> that people will flag bad answers, and that answers from our cards beat general AI advice. Neither is tested. The card text and fees here are examples, not real advice.</li>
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
    fontFamily: { mono: ['"DM Mono"', '"JetBrains Mono"', 'monospace'] },
    colors: Object.fromEntries(['background','foreground','card','card-foreground','primary','primary-foreground','secondary','secondary-foreground','muted','muted-foreground','accent','accent-foreground','border','input','ring','warn'].map(k => [k, k === 'border' ? 'var(--border)' : 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
fs.writeFileSync(path.join(__dirname, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`));
for (const f of ['src.html', 'tailwind.config.js', 'in.css', 'out.css']) fs.unlinkSync(path.join(__dirname, f));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
