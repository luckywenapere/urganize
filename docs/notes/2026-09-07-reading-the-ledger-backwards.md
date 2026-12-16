# Reading the ledger backwards (2026-09-07)

_Moved word for word from CLAUDE.md on 2026-12-16 (#1596), to keep that file under its size cap. Text that says "this file", "above" or "below" means CLAUDE.md._

The ledger is also the only in-repo record of **when a feature flag was
flipped**, because the procedure above puts the entry at the flip rather than
at merge. Four sessions have now used it to settle a stale "not yet activated"
claim, and it is worth writing down what it can and cannot answer, because the
test is weaker than it first looks.

**A ledger entry is strong evidence when it ANNOUNCES a capability** — "Added
Notes", "You can pitch your songs to playlists from inside Urganize", "You can
plan EPs and albums now" — and stronger still when it reports a BUG in a flow,
since nobody observes a bug in a surface that 404s. v0.56.2's *"used to walk
you through the seven rollout questions and then stop with 'there is already a
release plan'"* is the sharpest example: it pins a flag state by naming a
message only a reachable route can produce.

**It is NOT evidence when it ENUMERATES a set in passing**, and this was
proven rather than assumed. v1.1.3 (2026-08-25) reads *"Collect metadata, your
calendar, files and your press kit were being squeezed into a narrow strip"* —
while the working-notes section written for that very pass says outright that
`NEXT_PUBLIC_FEATURE_FILES` **is off in production** and that the file scene
was deliberately left out of the fix. Six entries between v0.39.0 and v1.1.3
name Files as a live release surface and it has been off since v0.16.4. So a
list of scenes in a layout entry is the full possible set, not the switched-on
set, and reading one as a flag state gives a false positive.

**A NEGATIVE only narrows.** No entry means the flip was never recorded, which
is a documented failure mode here rather than proof the flag is off — the
mobile shell, Web Push, the team brief and `workspace-summary.ts` all shipped
with no entry at all, and Fan capture's switch-ON is still unrecorded while
its switch-OFF is in v1.21.0.

**And it dates a flip, never the present.** A flag can be switched off later
with no entry (metadata, capture and the content calendar were switched off
WITH one, in v1.21.0, which is the exception). So the honest form of a resolved
status is "LIVE from vX.Y.Z on <date>; nothing records it being switched off;
whether it is on today is not answerable from the repo" — which is what the
sections corrected in this sweep now say.

---
