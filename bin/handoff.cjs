const { selectionPayload, instructions } = require("./selection.cjs");
const { verifySourceIntegrity } = require("../src/source-patch.js");
const { buildTokensCSS } = require("../src/guardrails.js");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 32);
const required = [
  "design.json",
  "changes.json",
  "constraints.json",
  "tokens.css",
  "DESIGN.md",
];
const png = /^preview\/(390|768|1440)\.png$/;

function matchesSource(d, initial) {
  const project = initial.files ? JSON.stringify(initial.files) : initial.raw;
  return (
    d.page.projectDigest === hash(project) &&
    (initial.files || [[initial.name, initial.raw]]).some(
      ([file, text]) =>
        /\.(html?|[jt]sx|vue)$/i.test(file) &&
        hash(text) === d.page.sourceDigest,
    )
  );
}
function verify(files, id) {
  if (
    !files ||
    !required.every((k) => typeof files[k] === "string") ||
    Object.keys(files).some((k) => !required.includes(k) && !png.test(k))
  )
    throw Error("invalid");
  const d = JSON.parse(files["design.json"]);
  if (
    d.kind !== "rollui.design" ||
    d.version !== 1 ||
    d.selectionId !== id ||
    hash(selectionPayload(d)) !== id
  )
    throw Error("mismatch");
  const { changes, constraints } = instructions(d);
  for (const [file, body] of [
    ["changes.json", { changes }],
    ["constraints.json", constraints],
  ]) {
    if (
      !require("node:util").isDeepStrictEqual(JSON.parse(files[file]), {
        version: 1,
        selectionId: id,
        ...body,
      })
    )
      throw Error("mismatch");
  }
  return d;
}
function persist(root, session, files) {
  let dir = root;
  for (const name of [".rollui", "handoffs"]) {
    dir = path.join(dir, name);
    try {
      fs.mkdirSync(dir, { mode: 0o700 });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    if (!fs.lstatSync(dir).isDirectory() || fs.realpathSync(dir) !== dir)
      throw Error("unsafe");
  }
  const dest = path.join(dir, session);
  const staging = fs.mkdtempSync(path.join(dir, ".pending-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      let bytes = text;
      if (png.test(name)) {
        if (!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(text))
          throw Error("invalid");
        fs.mkdirSync(path.join(staging, "preview"), { recursive: true });
        bytes = Buffer.from(text.split(",")[1], "base64");
      }
      fs.writeFileSync(path.join(staging, name), bytes, {
        flag: "wx",
        mode: 0o600,
      });
    }
    fs.renameSync(staging, dest);
    return dest;
  } catch (e) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw e;
  }
}

async function receive(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024 * 1024) throw Error("too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function session({ server, root, targetFile, initial, reload, wait, timeout }) {
  const id = randomUUID(),
    key = randomUUID();
  let busy = false,
    finished = false;
  const timer = setTimeout(() => finish("timeout"), timeout * 1000);
  function finish(status, data = {}) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    console.log(JSON.stringify({ status, session: id, ...data }));
    if (wait || status !== "confirmed") {
      if (status !== "confirmed") process.exitCode = 2;
      server.close();
      server.closeIdleConnections?.();
    }
  }
  process.once("SIGINT", () => finish("cancelled"));
  async function handle(req, res) {
    const send = (code, status) =>
      res
        .writeHead(code, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        })
        .end(JSON.stringify({ status }));
    if (
      req.headers.origin !== "http://" + req.headers.host ||
      req.method !== "POST" ||
      !req.url.startsWith("/session/" + key + "/")
    )
      return send(404, "invalid");
    const action = req.url.split("/").at(-1);
    if (busy || finished) return send(409, "duplicate");
    if (["cancelled", "closed"].includes(action)) {
      send(200, action);
      finish(action);
      return;
    }
    const isJson = /^application\/json\b/i.test(
      req.headers["content-type"] || "",
    );
    if (action === "patch" && isJson) {
      busy = true;
      try {
        const {
          file: rawTargetRel,
          patchedSource,
          tokensCss,
        } = await receive(req);
        const targetRel =
          typeof rawTargetRel === "string" && rawTargetRel.trim()
            ? rawTargetRel.trim()
            : !initial.files && initial.name
              ? initial.name
              : "";
        if (
          !targetRel ||
          targetRel.split(/[\\/]/).includes("..") ||
          typeof patchedSource !== "string" ||
          !patchedSource.trim() ||
          patchedSource.length > 2097152
        )
          return send(400, "invalid");
        let resolvedFile = null;
        if (initial.files) {
          const entry = initial.files.find(([p]) => p === targetRel);
          if (!entry) return send(404, "mismatch");
          resolvedFile = path.resolve(root, targetRel);
        } else if (
          initial.name &&
          path.basename(targetRel) === initial.name
        ) {
          resolvedFile = targetFile || path.resolve(root, initial.name);
        }
        const realRoot = fs.realpathSync(root);
        const realTarget =
          resolvedFile && fs.existsSync(resolvedFile)
            ? fs.realpathSync(resolvedFile)
            : null;
        if (
          !realTarget ||
          (realTarget !== realRoot &&
            !realTarget.startsWith(realRoot + path.sep))
        )
          return send(404, "mismatch");
        const diskOriginal = fs.readFileSync(realTarget, "utf8");
        const check = verifySourceIntegrity(diskOriginal, patchedSource);
        if (!check.ok) {
          return res
            .writeHead(422, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            })
            .end(
              JSON.stringify({
                status: "unsafe_patch",
                missing: check.missing,
              }),
            );
        }
        const backupPath = realTarget + ".rollui.bak";
        if (!fs.existsSync(backupPath)) {
          fs.writeFileSync(backupPath, diskOriginal, "utf8");
        }
        fs.writeFileSync(realTarget, patchedSource, "utf8");
        let tokensFile = null;
        if (patchedSource.includes("var(--rui-")) {
          const tokensDir = path.dirname(realTarget);
          const tokensPath = path.join(tokensDir, "rollui-tokens.css");
          const realTokensDir = fs.realpathSync(tokensDir);
          if (
            realTokensDir === realRoot ||
            realTokensDir.startsWith(realRoot + path.sep)
          ) {
            const cssContent =
              typeof tokensCss === "string" && tokensCss.trim()
                ? tokensCss
                : buildTokensCSS({});
            fs.writeFileSync(tokensPath, cssContent, "utf8");
            tokensFile =
              path.relative(realRoot, tokensPath).replaceAll("\\", "/") ||
              "rollui-tokens.css";
          }
        }
        initial = await reload().catch(() => initial);
        return res
          .writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          })
          .end(
            JSON.stringify({
              status: "patched",
              file: targetRel,
              backup: path.basename(backupPath),
              ...(tokensFile ? { tokensFile } : {}),
              hooksKept: check.hooksKept,
              eventsKept: check.eventsKept,
            }),
          );
      } catch {
        return send(400, "invalid");
      } finally {
        busy = false;
      }
    }
    if (action !== "confirm" || !isJson) return send(400, "invalid");
    busy = true;
    try {
      const { files, selectionId } = await receive(req);
      const d = verify(files, selectionId);
      if (!matchesSource(d, initial)) return send(409, "mismatch");
      const current = await reload().catch(() => null);
      if (!current || JSON.stringify(current) !== JSON.stringify(initial)) {
        send(409, "stale");
        finish("stale");
        return;
      }
      if (finished) return send(409, "expired");
      const directory = persist(root, id, files);
      send(200, "confirmed");
      finish("confirmed", { selectionId, directory });
    } catch (e) {
      send(400, e.message === "mismatch" ? "mismatch" : "invalid");
    } finally {
      busy = false;
    }
  }
  return { id, key, handle };
}
module.exports = { session, verify, matchesSource, required };
