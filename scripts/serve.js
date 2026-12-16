import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function contentType(file) {
  return types[path.extname(file).toLowerCase()] || "application/octet-stream";
}

function cacheControl(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".html") return "no-cache";
  if ([".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".mp4", ".webm"].includes(ext)) {
    return "public, max-age=86400, must-revalidate";
  }
  return "public, max-age=3600, must-revalidate";
}

function safeFile(pathname) {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const rel = decoded.replace(/^[/\\]+/, "");
  if (rel.split(/[/\\]/).includes("..")) return null;
  const file = path.resolve(root, rel);
  const rootResolved = path.resolve(root);
  if (file !== rootResolved && !file.startsWith(rootResolved + path.sep)) return null;
  return file;
}

function send404(res) {
  const page = path.join(root, "404.html");
  fs.readFile(page, (error, body) => {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(error ? "Not found" : body);
  });
}

function streamFile(file, req, res) {
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      send404(res);
      return;
    }
    const size = stat.size;
    const type = contentType(file);
    const lastModified = stat.mtime.toUTCString();
    const baseHeaders = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl(file),
      "Last-Modified": lastModified,
    };

    if (
      req.headers["if-modified-since"]
      && req.headers["if-modified-since"] === lastModified
      && !req.headers.range
    ) {
      res.writeHead(304, baseHeaders);
      res.end();
      return;
    }

    if (req.method === "HEAD") {
      res.writeHead(200, { ...baseHeaders, "Content-Length": size });
      res.end();
      return;
    }

    const range = req.headers.range;
    if (!range) {
      res.writeHead(200, { ...baseHeaders, "Content-Length": size });
      fs.createReadStream(file).pipe(res);
      return;
    }

    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      res.end();
      return;
    }

    let start = match[1] ? Number.parseInt(match[1], 10) : 0;
    let end = match[2] ? Number.parseInt(match[2], 10) : size - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      res.end();
      return;
    }
    end = Math.min(end, size - 1);
    const chunk = end - start + 1;

    res.writeHead(206, {
      ...baseHeaders,
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": chunk,
    });
    fs.createReadStream(file, { start, end }).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  let file = safeFile(url.pathname);
  if (!file) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad path");
    return;
  }

  fs.stat(file, (error, stat) => {
    if (!error && stat.isDirectory()) {
      if (!url.pathname.endsWith("/")) {
        res.writeHead(301, { Location: `${url.pathname}/` });
        res.end();
        return;
      }
      file = path.join(file, "index.html");
    }
  streamFile(file, req, res);
  });
});

function lanAddresses() {
  const found = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      const ip4 = net.family === "IPv4" || net.family === 4;
      if (!ip4 || net.internal) continue;
      found.push(net.address);
    }
  }
  return found;
}

server.listen(port, "0.0.0.0", () => {
  console.log(`На этом компьютере: http://127.0.0.1:${port}/`);
  for (const address of lanAddresses()) {
    console.log(`С другого устройства в этой сети: http://${address}:${port}/`);
  }
});