import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/modules/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: "#126344",
          deep: "#0B402C",
          soft: "#187350"
        },
        primary: {
          DEFAULT: "#126344",
          hover: "#0B402C",
          soft: "#EDF4F0"
        },
        accent: {
          DEFAULT: "#126344",
          soft: "#F2F6F3"
        },
        ink: "#111817",
        muted: "#525D58",
        canvas: "#FFFFFF",
        surface: "#F5F7F5",
        success: {
          DEFAULT: "#126344",
          soft: "#EAF3EE"
        },
        warning: {
          DEFAULT: "#7A4F01",
          soft: "#FBF5E8"
        },
        danger: {
          DEFAULT: "#B33025",
          soft: "#FCEFED"
        },
        border: "#E4E9E5"
      },
      fontFamily: {
        sans: [
          "Inter",
          "Noto Sans Bengali",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif"
        ]
      },
      borderRadius: {
        control: "8px",
        card: "12px"
      },
      transitionDuration: {
        DEFAULT: "200ms",
        fast: "150ms",
        slow: "250ms"
      }
    }
  },
  plugins: []
};

export default config;
