export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: "var(--primary)",
        surface: "var(--surface)",
        ink: "var(--text)",
      },
      fontFamily: { sans: ["Space Grotesk", "sans-serif"] },
      borderRadius: { lg: "16px" },
    },
  },
  plugins: [],
};
