const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 8787);
const ROOT = __dirname;
const SITE = path.resolve(ROOT, "..");
const PRIVATE = path.join(ROOT, "private");
const PUBLIC = path.join(ROOT, "public");
const published = (process.env.CURSOR_APP_ID || "").trim() !== "";
const PUBLIC_PAGES = new Set(["/index.html", "/style.css", "/cgv.html"]);

const sessions = new Map();
const attempts = new Map();

function readSecret() {
  const fromEnv = (process.env.ADMIN_PASSWORD || "").trim();
  if (fromEnv) return fromEnv;
  if (!published) return (process.env.LOCAL_PREVIEW_PASSWORD || "").trim();
  return "";
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 4096) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const raw = part.slice(idx + 1).trim();
    try {
      out[name] = decodeURIComponent(raw);
    } catch {
      continue;
    }
  }
  return out;
}

function clientKey(req) {
  return req.socket.remoteAddress || "unknown";
}

function tooMany(req) {
  const key = clientKey(req);
  const now = Date.now();
  const row = attempts.get(key) || { count: 0, start: now };
  if (now - row.start > 15 * 60 * 1000) {
    row.count = 0;
    row.start = now;
  }
  attempts.set(key, row);
  return row.count >= 8;
}

function noteFail(req) {
  const key = clientKey(req);
  const row = attempts.get(key) || { count: 0, start: Date.now() };
  row.count += 1;
  attempts.set(key, row);
}

function passwordOk(given) {
  const expected = readSecret();
  if (!expected || !given) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function sessionOk(req) {
  const token = cookies(req).essor_session;
  if (!token) return false;
  const exp = sessions.get(token);
  if (!exp || exp < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function sameSite(req) {
  const site = req.headers["sec-fetch-site"];
  if (site) return site === "same-origin" || site === "none";
  const origin = req.headers.origin;
  return Boolean(origin) && origin !== "null";
}

function safeFile(base, rel) {
  const target = path.normalize(path.join(base, rel));
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

function insideDir(base, file) {
  const root = path.resolve(base);
  const target = path.resolve(file);
  return target === root || target.startsWith(root + path.sep);
}

function existingFile(base, rel) {
  const file = safeFile(base, rel);
  if (!file || !insideDir(base, file)) return null;
  try {
    if (!fs.statSync(file).isFile()) return null;
  } catch {
    return null;
  }
  return file;
}

function publicSiteFile(pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!rel.startsWith("/") || rel.includes("\0") || rel.includes("\\") || rel.includes("..")) return null;
  if (rel === "/") rel = "/index.html";
  if (PUBLIC_PAGES.has(rel)) return existingFile(SITE, rel.slice(1));
  if (!rel.startsWith("/assets/")) return null;
  const name = rel.slice("/assets/".length);
  if (!name || name.includes("/") || name.includes("..")) return null;
  return existingFile(path.join(SITE, "assets"), name);
}

function formationAlias(pathname) {
  return pathname === "/formation" || pathname.startsWith("/formation/");
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
};

function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      send(res, 404, "Introuvable");
      return;
    }
    send(res, 200, data, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    await handle(req, res);
  } catch {
    if (!res.headersSent) send(res, 400, "Demande invalide");
  }
});

async function handle(req, res) {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/login.css") {
    serveFile(res, path.join(PUBLIC, "login.css"));
    return;
  }

  if (req.method === "GET" && url.pathname === "/login") {
    if (sessionOk(req)) {
      send(res, 302, "", { Location: "/app" });
      return;
    }
    serveFile(res, path.join(PUBLIC, "login.html"));
    return;
  }

  if (req.method === "GET" && formationAlias(url.pathname)) {
    send(res, 302, "", { Location: "/login" });
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    const siteFile = publicSiteFile(url.pathname);
    if (siteFile) {
      serveFile(res, siteFile);
      return;
    }
  }

  if (req.method === "GET" && url.pathname === "/") {
    if (sessionOk(req)) {
      send(res, 302, "", { Location: "/app" });
      return;
    }
    serveFile(res, path.join(PUBLIC, "login.html"));
    return;
  }

  if (req.method === "POST" && url.pathname === "/login") {
    if (!sameSite(req)) {
      send(res, 302, "", { Location: "/login?erreur=origine" });
      return;
    }
    if (tooMany(req)) {
      send(res, 302, "", { Location: "/login?erreur=bloque" });
      return;
    }
    if (!readSecret()) {
      send(res, 503, "Le mot de passe de l’espace formation n’est pas encore configuré.");
      return;
    }
    let password = "";
    try {
      const raw = await readBody(req);
      password = new URLSearchParams(raw).get("password") || "";
    } catch {
      send(res, 400, "Demande invalide");
      return;
    }
    if (!passwordOk(password)) {
      noteFail(req);
      send(res, 302, "", { Location: "/login?erreur=1" });
      return;
    }
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, Date.now() + 12 * 60 * 60 * 1000);
    const secure = published ? "; Secure" : "";
    send(res, 302, "", {
      Location: "/app",
      "Set-Cookie": `essor_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${secure}`,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/logout") {
    if (!sameSite(req)) {
      send(res, 403, "Origine refusée");
      return;
    }
    const token = cookies(req).essor_session;
    if (token) sessions.delete(token);
    send(res, 302, "", {
      Location: "/login",
      "Set-Cookie": "essor_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
    });
    return;
  }

  if (!sessionOk(req)) {
    send(res, 302, "", { Location: "/login" });
    return;
  }

  if (req.method === "GET" && url.pathname === "/app") {
    serveFile(res, path.join(PRIVATE, "app.html"));
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/app/")) {
    let rel;
    try {
      rel = decodeURIComponent(url.pathname.slice("/app/".length));
    } catch {
      send(res, 400, "Chemin refusé");
      return;
    }
    if (!rel || rel.includes("\0") || rel.includes("\\") || rel.includes("..") || rel.includes("/")) {
      send(res, 400, "Chemin refusé");
      return;
    }
    const file = existingFile(PRIVATE, rel);
    if (!file) {
      send(res, 400, "Chemin refusé");
      return;
    }
    serveFile(res, file);
    return;
  }

  send(res, 404, "Introuvable");
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`formation listening on ${PORT}`);
});
