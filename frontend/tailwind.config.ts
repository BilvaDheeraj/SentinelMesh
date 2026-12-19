import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void: "var(--void)",
        obsidian: "var(--obsidian)",
        holo: "var(--holo)",
        plasma: "var(--plasma)",
        "plasma-dim": "var(--plasma-dim)",
        quantum: "var(--quantum)",
        ember: "var(--ember)",
        amber: "var(--amber)",
        chrome: "var(--chrome)",
        "chrome-dim": "var(--chrome-dim)",
        "surface-1": "var(--surface-1)",
        "surface-2": "var(--surface-2)",
        "surface-3": "var(--surface-3)",
        "border-1": "var(--border-1)",
        "border-2": "var(--border-2)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        chat: ["var(--font-chat)", "IBM Plex Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "monospace"],
      },
      animation: {
        "spin-slow": "spin 12s linear infinite",
        "pulse-glow": "pulse-glow 3s ease-in-out infinite",
        float: "float-slow 6s ease-in-out infinite",
        scanline: "scanline 8s linear infinite",
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.95", transform: "scale(1.04)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        scanline: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
