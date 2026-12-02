import { CircleCheck } from "lucide-react";

// The drawn picture under the /for-artists hero (#1488, mock approved
// 2026-12-02, docs/mocks/for-artists). One artist's single, as the app shows a
// rollout: progress, this week's tasks with an owner and a due date, the
// "how did it go?" question after a finished task, and what comes next.
// A drawing in HTML, not a capture, so it follows the site's light and dark
// tokens with no image files. The artist and song are made up. If the rollout
// screen changes in a way this contradicts, redraw it.
const TASKS = [
  { title: "Send the final mix to mastering", who: "You", initials: "KR", due: "1 day late", late: true, you: true },
  { title: "Book the cover art shoot", who: "Dayo", initials: "DA", due: "Due Thu", late: false, you: false },
  { title: "Write the Spotify editorial pitch", who: "You", initials: "KR", due: "Due Fri", late: false, you: true },
  { title: "Fill in the song details", who: "Dayo", initials: "DA", due: "Due Sat", late: false, you: false },
] as const;

const LABEL =
  "A drawing of a rollout in Urganize. Kemi Rose's single Lagos at Night comes out Friday 16 January, 24 of 64 tasks are done. This week: send the final mix to mastering (1 day late), book the cover art shoot (Dayo, due Thursday), write the Spotify editorial pitch (due Friday), fill in the song details (Dayo, due Saturday). Urganize asks how the finished lyric video shoot went. Next up: pitch to playlist curators.";

export function ArtistRolloutShot() {
  return (
    <div className="relative mx-auto max-w-[55rem]">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-full bg-[var(--marketing-accent)] opacity-[0.08] blur-3xl"
      />
      <div
        role="img"
        aria-label={LABEL}
        className="relative overflow-hidden rounded-2xl border border-[color:var(--marketing-border)] bg-[var(--marketing-surface)] shadow-[0_24px_60px_-24px_var(--marketing-shadow-strong)]"
      >
        <div aria-hidden>
          <div className="flex items-center justify-between gap-4 border-b border-[color:var(--marketing-border)] px-4 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0 text-left">
              <p className="text-[12px] text-[var(--marketing-text-muted)]">Kemi Rose · Single</p>
              <p className="mt-0.5 truncate text-[17px] font-semibold tracking-[-0.02em] text-[var(--marketing-text)]">
                Lagos at Night
              </p>
            </div>
            <div className="text-right">
              <p className="text-[12px] text-[var(--marketing-text-muted)]">Release day</p>
              <p className="mt-0.5 text-[14px] font-medium text-[var(--marketing-text)]">Fri 16 Jan</p>
            </div>
          </div>

          <div className="px-4 py-4 sm:px-6">
            <div className="flex items-center justify-between text-[12px] text-[var(--marketing-text-muted)]">
              <span>24 of 64 tasks done</span>
              <span>6 weeks to go</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--marketing-surface-muted)]">
              <div className="h-full w-[38%] rounded-full bg-[var(--marketing-accent)]" />
            </div>
          </div>

          <div className="px-2 pb-2 sm:grid sm:grid-cols-[1.6fr_1fr] sm:gap-4 sm:px-4 sm:pb-4">
            <div className="rounded-xl border border-[color:var(--marketing-border)] text-left">
              <p className="px-4 pb-1 pt-3 text-[12px] font-medium text-[var(--marketing-text-muted)]">This week</p>
              <ul className="divide-y divide-[color:var(--marketing-border)]">
                {TASKS.map((task) => (
                  <li key={task.title} className="flex items-center gap-3 px-4 py-3">
                    <span className="size-4 shrink-0 rounded-full border-[1.5px] border-[color:var(--marketing-border-strong)]" />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-[var(--marketing-text)]">{task.title}</span>
                    <span className="hidden items-center gap-1.5 text-[12px] text-[var(--marketing-text-muted)] md:flex">
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${
                          task.you
                            ? "bg-[var(--marketing-primary)] text-[var(--marketing-primary-text)]"
                            : "border border-[color:var(--marketing-border-strong)] text-[var(--marketing-accent)]"
                        }`}
                      >
                        {task.initials}
                      </span>
                      {task.who}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-none ${
                        task.late
                          ? "text-[var(--marketing-late)]"
                          : "border border-[color:var(--marketing-border)] text-[var(--marketing-text-muted)]"
                      }`}
                    >
                      {task.due}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden flex-col gap-4 text-left sm:flex">
              <div className="rounded-xl border border-[color:var(--marketing-border)] p-4">
                <p className="text-[12px] font-medium text-[var(--marketing-text-muted)]">Just finished</p>
                <p className="mt-2 flex items-center gap-2 text-[13.5px] text-[var(--marketing-text)]">
                  <CircleCheck className="size-4 shrink-0 text-[var(--marketing-accent)]" />
                  Shoot the lyric video
                </p>
                <p className="mt-3 text-[12.5px] text-[var(--marketing-text-muted)]">How did it go?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {["Went well", "Went okay", "Didn\u2019t go to plan"].map((answer, i) => (
                    <span
                      key={answer}
                      className={`rounded-full border px-2.5 py-1 text-[11.5px] ${
                        i === 0
                          ? "border-[color:var(--marketing-text)] text-[var(--marketing-text)]"
                          : "border-[color:var(--marketing-border)] text-[var(--marketing-text-muted)]"
                      }`}
                    >
                      {answer}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-[color:var(--marketing-border)] p-4">
                <p className="text-[12px] font-medium text-[var(--marketing-text-muted)]">Coming up</p>
                <p className="mt-2 text-[13.5px] text-[var(--marketing-text)]">Pitch to playlist curators</p>
                <p className="mt-1 text-[12px] text-[var(--marketing-text-muted)]">Starts in 2 weeks</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
