import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#03070f",
          900: "#060d1e",
          800: "#0a1628",
          700: "#0f2040",
          600: "#1a3a6e",
        },
        campaign: {
          red: "#c41e3a",
          "red-dark": "#8b1528",
          gold: "#d4a843",
        },
      },
    },
  },
  plugins: [],
};
export default config;
