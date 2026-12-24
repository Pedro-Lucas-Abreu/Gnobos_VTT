import {defineConfig} from "vite";
import {fileURLToPath} from "node:url";

// Standalone production build. Does not modify the shared game entrypoint or configuration.
const root=fileURLToPath(new URL(".",import.meta.url));
export default defineConfig({
  root,
  base:"./",
  build:{
    outDir:fileURLToPath(new URL("../../../dist/map-preview",import.meta.url)),
    emptyOutDir:true,
    rollupOptions:{input:fileURLToPath(new URL("./preview.html",import.meta.url))},
  },
});
