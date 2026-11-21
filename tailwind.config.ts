import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#FF6A00",
          hover: "#E85D00",
          light: "#FFF1E6",
          dark: "#B34A00",
          amber: "#F59E0B",
        },
        ai: {
          DEFAULT: "#16A34A",
          hover: "#15803D",
          light: "#DCFCE7",
        },
        dark: {
          bg: "#0B0D13",
          card: "#131620",
          surface: "#181B26",
          pill: "#151822",
          border: "rgba(255, 255, 255, 0.10)",
        },
        surface: {
          bg: "#0B0D13",
          card: "#131620",
          secondary: "#181B26",
          border: "rgba(255, 255, 255, 0.10)",
        },
        paper: {
          DEFAULT: "#0B0D13",
          light: "#181B26",
          surface: "#131620",
          border: "rgba(255, 255, 255, 0.10)",
          muted: "#111420",
        },
        stone: {
          900: "#F4F5F7",
          800: "#E2E8F0",
          700: "#CBD5E1",
          600: "#94A3B8",
          500: "#64748B",
          400: "#475569",
          300: "#334155",
          200: "#1E293B",
          100: "#151822",
          50: "#0B0D13",
        },
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(0, 0, 0, 0.2)",
        glow: "0 0 20px -3px rgba(255, 106, 0, 0.35)",
        card: "0 10px 30px -5px rgba(0, 0, 0, 0.5), 0 4px 10px -2px rgba(0, 0, 0, 0.3)",
        elevated: "0 20px 40px -10px rgba(0, 0, 0, 0.6), 0 8px 16px -4px rgba(0, 0, 0, 0.4)",
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '24px',
      },
    },
  },
  plugins: [],
};

export default config;
