import { MONEY_BACK_GUARANTEE_DAYS } from "@urganize/pricing";
// Single source of truth for links from the marketing site INTO the product
// app, mirroring the lib/community.ts pattern so the header, the /login
// redirect (next.config.ts), the /signup page and anything added later can't
// drift apart.
//
// The split between login and signup is not cosmetic: apps/web's /login is
// LOGIN-ONLY (see apps/web/app/login/AuthPageClient.tsx — the old in-page
// mode toggle was removed and ?mode=signup now bounces). Organic signup
// starts at /signup. Pointing a "Sign up" CTA at /login would land people
// on a form that has no way to create an account.

// The app and this site share one address, urganize.co (Oyin, 18 Dec 2026,
// #1615): the app's Vercel project answers the domain and sends what it has no
// page for to this site. So an app link is just a path on the same address.
// NEXT_PUBLIC_APP_ORIGIN overrides it for a deployment that has to run off the
// real domain (2026-12-17, #1600: the old .app domain lapsed at the registrar,
// so the app answered at a vercel.app address for a while).
export const APP_ORIGIN = (
  process.env.NEXT_PUBLIC_APP_ORIGIN?.trim() || "https://urganize.co"
).replace(/\/$/, "");

/** Existing customers signing in. */
export const APP_LOGIN_URL = `${APP_ORIGIN}/login`;

/** New accounts. NOT /login — see the note above. */
export const APP_SIGNUP_URL = `${APP_ORIGIN}/signup`;

/**
 * Where every "Join waitlist" button goes (2026-10-07, founder call: the site is
 * a waitlist again). The inline form on the homepage, id="waitlist" in
 * FinalCTASection. A root-relative href so it works from any marketing page and
 * scrolls when already on the homepage. Sign-in stays on APP_LOGIN_URL.
 */
export const WAITLIST_URL = "/#waitlist";

/**
 * Is sign-up open? Mirrors apps/web's SIGNUP_OPEN (lib/access-gate.ts), open
 * since 2026-11-08 (#1140). The site followed on 2026-11-10 (#1177). Urganize
 * is a public beta (founder, 2026-11-10) with no Free plan (#1158): anyone can
 * create an account, and plans rollouts once the team picks a plan. Every primary button, the hero and
 * final forms, and the "how do I get in" lines read PRIMARY_CTA, so closing
 * sign-up again is this one line (and the app's).
 */
export const SIGNUP_OPEN = true;

export const PRIMARY_CTA = SIGNUP_OPEN
  ? {
      href: APP_SIGNUP_URL,
      label: "Create your account",
      /** The line under a button. "Cancel or change your plan any time" is
       *  true of the app: Settings > Billing has a self-serve cancel flow and
       *  plan changes (#1217). The bare "PUBLIC BETA" left people guessing
       *  what beta meant for them. */
      note: `Public beta. Pick a plan to start your first rollout. Full refund within ${MONEY_BACK_GUARANTEE_DAYS} days if it is not for you.`,
      /** The small caps line under the hero button. The money-back guarantee
       *  replaced the free trial (2026-12-05, #1549). */
      hint: `Public beta · ${MONEY_BACK_GUARANTEE_DAYS}-day money-back guarantee`,
    }
  : {
      href: WAITLIST_URL,
      label: "Join waitlist",
      note: "We are letting people in from the waitlist.",
      hint: "Private beta · Invites go out weekly",
    };

/** Curator application form, the target of the urganize.co/curator short link. */
export const APP_CURATOR_APPLY_URL = `${APP_ORIGIN}/curator/apply`;

// The feedback form (#1481); urganize.co/feedback redirects here.
export const APP_FEEDBACK_URL = `${APP_ORIGIN}/feedback`;
