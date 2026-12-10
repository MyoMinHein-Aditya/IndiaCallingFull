import type { Config } from "tailwindcss";

/**
 * IndiaCalling design tokens — "Architectural Ivory".
 * Brand colours are taken from the official logo (public/icon.svg):
 *   logo black #0C0D11 · saffron #FF6A00 · white · India green #00C853.
 * Neutrals are warm ivory / sand / stone so the logo sits naturally on them.
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "Roboto", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        poster: ["var(--font-poster)", "var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", '"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      colors: {
        // Logo colours (exact)
        logo: {
          black: "#0C0D11",
          saffron: "#FF6A00",
          green: "#00C853",
        },
        // Building materials and the evening sky of the public pages
        sandstone: { light: "#E4CFA9", DEFAULT: "#C9A47A", deep: "#8F6B48" },
        dusk: { DEFAULT: "#1B2140", deep: "#10142A" },
        // Primary interactive accent (saffron, deepened for legible white text)
        brand: {
          DEFAULT: "#E65C00",
          hover: "#C24D00",
          light: "#FFF4E8",
          soft: "#FCD9B6",
          dark: "#96400A",
        },
        ink: {
          DEFAULT: "#17150F",
          soft: "#26231E",
          muted: "#3E3830",
        },
        // Legacy alias kept so existing classes continue to resolve
        graphite: {
          DEFAULT: "#17150F",
          panel: "#26231E",
          muted: "#3E3830",
        },
        ivory: {
          DEFAULT: "#F5F1E8",
          deep: "#EDE6D8",
          paper: "#FFFDF8",
        },
        stone: {
          50: "#FAF7F0",
          100: "#F2EDE3",
          200: "#E6DFD1",
          300: "#D6CCB9",
          400: "#A3998A",
          500: "#6E6556",
          600: "#544C40",
          700: "#3E3830",
          800: "#26231E",
          900: "#17150F",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          muted: "#FAF7F0",
          border: "#E6DFD1",
        },
        canvas: {
          DEFAULT: "#F5F1E8",
        },
        semantic: {
          success: "#138A4B",
          "success-bg": "#EEF7EF",
          error: "#C62828",
          "error-bg": "#FDF1EF",
          warning: "#B26A00",
          "warning-bg": "#FFF7E6",
          info: "#2F5E8C",
          "info-bg": "#EEF3F8",
        },
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(23, 21, 15, 0.04)",
        card: "0 1px 2px 0 rgba(23, 21, 15, 0.04), 0 0 0 1px rgba(23, 21, 15, 0.02)",
        elevated: "0 18px 40px -16px rgba(60, 45, 20, 0.18), 0 4px 12px -6px rgba(60, 45, 20, 0.08)",
        float: "0 30px 60px -24px rgba(60, 45, 20, 0.28), 0 8px 20px -10px rgba(60, 45, 20, 0.10)",
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "22px",
      },
      transitionTimingFunction: {
        calm: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
