import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // Scoped alias so FreshShare modules merged into this single frontend keep
      // their existing imports while the Waste-Hunter app keeps relative imports.
      "@": fileURLToPath(new URL("./src/freshshare", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        freshshare: fileURLToPath(new URL("./freshshare.html", import.meta.url)),
      },
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          data: ["@tanstack/react-query", "axios"],
          maps: ["leaflet", "react-leaflet"],
        },
      },
    },
  },
});
