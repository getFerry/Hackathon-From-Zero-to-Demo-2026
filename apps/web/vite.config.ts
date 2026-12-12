import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// envDir: use the single root .env
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: "../..",
  // same-origin /api so the session cookie needs no CORS
  server: { proxy: { "/api": "http://localhost:3000" } },
});
