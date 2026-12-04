import { readHeroVariant } from "@/lib/hero-variant";
import { subscribeConsent, whenConsentDecided } from "@/lib/consent";

const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_TOKEN;

async function initPostHog() {
  if (!posthogToken) {
    return;
  }
  // Nothing loads until this browser says yes (Linear URG-22).
  if (!(await whenConsentDecided())) return;

  void import("posthog-js").then(({ default: posthog }) => {
    posthog.init(posthogToken, {
      api_host:
        process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
      defaults: "2026-01-30",
    });
    // The homepage hero A/B arm (URG-376) rides on every event as a super
    // property, so funnels break down by it without a new event.
    const heroVariant = readHeroVariant();
    if (heroVariant) posthog.register({ hero_variant: heroVariant });
    // Said no later, from the footer's Cookie settings: stop sending.
    subscribeConsent((choice) => {
      if (choice === "rejected") posthog.opt_out_capturing();
      else if (choice === "accepted" && posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
    });
  });
}

if (posthogToken) {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => void initPostHog(), { timeout: 4000 });
  } else {
    setTimeout(() => void initPostHog(), 1500);
  }
}
