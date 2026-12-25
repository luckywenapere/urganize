# Supabase Auth email templates (URG-386)

What production sends for confirm signup, magic link, password reset, invite and email change. Supabase does not read this folder: install a change through the Management API (`PATCH /v1/projects/<ref>/config/auth` with `mailer_templates_<kind>_content` and `mailer_subjects_<kind>`; `confirmation`, `magic_link`, `recovery`, `invite`, `email_change`), and back up the current values first.

One card, the app icon, one sentence in DM Sans Bold (the logo's font, #1491; mail apps that block web fonts show their own plain font), the address in a pill, one green button named for its action, a short footer. No "paste this link" part and no expiry line, and the confirm email has no "Didn't sign up?" (founder call, 2026-12-25). Light by default with a true dark version for Apple Mail / iOS Mail; Gmail's forced dark keeps AA; Outlook desktop gets a VML button and a 480px ghost table.

Only Supabase's own variables are used: `.ConfirmationURL`, `.Email`, `.NewEmail`. Never put sign-up metadata (`.Data.*`, e.g. `release_title`) in a template: anyone can set it at sign-up, and text they choose would go out from verify@urganize.app (phishing risk). The confirm headline is the fixed "Confirm your email to start your rollout."
