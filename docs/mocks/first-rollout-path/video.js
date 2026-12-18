// Builds the walkthrough video page for the first-rollout path mock (#1614).
// The page draws one frame for any time t (window.draw(t)), so a renderer can
// step through it frame by frame. Run: node video.js <out.html>
// Needs lucide-static in node_modules (see build.js).
const fs = require('fs');
const path = require('path');

const OUT = process.argv[2] || path.join(__dirname, 'video.html');
const PUB = path.join(__dirname, '../../../apps/web/public/images');
function ic(name, size = 16, sw = 2) {
  const p = path.join(__dirname, 'node_modules/lucide-static/icons', name + '.svg');
  if (!fs.existsSync(p)) throw new Error('missing icon ' + name);
  return fs.readFileSync(p, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(width|height)="24"/g, '').replace('stroke-width="2"', `stroke-width="${sw}"`)
    .replace('<svg', `<svg width="${size}" height="${size}" aria-hidden="true"`).replace(/\n\s*/g, ' ').trim();
}
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(PUB, 'urganize-logo.png')).toString('base64');
const NIGHT = 'data:image/webp;base64,' + fs.readFileSync(path.join(PUB, 'wallpapers/night-sky.webp')).toString('base64');

const STEPS = [
  ['Make your account', 'user-round', 0], ['Say who the team is for', 'users', 0], ['Add what you are working on', 'music', 0],
  ['Idea', 'lightbulb', 1], ['Recording', 'mic', 1], ['Finishing', 'sliders-horizontal', 1], ['Paperwork', 'signature', 1],
  ['Pick a release day', 'calendar-days', 2], ['Make the plan', 'list-checks', 2], ['Finish your first activity', 'circle-check', 2], ['Invite your team', 'user-plus', 2],
  ['Ready for the distributor', 'package-check', 3], ['Release day', 'flag', 3],
];
const PARTS = ['Your team', 'The song', 'The rollout', 'Release day'];
const icons = {};
for (const s of STEPS) icons[s[1]] = ic(s[1], 30);
const I = {
  check: ic('check', 26, 2.5), checkS: ic('check', 14, 3), lock: ic('lock', 20), arrow: ic('arrow-right', 16, 2.25),
  cal: ic('calendar-days', 15), todo: ic('list-todo', 15), steps: ic('footprints', 15), bell: ic('bell', 18), x: ic('x', 18),
  home: ic('house', 18), chat: ic('message-circle', 18), ff: ic('fast-forward', 15), spin: ic('loader-circle', 16, 2.5),
  flag: ic('flag', 30), plus: ic('plus', 16, 2.25), signal: ic('signal', 14), wifi: ic('wifi', 14), batt: ic('battery-full', 16),
  userplus: ic('user-plus', 16),
};

const sheet = (id, title, body, foot) => `<div class="sheet" id="${id}"><div class="grab"></div>
  <div class="sh-head"><div><div class="sh-title">${title}</div><div class="sh-sub mono" data-sub></div></div><span class="sh-x">${I.x}</span></div>
  <div class="sh-body">${body}</div><div class="sh-foot">${foot}</div></div>`;
const task = (id, t, due = '') => `<div class="task"><span class="cb" id="${id}">${I.checkS}</span><span class="tt">${t}</span>${due ? `<span class="mono due">${due}</span>` : ''}</div>`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:13 18 14;--fg:245 240 230;--card:24 29 25;--pr:127 217 154;--prf:13 18 14;--mf:214 211 203;--ctrl:110 111 105}
*{box-sizing:border-box;margin:0}
body{width:1280px;height:720px;overflow:hidden;font-family:'DM Sans',system-ui,sans-serif;color:rgb(var(--fg));-webkit-font-smoothing:antialiased;background:#05070a}
.mono{font-family:'DM Mono',monospace}
svg{display:block;flex-shrink:0}
#ground{position:absolute;inset:-40px;background:linear-gradient(rgba(2,4,10,.55),rgba(2,4,10,.7)),url('${NIGHT}') center/cover;filter:blur(2px)}
.wall{background:linear-gradient(rgba(2,4,10,.36),rgba(2,4,10,.52)),url('${NIGHT}') center/cover}
.glass{background:rgba(13,18,14,.5);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgb(var(--ctrl)/.4);box-shadow:0 6px 16px rgba(0,0,0,.12)}
#phoneWrap{position:absolute;left:290px;top:24px;width:375px;height:780px;transform:scale(.865);transform-origin:top left}
#phone{position:absolute;inset:0;border-radius:44px;border:10px solid #18181b;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.06)}
#scr{position:absolute;inset:0}
.band{position:absolute;left:0;right:0;top:0;z-index:20;background:rgba(6,9,10,.34);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.sb{height:44px;display:flex;align-items:center;justify-content:space-between;padding:4px 28px 0;font-size:13px;font-weight:600}
.sb span{display:flex;gap:6px;align-items:center}
.hd{height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
.hd img{height:18px}
.av{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:600;background:rgba(245,158,11,.2);color:#fde68a}
.hdr{display:flex;align-items:center;gap:6px;color:rgb(var(--mf))}
#top{position:absolute;left:16px;right:16px;top:100px}
h2{font-size:24px;font-weight:700;letter-spacing:-.02em;line-height:1.2}
.sub{font-size:13px;color:rgb(var(--mf));margin-top:2px}
#stats{margin-top:12px;display:flex;border-radius:999px;height:42px;align-items:stretch}
.st{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:5px;font-size:12.5px;white-space:nowrap;padding:0 6px}
.st+.st{border-left:1px solid rgb(var(--ctrl)/.25)}
.st b{font-family:'DM Mono',monospace;font-weight:500}
.st i{font-style:normal;color:rgb(var(--mf))}
.st .ico{color:rgb(var(--pr))}
#win{position:absolute;left:16px;right:16px;top:222px;bottom:0;overflow:hidden;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 14px,#000 100%)}
#col{position:absolute;left:0;right:0;top:0;padding-bottom:120px}
.banner{position:relative;margin:8px 0}
.bn-big,.bn-fold{border-radius:12px;display:flex;align-items:center;justify-content:space-between}
.bn-big{padding:10px 16px;border:1px solid rgb(var(--ctrl)/.4)}
.bn-big .tag{font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:rgb(var(--mf))}
.bn-big .nm{font-size:16px;font-weight:600;line-height:1.2}
.bn-big.now{background:rgb(var(--pr)/.10);border-color:rgb(var(--pr)/.5)}
.bn-big.now .tag,.bn-big.now .cnt{color:rgb(var(--pr))}
.bn-big.locked .nm{color:rgb(var(--mf))}
.cnt{font-size:12px;color:rgb(var(--mf))}
.bn-fold{position:absolute;left:0;right:0;top:0;height:44px;border-radius:999px;padding:0 12px;gap:10px;justify-content:flex-start;font-size:14px;font-weight:600}
.bn-fold .cnt{margin-left:auto;font-weight:400}
.tick{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgb(var(--pr));color:rgb(var(--prf))}
.rows{position:relative;overflow:hidden}
.row{position:relative}
.node{position:absolute;border-radius:50%;display:grid;place-items:center}
.node .lay{position:absolute;inset:0;border-radius:50%;display:grid;place-items:center}
.l-lock{color:rgb(var(--mf))}
.l-green{background:rgb(var(--pr));color:rgb(var(--prf));box-shadow:inset 0 -4px 0 rgba(0,0,0,.18)}
.ring{position:absolute;border-radius:50%;background:rgb(var(--pr)/.12);box-shadow:0 0 0 3px rgb(var(--pr)/.35)}
.lab{position:absolute;display:flex;flex-direction:column;justify-content:center;width:126px}
.lab .t{font-size:14px;font-weight:600;line-height:1.2}
.lab .s{margin-top:3px;font-size:12px}
#bubble{position:absolute;z-index:5;height:44px;display:flex;align-items:center;gap:6px;padding:0 20px;border-radius:999px;background:rgb(var(--fg));color:rgb(var(--bg));font-size:15px;font-weight:600;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35)}
#bubble:after{content:'';position:absolute;left:50%;bottom:-6px;width:12px;height:12px;background:rgb(var(--fg));transform:translateX(-50%) rotate(45deg)}
#nav{position:absolute;left:12px;right:12px;bottom:12px;height:56px;border-radius:999px;display:flex;padding:4px 6px;gap:2px;z-index:15;background:rgb(var(--card)/.7);backdrop-filter:blur(40px);-webkit-backdrop-filter:blur(40px);border:1px solid rgb(var(--ctrl)/.4)}
#nav span{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;font-weight:500;border-radius:999px;color:rgb(var(--mf))}
#nav span.on{background:rgb(var(--card));color:rgb(var(--fg))}
#scrim{position:absolute;inset:0;background:#000;z-index:25;pointer-events:none}
.sheet{position:absolute;left:0;right:0;bottom:0;z-index:30;border-radius:28px 28px 0 0;padding:8px 16px 32px;background:rgb(var(--card)/.94);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border-top:1px solid rgb(var(--ctrl)/.4)}
.grab{width:40px;height:4px;border-radius:9px;background:rgb(var(--mf)/.3);margin:0 auto 12px}
.sh-head{display:flex;justify-content:space-between;align-items:flex-start}
.sh-title{font-size:18px;font-weight:600}
.sh-sub{font-size:12px;color:rgb(var(--mf));margin-top:2px}
.sh-x{width:40px;height:40px;display:grid;place-items:center;color:rgb(var(--mf))}
.sh-body{margin-top:12px}
.sh-foot{margin-top:16px;display:flex;flex-direction:column;gap:8px}
.task{display:flex;align-items:center;gap:12px;min-height:48px;border-bottom:1px solid rgba(48,55,49,.6);font-size:15px}
.task:last-child{border:0}
.task .tt{flex:1}
.due{font-size:12px;color:rgb(var(--mf))}
.cb{width:18px;height:18px;border-radius:5px;border:1px solid rgb(var(--ctrl));display:grid;place-items:center;color:transparent}
.cb.on{background:rgb(var(--pr));border-color:rgb(var(--pr));color:rgb(var(--prf))}
.btn{height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:500;background:rgb(var(--pr));color:rgb(var(--prf))}
.btn.ghost{background:transparent;color:rgb(var(--fg))}
.p{font-size:15px;line-height:1.55;color:rgb(var(--mf))}
.days{display:flex;gap:8px}
.day{flex:1;border-radius:12px;padding:10px 0;text-align:center;border:1px solid rgb(var(--ctrl)/.4)}
.day .d1{font-size:12px;color:rgb(var(--mf))}.day .d2{font-size:18px;font-weight:600;margin-top:2px}
.day.on{border-color:rgb(var(--pr));background:rgb(var(--pr)/.1);box-shadow:0 0 0 1px rgb(var(--pr))}
.day.on .d1{color:rgb(var(--pr))}
#ff,#note{position:absolute;z-index:22;left:50%;transform:translateX(-50%)}
#ff{top:104px;height:34px;padding:0 14px;border-radius:999px;display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;background:rgb(var(--fg));color:rgb(var(--bg))}
#note{top:98px;width:331px;border-radius:18px;padding:12px 14px;display:flex;gap:12px;align-items:center;background:rgb(var(--card)/.9);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:1px solid rgb(var(--ctrl)/.4)}
#note .av{background:rgba(139,92,246,.22);color:#ddd6fe}
#note .a{font-size:14px;font-weight:600}#note .b{font-size:13px;color:rgb(var(--mf))}
.endc{border-radius:12px;padding:20px;text-align:center;display:flex;flex-direction:column;align-items:center;border-color:rgb(var(--pr)/.4)}
.endc .big{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:rgb(var(--pr));color:rgb(var(--prf))}
.endc .h{font-size:20px;font-weight:600;margin-top:12px}
.endc .p{font-size:14px;margin-top:4px}
.endc .btn{width:100%;margin-top:16px}
#dot{position:absolute;z-index:40;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(255,255,255,.9);box-shadow:0 4px 14px rgba(0,0,0,.35)}
#ripple{position:absolute;z-index:39;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid rgba(255,255,255,.9)}
#cap{position:absolute;left:700px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center}
.cap{position:absolute;left:0;right:0}
.cap .k{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:rgb(var(--pr))}
.cap .h{font-size:44px;font-weight:700;letter-spacing:-.025em;line-height:1.08;margin-top:10px}
.cap .p{font-size:20px;line-height:1.5;margin-top:14px;color:rgb(var(--mf));max-width:30ch}
#corner{position:absolute;right:36px;top:30px;display:flex;align-items:center;gap:14px;font-size:13px;color:rgb(var(--mf))}
#corner img{height:18px}
#foot{position:absolute;right:36px;bottom:26px;font-size:12.5px;color:rgb(var(--mf)/.8)}
#prog{position:absolute;left:700px;bottom:64px;width:420px;height:4px;border-radius:9px;background:rgb(var(--fg)/.12);overflow:hidden}
#prog div{height:100%;background:rgb(var(--pr))}
.full{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:rgba(3,5,8,.86);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.full img{height:30px}
.full .h{font-size:52px;font-weight:700;letter-spacing:-.03em;margin-top:28px;line-height:1.1}
.full .p{font-size:20px;color:rgb(var(--mf));margin-top:14px;max-width:44ch;line-height:1.5}
.full .yn{display:flex;gap:14px;margin-top:30px}
.full .yn span{height:52px;padding:0 34px;border-radius:999px;display:flex;align-items:center;font-size:18px;font-weight:600;border:1px solid rgb(var(--ctrl)/.6)}
.full .yn span:first-child{background:rgb(var(--pr));color:rgb(var(--prf));border:0}
</style></head><body>
<div id="ground"></div>
<div id="corner"><img src="${LOGO}" alt="Urganize"><span>First rollout path · mock v1 · issue #1614</span></div>
<div id="foot">Names, dates and numbers are made up</div>
<div id="cap"></div>
<div id="prog"><div></div></div>
<div id="phoneWrap"><div id="phone" class="wall"><div id="scr">
  <div class="band"><div class="sb"><span>9:41</span><span>${I.signal}${I.wifi}${I.batt}</span></div>
    <div class="hd"><img src="${LOGO}" alt="Urganize"><div class="hdr">${I.bell}<span class="av">TO</span></div></div></div>
  <div id="top"><h2>Your first rollout</h2><div class="sub" id="subline">Sunday Light · Tolu Brine</div>
    <div id="stats" class="glass"><div class="st"><span class="ico" id="calico">${I.cal}</span><b id="s-date"></b><i id="s-date2"></i></div><div class="st"><span class="ico">${I.todo}</span><b id="s-todo"></b><i>to do</i></div><div class="st"><span class="ico">${I.steps}</span><b id="s-steps"></b><i>steps</i></div></div></div>
  <div id="win"><div id="col"></div></div>
  <div id="ff">${I.ff}<span></span></div>
  <div id="note"><span class="av">KE</span><div><div class="a">Kemi joined Tobi's Team</div><div class="b">Invite your team is done</div></div></div>
  <div id="nav"><span class="on">${I.home}Home</span><span>${I.chat}Ask Chappi</span></div>
  <div id="scrim"></div>
  ${sheet('shA', 'Finishing', [0, 1, 2, 3].map((k) => task('a' + k, ['Send notes to the mix engineer', 'Mix approved', 'Master the song', 'Master approved'][k])).join(''), `<div class="btn">Open Sunday Light ${I.arrow}</div>`)}
  ${sheet('shB', 'Pick a release day', `<p class="p" style="margin-bottom:14px">Three Fridays, the first at least 9 weeks out.</p><div class="days">${[['Fri', '20 Feb'], ['Fri', '27 Feb'], ['Fri', '6 Mar']].map(([a, b], k) => `<div class="day${k === 1 ? ' on' : ''}" id="b${k}"><div class="d1">${a}</div><div class="d2">${b}</div></div>`).join('')}</div>`, `<div class="btn" id="b-use">Use Fri 27 Feb ${I.arrow}</div>`)}
  ${sheet('shC', 'Make the plan', `<p class="p">A plan for a single, built around Fri 27 Feb. You can change any of it after.</p>`, `<div class="btn" id="c-make"><span id="c-ico"></span><span id="c-lab"></span></div>`)}
  ${sheet('shD', 'Finish your first activity', task('d0', 'Write the one-line story of the song', 'Due Fri 9 Jan') + `<p class="p" style="font-size:13px;margin-top:8px">The first activity on your plan.</p>`, `<div class="btn" id="d-done">${I.checkS} Mark it done</div><div class="btn ghost">Open the plan</div>`)}
  <div id="ripple"></div><div id="dot"></div>
</div></div></div>
<div class="full" id="intro"><img src="${LOGO}" alt="Urganize"><div class="h">A new team's first steps,<br>as a path</div><div class="p">From sign-up to release day in 13 steps. One step at a time, with Continue over it.</div></div>
<div class="full" id="outro"><div class="h" style="font-size:40px">Should this path replace the bar on Home<br>and the "Your first steps" card?</div><div class="p">One place that says what to do next, instead of two.</div><div class="yn"><span>Yes</span><span>No</span></div></div>
<script>
const STEPS=${JSON.stringify(STEPS)}, PARTS=${JSON.stringify(PARTS)}, IC=${JSON.stringify(icons)}, I=${JSON.stringify(I)};
const N=-1e9;
const DONE=[N,N,N,N,N,13.9,19.4,26.4,32.4,36.7,38.8,42.6,45.6];
const FOLD=[N,20.2,39.6,1e9];
const OFF=[0,-62,-84,-62,0,62,84,62];
const W=323;
const cl=(x)=>Math.max(0,Math.min(1,x));
const io=(x)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const E=(t,a,b)=>io(cl((t-a)/(b-a)));
const lerp=(a,b,k)=>a+(b-a)*k;
const pop=(t,a)=>{const x=(t-a)/0.35;return x<0||x>1?1:1+0.18*Math.sin(Math.PI*x);};
const $=(s)=>document.querySelector(s);

// build the path
const col=$('#col');let html='';
PARTS.forEach((p,pi)=>{
  html+='<div class="banner" id="bn'+pi+'"><div class="bn-big glass" id="bb'+pi+'"><div><div class="tag">Part '+(pi+1)+'</div><div class="nm">'+p+'</div></div><span class="cnt mono" id="bc'+pi+'"></span><span class="tick" id="bt'+pi+'">'+I.checkS+'</span></div><div class="bn-fold glass" id="bf'+pi+'"><span class="tick">'+I.checkS+'</span>'+p+'<span class="cnt mono" id="bfc'+pi+'"></span></div></div><div class="rows" id="rs'+pi+'">';
  STEPS.forEach((s,i)=>{ if(s[2]!==pi) return;
    html+='<div class="row" id="r'+i+'"><span class="ring" id="g'+i+'"></span><div class="node" id="n'+i+'"><div class="lay glass l-lock" id="nl'+i+'">'+I.lock+'</div><div class="lay l-green" id="ng'+i+'"><span id="ni'+i+'">'+IC[s[1]]+'</span></div><div class="lay l-green" id="nc'+i+'">'+I.check+'</div></div><div class="lab" id="lb'+i+'"><div class="t">'+s[0]+'</div><div class="s mono" id="ls'+i+'"></div></div></div>';
  });
  if(pi===3) html+='<div class="row" id="endwrap"><div class="endc glass" id="endc"><span class="big">'+I.flag+'</span><div class="h">Sunday Light is out</div><div class="p">You did all 13 steps. Six activities after release day are still on the plan.</div><div class="btn" id="end-next">'+I.plus+' Add your next song</div><div class="btn ghost">Hide the path</div></div></div>';
  html+='</div>';
});
html+='<div id="bubble">Continue '+I.arrow+'</div>';
col.innerHTML=html;

const CAPS=[
 [3.3,'Day one','Home opens on the path','Tolu\\'s song is at mixing, so Idea and Recording start ticked. The one big step is Finishing.'],
 [7.4,'Continue','Continue opens the step','The four Finishing tasks from the song checklist. Tick them right here.'],
 [13.4,'It moves on','The path moves on by itself','Finishing ticks. Paperwork unlocks, with Continue over it.'],
 [16.6,'Two weeks later','The song is done','Paperwork ticks, and the song part folds into one ticked line.'],
 [21.0,'Part 3','Pick a release day','Three Fridays to pick from. The stat row starts counting down.'],
 [27.4,'Part 3','Make the plan','The plan is built around the day you picked.'],
 [33.0,'Part 3','Your first activity','Mark it done straight from Home.'],
 [37.2,'Part 3','Invite your team','When a teammate joins, the step ticks by itself.'],
 [40.0,'Eight weeks later','Release day','The distributor tasks tick themselves. The days count down to zero.'],
 [46.2,'All done','Sunday Light is out','All 13 steps done. Add your next song, or hide the path.'],
];
$('#cap').innerHTML=CAPS.map((c,k)=>'<div class="cap" id="c'+k+'"><div class="k">'+c[1]+'</div><div class="h">'+c[2]+'</div><div class="p">'+c[3]+'</div></div>').join('');

const SHEETS=[['#shA',7.6,13.3],['#shB',22.6,25.8],['#shC',28.2,31.8],['#shD',34.0,36.1]];
const TICKA=[9.5,10.5,11.5,12.5];
const MOVES=[[7.2,'#bubble'],[9.2,'#a0'],[10.2,'#a1'],[11.2,'#a2'],[12.2,'#a3'],[22.2,'#bubble'],[25.2,'#b-use'],[27.8,'#bubble'],[29.4,'#c-make'],[33.6,'#bubble'],[35.3,'#d-done'],[49.0,'#end-next']];
const PRESS=[7.4,9.4,10.4,11.4,12.4,22.4,25.4,28.0,29.6,33.8,35.5];
const DOTWIN=[[6.2,13.0],[21.0,36.8],[47.8,52.0]];

function doneCount(t){return DONE.filter(d=>t>=d).length}
function todo(t){
  if(t<16.6) return 8-TICKA.filter(x=>t>=x+0.1).length;
  if(t<32.4) return Math.round(lerp(4,0,E(t,16.8,19.2)));
  if(t<35.6) return 42;
  return Math.round(lerp(41,6,E(t,40.6,45.4)));
}
function nowSub(i,t){
  if(i===5) return TICKA.filter(x=>t>=x+0.1).length+' of 4';
  if(i===9) return '0 of 1';
  if(i===11) return [41.2,41.8,42.4].filter(x=>t>=x).length+' of 3';
  if(i===12) return 'Fri 27 Feb';
  return 'Now';
}

window.draw=function(t){
  // nodes
  STEPS.forEach((s,i)=>{
    const d=DONE[i], n=i? DONE[i-1]:N;
    const g=(n===N?1:E(t,n+0.35,0.85+n))*(1-E(t,d+0.2,d+0.7));
    const green=n===N?1:E(t,n+0.35,n+0.65);
    const chk=E(t,d,d+0.25);
    const isNow=t>=n&&t<d;
    const size=56+28*g, top=6+54*g, h=76+76*g;
    const off=OFF[i%8], cx=W/2+off;
    const r=$('#r'+i); r.style.height=h+'px';
    const nd=$('#n'+i); nd.style.cssText='width:'+size+'px;height:'+size+'px;left:'+(cx-size/2)+'px;top:'+top+'px;transform:scale('+(pop(t,d)*(i>4&&t<4.6?E(t,2.8+i*0.12,3.2+i*0.12):1))+')';
    $('#nl'+i).style.opacity=1-green; $('#ng'+i).style.opacity=green*(1-chk); $('#nc'+i).style.opacity=chk;
    $('#ni'+i).style.transform='scale('+(0.8+0.27*g)+')';
    const ring=$('#g'+i), rs=size+14; ring.style.cssText='width:'+rs+'px;height:'+rs+'px;left:'+(cx-rs/2)+'px;top:'+(top-7)+'px;opacity:'+g;
    const right=off<=0, lb=$('#lb'+i);
    lb.style.cssText='left:'+(right?cx+size/2+12:cx-size/2-12-126)+'px;top:'+top+'px;height:'+size+'px;align-items:'+(right?'flex-start':'flex-end')+';text-align:'+(right?'left':'right');
    lb.firstChild.style.color=green>0.5?'rgb(var(--fg))':'rgb(var(--mf))';
    const ls=$('#ls'+i);
    if(t>=d){ls.style.display='none'} else {ls.style.display='block';ls.textContent=isNow?nowSub(i,t):'Later';ls.style.color=isNow?'rgb(var(--pr))':'rgb(var(--mf))';ls.style.fontWeight=isNow?500:400}
  });
  // parts: fold and banners
  const dc=doneCount(t), cur=Math.min(dc,12);
  PARTS.forEach((p,pi)=>{
    const ids=STEPS.map((s,i)=>s[2]===pi?i:-1).filter(i=>i>=0);
    const pd=ids.filter(i=>t>=DONE[i]).length, all=pd===ids.length;
    const f=E(t,FOLD[pi],FOLD[pi]+0.6);
    const rs=$('#rs'+pi); rs.style.height='auto'; const full=rs.scrollHeight;
    rs.style.height=f>0?(full*(1-f))+'px':'auto'; rs.style.opacity=1-f;
    const bn=$('#bn'+pi), bb=$('#bb'+pi), bf=$('#bf'+pi);
    bn.style.height=lerp(bb.offsetHeight,44,f)+'px';
    bb.style.opacity=1-f; bf.style.opacity=f; bf.style.pointerEvents='none';
    const live=pi===STEPS[cur][2]&&!(dc===13);
    bb.className='bn-big glass '+(live?'now':all?'done':pd===0?'locked':'now');
    $('#bc'+pi).textContent=pd+' of '+ids.length; $('#bc'+pi).style.display=all?'none':'block';
    $('#bt'+pi).style.display=all?'grid':'none';
    $('#bfc'+pi).textContent=ids.length+' of '+ids.length;
  });
  // end card
  const ew=$('#endwrap'), ek=E(t,46.2,47.0); ew.style.height='auto'; const eh=ew.scrollHeight+8; ew.style.height=(eh*ek)+'px'; ew.style.opacity=ek; ew.style.overflow='hidden'; ew.style.paddingTop='8px';
  // bubble: on the current step
  const bi=Math.min(dc,12), bd=DONE[bi], bn=bi?DONE[bi-1]:N;
  const ba=dc>=13?0:(bn===N?E(t,3.6,4.1):E(t,bn+0.8,bn+1.1))*(1-E(t,bd-0.25,bd));
  const node=$('#n'+bi), row=$('#r'+bi), bub=$('#bubble');
  const top2=(el)=>el.offsetTop+(el.parentElement.classList.contains('rows')?el.parentElement.offsetTop:0);
  const bx=top2(row)+parseFloat(node.style.top);
  const ncx=parseFloat(node.style.left)+parseFloat(node.style.width)/2;
  bub.style.left=(ncx-bub.offsetWidth/2)+'px'; bub.style.top=(bx-58+Math.sin(t*3)*3)+'px'; bub.style.opacity=ba;
  bub.style.transform='scale('+(0.85+0.15*ba)+')';
  // scroll: keep the current step above the tab bar, eased between steps
  const seen=$('#win').clientHeight-90;
  const sf=(i)=>{const r=$('#r'+i);return Math.max(0,top2(r)+r.offsetHeight+30-seen)};
  let sc;
  if(dc>=13){const e=$('#endwrap');sc=lerp(sf(12),Math.max(0,top2(e)+e.offsetHeight+20-seen),E(t,46.2,47.2))}
  else{const prev=bi>0?bi-1:0;sc=lerp(sf(prev),sf(bi),bn===N?1:E(t,bn,bn+0.9))}
  $('#col').style.transform='translateY('+(-sc)+'px)';
  // stats
  let date='No',date2='date yet',dim=true;
  if(t>=45.6){date='Out';date2='today';dim=false}
  else if(t>=26.4){date=String(Math.round(lerp(56,0,E(t,40.6,45.4))));date2='days left';dim=false}
  $('#s-date').textContent=date;$('#s-date2').textContent=date2;$('#calico').style.color=dim?'rgb(var(--mf))':'rgb(var(--pr))';
  $('#s-todo').textContent=todo(t); $('#s-steps').textContent=dc+'/13';
  $('#subline').textContent=t>=26.4?'Sunday Light · Fri 27 Feb':'Sunday Light · Tolu Brine';
  // sheets
  let so=0;
  SHEETS.forEach(([s,a,b])=>{const o=E(t,a,a+0.45)*(1-E(t,b,b+0.45));so=Math.max(so,o);const el=$(s);el.style.transform='translateY('+(1-o)*105+'%)';el.style.visibility=o>0.001?'visible':'hidden'});
  $('#scrim').style.opacity=so*0.42;
  const ta=TICKA.filter(x=>t>=x).length;
  [0,1,2,3].forEach(k=>{$('#a'+k).className='cb'+(t>=TICKA[k]?' on':'');$('#a'+k).style.transform='scale('+pop(t,TICKA[k])+')'});
  $('#shA [data-sub]').textContent='Sunday Light · '+ta+' of 4 done';
  $('#shB [data-sub]').textContent='About 9 weeks from now';
  $('#shC [data-sub]').textContent='Single · release day Fri 27 Feb';
  $('#shD [data-sub]').textContent='From your plan · '+(t>=35.6?1:0)+' of 1 done';
  $('#d0').className='cb'+(t>=35.6?' on':'');
  const ci=$('#c-ico'),cl2=$('#c-lab');
  if(t<29.7){ci.innerHTML='';cl2.textContent='Make the plan'}
  else if(t<31.0){ci.innerHTML=I.spin;ci.style.transform='rotate('+(t*400)+'deg)';cl2.textContent='Making your plan'}
  else{ci.innerHTML=I.checkS;ci.style.transform='none';cl2.textContent='42 activities added'}
  ['#b-use','#c-make','#d-done'].forEach(()=>{});
  // fast-forward pill and the invite note
  const ff=$('#ff');let fo=0,ft='';
  if(t<30){fo=E(t,16.6,17.0)*(1-E(t,20.4,20.8));ft='Two weeks later'}else{fo=E(t,40.0,40.4)*(1-E(t,45.8,46.2));ft='Eight weeks later'}
  ff.style.opacity=fo;ff.lastChild.textContent=ft;ff.style.transform='translateX(-50%) translateY('+(1-fo)*-8+'px)';
  const no=E(t,37.6,38.0)*(1-E(t,40.0,40.4)); const nt=$('#note');nt.style.opacity=no;nt.style.transform='translateX(-50%) translateY('+(1-no)*-40+'px)';
  // finger
  const dot=$('#dot'),rip=$('#ripple');
  let vis=0;DOTWIN.forEach(([a,b])=>{vis=Math.max(vis,E(t,a,a+0.3)*(1-E(t,b,b+0.3)))});
  const sr=$('#scr').getBoundingClientRect(),S=sr.width/355;
  const pos=(sel)=>{const r=$(sel).getBoundingClientRect();return[(r.left+r.width/2-sr.left)/S,(r.top+r.height/2-sr.top)/S]};
  let k=MOVES.findIndex(m=>m[0]>t);
  let p;
  if(k===-1)p=pos(MOVES[MOVES.length-1][1]);
  else{
    const tgt=pos(MOVES[k][1]);
    const winStart=DOTWIN.find(([a,b])=>MOVES[k][0]>=a&&MOVES[k][0]<=b+1)||[0];
    const prevInWin=k>0&&MOVES[k-1][0]>=winStart[0];
    const from=prevInWin?pos(MOVES[k-1][1]):[tgt[0]+50,tgt[1]+150];
    p=[lerp(from[0],tgt[0],E(t,MOVES[k][0]-0.75,MOVES[k][0])),lerp(from[1],tgt[1],E(t,MOVES[k][0]-0.75,MOVES[k][0]))];
  }
  dot.style.left=p[0]+'px';dot.style.top=p[1]+'px';
  let pr=0,rp=0;PRESS.forEach(x=>{if(t>=x-0.08&&t<x+0.18)pr=1-Math.abs(t-x-0.05)/0.13;if(t>=x&&t<x+0.5)rp=(t-x)/0.5});
  dot.style.opacity=vis;dot.style.transform='scale('+(1-0.2*cl(pr))+')';
  rip.style.left=p[0]+'px';rip.style.top=p[1]+'px';rip.style.opacity=rp?vis*(1-rp):0;rip.style.transform='scale('+(1+rp*1.6)+')';
  // captions
  let ck=-1;CAPS.forEach((c,k2)=>{if(t>=c[0])ck=k2});
  CAPS.forEach((c,k2)=>{const el=$('#c'+k2);const a=c[0],b=k2+1<CAPS.length?CAPS[k2+1][0]:1e9;const o=E(t,a,a+0.4)*(1-E(t,b-0.2,b+0.2));el.style.opacity=o;el.style.transform='translateY('+((1-E(t,a,a+0.5))*14)+'px)'});
  $('#prog').firstChild.style.width=(dc/13*100)+'%';
  $('#intro').style.opacity=1-E(t,2.6,3.2);
  $('#outro').style.opacity=E(t,52.0,52.6);
};
window.draw(0);
</script></body></html>`;
fs.writeFileSync(OUT, html);
console.log('wrote', OUT);
