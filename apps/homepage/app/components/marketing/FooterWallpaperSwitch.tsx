"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  applyTheme,
  persistTheme,
  resolveInitialTheme,
  THEME_CHANGE_EVENT,
  type ThemeMode,
} from "@/lib/theme";

// The sun and moon pill on the footer's last line (#1482, mock v2). Same job
// as the header's ThemeToggle: it picks the wallpaper (sun = forest, moon =
// night sky); the site's colours stay dark under both (#1325). Both controls
// listen for THEME_CHANGE_EVENT, so they never show different choices.
const OPTIONS: readonly { mode: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { mode: "light", label: "Forest wallpaper", Icon: Sun },
  { mode: "dark", label: "Night sky wallpaper", Icon: Moon },
];

export function FooterWallpaperSwitch() {
  const [theme, setTheme] = useState<ThemeMode | null>(null);

  useEffect(() => {
    setTheme(resolveInitialTheme());
    const onChange = (event: Event) => setTheme((event as CustomEvent<ThemeMode>).detail);
    window.addEventListener(THEME_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  }, []);

  const choose = (mode: ThemeMode) => {
    setTheme(mode);
    applyTheme(mode);
    persistTheme(mode);
  };

  return (
    <div
      role="group"
      aria-label="Wallpaper"
      className={`inline-flex h-11 items-center gap-1 rounded-full bg-[var(--marketing-surface-muted)] p-1 transition-opacity md:h-8 ${
        theme ? "opacity-100" : "opacity-0"
      }`}
    >
      {OPTIONS.map(({ mode, label, Icon }) => {
        const on = theme === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => choose(mode)}
            aria-pressed={on}
            aria-label={label}
            title={label}
            disabled={!theme}
            className={`grid size-9 place-items-center rounded-full transition-colors md:size-6 ${
              on
                ? "bg-[var(--marketing-border-strong)] text-[var(--marketing-text)] shadow-sm"
                : "text-[var(--marketing-text-subtle)] hover:text-[var(--marketing-text)]"
            }`}
          >
            <Icon aria-hidden className="size-3.5" />
          </button>
        );
      })}
    </div>
  );
}
