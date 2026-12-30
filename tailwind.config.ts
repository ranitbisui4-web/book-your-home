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
        primary: {
          DEFAULT: "#0F6E5B",
          hover: "#0B5849",
          soft: "#E6F3F0"
        },
        accent: {
          DEFAULT: "#F2A33A",
          soft: "#FEF5E7"
        },
        ink: "#1C2321",
        muted: "#5B6661",
        canvas: "#F6F7F5",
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
          DEFAULT: "#C0392B",
          soft: "#FCECEB"
        },
        border: "#DCE2DF"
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
