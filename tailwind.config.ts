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
        },
        ai: {
          DEFAULT: "#16A34A",
          hover: "#15803D",
          light: "#DCFCE7",
        },
        paper: {
          DEFAULT: "#F7F5F0",
          light: "#F7F5F0",
          surface: "#FFFFFF",
          border: "#E7E0D5",
          muted: "#F3F0E9",
        },
        surface: {
          bg: "#F7F5F0",
          card: "#FFFFFF",
          secondary: "#F3F0E9",
          border: "#E7E0D5",
        },
        stone: {
          900: "#292524",
          800: "#292524",
          700: "#44403C",
          600: "#57534E",
          500: "#78716C",
          400: "#A8A29E",
          300: "#D6D3D1",
          200: "#E7E0D5",
          100: "#F3F0E9",
          50: "#F7F5F0",
        },
      },
      boxShadow: {
        soft: "0 2px 10px rgba(0, 0, 0, 0.03)",
        card: "0 4px 20px -2px rgba(41, 37, 36, 0.04), 0 2px 6px -1px rgba(41, 37, 36, 0.02)",
        elevated: "0 12px 30px -4px rgba(41, 37, 36, 0.06), 0 4px 12px -2px rgba(41, 37, 36, 0.03)",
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
