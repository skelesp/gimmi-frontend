// Serves the build in dist/gimmi on http://localhost:4200 with a fallback to index.html, so the visual test can run
// against the build of a branch (sc-3752). http://localhost:4200 is in ALLOWED_ORIGINS of the test API.
// The files are listed once at the start; a request only looks up its path in that list, so it never builds a path
// on disk itself. Usage: node e2e/serve-dist.ts [folder] [port]
import { createReadStream, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? 'dist/gimmi');
const port = Number(process.argv[3] ?? 4200);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.avif': 'image/avif', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain'
};

/** URL path ("/assets/logo.png") to the file on disk, for every file in the build. */
const files = new Map<string, string>(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const file = join(entry.parentPath, entry.name);
      return ['/' + relative(root, file).split(sep).join('/'), file] as const;
    })
);
const index = files.get('/index.html');
if (!index) throw new Error(`No index.html in ${root}`);

createServer((request, response) => {
  let path = (request.url ?? '/').split('?')[0];
  try { path = decodeURIComponent(path); } catch { /* keep the raw path; it matches no file */ }
  const file = files.get(path) ?? index;
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, 'localhost', () => console.log(`Serving ${files.size} files from ${root} on http://localhost:${port}`));
