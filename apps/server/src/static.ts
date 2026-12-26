import { createReadStream, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2",
};
type App = { use: (handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void };

/** Serves the built web client from the same port as the multiplayer server. */
export function serveClient(directory: string) {
  const root = resolve(directory);
  const isFile = (path: string) => { try { return statSync(path).isFile(); } catch { return false; } };
  return (app: App) => app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    let path: string;
    try { path = decodeURIComponent((req.url ?? "/").split("?")[0]!); } catch { return next(); }
    const file = resolve(join(root, path === "/" ? "index.html" : path));
    if (!file.startsWith(root + sep) || path.includes("\0") || !isFile(file)) return next();
    res.writeHead(200, {
      "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      // Built assets carry a content hash; the page itself must always be revalidated.
      "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(file).pipe(res);
  });
}
