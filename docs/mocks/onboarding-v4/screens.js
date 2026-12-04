// Screens for the onboarding v4 mock (issue #1516): a whole career, not one release.
module.exports = (k) => {
const { ic, Progress, Separator, Input, Phone } = k;

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;
const Bar = (login = true) => `<div class="flex items-center justify-between pb-4 pt-1">${Logo()}${login ? '<span class="text-[13.5px] font-semibold underline underline-offset-[3px]">Log in</span>' : ''}</div>`;
const Top = (pct, step, total = 9) => `<div class="flex items-center gap-3 pb-6">
  <span class="grid h-9 w-9 place-items-center rounded-full glass-card">${ic('chevron-left', 'size-4')}</span>
  <div class="flex-1">${Progress(pct)}</div>
  <span class="font-mono text-[12px] text-muted-foreground">${step}/${total}</span></div>`;
const H = (t, sub = '') => `<h1 class="font-display text-[29px] leading-[1.1]">${t}</h1>${sub ? `<p class="mt-2 text-[15px] leading-relaxed text-muted-foreground">${sub}</p>` : ''}`;

const Pick = (label, line, { on = false, icon = '', check = false } = {}) =>
  `<div class="flex min-h-[58px] items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-primary bg-primary/[.12] ring-1 ring-primary/40' : 'glass-card'}">
    ${icon ? `<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-card/70 text-foreground'}">${ic(icon, 'size-4')}</span>` : ''}
    <span class="flex-1"><span class="block text-[15.5px] font-semibold">${label}</span></span>
    ${check ? `<span class="grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-foreground/30'}">${on ? ic('check', 'size-3') : ''}</span>` : on ? ic('check', 'size-4 text-primary') : ic('chevron-right', 'size-4 text-muted-foreground')}
  </div>`;

const Pill = (label, v = 'default', icon) => `<button class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold ${v === 'default' ? 'bg-primary text-primary-foreground shadow' : v === 'ghost' ? 'text-muted-foreground' : 'glass-card'}">${label}${icon ? ic(icon) : ''}</button>`;
const Q = (top, body, bottom = '', art = '') => Phone(`<div class="flex h-full flex-col">${top}${body}<div class="art-slot relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">${art ? ART[art] : ''}</div>${bottom ? `<div class="flex flex-col gap-1 pb-2">${bottom}</div>` : ''}</div>`);
const svg = (body, cls = '') => `<svg viewBox="0 0 280 120" class="art ${cls} h-full max-h-[130px] w-full" fill="none" stroke="rgb(var(--primary))" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ART = {
  // A career spreads out like sound: rings from one point.
  rings: svg('<circle class="ring r0" cx="140" cy="60" r="10"/><circle class="ring r1" cx="140" cy="60" r="10"/><circle class="ring r2" cx="140" cy="60" r="10"/><circle cx="140" cy="60" r="4" fill="rgb(var(--primary))" stroke="none"/>'),
  // People joined by one line.
  people: svg('<path class="draw" d="M60 70 C 100 30, 180 30, 220 70"/><circle cx="60" cy="70" r="12"/><circle class="bob b1" cx="140" cy="40" r="12"/><circle cx="220" cy="70" r="12"/>'),
  // Several things going at once, gently.
  waves: svg('<path class="wave w0" d="M20 40 Q 55 25 90 40 T 160 40 T 230 40 T 300 40"/><path class="wave w1" d="M20 62 Q 55 47 90 62 T 160 62 T 230 62 T 300 62"/><path class="wave w2" d="M20 84 Q 55 69 90 84 T 160 84 T 230 84 T 300 84"/>'),
  // A tangle that comes out straight: no structure, then structure.
  untangle: svg('<path class="draw" d="M30 60 C 50 20, 70 100, 90 50 S 110 20, 120 70 S 140 90, 150 60 L 250 60"/><circle cx="250" cy="60" r="5" fill="rgb(var(--primary))" stroke="none"/>'),
  // Dates on a path.
  path: svg('<path d="M20 80 C 80 80, 90 40, 140 40 S 210 80, 260 60" stroke-dasharray="3 6"/><circle cx="60" cy="78" r="5"/><circle class="bob b1" cx="140" cy="40" r="5" fill="rgb(var(--primary))"/><circle cx="230" cy="70" r="5"/>'),
  // A link going out and landing.
  send: svg('<path class="draw" d="M40 90 C 90 20, 190 20, 240 60" stroke-dasharray="3 6"/><path d="M228 52 L 242 61 L 230 70"/><circle cx="40" cy="90" r="5" fill="rgb(var(--primary))" stroke="none"/>'),
};
const Av = (t, cls = '') => `<span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary ${cls}">${t}</span>`;

// 1. Who you are. No sign-in form first. This also picks the plans on page 8.
const s1 = Q(Bar() + Top(12, 1), `${H('A music career shouldn’t run on a group chat.', 'Who are you in music?')}
  <div class="mt-6 flex flex-col gap-2.5">
    ${Pick('An artist', 'My own music and career', { icon: 'mic' })}
    ${Pick('A manager', 'One artist or a few', { on: true, icon: 'users' })}
    ${Pick('A label', 'A roster, and the people around it', { icon: 'building-2' })}
  </div>`, '', 'rings');

// 2. The roster. Interactive: add each artist as a chip.
const chip = (n, a) => `<span class="glass-card inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[14px] font-semibold">${Av(a, 'h-7 w-7')}${n}${ic('x', 'size-3.5 text-muted-foreground')}</span>`;
const s2 = Q(Bar() + Top(25, 2), `${H('Who do you manage?', 'Add everyone, even the ones who are quiet right now.')}
  <div class="mt-6 flex flex-wrap gap-2">${chip('Kanmi Gold', 'KG')}${chip('Tobi Ade', 'TA')}</div>
  <div class="mt-3 glass-card flex h-14 items-center gap-2 rounded-xl px-4 text-[17px] font-semibold">Ruby Ink<span class="h-6 w-[2px] bg-primary"></span><span class="ml-auto rounded-full bg-primary px-3 py-1 text-[13px] text-primary-foreground">Add</span></div>`,
  Pill('Continue'), 'people');

// 3. What's on. Several can be true; the career, not one release.
const s3 = Q(Bar() + Top(37, 3), `${H('What’s going on for them right now?', 'Pick everything that’s true.')}
  <div class="mt-5 flex flex-col gap-2">
    ${Pick('Making new music', 'Writing, sessions, producers', { on: true, icon: 'audio-lines', check: true })}
    ${Pick('Putting music out', 'A single, an EP, an album', { on: true, icon: 'disc-3', check: true })}
    ${Pick('Shows', 'Bookings, sets, the DJ’s files', { on: true, icon: 'mic-vocal', check: true })}
    ${Pick('Getting heard', 'Playlists, press, a press kit', { icon: 'radio', check: true })}
    ${Pick('Building the team', 'Who does what, and who to hire', { icon: 'users', check: true })}
  </div>`,
  Pill('Continue'), 'waves');

// 4. What's hardest. Their words (how they talk.md), answered back in one line.
const s4 = Q(Bar() + Top(50, 4), `${H('What’s the hardest part right now?')}
  <div class="mt-5 flex flex-col gap-2">
    ${Pick('There’s no structure', 'Links everywhere, nothing written down', { on: true, icon: 'layout-list' })}
    ${Pick('I’m doing everything', 'Shows, promo, money, timelines', { icon: 'user' })}
    ${Pick('The money and the timeline', 'Promo budget, and dates that slip', { icon: 'wallet' })}
    ${Pick('Metadata and paperwork get mixed up', 'Credits, splits, songs taken down', { icon: 'file-text' })}
  </div>
  <div class="mt-4 glass-card rounded-xl p-4 text-[14.5px] leading-relaxed">Everything goes in one plan, so everyone knows what’s next.</div>`,
  Pill('Continue'), 'untangle');

// 5. One thing coming up per artist. Interactive and skippable.
const row = (a, n, what, when, on) => `<div class="glass-card flex items-center gap-3 rounded-xl p-3">${Av(a)}<div class="flex-1"><div class="text-[14.5px] font-semibold">${n}</div><div class="text-[13px] ${on ? '' : 'text-muted-foreground'}">${what}</div></div><span class="rounded-full ${on ? 'bg-primary/15 text-primary' : 'border border-foreground/20 text-muted-foreground'} px-2.5 py-1 font-mono text-[11.5px]">${when}</span></div>`;
const s5 = Q(Bar() + Top(62, 5), `${H('What’s next for each of them?', 'One thing each is enough. Skip any.')}
  <div class="mt-5 flex flex-col gap-2">
    ${row('KG', 'Kanmi Gold', 'Show at Hard Rock, Lagos', '14 Feb', true)}
    ${row('TA', 'Tobi Ade', 'New single out', '29 Jan', true)}
    ${row('RI', 'Ruby Ink', 'Studio sessions', 'No date', true)}
  </div>
  <div class="mt-3 flex flex-wrap gap-1.5 text-[12.5px]">${['A show', 'Music out', 'Sessions', 'A pitch', 'Nothing yet'].map((t, i) => `<span class="rounded-full ${i === 0 ? 'bg-primary text-primary-foreground' : 'glass-card'} px-3 py-1.5 font-semibold">${t}</span>`).join('')}</div>`,
  Pill('Continue'), 'path');

// 6. Their career, in one place. Interactive: tap an artist to see their next steps.
const nxt = (t, who, d) => `<li class="flex items-center gap-2.5 rounded-lg bg-card/60 px-2.5 py-2 text-[13.5px]"><span class="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-foreground/30"></span><span class="flex-1">${t}</span><span class="font-mono text-[11px] text-muted-foreground">${d}</span></li>`;
const tab = (a, on) => `<span class="flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] font-semibold ${on ? 'bg-card shadow' : 'text-muted-foreground'}">${a}</span>`;
const Home = () => `<div class="glass-card rounded-xl p-3.5">
    <div class="flex rounded-full bg-foreground/[.07] p-1">${tab('Kanmi', true)}${tab('Tobi')}${tab('Ruby')}</div>
    <div class="mt-3 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Show at Hard Rock · 14 Feb</div>
    <ul class="mt-2 flex flex-col gap-1.5">${nxt('Confirm the set length', 'KG', 'this week')}${nxt('Send the DJ the tracks', 'KG', '7 Feb')}${nxt('Book the sound check', 'KG', '12 Feb')}</ul>
    <div class="mt-3 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Also for Kanmi</div>
    <ul class="mt-2 flex flex-col gap-1.5">${nxt('Next record: list the songs in progress', '', 'no date')}</ul>
  </div>`;
const s6 = Q(Bar() + Top(75, 6), `${H('Here’s your roster, in one place.', '3 artists, 3 things coming up. Tap a name.')}
  <div class="mt-5">${Home()}</div>
  <p class="mt-3 text-[13.5px] text-muted-foreground">Each artist keeps going after this: the next record, the next show, the next pitch.</p>`,
  Pill('Save it', 'default', 'arrow-right'));

// 7. The account, asked for only now, to keep what they set up.
const s7 = Q(Bar(false) + Top(87, 7), `${H('Save your roster', 'So it’s here tomorrow, and your team can join you.')}
  <div class="mt-5 glass-card flex items-center gap-3 rounded-xl p-3.5"><div class="flex -space-x-2">${Av('KG', 'ring-2 ring-card')}${Av('TA', 'ring-2 ring-card')}${Av('RI', 'ring-2 ring-card')}</div><div class="text-[13.5px] text-muted-foreground">Kanmi Gold, Tobi Ade, Ruby Ink · 3 things coming up</div></div>
  <div class="mt-5 flex flex-col gap-2.5">
    ${Pill('Continue with Google', 'card')}
    <div class="flex items-center gap-3 text-[12.5px] text-muted-foreground">${Separator('flex-1')}<span class="shrink-0">or with email</span>${Separator('flex-1')}</div>
    ${Input('', { placeholder: 'Email', cls: 'h-12 rounded-xl' })}
    ${Input('', { placeholder: 'Password (8 or more characters)', cls: 'h-12 rounded-xl' })}
  </div>`,
  Pill('Save it'));

// 8. Bring them in. Each artist and teammate gets a link on WhatsApp. This is how Urganize spreads.
const invRow = (a, n, line, sent) => `<div class="glass-card flex items-center gap-3 rounded-xl p-3">${Av(a)}<div class="flex-1"><div class="text-[14.5px] font-semibold">${n}</div><div class="text-[12.5px] text-muted-foreground">${line}</div></div>${sent ? `<span class="inline-flex items-center gap-1 rounded-full bg-primary/15 px-3 py-1.5 text-[12.5px] font-semibold text-primary">${ic('check', 'size-3.5')}Sent</span>` : `<span class="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-[12.5px] font-semibold text-white">${ic('message-circle', 'size-3.5')}WhatsApp</span>`}</div>`;
const waCard = `<div class="ml-auto mt-3 w-[82%] rounded-2xl rounded-tr-md bg-[#d9fdd3] p-2 text-[#111b21] shadow-sm dark:bg-[#005c4b] dark:text-[#e9edef]">
  <div class="overflow-hidden rounded-xl bg-white/70 dark:bg-black/20"><div class="flex items-center gap-2 px-3 py-2.5"><img src="__LOGO__" alt="" class="h-[11px] w-auto [filter:invert(1)] dark:[filter:none]"><span class="ml-auto text-[10.5px] opacity-60">team.urganize.app</span></div><div class="border-t border-black/5 px-3 py-2 text-[13px] font-semibold">Join Kanmi Gold on Urganize</div></div>
  <div class="px-1.5 pt-1.5 text-[13px] leading-snug">Kanmi, I’ve put your show and the next record here. Your jobs are in it. Tap to join.</div>
  <div class="px-1.5 text-right text-[10.5px] opacity-60">09:41</div></div>`;
const sInvite = Q(Bar(false) + Top(96, 8), `${H('Bring them in.', 'Everyone sees their own jobs, so you stop sending reminders.')}
  <div class="mt-5 flex flex-col gap-2">${invRow('KG', 'Kanmi Gold', 'Artist · sees his show and record', true)}${invRow('TA', 'Tobi Ade', 'Artist · sees his single', false)}${invRow(ic('plus', 'size-4'), 'Add someone', 'Road manager, DJ, PR', false)}</div>
  ${waCard}`,
  Pill('Continue') + Pill('Later', 'ghost'), 'send');

const Step = (t, s) => `<div class="flex items-center gap-3 text-[15px] ${s === 'wait' ? 'text-muted-foreground' : ''}">${s === 'ok' ? `<span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span>` : s === 'run' ? '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-primary/25 border-t-primary"></span>' : '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-foreground/15"></span>'}${t}</div>`;
const sBuild = Phone(`<div class="flex h-full flex-col">${Bar(false)}<div class="relative flex flex-1 flex-col justify-center"><div class="absolute inset-x-0 top-6 h-[140px] opacity-80">${ART.rings}</div>
  <div class="glass-card w-full rounded-xl p-6">
    <div class="font-display text-[24px]">Setting up your roster</div>
    <div class="mt-5 flex flex-col gap-4">${Step('Adding Kanmi Gold, Tobi Ade and Ruby Ink', 'ok')}${Step('The show at Hard Rock, with its steps', 'ok')}${Step('Tobi’s single, week by week', 'run')}${Step('Opening your roster', 'wait')}</div>
  </div></div></div>`);

// 8. The paywall. Motion shows their roster moving. Three sentences.
const Motion = () => `<div class="motion glass-card relative shrink-0 overflow-hidden rounded-2xl p-3.5">
  <div class="flex items-center justify-between"><span class="text-[13px] font-semibold">This week</span><span class="font-mono text-[11px] text-muted-foreground">3 artists</span></div>
  <div class="mt-2.5 flex flex-col gap-1.5 text-[13px]">
    ${[['Confirm the set length', 'KG'], ['Upload Tobi’s single to the distributor', 'TA']].map(([t, a], i) => `<div class="row r${i} flex items-center gap-2 rounded-lg bg-card/70 px-2.5 py-2"><span class="tick grid h-4 w-4 shrink-0 place-items-center rounded-full border-[1.5px] border-foreground/30"><span class="dot h-2 w-2 rounded-full bg-primary"></span></span><span class="flex-1">${t}</span>${Av(a, 'h-5 w-5 text-[9px]')}</div>`).join('')}
  </div>
  <div class="toast mt-2 flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-[12px]">${ic('bell-ring', 'size-3.5 text-primary')}The DJ hasn’t opened Kanmi’s tracks yet</div>
</div>`;
const Seg = (items, on) => `<div class="flex h-10 rounded-full bg-foreground/[.07] p-1 text-[13.5px] font-semibold">${items.map((t, i) => `<span class="flex flex-1 items-center justify-center rounded-full ${i === on ? 'bg-card shadow text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>`;
const PlanRow = (name, price, line, on) => `<div class="flex items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-primary bg-primary/[.10] ring-1 ring-primary/40' : 'glass-card'}">
  <span class="grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${on ? 'border-primary bg-primary' : 'border-foreground/30'}">${on ? '<span class="h-2 w-2 rounded-full bg-primary-foreground"></span>' : ''}</span>
  <span class="flex-1"><span class="block text-[15px] font-semibold">${name}</span><span class="block text-[12.5px] text-muted-foreground">${line}</span></span>
  <span class="text-right"><span class="block font-mono text-[15px] font-medium">${price}</span><span class="block text-[11px] text-muted-foreground">a month</span></span></div>`;
const payBody = `<div><h1 class="font-display text-[26px] leading-[1.1]">Your roster is ready.</h1>
  <p class="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">Pick the plan you’ll keep. Use everything for 3 days, no card needed. Change or cancel any time in Settings.</p></div>
  ${Seg(['Artist', 'Manager', 'Label'], 1)}
  <div class="flex flex-col gap-2">${PlanRow('Pro', '₦15,000', 'Up to 3 artists and 6 people', true)}${PlanRow('Pro Plus', '₦40,000', 'Up to 5 artists, distribution inside', false)}</div>
  ${Seg(['Monthly', 'Yearly · 2 months off'], 0)}`;
const s8 = Phone(`<div class="flex h-full flex-col gap-4 pt-1">${Motion()}${payBody}<div class="flex-1"></div>
  <div class="flex shrink-0 flex-col gap-1 pb-2">${Pill('Start my 3 days', 'default', 'arrow-right')}<div class="text-center text-[12.5px] text-muted-foreground">Nothing to pay today. We remind you first.</div></div></div>`);

// The artist path differs on pages 2 and 4 only.
const a2 = Q(Bar() + Top(25, 2), `${H('What’s your artist name?', 'As fans know it.')}
  <div class="mt-6 glass-card flex h-14 items-center rounded-xl px-4 text-[18px] font-semibold">Kanmi Gold<span class="ml-0.5 h-6 w-[2px] bg-primary"></span></div>
  <div class="mt-4 text-[13.5px] text-muted-foreground">Got a manager or a team? Add them after, and they work in it with you.</div>`,
  Pill('Continue'));
const a4 = Q(Bar() + Top(50, 4), `${H('What’s the hardest part right now?')}
  <div class="mt-5 flex flex-col gap-2">
    ${Pick('I’m doing everything myself', 'Music, promo, bookings, money', { on: true, icon: 'user' })}
    ${Pick('There’s no structure', 'Links everywhere, no plan', { icon: 'layout-list' })}
    ${Pick('No money for promo', 'I don’t know what to do with what I have', { icon: 'wallet' })}
    ${Pick('Metadata and paperwork get mixed up', 'Credits, splits, songs taken down', { icon: 'file-text' })}
  </div>
  <div class="mt-4 glass-card rounded-xl p-4 text-[14.5px] leading-relaxed">One list for all of it, from the next record to the next show. You see what’s next, and who’s doing it.</div>`,
  Pill('Continue'));

const deskWrap = (inner) => `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}team.urganize.app/start</span></div>
  <div class="flex items-center justify-between px-8 py-5">${Logo()}<span class="text-[13.5px] font-semibold underline underline-offset-[3px]">Log in</span></div>
  <div class="flex min-h-[600px] items-center justify-center px-6 pb-16">${inner}</div></div>`;
const desk6 = deskWrap(`<div class="glass-card w-full max-w-[560px] rounded-2xl p-8">${Progress(75, 'mb-7')}${H('Here’s your roster, in one place.', '3 artists, 3 things coming up. Tap a name.')}<div class="mt-5">${Home()}</div><div class="mt-6">${Pill('Save it', 'default', 'arrow-right')}</div></div>`);

return { sInvite, s1, s2, s3, s4, s5, s6, s7, sBuild, s8, a2, a4, desk6 };
};
