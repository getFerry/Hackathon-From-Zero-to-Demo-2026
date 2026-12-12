import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// envDir: use the single root .env
export default defineConfig({ plugins: [react(), tailwindcss()], envDir: "../.." });
