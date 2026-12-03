// Builds docs/mocks/marketing-footer/mock.html: the urganize.app footer, before and after.
// Marketing-site tokens (apps/homepage/app/globals.css) as shadcn names, shadcn/ui
// (new-york) class strings, lucide + simple-icons, Tailwind compiled inline.
// Setup once in this folder: npm i --no-save tailwindcss@3.4.17 lucide-static@0.460.0 simple-icons@13.21.0
// then: node build.js
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const OUT = path.join(__dirname, 'mock.html');
const missing = new Set();
function svgFile(p, cls) {
  if (!fs.existsSync(p)) { missing.add(path.basename(p)); return ''; }
  return fs.readFileSync(p, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '')
    .replace('<svg', `<svg aria-hidden="true" class="shrink-0 ${cls}"`)
    .replace(/\n\s*/g, ' ').trim();
}
const ic = (name, cls = 'size-4') => svgFile(path.join(__dirname, 'node_modules/lucide-static/icons', name + '.svg'), cls);
const brand = (name, cls = 'size-4') => svgFile(path.join(__dirname, 'node_modules/simple-icons/icons', name + '.svg'), cls).replace('<svg', '<svg fill="currentColor"');

// The real wordmark, recoloured to follow the text colour.
const logoSrc = fs.readFileSync(path.join(__dirname, '../../../apps/homepage/public/images/urganize-logo.svg'), 'utf8');
const logo = (cls) => logoSrc
  .slice(logoSrc.indexOf('<svg'))
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/#FEFEFE/gi, 'currentColor')
  .replace(/\swidth="7726" height="1766"/, '')
  .replace('<svg', `<svg aria-hidden="true" class="${cls}"`)
  .replace(/\n\s*/g, ' ').trim();

// ---------- content (all from the live site's own lists) ----------
const SHORT_LINE = 'Run your music career like a business.';
const BRAND_LINE = 'The operating system for independent music careers.';
const CTA = 'Create your account';
const CTA_NOTE = 'Public beta. Cancel or change your plan any time.';

const columns = [
  ['Product', [['Features'], ['Pricing'], ['Why Urganize'], ['Updates']]],
  ['Who it’s for', [['Artist managers'], ['Record labels'], ['Independent artists']]],
  ['Company', [['Team'], ['Guides'], ['Brand']]],
  ['Legal', [['Terms'], ['Privacy'], ['Subprocessors']]],
];
const socials = [['x', 'X'], ['linkedin', 'LinkedIn'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['threads', 'Threads']];

// ---------- shadcn/ui (new-york) pieces ----------
const btnBase = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';
const Button = (label, { v = 'default', cls = '', iconRight } = {}) => {
  const tone = v === 'default'
    ? 'bg-primary text-primary-foreground shadow hover:bg-primary/90'
    : 'border border-input bg-background text-foreground shadow-sm hover:bg-accent hover:text-accent-foreground';
  return `<a href="#" class="${btnBase} ${tone} h-11 px-5 ${cls}">${label}${iconRight ? ic(iconRight) : ''}</a>`;
};
const Badge = (t) => `<span class="ml-1.5 inline-flex items-center rounded-md border border-transparent bg-accent-green/15 px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wider text-accent-green">${t}</span>`;
const Eyebrow = (t, cls = '') => `<p class="font-mono text-[11px] uppercase tracking-[0.16em] text-subtle ${cls}">${t}</p>`;
const IconButton = (svg, label, size = 'size-9') =>
  `<a href="#" aria-label="Urganize on ${label}" class="grid ${size} place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-input hover:bg-accent hover:text-foreground">${svg}</a>`;

// ---------- the new footer ----------
function linkList(links) {
  return `<ul class="mt-4 space-y-3 text-[14px] tracking-[-0.01em]">${links.map(([l, tag]) =>
    tag === 'soon'
      ? `<li class="flex flex-wrap items-center gap-y-1 text-subtle">${l}${Badge('Soon')}</li>`
      : `<li><a href="#" class="text-muted-foreground transition-colors hover:text-foreground">${l}</a></li>`).join('')}</ul>`;
}

function closingBand(phone) {
  return `
  <div class="relative overflow-hidden rounded-2xl border border-border bg-card ${phone ? 'p-6' : 'p-10'}">
    <div class="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent-green/10 blur-3xl"></div>
    <div class="relative flex ${phone ? 'flex-col gap-6' : 'items-end justify-between gap-10'}">
      <div>
        ${Eyebrow('Your next release')}
        <h2 class="mt-3 ${phone ? 'text-[26px]' : 'text-[34px]'} font-semibold leading-[1.1] tracking-[-0.03em] text-foreground">${SHORT_LINE}</h2>
        <p class="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-muted-foreground">Add a release, get the plan, and your team knows what to do and when.</p>
      </div>
      <div class="flex shrink-0 flex-col ${phone ? 'items-stretch' : 'items-end'} gap-3">
        <div class="flex ${phone ? 'flex-col' : ''} gap-2">
          ${Button(CTA, { iconRight: 'arrow-right' })}
          ${Button('See pricing', { v: 'outline' })}
        </div>
        <p class="font-mono text-[11px] tracking-[0.08em] text-subtle ${phone ? '' : 'text-right'}">${CTA_NOTE}</p>
      </div>
    </div>
  </div>`;
}

function newFooter({ phone = false } = {}) {
  const pad = phone ? 'px-5' : 'px-10';
  return `
  <footer class="bg-background ${phone ? 'pt-10' : 'pt-16'}">
    <div class="${pad}">${closingBand(phone)}</div>

    <div class="${pad} ${phone ? 'mt-12' : 'mt-16'} grid ${phone ? 'grid-cols-1 gap-10' : 'grid-cols-[1.3fr_2.7fr] gap-16'}">
      <div>
        <a href="#" aria-label="Urganize home" class="inline-flex h-8 items-center text-foreground">${logo('h-[18px] w-auto')}</a>
        <p class="mt-3 max-w-[30ch] text-[14px] leading-relaxed text-muted-foreground">${BRAND_LINE}</p>
        <a href="#" class="mt-5 inline-flex items-center gap-2 text-[14px] font-medium text-foreground underline-offset-4 hover:underline">${ic('mail', 'size-4 text-subtle')}contact@urganize.app</a>
        <div class="mt-6 flex flex-wrap gap-2">${socials.map(([k, n]) => IconButton(brand(k, 'size-[15px]'), n, phone ? 'size-11' : 'size-9')).join('')}</div>
      </div>
      <nav aria-label="Footer" class="grid ${phone ? 'grid-cols-2 gap-x-6 gap-y-9' : 'grid-cols-4 gap-8'}">
        ${columns.map(([h, links]) => `<div>${Eyebrow(h)}${linkList(links)}</div>`).join('')}
      </nav>
    </div>

    <div class="${pad} ${phone ? 'mt-12' : 'mt-16'}">
      <div class="h-px w-full bg-border"></div>
      <div class="flex ${phone ? 'flex-col items-start gap-4' : 'items-center justify-between'} py-6">
        <p class="font-mono text-[11px] tracking-[0.12em] text-subtle">© 2026 Urganize Technologies Limited</p>
        <div class="flex items-center gap-2">
          <span class="inline-flex ${phone ? 'h-11' : 'h-8'} items-center gap-1 rounded-full bg-muted p-1">
            <span class="grid ${phone ? 'size-9' : 'size-6'} place-items-center rounded-full theme-pill-light">${ic('sun', 'size-3.5')}</span>
            <span class="grid ${phone ? 'size-9' : 'size-6'} place-items-center rounded-full theme-pill-dark">${ic('moon', 'size-3.5')}</span>
          </span>
          <a href="#" class="inline-flex ${phone ? 'h-11 px-4' : 'h-8 px-3'} items-center gap-1.5 rounded-full border border-border text-[13px] text-muted-foreground hover:text-foreground">${ic('arrow-up', 'size-3.5')}Back to top</a>
        </div>
      </div>
    </div>

    <div aria-hidden="true" class="overflow-hidden ${pad}">
      ${logo(`block w-full text-foreground/[0.06] ${phone ? '-mb-[6%]' : '-mb-[5%]'}`)}
    </div>
  </footer>`;
}

// ---------- today's footer, faithfully ----------
function oldFooter() {
  const col = (h, ls) => `<div><p class="font-mono text-[11px] uppercase tracking-[0.16em] text-subtle">${h}</p><ul class="mt-4 space-y-3 text-sm">${ls.map((l) => `<li class="text-muted-foreground">${l}</li>`).join('')}</ul></div>`;
  return `
  <footer class="border-t border-border bg-background px-10 pb-12 pt-16">
    <div class="flex items-start justify-between gap-12">
      <div>
        <div class="flex h-12 items-center text-foreground">${logo('h-[15px] w-auto')}</div>
        <p class="mt-1 text-sm text-subtle">${SHORT_LINE}</p>
        <div class="mt-6 flex gap-5 text-subtle">${socials.map(([k]) => brand(k, 'size-4')).join('')}</div>
      </div>
      <div class="grid grid-cols-2 gap-x-24 pt-3">${col('Company', ['Team', 'Guides', 'Updates', 'Brand'])}${col('Legal', ['Terms', 'Privacy', 'Subprocessors', 'Contact'])}</div>
    </div>
    <div class="mt-14 border-t border-border pt-6 font-mono text-[11px] tracking-[0.16em] text-subtle">© 2026 Urganize Technologies Limited</div>
  </footer>`;
}

// A hint of the page above, so the footer is seen in place.
const pageTail = (phone) => `
  <div class="bg-background ${phone ? 'px-5 pt-8' : 'px-10 pt-12'}">
    <div class="h-3 w-24 rounded bg-muted"></div>
    <div class="mt-3 h-3 w-2/3 rounded bg-muted"></div>
    <div class="mt-2 h-3 w-1/2 rounded bg-muted"></div>
  </div>`;

const Frame = (label, inner, w) => `
  <figure class="mx-auto" style="max-width:${w}px">
    <figcaption class="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">${label}</figcaption>
    <div class="overflow-hidden rounded-2xl border border-zinc-300 shadow-xl dark:border-zinc-800">
      <div class="flex h-9 items-center gap-1.5 border-b border-border bg-muted px-4"><span class="size-2.5 rounded-full bg-input"></span><span class="size-2.5 rounded-full bg-input"></span><span class="size-2.5 rounded-full bg-input"></span><span class="mx-auto font-mono text-[11px] text-subtle">urganize.app</span></div>
      ${inner}
    </div>
  </figure>`;

const changes = [
  ['It closes the page', 'A last card says what Urganize is and gives one clear button, so nobody hits the bottom with nowhere to go.'],
  ['Every page is one click away', 'Four short columns: Product, Who it’s for, Company, Legal. Product pages come back to the footer (Oyin, 2 Dec).'],
  ['Easier to reach you', 'The contact email is written out, not hidden under “Contact”. Social icons become proper round buttons, easy to tap on a phone.'],
  ['A finished bottom edge', 'Theme switch and Back to top sit on the last line. A large faint wordmark ends the page, like a signature.'],
];

const asks = [
  ['Decided 2 Dec.', 'Product pages go back in the footer. The button says “Create your account”. Independent artists links to a new /for-artists page, built in its own task.'],
  ['Yes to this layout?', 'If yes, I build it into the one footer every marketing page uses.'],
];

const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Footer mock</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
/* Tokens: the marketing site's palette (apps/homepage/app/globals.css), as shadcn names. */
:root, [data-theme="light"] {
  --background: 247 244 238; --foreground: 23 19 17;
  --card: 255 255 255; --muted: 245 240 232; --accent: 248 244 237; --accent-foreground: 23 19 17;
  --muted-foreground: 92 84 74; --subtle: 109 100 89;
  --primary: 23 19 17; --primary-foreground: 255 255 255;
  --border: 236 228 216; --input: 221 212 199; --ring: 23 19 17;
  --accent-green: 47 107 74;
}
[data-theme="dark"] {
  --background: 12 12 13; --foreground: 244 242 238;
  --card: 23 23 25; --muted: 23 23 25; --accent: 30 30 33; --accent-foreground: 244 242 238;
  --muted-foreground: 169 167 162; --subtle: 158 156 151;
  --primary: 246 240 230; --primary-foreground: 23 19 17;
  --border: 36 36 39; --input: 51 51 55; --ring: 246 240 230;
  --accent-green: 127 217 154;
}
[data-theme="light"] .theme-pill-light, [data-theme="dark"] .theme-pill-dark { background: rgb(var(--card)); color: rgb(var(--foreground)); box-shadow: 0 1px 2px rgb(0 0 0 / .12); }
.theme-pill-light, .theme-pill-dark { color: rgb(var(--subtle)); }
@tailwind base; @tailwind components; @tailwind utilities;
body { font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.font-mono { font-family: 'DM Mono', ui-monospace, monospace; }
</style>
</head>
<body class="min-h-screen bg-zinc-200 px-4 pb-24 pt-10 dark:bg-zinc-950">
  <header class="mx-auto max-w-[1120px]">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="text-xs font-semibold uppercase tracking-wider text-zinc-500">Mock v2 · 2 Dec 2026 · issue #1482</div>
      <div class="inline-flex h-9 items-center rounded-lg bg-zinc-300/70 p-1 text-sm dark:bg-zinc-800">
        <button data-set="light" class="theme-btn rounded-md px-3 py-1 font-medium">Light</button>
        <button data-set="dark" class="theme-btn rounded-md px-3 py-1 font-medium">Dark</button>
      </div>
    </div>
    <h1 class="mt-4 text-[36px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">A proper footer for urganize.app</h1>
    <p class="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">One footer for every marketing page. Built in the site’s own colours and fonts. Use the switch above for light and dark.</p>
    <div class="mt-8 grid gap-3 sm:grid-cols-2">
      ${changes.map(([t, d]) => `<div class="rounded-xl border border-zinc-300 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"><div class="font-semibold text-zinc-900 dark:text-zinc-100">${t}</div><div class="mt-1 text-[13.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">${d}</div></div>`).join('')}
    </div>
  </header>

  <section class="mt-16 space-y-16">
    ${Frame('New · desktop', pageTail(false) + newFooter(), 1120)}
    <div class="mx-auto flex max-w-[1120px] flex-wrap items-start gap-10">
      <div class="w-[390px] max-w-full">${Frame('New · phone (390 wide)', pageTail(true) + newFooter({ phone: true }), 390)}</div>
      <div class="min-w-[300px] flex-1">${Frame('Today · desktop, for comparison', oldFooter(), 1120)}</div>
    </div>
  </section>

  <section class="mx-auto mt-24 max-w-[880px]">
    <h2 class="text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">What I need from you</h2>
    <ol class="mt-4 flex flex-col gap-2.5">${asks.map(([b, t], i) => `<li class="flex gap-3 rounded-xl border border-zinc-300 bg-white p-4 text-[14.5px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-900 text-[12px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">${i + 1}</span><span><b class="text-zinc-900 dark:text-zinc-100">${b}</b> ${t}</span></li>`).join('')}</ol>
  </section>

<script>
(function(){
  var root=document.documentElement;
  function set(t){root.setAttribute('data-theme',t);document.querySelectorAll('.theme-btn').forEach(function(b){var on=b.getAttribute('data-set')===t;b.style.background=on?(t==='dark'?'#27272a':'#fff'):'transparent';b.style.color=on?(t==='dark'?'#fafafa':'#18181b'):'#71717a';});try{localStorage.setItem('mock-theme',t)}catch(e){}}
  var saved=null;try{saved=localStorage.getItem('mock-theme')}catch(e){}
  set(saved||'light');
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
    colors: Object.fromEntries(['background','foreground','card','muted','muted-foreground','subtle','accent','accent-foreground','primary','primary-foreground','border','input','ring','accent-green'].map(k => [k, 'rgb(var(--' + k + ') / <alpha-value>)'])),
  } },
};`;
fs.writeFileSync(path.join(__dirname, 'tailwind.config.js'), cfg);
fs.writeFileSync(path.join(__dirname, 'in.css'), html.match(/<style>([\s\S]*?)<\/style>/)[1]);
execSync(`${path.join(__dirname, 'node_modules/.bin/tailwindcss')} -c tailwind.config.js -i in.css -o out.css --minify`, { cwd: __dirname, stdio: 'pipe' });
const css = fs.readFileSync(path.join(__dirname, 'out.css'), 'utf8');
fs.writeFileSync(OUT, html.replace(/<style>[\s\S]*?<\/style>/, `<style>${css}</style>`));
for (const f of ['src.html', 'in.css', 'out.css', 'tailwind.config.js']) fs.unlinkSync(path.join(__dirname, f));
if (missing.size) console.log('MISSING ICONS:', [...missing].join(', '));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
