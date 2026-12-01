/** Tailwind theme = the website's design tokens (DASHBOARD-BRIEF §5). Semantic colours
 *  point at CSS variables (src/styles/tokens.css) so dark mode swaps them in one place. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    screens: { sm: "390px", md: "768px", lg: "1024px", xl: "1280px", "2xl": "1440px" },
    extend: {
      colors: {
        navy: "#182333",
        sky: { DEFAULT: "#26A8E0", pressed: "#1C8FC2", hover: "#4DB8E8", ink: "#0E6F9C", tint: "#E8F6FC" },
        light: "#F2F4F8",
        grey: "#8D9297",
        success: { DEFAULT: "#1F8A4C", bg: "#E6F5EC", ink: "#18753F" },
        warning: { DEFAULT: "#9A5B00", bg: "#FFF4D6" },
        error: { DEFAULT: "#B42318", bg: "#FDECEA" },
        star: "#F5B301",
        alu: { 100: "#F5F6F8", 300: "#DCE0E5", 500: "#C9CED6", 700: "#9AA1AB" },
        finish: { white: "#F4F5F2", black: "#1E2124", bronze: "#5A4636", wood: "#8A5A3B", anodised: "#B9BEC4" },
        // semantic (theme-aware)
        page: "var(--c-page)",
        surface: { DEFAULT: "var(--c-surface)", 2: "var(--c-surface-2)", sunken: "var(--c-sunken)" },
        line: { DEFAULT: "var(--c-line)", strong: "var(--c-line-strong)" },
        ink: "var(--c-ink)",
        body: "var(--c-text)",
        muted: "var(--c-muted)",
        link: "var(--c-link)",
        accent: { tint: "var(--c-accent-tint)" }
      },
      fontFamily: {
        head: ["Manrope", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
        sans: ["DM Sans", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
        script: ["Great Vibes", "Brush Script MT", "cursive"]
      },
      fontSize: { body: ["15px", "1.55"], "body-lg": ["16px", "1.55"] },
      letterSpacing: { head: "-0.02em", eyebrow: "0.18em" },
      borderRadius: { card: "12px", pill: "999px" },
      boxShadow: {
        card: "0 1px 2px rgba(24,35,51,.06)",
        lift: "0 12px 32px -12px rgba(24,35,51,.24)",
        pop: "0 18px 50px -14px rgba(24,35,51,.30)"
      },
      spacing: { sidebar: "248px", "sidebar-collapsed": "76px", gutter: "24px", touch: "44px" },
      maxWidth: { content: "1440px" },
      transitionTimingFunction: { out: "cubic-bezier(.22,1,.36,1)" },
      gridTemplateColumns: { tiles: "repeat(12, minmax(0, 1fr))" },
      backgroundImage: {
        alu: "linear-gradient(135deg,#F7F8FA 0%,#D9DEE4 38%,#FFFFFF 52%,#C9CED6 70%,#EEF0F3 100%)",
        "alu-v": "linear-gradient(180deg,#F7F8FA 0%,#D9DEE4 38%,#FFFFFF 52%,#C9CED6 70%,#EEF0F3 100%)"
      }
    }
  },
  plugins: []
};
