#!/usr/bin/env node
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const usage =
  "Usage / 用法: npx rollui-cli [file|folder] [--port 0] [--no-open]\nLocal preview / 本地预览 HTML, JSX, TSX, Vue (≤5 MB)\n--version  --help";
const { ignored, priority, collect, page: pageType } = require("./project.cjs");
async function directory(root) {
  const items = [];
  function visit(dir) {
    for (const e of fs.readdirSync(path.join(root, dir), {
      withFileTypes: true,
    })) {
      const rel = dir + e.name,
        full = path.join(root, rel);
      if (e.isDirectory() && !ignored.test(e.name)) visit(rel + "/");
      if (e.isFile() && priority(rel) != null)
        items.push({
          path: rel,
          size: fs.statSync(full).size,
          read: () => fs.readFileSync(full),
        });
    }
  }
  visit("");
  const files = await collect(items);
  if (!files.some(([p]) => pageType.test(p))) throw Error(usage);
  return { files };
}
async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--version")) return console.log("1.0.0");
  if (args.includes("--help")) return console.log(usage);
  let port = 0,
    file;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--no-open") continue;
    if (arg === "--port") {
      if (!/^\d+$/.test(args[++i]) || +args[i] > 65535) throw Error(usage);
      port = +args[i];
    } else if (arg.startsWith("-") || file) throw Error(usage);
    else file = arg;
  }
  let page = fs.readFileSync(path.resolve(__dirname, "../index.html"), "utf8");
  if (file) {
    const stat = fs.statSync(file);
    if (
      !stat.isDirectory() &&
      (!stat.isFile() ||
        !/\.(html?|[jt]sx|vue)$/i.test(file) ||
        !stat.size ||
        stat.size > 5242880)
    )
      throw Error(usage);
    const data = JSON.stringify(
      stat.isDirectory()
        ? await directory(file)
        : {
            name: path.basename(file),
            raw: new TextDecoder("utf8", { fatal: true }).decode(
              fs.readFileSync(file),
            ),
          },
    ).replaceAll("<", "\\u003c");
    page = page.replace(
      "<body>",
      () =>
        '<body><script type="application/json" id="boot">' + data + "</script>",
    );
  }
  const server = http.createServer((req, res) => {
    if (req.headers.host !== address || req.url !== "/" || req.method !== "GET")
      return res.writeHead(404).end();
    res
      .writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
        "Cross-Origin-Resource-Policy": "same-origin",
      })
      .end(page);
  });
  let address;
  server.listen(port, "127.0.0.1", () => {
    address = "127.0.0.1:" + server.address().port;
    const url = "http://" + address + "/";
    console.log(url);
    if (!args.includes("--no-open")) {
      const [command, ...params] =
        process.platform === "win32"
          ? ["rundll32", "url.dll,FileProtocolHandler"]
          : [process.platform === "darwin" ? "open" : "xdg-open"];
      spawn(command, [...params, url], { stdio: "ignore", detached: true })
        .on("error", () => console.error(url))
        .unref();
    }
  });
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
