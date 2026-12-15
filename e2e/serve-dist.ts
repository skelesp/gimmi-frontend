// Serves the build in dist/gimmi on http://localhost:4200 with a fallback to index.html, so the visual test can run
// against the build of a branch (sc-3752). http://localhost:4200 is in ALLOWED_ORIGINS of the test API.
// Usage: node e2e/serve-dist.ts [folder] [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'dist/gimmi');
const port = Number(process.argv[3] ?? 4200);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.avif': 'image/avif', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain'
};

createServer((request, response) => {
  const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  let file = normalize(join(root, path));
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, 'localhost', () => console.log(`Serving ${root} on http://localhost:${port}`));
