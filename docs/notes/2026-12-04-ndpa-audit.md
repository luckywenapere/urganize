# NDPA audit, 4 December 2026

Linear URG-22, GitHub #1528. A check of the app against the Nigeria Data Protection Act 2023 and the NDPC's GAID 2025. Read from the code on main at v1.310.2, plus live database checks where marked. This is an engineering check, not legal advice.

## Fixed today

**Anyone could read and change billing records.** The `subscriptions` and `payments` tables had a rule meant for the server that actually applied to everyone. With the public app key, signed in or not, anyone could read all 3 subscriptions and 12 payments and edit or delete them. Two hand-made backup tables (`artists_backup_20261125`, `record_songs_backup_20261203`) were also readable. Checked live, then closed by `supabase/migrations/20261204120000_lock_billing_tables.sql`. Checked again after: the public key sees 0 rows, cannot write, and the data is intact.

This may count as a personal data breach under NDPA s.40, which asks for notice to the NDPC within 72 hours. Whether anyone actually read the rows cannot be seen from the database. Decide with a lawyer whether to file.

## The rest, most urgent first

### 1. Tracking starts before anyone agrees (GAID Art.19)
- No cookie or consent banner in either app.
- App: PostHog loads on every page, identifies each person by email and name, and records sessions with typing visible (`maskAllInputs: false`, only password and card fields hidden). That includes the public credit and fan forms. Microsoft Clarity also records sessions.
- Marketing site: Google Analytics, PostHog, Formbricks and Vercel Analytics load on arrival.
- Fix: a banner with equal Accept and Reject buttons, nothing but strictly needed scripts until Accept, mask all inputs in replay, and stop sending email and name to PostHog (the user id is enough).

### 2. Marketing email consent is not used
- `profiles.marketing_email_consent` exists, but the step that asks is not shown and nothing that sends email reads it.
- Fix: show the opt-in (off by default), check it before any marketing or broadcast email, and add a switch in Settings.

### 3. Sign-up gives no privacy notice
- The create-account screen in onboarding has no privacy link. The waitlist form takes name and phone with no notice.
- No age check. The law treats under 18 as a child; the policy says 13.
- Fix: a short notice with the privacy link on both forms; decide on the age line (18+ is simplest).

### 4. Personal data in logs
- Invite logs print the person's email next to a working invite link (`app/api/workspace/members/invite/route.ts:311`, `lib/release-brief-guests-server.ts:176`).
- Onboarding, skipped emails and the allowlist bypass print emails on every run.
- Sentry keeps console lines as breadcrumbs, so these can travel with error reports.
- Fix: log a user id or a masked email (`a***@gmail.com`), never the link.

### 5. Personal data sent to AI
- Chappi's tools return teammates' emails, fans' emails and names (capture leads), and collaborators' legal names and splits to the model.
- The planner and the CRM send names and pasted chats.
- Listener voice notes on public feedback links are transcribed by AI without their agreement.
- The AI consent switch is off by default and does not cover all AI routes.
- Fix: send names, not emails; drop fan emails from tool results; turn on and widen the AI consent check.

### 6. Data export is off
- `/api/account/export` is behind `NEXT_PUBLIC_FEATURE_DATA_EXPORT`, off by default. When on, it misses messages, WhatsApp data, notifications, songs, press kits, directory and curator profiles and more.
- Fix: turn it on and widen it.

### 7. Deletion leaves copies
- Kept after an account is deleted: email addresses in `email_log`, WhatsApp messages, team member rows, AI usage events.
- Third parties are never asked to delete: PostHog, Clarity, Sentry, Resend, Linear (issue reports carry name and email), Paystack customer.
- Fans, credit submitters, listeners and waitlist people have no way to ask, except emailing us. The waitlist admin has no delete.
- No retention limits anywhere. GAID says data should lapse within 6 months once its purpose is done, where no other law sets a period.
- Fix: scrub email in `email_log` on deletion, delete the PostHog person, a delete button for waitlist rows, a retention job.

### 8. Data leaves Nigeria with no stated basis (ss.41-43)
- Hosting: Vercel Dublin, Supabase Ireland, Neon US, PostHog US, AI through RodiumAi and OpenAI, AWS genre model in the US.
- The privacy policy only says data "may be processed outside your country".
- Not on the subprocessors list: Microsoft Clarity, OpenRouter, Zuplo, the AWS genre model, Linear, Bachs, Altlink, Meta WhatsApp for outbound messages.
- Fix: update the list, state the transfer basis (contract clauses with each processor, or consent), and name the countries.

### 9. Privacy policy gaps (s.27)
- Missing: session replay, Clarity, lawful basis per purpose, retention periods, the right to complain to the NDPC, a named Data Protection Officer.

### 10. Registration with the NDPC
- Urganize likely counts as a data controller of major importance (commercial software, likely over 200 people in 6 months). That means registering with the NDPC, naming a DPO, a DPIA, and possibly an annual audit return by 31 March through a licensed DPCO. Tier and fee depend on head count (EHL 1,000 to 5,000 people, ₦100,000). Confirm with a DPCO.

## Other checks that passed
- The service-role key is only used on the server.
- Sentry does not send user details, cookies or request bodies.
- Paystack logs carry references, not card or customer details.
- Unsubscribe links are signed and work per category.
