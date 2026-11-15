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
          hover: "#E55F00",
          light: "#FFF1E6",
          dark: "#B34A00",
        },
        ai: {
          DEFAULT: "#00B853",
          hover: "#00A148",
          light: "#E8F8F0",
        },
        paper: {
          DEFAULT: "#FAF7F2",
          light: "#FAF7F2",
          surface: "#FFFFFF",
          border: "#EBE6DC",
          muted: "#F3EFE8",
        },
        surface: {
          bg: "#FAF7F2",
          card: "#FFFFFF",
          elevated: "#FFFFFF",
          border: "#EBE6DC",
        },
      },
      boxShadow: {
        soft: "0 2px 10px rgba(0, 0, 0, 0.03)",
        card: "0 4px 20px -2px rgba(0, 0, 0, 0.04), 0 2px 6px -1px rgba(0, 0, 0, 0.02)",
        elevated: "0 12px 30px -4px rgba(0, 0, 0, 0.06), 0 4px 12px -2px rgba(0, 0, 0, 0.03)",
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
