import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Semantic dark surface system
        surface: {
          50: "#0f0f11",
          100: "#171719",
          200: "#1f1f23",
          300: "#27272a",
          400: "#3f3f46",
          500: "#52525b",
        },
        border: {
          light: "rgba(255, 255, 255, 0.08)",
          medium: "rgba(255, 255, 255, 0.12)",
          strong: "rgba(255, 255, 255, 0.2)",
        },
        // Brand colors (existing, preserved)
        brandCyan: "#86f5f6",
        brandYellow: "#f5f8a9",
        // Portal theme colors (semantic)
        portal: {
          admin: {
            50: "#fdf3e3",
            100: "#fbe9c7",
            500: "#f59e0b",
            600: "#d97706",
            glow: "rgba(245, 158, 11, 0.15)",
          },
          judge: {
            50: "#eef2ff",
            100: "#e0e7ff",
            500: "#6366f1",
            600: "#4f46e5",
            glow: "rgba(99, 102, 241, 0.15)",
          },
          prize: {
            50: "#f0fdf4",
            100: "#dcfce7",
            500: "#10b981",
            600: "#059669",
            glow: "rgba(16, 185, 129, 0.15)",
          },
          invigilator: {
            50: "#fef2f2",
            100: "#fee2e2",
            500: "#f43f5e",
            600: "#e11d48",
            glow: "rgba(244, 63, 94, 0.15)",
          },
          announce: {
            50: "#f0f9ff",
            100: "#e0f2fe",
            500: "#22d3ee",
            600: "#0891b2",
            glow: "rgba(34, 211, 238, 0.15)",
          },
        },
        // Status colors
        status: {
          pending: "#f59e0b",
          achieved: "#10b981",
          claimed: "#22d3ee",
          live: "#10b981",
          completed: "#6366f1",
          absent: "#f43f5e",
        },
        // Existing art palette (preserved)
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
        },
      },
      fontFamily: {
        sans: ["var(--font-aguda)", "Aguda", "system-ui", "sans-serif"],
        aguda: ["var(--font-aguda)", "Aguda", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "20px",
        "2xl": "28px",
        full: "9999px",
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
        26: "6.5rem",
      },
      boxShadow: {
        "glow-cyan": "0 0 20px rgba(134, 245, 246, 0.15)",
        "glow-amber": "0 0 20px rgba(245, 158, 11, 0.15)",
        "glow-indigo": "0 0 20px rgba(99, 102, 241, 0.15)",
        "glow-emerald": "0 0 20px rgba(16, 185, 129, 0.15)",
        "glow-rose": "0 0 20px rgba(244, 63, 94, 0.15)",
        "card": "0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.2)",
        "card-hover": "0 8px 16px -2px rgba(0, 0, 0, 0.5), 0 4px 8px -2px rgba(0, 0, 0, 0.3)",
      },
      transitionTimingFunction: {
        "bounce-out": "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
        "smooth": "cubic-bezier(0.4, 0, 0.2, 1)",
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in-out forwards",
        "slide-up": "slideUp 0.4s ease-out forwards",
        "slide-in-left": "slideInLeft 0.6s ease-out forwards",
        "slide-in-right": "slideInRight 0.6s ease-out forwards",
        "scale-in": "scaleIn 0.3s ease-out forwards",
        "pulse-soft": "pulseSoft 3s ease-in-out infinite",
        "marquee": "marquee 35s linear infinite",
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
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.95)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
