// Local preview server (no dependencies). Mimics static hosting: real files
// return 200, everything else returns 404.html with status 404.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("./public", import.meta.url)));
const port = Number(process.env.PORT) || 8404;
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

async function findFile(pathname) {
  let file = join(root, decodeURIComponent(pathname));
  if (file !== root && !file.startsWith(root + sep)) return null; // no escaping public/
  if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  await stat(file);
  return file;
}

createServer(async (request, response) => {
  let status = 200;
  let file = null;
  try {
    file = await findFile(new URL(`http://localhost${request.url}`).pathname);
  } catch {
    // Missing file or badly encoded address.
  }
  if (!file) {
    status = 404;
    file = join(root, "404.html");
  }
  const body = await readFile(file);
  response.writeHead(status, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
  response.end(request.method === "HEAD" ? undefined : body);
}).listen(port, () => console.log(`Lost Cluster running at http://localhost:${port}`));
