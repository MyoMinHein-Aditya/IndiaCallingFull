import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "var(--font-jetbrains-mono)",
          '"JetBrains Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      colors: {
        brand: {
          DEFAULT: "#EA580C",
          hover: "#C2410C",
          light: "#FFF7ED",
          soft: "#FED7AA",
          dark: "#9A3412",
        },
        graphite: {
          DEFAULT: "#18181B",
          panel: "#27272A",
          muted: "#3F3F46",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          muted: "#FAFAFA",
          border: "#E4E4E7",
        },
        canvas: {
          DEFAULT: "#F4F4F5",
        },
        semantic: {
          success: "#16A34A",
          "success-bg": "#F0FDF4",
          error: "#DC2626",
          "error-bg": "#FEF2F2",
          warning: "#D97706",
          "warning-bg": "#FFFBEB",
          info: "#2563EB",
          "info-bg": "#EFF6FF",
        },
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(24, 24, 27, 0.04)",
        card: "0 1px 3px 0 rgba(24, 24, 27, 0.06), 0 1px 2px -1px rgba(24, 24, 27, 0.04)",
        elevated: "0 12px 28px -6px rgba(24, 24, 27, 0.10), 0 4px 10px -4px rgba(24, 24, 27, 0.05)",
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "24px",
      },
    },
  },
  plugins: [],
};

export default config;
