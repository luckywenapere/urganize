# PostHog: three gaps closed (2026-12-26)

PostHog was already live on the app and the marketing pages, in one project, after a yes to cookies. Checked on the live site: events are sent and answered 200.

- **Page views were counted twice in the app.** The option is `capture_pageview`; we had `capture_pageviews`, and a type cast hid it. App page views before this date are about double. Unique visitors were not affected.
- **Bachs payment events could be lost.** They were started with `void` and the function could stop first. They now use `afterResponse`.
- **The marketing pages sent straight to PostHog**, which ad blockers drop. On `urganize.co` they now use `/urg-relay`, the app's own rewrite. On any other host that path does not exist, so they still use PostHog's address.

**Testing trap:** PostHog drops events from headless browsers. A script must hide `navigator.webdriver` and `navigator.userAgentData` and use a normal user agent, or it looks as if nothing is sent.
