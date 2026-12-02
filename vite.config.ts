import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  base: './', // Très important pour que GitHub Pages trouve les fichiers CSS/JS
  plugins: [react(), tailwindcss()], // Build standard (multi-fichiers, plus professionnel)
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
