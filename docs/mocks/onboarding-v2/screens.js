// Screens for the onboarding v2 mock (issue #1512). Loaded by build.js.
module.exports = (k) => {
const { ic, Progress, Separator, Input, Label, Phone } = k;

const Logo = () => `<img src="__LOGO__" alt="Urganize" class="app-wordmark h-[18px] w-auto">`;

// Top of every question screen: back, a thin progress bar, the step count.
const Top = (pct, step, total = 5) => `<div class="flex items-center gap-3 pt-2 pb-6">
  <span class="grid h-9 w-9 place-items-center rounded-full glass-card">${ic('chevron-left', 'size-4')}</span>
  <div class="flex-1">${Progress(pct)}</div>
  <span class="font-mono text-[12px] text-muted-foreground">${step}/${total}</span></div>`;

const H = (t, sub = '') => `<h1 class="font-display text-[30px] leading-[1.1]">${t}</h1>${sub ? `<p class="mt-2 text-[15px] leading-relaxed text-muted-foreground">${sub}</p>` : ''}`;

// A choice card: the whole card is the button (60px). Tapping it moves on.
const Pick = (label, line, { on = false, icon = '' } = {}) =>
  `<div class="flex min-h-[60px] items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-primary bg-primary/[.12] ring-1 ring-primary/40' : 'glass-card'}">
    ${icon ? `<span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ${on ? 'bg-primary text-primary-foreground' : 'bg-card/70 text-foreground'}">${ic(icon, 'size-4')}</span>` : ''}
    <span class="flex-1"><span class="block text-[15.5px] font-semibold">${label}</span>${line ? `<span class="block text-[13px] text-muted-foreground">${line}</span>` : ''}</span>
    ${on ? ic('check', 'size-4 text-primary') : ic('chevron-right', 'size-4 text-muted-foreground')}
  </div>`;

const Big = (value) =>
  `<div class="mt-6 glass-card flex h-14 items-center rounded-xl px-4 text-[19px] font-semibold"><span>${value}</span><span class="ml-0.5 h-6 w-[2px] bg-primary"></span></div>`;

const Pill = (label, v = 'default', icon) => `<button class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-semibold ${v === 'default' ? 'bg-primary text-primary-foreground shadow' : v === 'ghost' ? 'text-muted-foreground' : 'glass-card'}">${label}${icon ? ic(icon) : ''}</button>`;

const Q = (top, body, bottom = '') => Phone(`<div class="flex h-full flex-col">${top}${body}<div class="flex-1"></div>${bottom ? `<div class="flex flex-col gap-1 pb-2">${bottom}</div>` : ''}</div>`);

const STAGES = (on) => [
  ['Just an idea', 'No date. Nothing recorded yet.', 'lightbulb'],
  ['Recording', 'In the studio.', 'mic'],
  ['Mixing or mastering', 'Recorded, being finished.', 'sliders-horizontal'],
  ['Ready to release', 'Mastered. Time to plan the release.', 'rocket'],
  ['Already out', 'Keep it going after release day.', 'radio'],
].map(([l, s, i], n) => Pick(l, s, { icon: i, on: n === on })).join('');

const sAccount = Phone(`<div class="flex h-full flex-col pt-4"><div class="px-1">${Logo()}</div>
  <div class="mt-6 glass-card flex flex-col gap-4 rounded-xl p-5">
    ${H('Create your account', 'One plan for you and your team. It takes a minute.')}
    ${Pill('Continue with Google', 'card')}
    <div class="flex items-center gap-3 text-[12.5px] text-muted-foreground">${Separator('flex-1')}<span class="shrink-0">or with email</span>${Separator('flex-1')}</div>
    <div class="flex flex-col gap-1.5">${Label('Your name')}${Input('', { cls: 'h-11 rounded-xl' })}</div>
    <div class="flex flex-col gap-1.5">${Label('Email')}${Input('', { cls: 'h-11 rounded-xl' })}</div>
    <div class="flex flex-col gap-1.5">${Label('Password')}${Input('', { cls: 'h-11 rounded-xl' })}<span class="text-[12px] text-muted-foreground">At least 8 characters.</span></div>
    ${Pill('Create account')}
  </div>
  <div class="mt-4 text-center text-[13px] text-muted-foreground">Already have an account? <u>Log in</u></div></div>`);

const sStage = Q(Top(20, 1), `${H('Where is your music now?', 'Any stage, even just an idea.')}<div class="mt-6 flex flex-col gap-2.5">${STAGES(3)}</div>`,
  `<div class="text-center text-[12.5px] text-muted-foreground">Tap one to keep going</div>`);

const sArtist = Q(Top(40, 2), `${H('Whose music is it?', 'The artist name, as fans know it.')}${Big('Kanmi Gold')}
  <div class="mt-3"><span class="glass-card inline-block rounded-full px-3 py-1.5 text-[13px]">It’s me</span></div>`, Pill('Continue'));

const sKind = Q(Top(60, 3), `${H('Single, EP or album?')}
  <div class="mt-6 flex flex-col gap-2.5">
    ${Pick('Single', 'One song', { on: true, icon: 'music' })}
    ${Pick('EP', 'A few songs', { icon: 'disc' })}
    ${Pick('Album', 'A full body of work', { icon: 'disc-3' })}
    ${Pick('Not sure yet', 'Pick it later', { icon: 'circle-help' })}
  </div>`);

const sName = Q(Top(80, 4), `${H('What is it called?', 'A working title is fine.')}${Big('Love Letters from Yaba')}`,
  Pill('Continue') + Pill('No name yet', 'ghost'));

const sDate = Q(Top(100, 5), `${H('When does it come out?', 'A rough day is fine. You can move it later.')}
  <div class="mt-6 glass-card rounded-xl p-5 text-center">
    <div class="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Release day</div>
    <div class="font-display mt-1 text-[26px]">Fri 29 Jan 2027</div>
    <div class="mt-4 flex justify-center gap-2">${['Week back', 'Pick a day', 'Week on'].map((t) => `<span class="whitespace-nowrap rounded-full border border-input/60 bg-card/50 px-3 py-2 text-[13px]">${t}</span>`).join('')}</div>
  </div>
  <div class="mt-4 text-center text-[15px] font-semibold text-primary">8 weeks away</div>`,
  Pill('Build my plan', 'default', 'arrow-right') + Pill('No date yet', 'ghost'));

const weeks = Array.from({ length: 8 }, (_, i) => `<span class="h-8 flex-1 rounded-md ${i === 0 ? 'bg-primary' : 'bg-foreground/10'}"></span>`).join('');
const sAhead = Q('<div class="pt-8"></div>', `${H('Here’s what’s ahead for Love Letters.')}
  <div class="mt-6 glass-card rounded-xl p-5">
    <div class="font-mono text-[48px] leading-none">64</div>
    <div class="mt-2 text-[14px] text-muted-foreground">things to get done before Fri 29 Jan</div>
    <div class="mt-4 flex gap-1">${weeks}</div>
    <div class="mt-2 flex justify-between font-mono text-[11px] text-muted-foreground"><span>this week</span><span>release week</span></div>
  </div>
  <p class="mt-4 text-[14.5px] leading-relaxed text-muted-foreground">Chappi lays them out week by week, so you always know the next one. You and your team tick them off as you go.</p>`,
  Pill('Show me the plan', 'default', 'arrow-right'));

const Step = (t, s) => `<div class="flex items-center gap-3 text-[15px] ${s === 'wait' ? 'text-muted-foreground' : ''}">${s === 'ok' ? `<span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${ic('check', 'size-3.5')}</span>` : s === 'run' ? '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-primary/25 border-t-primary"></span>' : '<span class="h-6 w-6 shrink-0 rounded-full border-2 border-foreground/15"></span>'}${t}</div>`;
const sBuild = Phone(`<div class="flex h-full flex-col justify-center">
  <div class="glass-card w-full rounded-xl p-6">
    <div class="font-display text-[24px]">Building your plan</div>
    <div class="mt-5 flex flex-col gap-4">${Step('8 weeks to Fri 29 Jan', 'ok')}${Step('64 things to do, in order', 'ok')}${Step('Your first two steps', 'run')}${Step('Opening Love Letters', 'wait')}</div>
  </div></div>`);

const sNotif = Phone(`<div class="flex h-full flex-col pt-3 opacity-40"><div class="text-[18px] font-semibold">Love Letters</div><div class="mt-3 h-40 rounded-xl glass-card"></div><div class="mt-3 h-64 rounded-xl glass-card"></div></div>`,
  { overlay: `<div class="absolute inset-x-0 bottom-0 rounded-t-[28px] border-t border-border px-5 pb-8 pt-4 sheet">
    <div class="mx-auto mb-4 h-1 w-10 rounded-full bg-foreground/20"></div>
    <div class="rounded-xl border border-border bg-card p-3 shadow-sm"><div class="flex items-center gap-2 text-[11.5px] text-muted-foreground"><img src="__LOGO__" alt="" class="app-wordmark h-[9px] w-auto"><span class="ml-auto font-mono">now</span></div><div class="mt-1.5 text-[14px] font-semibold">Cover art is due tomorrow</div><div class="text-[13px] text-muted-foreground">Love Letters from Yaba</div></div>
    <div class="font-display mt-5 text-[22px]">Know before something slips</div>
    <p class="mt-1 text-[14px] text-muted-foreground">Only when a date is close or someone is late. Nothing else.</p>
    <div class="mt-5 flex flex-col gap-1">${Pill('Turn on')}${Pill('Not now', 'ghost')}</div>
  </div>` });

const desk = `<div class="wp w-full overflow-hidden rounded-xl border border-border text-foreground shadow-2xl">
  <div class="glass-bar flex h-9 items-center gap-2 border-b border-border px-3"><span class="h-2.5 w-2.5 rounded-full bg-rose-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span><span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span><span class="mx-auto flex h-6 items-center gap-1.5 rounded-md bg-background/70 px-3 text-[12px] text-muted-foreground">${ic('lock', 'size-3')}studio.urganize.co/onboarding</span></div>
  <div class="flex items-center justify-between px-8 py-5">${Logo()}<span class="font-mono text-[12px] text-muted-foreground">1/5</span></div>
  <div class="flex min-h-[600px] items-center justify-center px-6 pb-16">
    <div class="glass-card w-full max-w-[520px] rounded-2xl p-8">
      ${Progress(20, 'mb-7')}
      ${H('Where is your music now?', 'Any stage, even just an idea.')}
      <div class="mt-6 flex flex-col gap-2.5">${STAGES(3)}</div>
      <div class="mt-5 text-center text-[12.5px] text-muted-foreground">Tap one, or use the arrow keys and Enter</div>
    </div>
  </div></div>`;

return { sAccount, sStage, sArtist, sKind, sName, sDate, sAhead, sBuild, sNotif, desk };
};
