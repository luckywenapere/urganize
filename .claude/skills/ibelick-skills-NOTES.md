# UI skills from ibelick/skills

Four skills copied word for word from https://github.com/ibelick/skills
at commit aa3806d9817883d1c9d7a0a31d14d22d2da06571 (MIT, licence in
`LICENSE-ibelick-skills`). Added 2026-12-08, #1573.

- `improve-ui`: audits one screen, reports up to three proven UI problems,
  writes fix plans under `design-plans/`. Read-only on product code.
- `baseline-ui`: a cleanup checklist for spacing, type and layout.
- `fixing-accessibility`: finds and fixes accessibility problems.
- `create-design-md`: writes the design system into a `DESIGN.md`. Runs
  `npx @google/design.md` to check the file.

Left out: `improve-ui/agents/openai.yaml` (ChatGPT/Codex settings only)
and the other ten skills.

## Our rules win

Do not edit the skill files to fit Urganize; update from upstream instead.
Where a skill disagrees with CLAUDE.md, CLAUDE.md wins:

- **No animation library.** baseline-ui says to use `motion/react`; this repo
  removed framer-motion on 2026-08-08 and animates with CSS only.
- **shadcn/ui (Radix) for new primitives**, not Base UI (2026-11-04, #1071).
- **Mocks** still follow the `urganize-mocks` skill (DM Sans, wallpaper,
  60% glass cards). baseline-ui's no-gradient and no-blur rules do not
  override that house look.
- **Features still go mocks first, then Oyin's yes, then code.** improve-ui
  writes plans; a plan is not approval to build.

To update: clone the repo, copy the four folders' `SKILL.md` (and
`improve-ui/references/`) over these, and change the commit above.
