import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0F766E",
        "primary-dark": "#115E59",
        secondary: "#6B7280",
        background: "#F9FAFB",
        surface: "#FFFFFF",
        success: "#15803D",
        warning: "#D97706",
        error: "#B91C1C",
        info: "#1D4ED8",
        muted: "#9CA3AF",
        status: {
          antre: "#FBBF24",
          dikerjakan: "#3B82F6",
          sparepart: "#F59E0B",
          approval: "#EF4444",
          selesai: "#22C55E",
          diambil: "#6B7280",
          dibatalkan: "#9CA3AF",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "12px",
        btn: "8px",
        input: "8px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(0, 0, 0, 0.1)",
      },
      spacing: {
        "container-mobile": "16px",
        "container-tablet": "24px",
      },
    },
  },
  plugins: [],
};

export default config;
