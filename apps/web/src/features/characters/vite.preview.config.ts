import { defineConfig } from "vite";
import { resolve } from "node:path";
export default defineConfig({build:{outDir:"dist/characters-preview",rollupOptions:{input:resolve(import.meta.dirname,"preview.html")}}});
