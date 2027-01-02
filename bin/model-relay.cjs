// Only enabled by an explicit CLI destination. The browser cannot change the
// host or path, forward non-Bearer credentials, or follow redirects.
function isValidOctet(n) {
  return /^\d{1,3}$/.test(n) && Number(n) >= 0 && Number(n) <= 255;
}

function isAllowedHttpHost(rawHost) {
  const host = String(rawHost || "").toLowerCase();
  if (
    host === "localhost" ||
    host === "[::1]" ||
    host === "::1" ||
    host === "host.docker.internal" ||
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.local$/.test(host)
  ) {
    return true;
  }
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every(isValidOctet)) return false;
  const [a, b] = parts.map(Number);
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 10) return true; // 10.0.0.0/8 LAN
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 LAN
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 LAN
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 Tailscale / CGNAT
  return false;
}

function destination(value) {
  const u = new URL(value);
  const protoOk =
    u.protocol === "https:" ||
    (u.protocol === "http:" && isAllowedHttpHost(u.hostname));
  if (
    !protoOk ||
    !u.hostname ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname.includes("..") ||
    !/^\/(?:[\w.-]+\/)*v1(?:\/chat\/completions)?\/?$/.test(u.pathname)
  )
    throw Error(
      "Expected a localhost / LAN / Tailscale / .local / host.docker.internal HTTP URL or HTTPS OpenAI-compatible URL ending in /v1 or /v1/chat/completions",
    );
  const basePath = u.pathname
    .replace(/\/chat\/completions\/?$/, "")
    .replace(/\/+$/, "");
  return u.origin + basePath + "/chat/completions";
}

function forwardHeaders(req, jsonBody = false) {
  const headers = jsonBody ? { "content-type": "application/json" } : {};
  const auth = req.headers.authorization;
  if (typeof auth === "string" && /^Bearer\s+\S+$/i.test(auth.trim())) {
    headers.authorization = auth.trim();
  }
  return headers;
}

async function models(req, res, url) {
  const expectedOrigin = "http://" + req.headers.host;
  const sameOrigin =
    (!req.headers.origin || req.headers.origin === expectedOrigin) &&
    (!req.headers["sec-fetch-site"] ||
      req.headers["sec-fetch-site"] === "same-origin");
  if (
    req.method !== "GET" ||
    !sameOrigin ||
    req.headers["x-rollui-model"] !== "confirmed"
  )
    return res.writeHead(403).end();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 15000);
  res.on("close", () => c.abort());
  try {
    const target = url.replace(/\/chat\/completions\/?$/, "/models");
    const upstream = await fetch(target, {
      method: "GET",
      signal: c.signal,
      redirect: "error",
      headers: forwardHeaders(req, false),
    });
    if (!upstream.ok) return res.writeHead(upstream.status).end();
    let length = 0;
    const chunks = [];
    for await (const part of upstream.body) {
      if ((length += part.length) > 262144) throw Error("size");
      chunks.push(part);
    }
    res
      .writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      })
      .end(Buffer.concat(chunks));
  } catch {
    if (!res.destroyed) res.writeHead(502).end();
  } finally {
    clearTimeout(timer);
  }
}

async function relay(req, res, url) {
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://" + req.headers.host ||
    !/^application\/json\b/i.test(req.headers["content-type"] || "") ||
    req.headers["x-rollui-model"] !== "confirmed"
  )
    return res.writeHead(403).end();
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 120000);
  res.on("close", () => c.abort());
  try {
    let length = 0;
    const chunks = [];
    for await (const part of req) {
      if ((length += part.length) > 12 * 1024 * 1024)
        return res.writeHead(413).end();
      chunks.push(part);
    }
    const body = Buffer.concat(chunks);
    const request = JSON.parse(body);
    if (
      typeof request.model !== "string" ||
      request.stream !== false ||
      !Array.isArray(request.messages) ||
      request.messages.length !== 2
    )
      return res.writeHead(400).end();
    const upstream = await fetch(url, {
      method: "POST",
      body,
      signal: c.signal,
      redirect: "error",
      headers: forwardHeaders(req, true),
    });
    if (!upstream.ok) {
      const errChunks = [];
      let errLen = 0;
      if (upstream.body) {
        try {
          for await (const part of upstream.body) {
            errLen += part.length;
            if (errLen > 16384) break;
            errChunks.push(part);
          }
        } catch {}
      }
      return res
        .writeHead(upstream.status, {
          "Content-Type":
            upstream.headers.get("content-type") || "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        })
        .end(Buffer.concat(errChunks));
    }
    length = 0;
    chunks.length = 0;
    for await (const part of upstream.body) {
      if ((length += part.length) > 4 * 1024 * 1024) throw Error("size");
      chunks.push(part);
    }
    res
      .writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      })
      .end(Buffer.concat(chunks));
  } catch {
    if (!res.destroyed) res.writeHead(502).end();
  } finally {
    clearTimeout(timer);
  }
}
module.exports = { destination, relay, models };
