import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

function clientRepo(root) {
  const given = process.env.YC_CLIENT;
  if (given) return given;
  for (const at of [path.join(root, "..", "yourcanvas-client"), path.join(process.env.HOME ?? "", "Documents", "random-dev", "yourcanvas-client")]) if (existsSync(at)) return at;
  return undefined;
}

export function serve(root, { dist = process.env.YC_DIST } = {}) {
  const client = clientRepo(root);
  const mounts = [
    ["/wall/", client && path.join(client, "src", "page", "wall")],
    ["/fonts/", client && path.join(client, "src", "page", "fonts")],
    ["/dist-alt/", dist],
    ["/", root],
  ];
  const server = createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    const [prefix, dir] = mounts.find(([p]) => url.startsWith(p));
    const file = dir && path.resolve(dir, "." + url.slice(prefix.length - 1));
    const inside = file && path.relative(path.resolve(dir), file);
    if (!file || inside === undefined || inside.startsWith("..") || path.isAbsolute(inside) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const { url } = await serve(root);
  console.log(`${url}/examples/view/index.html`);
}
