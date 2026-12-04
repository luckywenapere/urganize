// Screens for the onboarding v3 mock (issue #1516). Loaded by build.js.
module.exports = (k) => {
const { ic, Progress, Separator, Input, Label, Phone } = k;

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// Top bar: the logo, and Log in for people who already have an account.
const Bar = (login = true) => `<div class="flex items-center justify-between pb-4 pt-1">${Logo()}${login ? '<span class="text-[13.5px] font-semibold underline underline-offset-[3px]">Log in</span>' : ''}</div>`;

const Top = (pct, step, total) => `<div class="flex items-center gap-3 pb-6">
  <span class="grid h-9 w-9 place-items-center rounded-full glass-card">${ic('chevron-left', 'size-4')}</span>
  <div class="flex-1">${Progress(pct)}</div>
  <span class="font-mono text-[12px] text-muted-foreground">${step}/${total}</span></div>`;

const H = (t, sub = '') => `<h1 class="font-display text-[30px] leading-[1.1]">${t}</h1>${sub ? `<p class="mt-2 text-[15px] leading-relaxed text-muted-foreground">${sub}</p>` : ''}`;

const Pick = (label, line, { on = false, icon = '' } = {}) =>
  `<div class="flex min-h-[60px] items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-primary bg-primary/[.12] ring-1 ring-primary/40' : 'glass-card'}">
    ${icon ? `<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-card/70 text-foreground'}">${ic(icon, 'size-4')}</span>` : ''}
    <span class="flex-1"><span class="block text-[15.5px] font-semibold">${label}</span>${line ? `<span class="block text-[13px] text-muted-foreground">${line}</span>` : ''}</span>
    ${on ? ic('check', 'size-4 text-primary') : ic('chevron-right', 'size-4 text-muted-foreground')}
  </div>`;

const Pill = (label, v = 'default', icon) => `<button class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold ${v === 'default' ? 'bg-primary text-primary-foreground shadow' : v === 'ghost' ? 'text-muted-foreground' : 'glass-card'}">${label}${icon ? ic(icon) : ''}</button>`;

const Q = (top, body, bottom = '') => Phone(`<div class="flex h-full flex-col">${top}${body}<div class="flex-1"></div>${bottom ? `<div class="flex flex-col gap-1 pb-2">${bottom}</div>` : ''}</div>`);

const T = 9; // pages before the app

// 1. The first thing anyone sees: a question, not a sign-in form.
const s1 = Q(Bar() + Top(11, 1, T), `${H('Where is your music now?', 'Answer a few questions and Urganize builds your plan.')}
  <div class="mt-6 flex flex-col gap-2.5">
    ${Pick('Just an idea', 'No date. Nothing recorded yet.', { icon: 'notebook-pen' })}
    ${Pick('Recording', 'In the studio.', { icon: 'mic' })}
    ${Pick('Mixing or mastering', 'Recorded, being finished.', { icon: 'sliders-horizontal' })}
    ${Pick('Ready to release', 'Mastered. Time to plan the release.', { on: true, icon: 'rocket' })}
    ${Pick('Already out', 'Keep it going after release day.', { icon: 'radio' })}
  </div>`);

const s2 = Q(Bar() + Top(22, 2, T), `${H('Whose music is it?')}
  <div class="mt-6 grid grid-cols-2 gap-2.5">
    <div class="flex min-h-[92px] flex-col justify-between rounded-xl border border-primary bg-primary/[.12] p-4 ring-1 ring-primary/40">${ic('mic', 'size-5 text-primary')}<span class="text-[15.5px] font-semibold">Mine. I’m the artist</span></div>
    <div class="glass-card flex min-h-[92px] flex-col justify-between rounded-xl p-4">${ic('users', 'size-5')}<span class="text-[15.5px] font-semibold">An artist I work with</span></div>
  </div>
  <label class="mt-5 block text-[13.5px] font-semibold">Artist name</label>
  <div class="mt-1.5 glass-card flex h-14 items-center rounded-xl px-4 text-[18px] font-semibold">Kanmi Gold<span class="ml-0.5 h-6 w-[2px] bg-primary"></span></div>`,
  Pill('Continue'));

const s3 = Q(Bar() + Top(33, 3, T), `${H('Single, EP or album?')}
  <div class="mt-6 flex flex-col gap-2.5">
    ${Pick('Single', 'One song', { on: true, icon: 'music' })}
    ${Pick('EP', 'A few songs', { icon: 'disc-3' })}
    ${Pick('Album', 'A full body of work', { icon: 'list-music' })}
  </div>`);

const s4 = Q(Bar() + Top(44, 4, T), `${H('What is it called?', 'A working title is fine.')}
  <div class="mt-6 glass-card flex h-14 items-center rounded-xl px-4 text-[19px] font-semibold">Love Letters<span class="ml-0.5 h-6 w-[2px] bg-primary"></span></div>`,
  Pill('Continue') + Pill('No name yet', 'ghost'));

// 5. Interactive: drag along the weeks to set the day.
const days = Array.from({ length: 12 }, (_, i) => `<span class="h-9 flex-1 rounded-md ${i === 7 ? 'bg-primary' : i < 7 ? 'bg-primary/25' : 'bg-foreground/10'}"></span>`).join('');
const s5 = Q(Bar() + Top(55, 5, T), `${H('When does it come out?', 'Slide to a week. You can move it later.')}
  <div class="mt-6 glass-card rounded-xl p-5 text-center">
    <div class="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Release day</div>
    <div class="font-display mt-1 text-[26px]">Fri 29 Jan 2027</div>
    <div class="mt-4 flex items-center gap-1">${days}</div>
    <div class="relative -mt-[22px] h-0"><span class="absolute left-[61%] grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border-2 border-primary bg-card shadow">${ic('grip-vertical', 'size-3.5 text-primary')}</span></div>
    <div class="mt-6 flex justify-between font-mono text-[11px] text-muted-foreground"><span>today</span><span>12 weeks</span></div>
  </div>
  <div class="mt-4 text-center text-[15px] font-semibold text-primary">8 weeks away</div>`,
  Pill('Continue') + Pill('No date yet', 'ghost'));

// 6. Interactive: tap a week to see what happens in it (real playbook tasks).
const wk = Array.from({ length: 8 }, (_, i) => `<span class="grid h-10 flex-1 place-items-center rounded-md font-mono text-[11px] ${i === 2 ? 'bg-primary text-primary-foreground ring-2 ring-primary/30' : i === 0 ? 'bg-primary/30' : 'bg-foreground/10 text-muted-foreground'}">${i + 1}</span>`).join('');
const sAhead = Q(Bar() + Top(66, 6, T), `${H('64 things to get done before Fri 29 Jan.')}
  <div class="mt-5 glass-card rounded-xl p-4">
    <div class="flex gap-1">${wk}</div>
    <div class="mt-4 text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Week 3</div>
    <ul class="mt-2 flex flex-col gap-2 text-[14px]">
      ${['Cover art first draft delivered', 'Upload track and metadata to distributor', 'Set up smart link', 'Begin curator outreach with a private link'].map((t) => `<li class="flex items-center gap-2.5"><span class="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-foreground/30"></span>${t}</li>`).join('')}
    </ul>
    <div class="mt-3 text-[12.5px] text-muted-foreground">Tap a week to see it.</div>
  </div>`,
  Pill('Save my plan', 'default', 'arrow-right'));

// 7. The account, asked for only now, to keep what they built.
const sSave = Q(Bar(false) + Top(77, 7, T), `${H('Save your plan', 'So it’s here tomorrow, and your team can see it.')}
  <div class="mt-5 glass-card flex items-center gap-3 rounded-xl p-3.5">
    <span class="grid h-11 w-11 place-items-center rounded-lg bg-primary/15 text-primary">${ic('music', 'size-5')}</span>
    <div><div class="text-[15px] font-semibold">Love Letters</div><div class="text-[13px] text-muted-foreground">Kanmi Gold · Single · 64 things · Fri 29 Jan</div></div>
  </div>
  <div class="mt-5 flex flex-col gap-2.5">
    ${Pill('Continue with Google', 'card')}
    <div class="flex items-center gap-3 text-[12.5px] text-muted-foreground">${Separator('flex-1')}<span class="shrink-0">or with email</span>${Separator('flex-1')}</div>
    ${Input('', { placeholder: 'Email', cls: 'h-12 rounded-xl' })}
    ${Input('', { placeholder: 'Password (8 or more characters)', cls: 'h-12 rounded-xl' })}
  </div>`,
  Pill('Save my plan'));

// 8. Loading, before the app: the plan is really being built now.
const Step = (t, s) => `<div class="flex items-center gap-3 text-[15px] ${s === 'wait' ? 'text-muted-foreground' : ''}">${s === 'ok' ? `<span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span>` : s === 'run' ? '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-primary/25 border-t-primary"></span>' : '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-foreground/15"></span>'}${t}</div>`;
const sBuild = Phone(`<div class="flex h-full flex-col">${Bar(false)}<div class="flex flex-1 flex-col justify-center">
  <div class="glass-card w-full rounded-xl p-6">
    <div class="font-display text-[24px]">Building your plan</div>
    <div class="mt-5 flex flex-col gap-4">${Step('8 weeks to Fri 29 Jan', 'ok')}${Step('64 things to do, in order', 'ok')}${Step('Your first two steps', 'run')}${Step('Opening Love Letters', 'wait')}</div>
  </div></div></div>`);

// 9. The paywall. Motion on top showing the product, three sentences, plans switch in place.
const Motion = () => `<div class="motion glass-card relative overflow-hidden rounded-2xl p-3.5">
  <div class="flex items-center justify-between"><span class="text-[13px] font-semibold">Love Letters</span><span class="font-mono text-[11px] text-muted-foreground">week 1 of 8</span></div>
  <div class="mt-2.5 flex flex-col gap-1.5 text-[13px]">
    ${['Lock the master file', 'Confirm release date and lock it', 'Brief designer on cover art'].map((t, i) => `<div class="row r${i} flex items-center gap-2 rounded-lg bg-card/70 px-2.5 py-2"><span class="tick grid h-4 w-4 shrink-0 place-items-center rounded-full border-[1.5px] border-foreground/30"><span class="dot h-2 w-2 rounded-full bg-primary"></span></span><span class="flex-1">${t}</span><span class="who grid h-5 w-5 place-items-center rounded-full bg-primary/15 text-[9px] font-semibold text-primary">${['KG', 'TB', 'AD'][i]}</span></div>`).join('')}
  </div>
  <div class="toast mt-2 flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-[12px]">${ic('bell-ring', 'size-3.5 text-primary')}Ade finished the cover art brief</div>
</div>`;

const Seg = (items, on) => `<div class="relative flex h-10 rounded-full bg-foreground/[.07] p-1 text-[13.5px] font-semibold">${items.map((t, i) => `<span class="z-[1] flex flex-1 items-center justify-center rounded-full ${i === on ? 'bg-card shadow text-foreground' : 'text-muted-foreground'}">${t}</span>`).join('')}</div>`;

const PlanRow = (name, price, line, on) => `<div class="flex items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-primary bg-primary/[.10] ring-1 ring-primary/40' : 'glass-card'}">
  <span class="grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] ${on ? 'border-primary bg-primary' : 'border-foreground/30'}">${on ? '<span class="h-2 w-2 rounded-full bg-primary-foreground"></span>' : ''}</span>
  <span class="flex-1"><span class="block text-[15px] font-semibold">${name}</span><span class="block text-[12.5px] text-muted-foreground">${line}</span></span>
  <span class="text-right"><span class="block font-mono text-[15px] font-medium">${price}</span><span class="block text-[11px] text-muted-foreground">a month</span></span></div>`;

const Paywall = (who, plans, interval = 0) => Phone(`<div class="flex h-full flex-col gap-4 pt-1">
  ${Motion()}
  <div><h1 class="font-display text-[26px] leading-[1.1]">Your plan is ready.</h1>
  <p class="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">Pick the plan you’ll keep. Use everything for 3 days, no card needed. Change or cancel any time in Settings.</p></div>
  ${Seg(['Artist', 'Manager', 'Label'], who)}
  <div class="flex flex-col gap-2">${plans}</div>
  ${Seg(['Monthly', 'Yearly · 2 months off'], interval)}
  <div class="flex-1"></div>
  <div class="flex flex-col gap-1 pb-2">${Pill('Start my 3 days', 'default', 'arrow-right')}<div class="text-center text-[12.5px] text-muted-foreground">Nothing to pay today. We remind you before the 3 days end.</div></div>
</div>`);

const sPayArtist = Paywall(0,
  PlanRow('Solo', '₦5,000', 'One artist, one release at a time', true) +
  PlanRow('Solo Plus', '₦12,000', 'Release often. Distribution included', false));
const sPayManager = Paywall(1,
  PlanRow('Pro', '₦15,000', 'Up to 3 artists and 6 people', true) +
  PlanRow('Pro Plus', '₦40,000', 'Up to 5 artists, distribution inside', false));

// Desktop: question 1, no sign-in form in front of it.
const deskWrap = (url, inner) => `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}${url}</span></div>
  <div class="flex items-center justify-between px-8 py-5">${Logo()}<span class="text-[13.5px] font-semibold underline underline-offset-[3px]">Log in</span></div>
  <div class="flex min-h-[600px] items-center justify-center px-6 pb-16">${inner}</div></div>`;

const desk1 = deskWrap('team.urganize.app/start', `<div class="glass-card w-full max-w-[520px] rounded-2xl p-8">
  ${Progress(11, 'mb-7')}${H('Where is your music now?', 'Answer a few questions and Urganize builds your plan.')}
  <div class="mt-6 flex flex-col gap-2.5">
    ${Pick('Just an idea', 'No date. Nothing recorded yet.', { icon: 'notebook-pen' })}
    ${Pick('Recording', 'In the studio.', { icon: 'mic' })}
    ${Pick('Mixing or mastering', 'Recorded, being finished.', { icon: 'sliders-horizontal' })}
    ${Pick('Ready to release', 'Mastered. Time to plan the release.', { on: true, icon: 'rocket' })}
    ${Pick('Already out', 'Keep it going after release day.', { icon: 'radio' })}
  </div></div>`);

const deskPay = deskWrap('team.urganize.app/start', `<div class="grid w-full max-w-[880px] grid-cols-[1fr_400px] items-center gap-10">
  <div>${Motion()}</div>
  <div class="glass-card rounded-2xl p-7 flex flex-col gap-4">
    <div><h1 class="font-display text-[28px] leading-[1.1]">Your plan is ready.</h1>
    <p class="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">Pick the plan you’ll keep. Use everything for 3 days, no card needed. Change or cancel any time in Settings.</p></div>
    ${Seg(['Artist', 'Manager', 'Label'], 0)}
    <div class="flex flex-col gap-2">${PlanRow('Solo', '₦5,000', 'One artist, one release at a time', true)}${PlanRow('Solo Plus', '₦12,000', 'Release often. Distribution included', false)}</div>
    ${Seg(['Monthly', 'Yearly · 2 months off'], 0)}
    ${Pill('Start my 3 days', 'default', 'arrow-right')}
  </div></div>`);

return { s1, s2, s3, s4, s5, sAhead, sSave, sBuild, sPayArtist, sPayManager, desk1, deskPay };
};
