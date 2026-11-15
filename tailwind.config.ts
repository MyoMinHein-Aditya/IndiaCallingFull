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
          light: "#FFF3EB",
          dark: "#B34A00",
        },
        surface: {
          bg: "#0A0A0A",
          card: "#121212",
          elevated: "#18181B",
          border: "#27272A",
        },
        paper: {
          DEFAULT: "#F4F0EA",
        },
      },
    },
  },
  plugins: [],
};

export default config;
