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
        background: "var(--background)",
        foreground: "var(--foreground)",
        brandCyan: "#86f5f6",
        brandYellow: "#f5f8a9",
        art: {
          50: "#fdf8f6",
          100: "#f2e8e5",
          200: "#e4d0cb",
          300: "#d3b2aa",
          400: "#bf8c81",
          500: "#aa6b5e",
          600: "#945347",
          700: "#7b4137",
          800: "#663830",
          900: "#55312b",
          950: "#2d1714",
        },
        gold: {
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
        }
      },
      fontFamily: {
        sans: ["var(--font-aguda)", "Aguda", "sans-serif"],
        aguda: ["var(--font-aguda)", "Aguda", "sans-serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in-out forwards",
        "slide-up": "slideUp 0.4s ease-out forwards",
        "slide-in-left": "slideInLeft 1s ease-out forwards",
        "slide-in-right": "slideInRight 1s ease-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideInLeft: {
          "from": { transform: "translateX(-100px)", opacity: "0" },
          "to": { transform: "translateX(0)", opacity: "1" },
        },
        slideInRight: {
          "from": { transform: "translateX(100px)", opacity: "0" },
          "to": { transform: "translateX(0)", opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
