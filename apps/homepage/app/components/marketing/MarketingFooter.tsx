import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { BRAND_LINE, SHORT_LINE } from "@/lib/positioning";
import { PRIMARY_CTA } from "@/lib/app-urls";
import { SOCIAL_LINKS } from "@/lib/socials";
import { BackToTopButton } from "./BackToTopButton";
import { FooterWallpaperSwitch } from "./FooterWallpaperSwitch";
import { CookieSettingsLink } from "../consent/CookieSettingsLink";

// Flag-gated (matches app/roadmap/page.tsx's own 404-when-off guard): the
// footer link only appears once NEXT_PUBLIC_FEATURE_ROADMAP is on, so
// flipping that one env var in Vercel is the entire "go live" action.
const ROADMAP_ENABLED = process.env.NEXT_PUBLIC_FEATURE_ROADMAP === "true";

const CONTACT_EMAIL = "contact@urganize.app";

// The footer redesign (#1482, mock v2 approved by the founder 2026-12-02,
// docs/mocks/marketing-footer on branch claude/epic-gauss-5vk3ed). Product
// pages come back to the footer (decided 2 Dec; this reverses URG-161 for the
// footer only, the header's Product menu keeps them too), and "Who it's for"
// links the three audience pages. Contact moved out of Legal and is written
// out under the brand line. Community stays in the header menu.
const footerColumns = [
  {
    heading: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/why-urganize", label: "Why Urganize" },
      { href: "/changelog", label: "Updates" },
    ],
  },
  {
    heading: "Who it’s for",
    links: [
      { href: "/for-managers", label: "Artist managers" },
      { href: "/for-executives", label: "Record labels" },
      { href: "/for-artists", label: "Independent artists" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "Team" },
      { href: "/guides", label: "Guides" },
      ...(ROADMAP_ENABLED ? [{ href: "/roadmap", label: "Roadmap" }] : []),
      { href: "/brand", label: "Brand" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
      { href: "/subprocessors", label: "Subprocessors" },
    ],
  },
] as const;

const EYEBROW = "font-mono text-[0.68rem] uppercase tracking-[0.16em] text-[var(--marketing-text-subtle)]";

// One footer for every marketing page: a closing card with the one ask, then
// the brand, the link columns, and the last line.
export function MarketingFooter({ closingCta = true }: { closingCta?: boolean }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="pt-10 sm:pt-16">
      <div className="mx-auto max-w-[84rem] px-5 sm:px-8 lg:px-10">
        {/* CLOSING CARD: says what Urganize is and gives the one button, so
            nobody reaches the bottom with nowhere to go. Pages that already
            end with their own sign-up block pass closingCta={false}, so no
            page shows the same ask twice in a row (founder call, 3 Dec). */}
        {closingCta ? (
          <div className="relative overflow-hidden rounded-2xl border border-[color:var(--marketing-border)] bg-[var(--marketing-surface)] p-6 sm:p-10">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[var(--marketing-accent)] opacity-10 blur-3xl"
            />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <div>
                <p className={EYEBROW}>Your next release</p>
                <h2 className="mt-3 text-balance text-[1.65rem] font-semibold leading-[1.1] tracking-[-0.03em] text-[var(--marketing-text)] sm:text-[2.1rem]">
                  {SHORT_LINE}
                </h2>
                <p className="mt-3 max-w-[38ch] text-[0.95rem] leading-relaxed text-[var(--marketing-text-muted)]">
                  Add a release, get the plan, and your team knows what to do and when.
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-3 lg:items-end">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <a
                    href={PRIMARY_CTA.href}
                    data-track="start_trial_click"
                    data-location="footer"
                    className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--marketing-primary)] px-5 text-sm font-medium text-[var(--marketing-primary-text)] shadow transition-colors hover:bg-[var(--marketing-primary-hover)]"
                  >
                    {PRIMARY_CTA.label}
                    <ArrowRight aria-hidden className="size-4" />
                  </a>
                  <Link
                    href="/pricing"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full border border-[color:var(--marketing-border-strong)] px-5 text-sm font-medium text-[var(--marketing-text)] transition-colors hover:bg-[var(--marketing-surface-muted)]"
                  >
                    See pricing
                  </Link>
                </div>
                <p className="font-mono text-[0.68rem] tracking-[0.08em] text-[var(--marketing-text-subtle)] lg:text-right">
                  {PRIMARY_CTA.hint}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div aria-hidden className="h-px w-full bg-[var(--marketing-border)]" />
        )}

        {/* BRAND + LINKS */}
        <div className="mt-12 grid gap-10 sm:mt-16 lg:grid-cols-[1.3fr_2.7fr] lg:gap-16">
          <div>
            <Link href="/" className="inline-flex h-8 items-center" aria-label="Urganize home">
              <Image
                src="/images/urganize-logo.svg"
                alt="Urganize"
                width={7726}
                height={1766}
                className="marketing-wordmark h-[18px] w-auto"
              />
            </Link>
            <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-[var(--marketing-text-muted)]">
              {BRAND_LINE.replace(/^Urganize:\s*/, "")}.
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[var(--marketing-text)] underline-offset-4 hover:underline"
            >
              <Mail aria-hidden className="size-4 text-[var(--marketing-text-subtle)]" />
              {CONTACT_EMAIL}
            </a>
            <div className="mt-6 flex flex-wrap gap-2">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="grid size-11 place-items-center rounded-full border border-[color:var(--marketing-border)] text-[var(--marketing-text-muted)] transition-colors hover:border-[color:var(--marketing-border-strong)] hover:bg-[var(--marketing-surface-muted)] hover:text-[var(--marketing-text)] md:size-9"
                >
                  <Icon className="size-[15px]" aria-hidden />
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-9 md:grid-cols-4 md:gap-8">
            {footerColumns.map(({ heading, links }) => (
              <div key={heading}>
                <p className={EYEBROW}>{heading}</p>
                <ul className="mt-4 space-y-3 text-sm tracking-[-0.01em]">
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="text-[var(--marketing-text-muted)] transition-colors hover:text-[var(--marketing-text)]"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                  {heading === "Legal" ? (
                    <li>
                      <CookieSettingsLink />
                    </li>
                  ) : null}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* LAST LINE */}
        <div className="mt-12 border-t border-[color:var(--marketing-border)] sm:mt-16">
          <div className="flex flex-col items-start gap-4 py-6 md:flex-row md:items-center md:justify-between">
            <p className="font-mono text-[0.68rem] tracking-[0.12em] text-[var(--marketing-text-subtle)]">
              &copy; {currentYear} Urganize Technologies Limited
            </p>
            <div className="flex items-center gap-2">
              <FooterWallpaperSwitch />
              <BackToTopButton />
            </div>
          </div>
        </div>

        {/* A large faint wordmark ends the page, like a signature. */}
        <div aria-hidden className="overflow-hidden">
          <Image
            src="/images/urganize-logo.svg"
            alt=""
            width={7726}
            height={1766}
            className="marketing-wordmark -mb-[6%] block h-auto w-full opacity-[0.06] md:-mb-[5%]"
          />
        </div>
      </div>
    </footer>
  );
}
