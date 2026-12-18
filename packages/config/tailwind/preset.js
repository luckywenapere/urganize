const withOpacity = (cssVarName) => `rgb(var(${cssVarName}) / <alpha-value>)`;

// The card fill (#1562). Plain `bg-bg-surface` reads --surface-fill, which the
// app shell sets to the white glass (and to a stronger glass on anything that
// floats: sheets, dialogs, menus, fixed bars), so the 700-odd cards that
// already use the class turn into glass without being edited. Outside the app
// shell the fallback is the old solid surface. An explicit alpha
// (`bg-bg-surface/95`) still means that alpha of the solid surface.
const surfaceFill = ({ opacityValue }) =>
  opacityValue === undefined || String(opacityValue).startsWith("var(")
    ? "var(--surface-fill, rgb(var(--color-bg-surface)))"
    : `rgb(var(--color-bg-surface) / ${opacityValue})`;

/** @type {import('tailwindcss').Config} */
const preset = {
  theme: {
    extend: {
      colors: {
        bg: {
          base: withOpacity("--color-bg-base"),
          sidebar: withOpacity("--color-bg-sidebar"),
          "sidebar-active": withOpacity("--color-bg-sidebar-active"),
          surface: surfaceFill,
          elevated: withOpacity("--color-bg-elevated"),
          overlay: withOpacity("--color-bg-overlay"),
          hover: withOpacity("--color-bg-hover"),
          active: withOpacity("--color-bg-active")
        },
        brand: {
          DEFAULT: withOpacity("--color-brand"),
          hover: withOpacity("--color-brand-hover"),
          muted: "rgb(var(--color-brand) / 0.16)",
          subtle: "rgb(var(--color-brand) / 0.08)"
        },
        content: {
          primary: withOpacity("--color-text-primary"),
          secondary: withOpacity("--color-text-secondary"),
          tertiary: withOpacity("--color-text-tertiary"),
          quaternary: withOpacity("--color-text-quaternary"),
          inverse: withOpacity("--color-text-inverse")
        },
        stroke: {
          subtle: "rgb(var(--color-stroke) / 0.04)",
          default: "rgb(var(--color-stroke) / 0.06)",
          strong: "rgb(var(--color-stroke) / 0.1)",
          // The boundary of a form control (input, select, textarea). The three
          // tiers above are hairlines for cards and dividers and sit near 1.1:1
          // on purpose; a field that has to be FOUND needs 3:1 (WCAG 1.4.11).
          // An opaque colour, not an alpha, so the ratio holds on every ground.
          // lib/text-contrast.test.ts holds the values to 3:1.
          control: "rgb(var(--color-stroke-control))"
        },
        status: {
          success: withOpacity("--color-status-success"),
          warning: withOpacity("--color-status-warning"),
          error: withOpacity("--color-status-error"),
          info: withOpacity("--color-status-info")
        },
        priority: {
          medium: withOpacity("--color-priority-medium"),
          none: withOpacity("--color-priority-none")
        },
        // shadcn/ui's semantic names (2026-11-04, #1071), so components added
        // with `shadcn add` work unchanged. The variables are aliases onto
        // the palette above, declared in apps/web/app/globals.css.
        background: withOpacity("--background"),
        foreground: withOpacity("--foreground"),
        card: { DEFAULT: withOpacity("--card"), foreground: withOpacity("--card-foreground") },
        popover: { DEFAULT: withOpacity("--popover"), foreground: withOpacity("--popover-foreground") },
        primary: { DEFAULT: withOpacity("--primary"), foreground: withOpacity("--primary-foreground") },
        secondary: { DEFAULT: withOpacity("--secondary"), foreground: withOpacity("--secondary-foreground") },
        muted: { DEFAULT: withOpacity("--muted"), foreground: withOpacity("--muted-foreground") },
        accent: { DEFAULT: withOpacity("--accent"), foreground: withOpacity("--accent-foreground") },
        destructive: { DEFAULT: withOpacity("--destructive"), foreground: withOpacity("--destructive-foreground") },
        // The hairline every card and divider draws (--border aliases each
        // theme's --border-default, alpha included); an opaque control edge;
        // the focus ring.
        border: "var(--border)",
        input: withOpacity("--input"),
        ring: withOpacity("--ring"),
        // The white glass card (#1562, docs/mocks/glass-cards). Values live
        // once, per theme, in apps/web/app/globals.css. For a whole card use
        // the `surface-glass` class, which sets fill, rim, bowl and blur.
        glass: { DEFAULT: "var(--glass-fill)", strong: "var(--glass-strong)", rim: "var(--glass-rim)" },
        // Icon tiles, chips and empty covers: a neutral grey, never green.
        tile: "var(--tile)",
        // The fill behind a form field. Its edge stays border-stroke-control.
        field: "var(--field)"
      },
      backdropBlur: {
        glass: "var(--glass-blur)"
      },
      fontFamily: {
        // sans/display must resolve through the semantic CSS variables, not
        // literal family names: apps/web self-hosts its fonts via next/font,
        // which registers hashed @font-face names reachable only behind
        // --font-sans/--font-display (bound in apps/web/app/globals.css).
        // The literal "IBM Plex Sans"/"Space Grotesk" names stopped existing
        // when the Google Fonts @import was removed. The variables carry
        // their own fallback stacks; the trailing entries here only cover
        // a consumer that never defines the variables.
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ["var(--font-display)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        // DM Mono is retired (2026-12-05, #1555): --font-mono is bound to
        // DM Sans in apps/web/app/globals.css, and .font-mono there adds
        // tabular figures so numbers still line up. Kept as a name so the
        // existing font-mono call sites keep working while they move off it.
        mono: ["var(--font-mono)", "-apple-system", "BlinkMacSystemFont", "sans-serif"]
      },
      fontSize: {
        // The type scale (2026-12-05, #1555, mock docs/mocks/type-scale).
        // Five sizes for the app, 11px the smallest, plus one display size
        // for the marketing hero. New code uses these names; the older
        // names below stay until each screen moves over.
        // lib/type-scale-guard.test.ts (apps/web) fails on any new size
        // that is not on this scale.
        label: ["11px", { lineHeight: "16px" }],
        small: ["13px", { lineHeight: "20px" }],
        body: ["15px", { lineHeight: "24px" }],
        section: ["20px", { lineHeight: "28px", letterSpacing: "-0.01em" }],
        // Page title: 28px on a phone, 36px from the sm breakpoint up
        // (use `text-title-phone sm:text-title`).
        "title-phone": ["28px", { lineHeight: "34px", letterSpacing: "-0.02em" }],
        title: ["36px", { lineHeight: "44px", letterSpacing: "-0.02em" }],
        // Marketing hero only: 40px on a phone, 64px on a computer.
        "display-phone": ["40px", { lineHeight: "44px", letterSpacing: "-0.03em" }],
        display: ["64px", { lineHeight: "68px", letterSpacing: "-0.03em" }],
        xs: ["11px", { lineHeight: "16px" }],
        sm: ["13px", { lineHeight: "20px" }],
        base: ["14px", { lineHeight: "22px" }],
        lg: ["16px", { lineHeight: "24px" }],
        xl: ["18px", { lineHeight: "26px" }],
        "2xl": ["22px", { lineHeight: "28px", letterSpacing: "-0.02em" }],
        "3xl": ["28px", { lineHeight: "34px", letterSpacing: "-0.02em" }],
        "4xl": ["36px", { lineHeight: "42px", letterSpacing: "-0.02em" }]
      },
      spacing: {
        18: "72px",
        88: "352px"
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "12px",
        "2xl": "16px"
      },
      // Reference the same --shadow-* CSS vars apps/web/app/globals.css
      // already defines per-theme, rather than a second hardcoded scale
      // that drifted slightly from it (same opacities, different px
      // values) and never got a light-mode value at all.
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        // The bowl: a soft shadow inside the top edge, a bright lip inside the
        // bottom edge, and a soft drop under the card (#1562).
        glass: "var(--shadow-glass)"
      },
      animation: {
        "fade-in": "fadeInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "scale-in": "scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-in": "slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        shimmer: "shimmer 1.4s ease-in-out infinite",
        spin: "spin 1s linear infinite",
        "bounce-in": "bounceIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards"
      },
      keyframes: {
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" }
        },
        slideInLeft: {
          "0%": { opacity: "0", transform: "translateX(-10px)" },
          "100%": { opacity: "1", transform: "translateX(0)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" }
        },
        bounceIn: {
          "0%": { opacity: "0", transform: "translateY(-10px) scale(0.95)" },
          "50%": { transform: "translateY(2px) scale(1.02)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" }
        }
      },
      // Motion tokens — single source of truth. The CSS variables themselves
      // live in apps/web/app/globals.css; the Tailwind preset references
      // them via `var(--motion-*)` so a class like `duration-fast` and a
      // CSS rule like `transition: ... var(--motion-fast)` always resolve
      // to the same physical value. Adding or changing a duration here
      // requires updating the CSS var (and vice versa) — but no name can
      // resolve to two different values.
      //
      // Three durations only: fast / base / slow. Two easings only: out /
      // standard. `spring` is retained for celebratory carve-outs (no
      // hover/press/menu/routine use); `instant`, `normal`, `slower`, and
      // the old `in-out` are dropped — see audit recon for the drift each
      // one caused.
      transitionTimingFunction: {
        out: "var(--motion-out)",
        standard: "var(--motion-standard)",
        spring: "var(--ease-spring)"
      },
      transitionDuration: {
        fast: "var(--motion-fast)",
        base: "var(--motion-base)",
        slow: "var(--motion-slow)"
      }
    }
  },
  plugins: []
};

export default preset;
