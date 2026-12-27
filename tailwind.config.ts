import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#09090B",
        panel: "#111114",
        elevated: "#18181D",
        line: "#25252B",
        muted: "#92929B",
        accent: "#8B7CFF",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(139,124,255,.18), 0 12px 40px rgba(0,0,0,.24)",
      },
    },
  },
  plugins: [forms, animate],
};

export default config;
