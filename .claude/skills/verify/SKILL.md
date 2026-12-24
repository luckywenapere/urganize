---
name: verify
description: Check a change to the Urganize app by opening the real screens on the local app and trying to break them. Use before finishing, pushing or merging any change to what apps/web shows or does (a screen, a flow, an API route a screen uses, copy, styles), and when Oyin asks "did you test it?" or "does it work?". Not for docs, tests or scripts alone, and not for the marketing site.
user-invocable: true
---

# Verify a change

`pnpm check` proves the code compiles and the rules hold. It does not prove the
screen works. This does. Run everything from the repo root.

**Local only.** Never verify by signing in to, or writing to, urganize.co or
the production database.

## 1. Start the local app

```bash
docker info >/dev/null 2>&1 || (dockerd >/tmp/dockerd.log 2>&1 &)   # cloud sessions
until docker info >/dev/null 2>&1; do sleep 1; done
[ -d node_modules ] || pnpm install --frozen-lockfile
pnpm db:local:start     # about 30 s, or a few minutes if the images are not here yet
pnpm db:local:reset     # once per fresh database, and after adding a migration
```

New cloud sessions on the "Default" environment run a setup script (24 Dec 2026)
that installs the packages, pulls the images and fills the database, so there
the reset is only needed after a new migration. If something is missing, its
logs are `/tmp/setup-pnpm.log` and `/tmp/setup-db.log`; the steps above still work.

If the seed changed but no migration did, `pnpm db:local:seed` is enough.
Accounts, password and known gaps: `docs/notes/2026-10-29-local-test-environment.md`.

## 2. Look at the screens you changed

```bash
pnpm verify --list
pnpm verify rollout activity-page --keep    # --keep leaves the app running
```

- Open `phone.png` and `desktop.png` in `.verify/<flow>/` and look at them. A
  pass only means no errors were logged; it does not mean the screen is right.
- Read `report.json` when a flow fails. 4xx answers are listed but do not fail.
- No flow for your screen? Add one to `scripts/verify-flows.mjs` in the same
  change, with a `ready` that only shows when the screen has really loaded.
- Changed what a screen draws? Compare its loading skeleton too (CLAUDE.md).

## 3. Try to break it

Pick the ones that fit the change, and do them in the browser (a short
Playwright script against http://localhost:3100, kept out of the repo):

- Empty, very long, and odd input: emoji, Yoruba and Igbo marks, a pasted link.
- Press the button twice fast. Go back halfway. Refresh halfway.
- A slow or failed request: does the screen say so, and can you try again?
- A new team with nothing in it, and a team whose trial ended (`lapsed`).
- Signed out, and a second account opening the first one's link.
- The feature flag off. Light and dark. Phone width with the keyboard open.

Found a bug you caused? Fix it and run step 2 again. Found an old one? Search
the GitHub issues, and open one if it is new.

## 4. Say what happened

In plain words: what you opened, what you tried, what broke and what you fixed.
Show the screenshot when the look changed. If the app or database would not
start, give the error and say the change was **not** verified. Local runs have
no real AI model, payments, WhatsApp, push or outgoing email, so say so when the change
touches one of those.

When you are done, stop the app if you left it running with `--keep`.
