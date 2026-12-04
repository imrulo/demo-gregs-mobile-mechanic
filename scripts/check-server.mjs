import { createServer } from "node:http";
import { once } from "node:events";
import { readFile, readdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import config from "../checks.config.json" with { type: "json" };

const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".txt": "text/plain", ".svg": "image/svg+xml", ".xml": "application/xml",
  ".json": "application/json", ".ico": "image/x-icon", ".png": "image/png",
  ".webp": "image/webp", ".jpeg": "image/jpeg", ".jpg": "image/jpeg",
  ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff",
};

// Only the pathname forms this static export uses; fail on unsupported syntax.
// In particular, do not hardcode the headers we are supposed to be testing.
function headerRules(raw) {
  const rules = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (/^\/[^*:\s]*\*?$/.test(line)) {
      rules.push({ path: line, headers: {} });
      continue;
    }
    const header = line.match(/^\s+([\w-]+):\s*(.+)$/);
    if (!header || !rules.length) throw Error(`Unsupported _headers line: ${line}`);
    rules.at(-1).headers[header[1].toLowerCase()] = header[2];
  }
  return rules;
}

function encodingFor(header) {
  const supported = new Map();
  for (const part of (header ?? "").split(",")) {
    const [encoding, q] = part.trim().toLowerCase().split(/\s*;\s*q=/);
    supported.set(encoding, q === undefined ? 1 : Number(q));
  }
  const quality = (name) => supported.get(name) ?? supported.get("*") ?? 0;
  return ["br", "gzip"].sort((a, b) => quality(b) - quality(a)).find(name => quality(name) > 0);
}

// Snapshot the built files and compress before listening: Lighthouse never
// measures a dev server, a rebuild, or on-demand Brotli CPU time.
export async function startExportServer(root = config.exportDir) {
  const files = new Map();
  async function load(relative) {
    for (const item of await readdir(join(root, relative), { withFileTypes: true })) {
      const path = join(relative, item.name);
      if (item.isDirectory()) await load(path);
      else if (item.isFile() && path !== "_headers") {
        const bytes = await readFile(join(root, path));
        const type = mime[extname(path)] ?? "application/octet-stream";
        const compress = /^(text\/|image\/svg|application\/(json|xml))/.test(type);
        files.set("/" + path.split("\\").join("/"), {
          type, identity: bytes,
          ...(compress && {
            br: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }),
            gzip: gzipSync(bytes),
          }),
        });
      }
    }
  }
  await load("");
  for (const required of ["/index.html", "/404.html"]) {
    if (!files.has(required)) throw Error(`Missing ${root}${required}; run npm run build first`);
  }
  const rules = headerRules(await readFile(join(root, "_headers"), "utf8"));
  const server = createServer((request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    let path;
    try {
      path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }
    const found = files.get(path) || files.get(path.replace(/\/?$/, "/index.html")) || files.get(`${path}.html`);
    const file = found || files.get("/404.html");
    const headers = {};
    for (const rule of rules) {
      if (rule.path.endsWith("*") ? path.startsWith(rule.path.slice(0, -1)) : path === rule.path) {
        Object.assign(headers, rule.headers);
      }
    }
    const encoding = file.br && encodingFor(request.headers["accept-encoding"]);
    const body = file[encoding || "identity"];
    if (file.br) headers.vary = "Accept-Encoding";
    if (encoding) headers["content-encoding"] = encoding;
    response.writeHead(found ? 200 : 404, {
      ...headers, "content-type": file.type, "content-length": body.byteLength,
    });
    response.end(request.method === "HEAD" ? undefined : body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}
