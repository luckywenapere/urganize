'use client'

import { useEffect } from 'react'
import { ArrowRight, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Circle, Globe, ListChecks, MessageSquareText, Mic, Plus, Radio, Search } from 'lucide-react'
import { Collapse, Count, Spinner, Stage, Window, type Act, type Layout } from '@urganize/stageshow'
import './hero-loop.css'

// Urganize homepage hero loop (#952, item 1 of #951; founder approved the
// mock). Fictional artists. Redrawn 2026-12-24 (#1762) to the app as it is
// now: white glass cards over the day picture, black accents, the Home, Ask
// Chappi and Crew tabs. One story: ask for a plan in the chat box, the plan
// appears, the tasks land on the team, then back to where the new drop shows
// (Delegated on a computer, the Artists tab on a phone), and a soft fade
// resets the loop.
//
// Loaded only by HeroLoop.tsx, client side, after the poster still has
// painted. The scene is the app's light look in both site themes, like the
// real captures on the other pages.

type View = 'home' | 'plan'
type S = {
  view: View
  ask: string
  focus: boolean
  making: boolean
  shown: number // task rows revealed
  owners: number // task rows with an owner
  added: boolean
  dim: boolean
}

const initial: S = { view: 'home', ask: '', focus: false, making: false, shown: 0, owners: 0, added: false, dim: false }

type Person = { name: string; first: string }
const DAMI: Person = { name: 'Dami Okafor', first: 'Dami' }
const KANMI: Person = { name: 'Kanmi Gold', first: 'Kanmi' }
const TOBI: Person = { name: 'Tobi Ade', first: 'Tobi' }
const ADA: Person = { name: 'Ada Nwosu', first: 'Ada' }
const FEMI: Person = { name: 'Femi Bello', first: 'Femi' }

const TASKS: { title: string; due: string; who: Person }[] = [
  { title: 'Choose distributor', due: 'Due in 3 days', who: DAMI },
  { title: 'Lock the master file', due: 'Due in 4 days', who: KANMI },
  { title: 'Brief designer on cover art', due: 'Due in 5 days', who: TOBI },
  { title: 'Write song metadata', due: 'Due in 6 days', who: DAMI },
  { title: 'Begin playlist outreach', due: 'Due in 10 days', who: ADA },
  { title: 'Shoot teaser clips', due: 'Due in 12 days', who: FEMI },
]

type Drop = { artist: string; title: string; art: string; day: string }
const NEXT: Drop = { artist: 'Yaba Kid', title: 'Love Letters from Yaba', art: '#2b2a6b', day: 'Fri 15 Jan' }
const NEW: Drop = { artist: 'Kanmi Gold', title: 'Harmattan Gold', art: '#14643a', day: 'Fri 26 Feb' }
const ARTISTS: Drop[] = [
  { artist: 'Hadiza Moon', title: 'Rainy Season in Kano', art: '#5b1d7a', day: 'Fri 12 Feb' },
  { artist: 'Temi Ivory', title: 'Ife Mi', art: '#1d5b6b', day: 'Fri 5 Mar' },
  { artist: 'Lagoon Theory', title: 'Lagoon Lights', art: '#7a3e1d', day: 'Fri 19 Mar' },
]

type HomeTask = { title: string; under: string; due: string; who?: Person }
const MINE: HomeTask[] = [
  { title: 'Approve the final master', under: 'Love Letters from Yaba · Yaba Kid', due: 'Today' },
  { title: 'Send the press photos', under: 'Love Letters from Yaba · Yaba Kid', due: 'Tomorrow' },
  { title: 'Pick the lead track', under: 'Rainy Season in Kano · Hadiza Moon', due: 'Tue 12 Jan' },
]
const GIVEN: HomeTask[] = [
  { title: 'Upload to distributor', under: 'Ada Nwosu · Love Letters from Yaba', due: 'Today', who: ADA },
  { title: 'Cut the visualizer', under: 'Femi Bello · Ife Mi', due: 'Thu 14 Jan', who: FEMI },
]
const LANDED: HomeTask[] = [
  { title: 'Lock the master file', under: 'Kanmi Gold · Harmattan Gold', due: 'Tue 12 Jan', who: KANMI },
  { title: 'Brief designer on cover art', under: 'Tobi Ade · Harmattan Gold', due: 'Wed 13 Jan', who: TOBI },
]

const ASK = 'Plan Harmattan Gold for Kanmi Gold, out 26 Feb'

const REST = { wide: { x: 560, y: 330 }, compact: { x: 250, y: 300 } }

async function script(a: Act<S>) {
  const compact = a.layout === 'compact'
  await a.wait(700)

  // 1. Ask Chappi
  a.mark('ask')
  await a.move({ at: 'ask', x: 0.35, y: 0.4 })
  await a.wait(150)
  await a.click()
  await a.set({ focus: true })
  await a.type('ask', ASK, { interval: 45 })
  await a.wait(350)

  // 2. Send: the plan is made
  a.mark('send')
  await a.move({ at: 'send', x: 0.5, y: 0.5 })
  await a.wait(150)
  await a.click()
  await a.set({ making: true, focus: false })
  await a.wait(1000)
  await a.set({ view: 'plan', making: false, ask: '' })
  a.move({ at: 'rest', x: compact ? 0.9 : 0.7, y: 0.4 })
  await a.wait(350)

  // 3. The plan appears, row by row
  a.mark('plan')
  for (let i = 1; i <= TASKS.length; i++) {
    await a.set({ shown: i })
    await a.wait(110)
  }
  await a.wait(500)

  // 4. Tasks land on the team
  a.mark('owners')
  for (let i = 1; i <= TASKS.length; i++) {
    await a.set({ owners: i })
    await a.wait(260)
  }
  await a.wait(2200)

  // 5. Back: the new drop is there
  a.mark('back')
  await a.move({ at: 'crumb', x: 0.5, y: 0.55 })
  await a.wait(150)
  await a.click()
  await a.set({ view: 'home' })
  await a.wait(350)
  await a.set({ added: true })
  await a.move(compact ? REST.compact : REST.wide)
  await a.wait(2200)

  // Reset with a soft fade
  await a.set({ dim: true })
  await a.wait(450)
  await a.snap({ ...initial, dim: true })
  await a.set({ dim: false })
  await a.wait(400)
}

function Cover({ drop, size = 40 }: { drop: Drop; size?: number }) {
  return (
    <span className="ug-cover" style={{ background: drop.art, width: size, height: size }}>
      <span className="ug-cover__moon" />
      {size >= 40 && <span className="ug-cover__t">{drop.title}</span>}
    </span>
  )
}

/** The app's face for a person with no photo: a quiet disc and two letters. */
function Face({ name, size = 28 }: { name: string; size?: number }) {
  const letters = name.split(' ').map((w) => w[0]).join('')
  return <span className="ug-face" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>{letters}</span>
}

function Bar({ done, total }: { done: number; total: number }) {
  return (
    <span className="ug-bar"><span className="ug-bar__fill" style={{ width: `${(done / total) * 100}%` }} /></span>
  )
}

function Typed({ s, placeholder }: { s: S; placeholder: string }) {
  return s.ask ? (
    <span className="ug-ask__text">{s.ask}{s.focus && <span className="ug-caret" />}</span>
  ) : (
    <span className="ug-ask__ph">{placeholder}</span>
  )
}

function Send({ s }: { s: S }) {
  return (
    <span className="ug-send" data-target="send" data-cursor="pointer" data-go={s.ask ? true : undefined}>
      {s.making ? <Spinner size={14} /> : <ArrowUp size={16} strokeWidth={2} />}
    </span>
  )
}

function TaskRow({ t }: { t: HomeTask }) {
  return (
    <div className="ug-row">
      {t.who ? <Face name={t.who.name} /> : <Circle size={21} strokeWidth={1.2} className="ug-ring" />}
      <span className="ug-stack ug-row__main">
        <span className="ug-strong">{t.title}</span>
        <span className="ug-small">{t.under}</span>
      </span>
      <span className="ug-small">{t.due}</span>
    </div>
  )
}

function CardHead({ n, title, sub }: { n: number; title: string; sub: string }) {
  return (
    <div className="ug-card__head">
      <Count value={n} duration={600} className="ug-card__n" />
      <span className="ug-stack ug-row__main">
        <span className="ug-card__t">{title}</span>
        <span className="ug-small">{sub}</span>
      </span>
      <span className="ug-more">See all<ArrowRight size={12} strokeWidth={2} /></span>
    </div>
  )
}

function HomeWide({ s }: { s: S }) {
  return (
    <div className="ug-view" data-show={s.view === 'home' || undefined}>
      <div className="ug-top">
        <div>
          <p className="ug-hello">Friday morning</p>
          <p className="ug-greet">Good morning, Dami.<br /><span>What is on your mind?</span></p>
          <div className="ug-ask ug-glass" data-focus={s.focus || undefined}>
            <span className="ug-ask__field" data-target="ask" data-cursor="ibeam">
              <Typed s={s} placeholder="What is slipping? Who is waiting on you? What comes next? Just ask." />
            </span>
            <span className="ug-ask__tools">
              <span className="ug-ask__plus"><Plus size={13} strokeWidth={2} /></span>
              <span className="ug-ask__about">About: Everything<ChevronDown size={12} strokeWidth={1.8} /></span>
              <span className="ss-window__spacer" />
              <Send s={s} />
            </span>
          </div>
        </div>
        <div className="ug-next ug-glass">
          <p className="ug-hello">Next drop</p>
          <span className="ug-next__row">
            <Cover drop={NEXT} size={46} />
            <span className="ug-stack">
              <span className="ug-strong ug-wrap">{NEXT.title}</span>
              <span className="ug-small">{NEXT.artist} · Single</span>
            </span>
          </span>
          <span className="ug-next__count"><b>7</b><span>days to go<br />{NEXT.day}</span></span>
          <Bar done={14} total={17} />
          <span className="ug-small">14 of 17 done</span>
        </div>
      </div>
      <div className="ug-two">
        <div className="ug-card ug-glass">
          <CardHead n={s.added ? 8 : 6} title="My tasks" sub={`open across ${s.added ? 4 : 3} drops`} />
          {MINE.map((t) => <TaskRow key={t.title} t={t} />)}
        </div>
        <div className="ug-card ug-glass">
          <CardHead n={s.added ? 6 : 2} title="Delegated" sub={`with ${s.added ? 4 : 2} people`} />
          <TaskRow t={GIVEN[0]} />
          <Collapse open={s.added} reveal="drop">
            <div className="ug-fresh">{LANDED.map((t) => <TaskRow key={t.title} t={t} />)}</div>
          </Collapse>
          <TaskRow t={GIVEN[1]} />
        </div>
      </div>
    </div>
  )
}

function ArtistRow({ d, blank }: { d: Drop; blank?: boolean }) {
  return (
    <div className="ug-arow">
      <Face name={d.artist} size={38} />
      <span className="ug-stack ug-row__main">
        <span className="ug-strong">{d.artist}</span>
        <span className="ug-swap" data-on={!blank || undefined}>
          <span className="ug-small ug-swap__off">No drop yet</span>
          <span className="ug-small ug-swap__on">{d.title} · {d.day}</span>
        </span>
      </span>
      <span className="ug-arow__art" data-on={!blank || undefined}><Cover drop={d} size={38} /></span>
      <ChevronRight size={16} strokeWidth={1.6} className="ug-icon" />
    </div>
  )
}

function HomePhone({ s }: { s: S }) {
  return (
    <div className="ug-view" data-show={s.view === 'home' || undefined}>
      <div className="ug-pnext ug-glass">
        <p className="ug-hello">Next drop</p>
        <span className="ug-next__row">
          <Cover drop={NEXT} size={48} />
          <span className="ug-stack ug-row__main">
            <span className="ug-strong ug-wrap">{NEXT.title}</span>
            <span className="ug-small">{NEXT.artist} · Single</span>
          </span>
          <span className="ug-pnext__days"><b>7</b><span>days</span></span>
        </span>
        <Bar done={14} total={17} />
        <span className="ug-pnext__foot">
          <span className="ug-small">14 of 17 done</span>
          <span className="ug-more">Open drop<ArrowRight size={13} strokeWidth={2} /></span>
        </span>
      </div>
      <div className="ug-sec"><span>Artists</span><span>5</span></div>
      <div className="ug-pfresh" data-on={s.added || undefined}><ArtistRow d={NEW} blank={!s.added} /></div>
      {ARTISTS.map((d) => <ArtistRow key={d.title} d={d} />)}
    </div>
  )
}

function Owner({ who, on }: { who: Person; on: boolean }) {
  return (
    <span className="ug-owner" data-on={on || undefined}>
      <span className="ug-owner__none"><span className="ug-owner__ring" /></span>
      <span className="ug-owner__who">
        <Face name={who.name} size={24} />
        <span>{who.first}</span>
      </span>
    </span>
  )
}

function PlanView({ s, compact }: { s: S; compact: boolean }) {
  return (
    <div className="ug-view" data-show={s.view === 'plan' || undefined}>
      {compact ? (
        <div className="ug-pbar">
          <span className="ug-back" data-target="crumb" data-cursor="pointer"><ChevronLeft size={19} strokeWidth={1.8} /></span>
          <span className="ug-pbar__t">Harmattan Gold</span>
          <span className="ug-small">0/18</span>
        </div>
      ) : (
        <>
          <div className="ug-head">
            <span className="ug-crumbs">
              <span className="ug-crumb" data-target="crumb" data-cursor="pointer">Home</span>
              <ChevronRight size={14} strokeWidth={1.8} className="ug-icon" />
              <span className="ug-h">Harmattan Gold</span>
              <span className="ug-crumbs__who">Kanmi Gold</span>
              <span className="ug-draft"><span />Draft</span>
            </span>
            <span className="ug-head__right">
              <span className="ug-small">0 of 18 done</span>
              <span className="ug-pill"><MessageSquareText size={13} strokeWidth={1.8} />Team chat</span>
              <span className="ug-pill ug-pill--ink"><Plus size={13} strokeWidth={2.2} />New activity</span>
            </span>
          </div>
          <div className="ug-ptabs">
            <span data-active><ListChecks size={14} strokeWidth={1.8} />Plan</span>
            <span><Globe size={14} strokeWidth={1.8} />Distribute</span>
            <span><Radio size={14} strokeWidth={1.8} />Pitch</span>
          </div>
        </>
      )}
      <div className="ug-plan ug-glass">
        <div className="ug-plan__head">
          <span className="ug-strong">Pre-release</span>
          <span className="ug-now">NOW</span>
          {!compact && <span className="ug-small">8 Jan – 19 Feb</span>}
          <span className="ug-plan__bar"><Bar done={0} total={13} /></span>
          <span className="ug-small">0/13 done</span>
          <ChevronDown size={15} strokeWidth={1.8} />
        </div>
        {TASKS.map((t, i) => (
          <Collapse key={t.title} open={s.shown > i} reveal="drop">
            <div className="ug-task" data-landed={s.owners === i + 1 || undefined}>
              <Circle size={19} strokeWidth={1.3} className="ug-ring" />
              <span className="ug-strong">{t.title}</span>
              <Owner who={t.who} on={s.owners > i} />
              {!compact && <span className="ug-small ug-task__due">{t.due}</span>}
            </div>
          </Collapse>
        ))}
      </div>
    </div>
  )
}

function Scene({ s, layout }: { s: S; layout: Layout }) {
  const compact = layout === 'compact'
  const body = (
    <div className="ug-app" data-dim={s.dim || undefined}>
      <div className="ug-main" data-target="rest">
        {compact ? <HomePhone s={s} /> : <HomeWide s={s} />}
        <PlanView s={s} compact={compact} />
      </div>
    </div>
  )
  if (compact) {
    return (
      <div className="ug-phoneish ug-wall">
        <div className="ug-ptop">
          <span className="ug-ptop__tabs"><span>Home</span><span data-active>Artists</span><span>Team</span></span>
          <span className="ug-me">DO</span>
        </div>
        {body}
        <div className="ug-pask" data-focus={s.focus || undefined}>
          <Plus size={15} strokeWidth={2} className="ug-icon" />
          <span className="ug-pask__field" data-target="ask" data-cursor="ibeam"><Typed s={s} placeholder="Ask your assistant" /></span>
          <Mic size={15} strokeWidth={1.8} className="ug-icon" />
          <Send s={s} />
        </div>
      </div>
    )
  }
  return (
    <Window url="urganize.co" urlShape="pill" className="ug-window" body={{ className: 'ug-body ug-wall', 'data-crop': true }}>
      <div className="ug-topbar">
        <span className="ug-word"><span className="ug-logo" /><span className="ug-beta">BETA</span></span>
        <span className="ug-tabs"><span data-active>Home</span><span>Ask Chappi</span><span>Crew</span></span>
        <span className="ug-tools">
          <span className="ug-round"><Search size={14} strokeWidth={1.9} /></span>
          <span className="ug-me">DO</span>
        </span>
      </div>
      {body}
    </Window>
  )
}

// The still is the loop's last frame: Home, with the new drop's tasks on the
// team (the Artists tab, with the new drop, on a phone).
export const POSTER: S = { ...initial, view: 'home', added: true }

const COMPACT = { below: Infinity, width: 358, height: 540 }

type Props = {
  /** The phone design. HeroLoop decides it with the same media query as the
   *  poster's <picture>, so the still and the loop always match. */
  compact: boolean
  /** Called once the stage has measured and painted its first frame. */
  onReady?: () => void
}

export default function HeroLoopDemo({ compact, onReady }: Props) {
  // Two frames: one for the stage to measure its box, one to paint at scale.
  useEffect(() => {
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => onReady?.())
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [onReady])

  return (
    <Stage
      width={1000}
      height={560}
      compact={compact ? COMPACT : undefined}
      theme="light"
      fill
      fidelity="realistic"
      initial={initial}
      poster={POSTER}
      script={script}
      cursor={{ at: REST, style: compact ? 'touch' : 'real', idle: false }}
      className="ug-stage"
    >
      {(s, _rect, layout) => <Scene s={s} layout={layout} />}
    </Stage>
  )
}
