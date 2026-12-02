import type { Metadata } from "next";
import Link from "next/link";
import {
  ChartNoAxesColumn,
  Disc3,
  Search,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import {
  PERSONA_HEADLINE_CLASS,
  PersonaValueBlocks,
} from "../components/landing/PersonaValueBlocks";
import { ArtistPlanCards } from "../components/landing/ArtistPlanCards";
import { ArtistRolloutShot } from "../components/landing/ArtistRolloutShot";
import { ScrollReveal } from "../components/landing/ScrollReveal";
import { SectionShell } from "../components/landing/SectionShell";
import { TrialButton } from "../components/landing/TrialButton";
import { MarketingFooter } from "../components/marketing/MarketingFooter";
import { MarketingHeader } from "../components/marketing/MarketingHeader";
import { PageDawn } from "../components/marketing/PageDawn";
import { buildPageMetadata } from "@/lib/seo";
import { TESTIMONIALS } from "@/content/testimonials";
import { PRIMARY_CTA } from "@/lib/app-urls";
import { ANNUAL_MONTHS_BILLED } from "@urganize/pricing";

export const metadata: Metadata = buildPageMetadata({
  title: "Urganize for independent artists",
  description:
    "For independent artists who run their music career like a business. Add your next release, get a plan with every step and date, then pitch it and get it to the stores.",
  path: "/for-artists",
});

// /for-artists (#1488, mock approved by the founder 2026-12-02,
// docs/mocks/for-artists). The artist's page beside /for-managers and
// /for-executives, and the target of the footer's "Independent artists" link
// (#1482). Same shape and honesty rule as /for-managers: every claim is true
// of the product today. Left out on purpose: shows and song upload (removed
// 2026-10-17), file storage beyond cover art, and the standalone press kit.
// The press kit named in "Pitching" is the release's pitch kit link, which is
// live. Plan names, prices and lines come from @urganize/pricing
// (ArtistPlanCards), never typed here.
const valueBlocks = [
  {
    kicker: "The plan",
    title: "Your release, planned week by week.",
    body: "Urganize asks about your goals and makes a plan that fits: up to 64 tasks for a single, 90 for an EP and 113 for an album.",
    points: [
      "A plan shaped to your goals, or your own",
      "Every task dated back from your release day",
      // Never "reorder": there is no UI for it (see /for-managers).
      "Edit or delete anything. It is your plan",
    ],
  },
] as const;

const moreBlocks = [
  {
    icon: Users,
    kicker: "Help",
    title: "Bring in the people who help you.",
    body: "Add a manager, a friend or a designer. Every task has an owner and a due date, so each person knows their part.",
  },
  {
    icon: Send,
    kicker: "Pitching",
    title: "Pitch your song from the release.",
    body: "Send it to playlist curators with your press kit link attached, and write your Spotify editorial pitch in the same place.",
  },
  {
    icon: Disc3,
    kicker: "Stores",
    title: "Get it to the stores.",
    body: "Urganize checks your cover art and song details first, then hands you to our distribution partner to send it out.",
  },
  {
    icon: Sparkles,
    kicker: "Assistant",
    title: "Type it and it is done.",
    body: "Tell the AI inside Urganize to add a task or mark one done.",
  },
  {
    icon: ChartNoAxesColumn,
    kicker: "Feedback",
    title: "See what worked.",
    body: "After every task, Urganize asks how it went, so you know what to keep for the next release.",
  },
  {
    icon: Search,
    kicker: "Directory",
    title: "Find people to work with.",
    body: "Search the Urganize directory for producers, designers and other music people.",
  },
] as const;

const LINK_CLASS =
  "text-[var(--marketing-text)] underline underline-offset-4 hover:text-[var(--marketing-accent)]";

export default function ForArtistsPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--marketing-bg)] text-[var(--marketing-text)] selection:bg-[var(--marketing-selection)] selection:text-[var(--marketing-text)]">
      <MarketingHeader />

      <main className="isolate overflow-x-clip">
        {/* HERO */}
        <SectionShell
          className="pb-14 pt-16 sm:pt-20"
          containerClassName="max-w-[64rem] px-6 sm:px-8 lg:px-10"
        >
          <PageDawn className="mx-auto max-w-[46rem] text-center">
            <p className="mono-label text-[var(--marketing-text-subtle)]">
              For independent artists
            </p>
            <h1 className="mt-8 text-balance text-[2.25rem] leading-[1.06] text-[var(--marketing-text)] sm:text-[3.6rem]">
              You make the music.{" "}
              <span className="text-[var(--marketing-accent)]">
                Urganize keeps the plan.
              </span>
            </h1>
            <p className="mx-auto mt-8 max-w-[36rem] text-balance text-lg leading-8 text-[var(--marketing-text-muted)]">
              Add your next release and get a plan with every step and date, in
              order. You always know what to do this week, and who is doing it.
            </p>
            <div className="mt-8 flex w-full flex-col items-center gap-4">
              <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
                <TrialButton location="for_artists_hero" size="lg" className="w-full sm:w-auto" />
                <Link
                  href="/pricing"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[color:var(--marketing-border-strong)] px-7 py-4 text-base font-medium tracking-[-0.02em] text-[var(--marketing-text)] transition-colors hover:bg-[var(--marketing-surface-muted)] sm:w-auto"
                >
                  See pricing
                </Link>
              </div>
              <p className="text-sm leading-6 text-[var(--marketing-text-muted)]">
                {PRIMARY_CTA.note}
              </p>
            </div>
          </PageDawn>
        </SectionShell>

        {/* THE PICTURE: one artist's rollout, drawn in the site's tokens. */}
        <SectionShell
          className="pb-8 pt-0 sm:pb-12 sm:pt-0 lg:pb-14 lg:pt-0"
          containerClassName="max-w-[64rem] px-6 sm:px-8 lg:px-10"
        >
          <ArtistRolloutShot />
        </SectionShell>

        {/* THE PLAN */}
        <PersonaValueBlocks blocks={valueBlocks} />

        {/* EVERYTHING ELSE: six short cards, three across on desktop. */}
        <ScrollReveal>
          <SectionShell
            className="py-[48px] lg:py-[64px]"
            containerClassName="max-w-[74rem] px-6 sm:px-8 lg:px-10"
          >
            <div className="mx-auto max-w-[64rem] border-t border-[color:var(--marketing-border)] pt-14">
              <p className="mono-label text-[var(--marketing-accent)]">Everything else</p>
              <h2 className={`mt-5 max-w-[40rem] ${PERSONA_HEADLINE_CLASS}`}>
                From the plan to the stores, in one place.
              </h2>
              <div className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {moreBlocks.map(({ icon: Icon, kicker, title, body }) => (
                  <div
                    key={kicker}
                    className="rounded-xl border border-[color:var(--marketing-border)] bg-[var(--marketing-surface)] p-6"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center rounded-lg bg-[var(--marketing-surface-muted)] text-[var(--marketing-text)]">
                        <Icon aria-hidden className="size-4" />
                      </span>
                      <p className="mono-label text-[var(--marketing-text-subtle)]">{kicker}</p>
                    </div>
                    <h3 className="mt-4 text-[1.05rem] font-medium tracking-[-0.02em] text-[var(--marketing-text)]">
                      {title}
                    </h3>
                    <p className="mt-2 text-[0.95rem] leading-7 text-[var(--marketing-text-muted)]">
                      {body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SectionShell>
        </ScrollReveal>

        {/* PLANS FOR ONE ARTIST */}
        <ScrollReveal>
          <SectionShell
            className="py-[48px] lg:py-[64px]"
            containerClassName="max-w-[74rem] px-6 sm:px-8 lg:px-10"
          >
            <div className="mx-auto max-w-[64rem] border-t border-[color:var(--marketing-border)] pt-14">
              <p className="mono-label text-[var(--marketing-accent)]">Plans for one artist</p>
              <h2 className={`mt-5 ${PERSONA_HEADLINE_CLASS}`}>Priced for one artist.</h2>
              <ArtistPlanCards />
              <p className="mt-6 text-[0.9rem] text-[var(--marketing-text-muted)]">
                Yearly plans: pay for {ANNUAL_MONTHS_BILLED} months, get 12.{" "}
                <Link href="/pricing" className={LINK_CLASS}>
                  Compare every plan
                </Link>
              </p>
            </div>
          </SectionShell>
        </ScrollReveal>

        {/* TESTIMONIAL: Antoine's approved quote, verbatim from
            content/testimonials.ts. Shown as "independent artist" here
            (founder yes, 2026-12-02, on the mock). Never edit the quote. */}
        <ScrollReveal>
          <SectionShell
            className="py-[48px] lg:py-[64px]"
            containerClassName="max-w-[56rem] px-6 sm:px-8 lg:px-10"
          >
            <div className="border-t border-[color:var(--marketing-border)] pt-14 text-center">
              <blockquote className="text-balance text-[1.3rem] font-medium leading-[1.5] tracking-[-0.02em] text-[var(--marketing-text)] sm:text-[1.6rem]">
                &ldquo;{TESTIMONIALS.antoine.quote}&rdquo;
              </blockquote>
              <p className="mono-label mt-6 text-[var(--marketing-text-subtle)]">
                {TESTIMONIALS.antoine.name}, independent artist
              </p>
            </div>
          </SectionShell>
        </ScrollReveal>

        {/* FINAL CTA */}
        <ScrollReveal>
          <SectionShell
            className="pb-10 pt-6"
            containerClassName="max-w-[64rem] px-6 sm:px-8 lg:px-10"
          >
            <div className="rounded-2xl border border-[color:var(--marketing-border)] bg-[var(--marketing-surface)] px-6 py-10 text-center sm:px-12 sm:py-12">
              <h2 className={PERSONA_HEADLINE_CLASS}>Put your next release on a plan.</h2>
              <p className="mx-auto mt-4 max-w-[30rem] text-balance text-base leading-7 text-[var(--marketing-text-muted)]">
                Create your account and pick the plan that fits.
              </p>
              <div className="mt-8 flex w-full flex-col items-center gap-4">
                <TrialButton location="for_artists_cta" size="lg" className="w-full sm:w-auto" />
                <p className="text-sm leading-6 text-[var(--marketing-text-muted)]">
                  {PRIMARY_CTA.note}
                </p>
              </div>
            </div>
          </SectionShell>
        </ScrollReveal>

        {/* CROSS-LINK */}
        <SectionShell
          className="pb-20 pt-0"
          containerClassName="max-w-[56rem] px-6 sm:px-8 lg:px-10"
        >
          <p className="text-center text-sm text-[var(--marketing-text-subtle)]">
            Managing other artists?{" "}
            <Link href="/for-managers" className={LINK_CLASS}>
              See Urganize for managers
            </Link>
            .
          </p>
        </SectionShell>
      </main>

      {/* The page ends with its own sign-up section, so no footer card. */}
      <MarketingFooter closingCard={false} />
    </div>
  );
}
