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
          DEFAULT: "#123D2B",
          deep: "#0D2D20",
          soft: "#1A523B"
        },
        primary: {
          DEFAULT: "#24734B",
          hover: "#1C5C3C",
          soft: "#E7F2EC"
        },
        accent: {
          DEFAULT: "#E8B75B",
          soft: "#FBF3E2"
        },
        ink: "#252B28",
        muted: "#5A6560",
        canvas: "#F5F7F2",
        surface: "#FFFFFF",
        success: {
          DEFAULT: "#1E7F4F",
          soft: "#E8F5EE"
        },
        warning: {
          DEFAULT: "#8A5A00",
          soft: "#FDF4E0"
        },
        danger: {
          DEFAULT: "#B8352A",
          soft: "#FCECEB"
        },
        border: "#DCE2DB"
      },
      fontFamily: {
        sans: [
          "Noto Sans",
          "Noto Sans Bengali",
          "system-ui",
          "-apple-system",
          "sans-serif"
        ]
      },
      borderRadius: {
        control: "8px",
        card: "14px"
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
