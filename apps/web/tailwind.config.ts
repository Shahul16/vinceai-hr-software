import type { Config } from "tailwindcss";

/**
 * The Vince AI design system, taken verbatim from the live vinceai.co.uk
 * stylesheet. The palette is monochrome; chromatic colour appears ONLY to
 * signal compliance state, never for decoration — which is why it lands
 * when it does.
 */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#000000", soft: "#1A1A1A", muted: "#5F5F5F", light: "#8A8A8A" },
        silver: { DEFAULT: "#C0C0C0", dark: "#9A9A9A", light: "#E4E4E4" },
        surface: { DEFAULT: "#FFFFFF", alt: "#F4F4F5", sunk: "#FAFAFB", dark: "#0A0A0A" },
        edge: { DEFAULT: "#E2E2E4", strong: "#C9C9CC" },
        // Semantic state only. Never decorative, never the sole signal —
        // every state also carries an icon and a word (WCAG 2.2 AA).
        state: {
          ok: "#1B7A4B", okBg: "#EAF5EF",
          warn: "#9A6510", warnBg: "#FBF2E3",
          critical: "#A5211B", criticalBg: "#FAECEB",
          info: "#1F4E79", infoBg: "#EAF1F8"
        }
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"]
      },
      backgroundImage: {
        "grad-ink": "linear-gradient(135deg,#000000 0%,#1F1F1F 100%)",
        "grad-silver": "linear-gradient(135deg,#9A9A9A 0%,#E4E4E4 50%,#A8A8A8 100%)"
      },
      boxShadow: {
        xs: "0 1px 2px rgba(0,0,0,.06)", sm: "0 2px 6px rgba(0,0,0,.07)",
        md: "0 6px 18px rgba(0,0,0,.09)", lg: "0 14px 38px rgba(0,0,0,.13)"
      },
      borderRadius: { sm: "6px", md: "10px", lg: "16px", pill: "999px" },
      maxWidth: { content: "1180px", narrow: "720px" }
    }
  },
  plugins: []
} satisfies Config;
