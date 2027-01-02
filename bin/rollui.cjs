#!/usr/bin/env node
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const usage =
  "Usage / 用法: npx rollui-cli [file|folder] [--handoff [--wait] [--timeout seconds]] [--model-url http://LAN-IP:PORT/v1] [--port 0] [--no-open]\n       rollui-cli lint [file|folder] [--design <design.json|DESIGN.md>] [--max-slop <score>] [--json]\n       rollui-cli guard [folder] --from <design.json> [--force]\n       rollui-cli verify <design.json> [file|folder]\n       rollui-cli review <review.json> [--no-open]\nLocal preview & Anti-AI-Slop gate / 本地预览与去 AI 味工程门禁 HTML, JSX, TSX, Vue, CSS (≤5 MB)\n--version  --help";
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
  if (args.includes("--version"))
    return console.log(require("../package.json").version);
  if (args.includes("--help")) return console.log(usage);
  if (args[0] === "lint")
    return require("./lint.cjs").runLint(args.slice(1));
  if (args[0] === "guard")
    return require("./lint.cjs").runGuard(args.slice(1));
  const reviewing =
    args[0] === "review" && args.length > 1 && !args[1].startsWith("-");
  if (reviewing) args.shift();
  const verifying =
    !reviewing &&
    args[0] === "verify" &&
    args.length > 1 &&
    !args[1].startsWith("-");
  if (verifying) args.shift();
  const designPath = verifying ? fs.realpathSync(args.shift()) : null;
  let modelUrl, handoff = false,
    wait = false,
    timeout = 1800,
    port = 0,
    file;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--no-open") continue;
    if (arg === "--handoff") {
      handoff = true;
      continue;
    }
    if (arg === "--wait") {
      wait = true;
      continue;
    }
    if (arg === "--timeout") {
      timeout = Number(args[++i]);
      if (!Number.isInteger(timeout) || timeout < 1 || timeout > 86400)
        throw Error(usage);
      continue;
    }
    if (arg === "--model-url") {
      modelUrl=require("./model-relay.cjs").destination(args[++i]);
      continue;
    }
    if (arg === "--port") {
      if (!/^\d+$/.test(args[++i]) || +args[i] > 65535) throw Error(usage);
      port = +args[i];
    } else if (arg.startsWith("-") || file) throw Error(usage);
    else file = arg;
  }
  let page = fs.readFileSync(path.resolve(__dirname, "../index.html"), "utf8");
  if (wait && !handoff) throw Error(usage);
  if (verifying && handoff) throw Error(usage);
  if ((handoff || verifying) && !file) file = ".";
  let channel, options, boot;
  if (reviewing) {
    if (handoff || !file) throw Error(usage);
    boot = {
      review: require("./review.cjs").readReview(fs.realpathSync(file)),
    };
  } else if (file) {
    file = fs.realpathSync(file);
    const stat = fs.statSync(file);
    if (
      !stat.isDirectory() &&
      (!stat.isFile() ||
        !/\.(html?|[jt]sx|vue)$/i.test(file) ||
        !stat.size ||
        stat.size > 5242880)
    )
      throw Error(usage);
    const reload = async () =>
      stat.isDirectory()
        ? directory(file)
        : {
            name: path.basename(file),
            raw: new TextDecoder("utf8", { fatal: true }).decode(
              fs.readFileSync(file),
            ),
          };
    boot = await reload();
    if (verifying) {
      if (path.basename(designPath) !== "design.json") throw Error(usage);
      const { matchesSource, verify, required } = require("./handoff.cjs");
      const files = {};
      for (const name of required)
        files[name] = fs.readFileSync(
          path.join(path.dirname(designPath), name),
          "utf8",
        );
      const d = verify(files, JSON.parse(files["design.json"]).selectionId);
      const fresh = matchesSource(d, boot);
      if (!fresh) process.exitCode = 2;
      return console.log(
        JSON.stringify({
          status: fresh ? "current" : "stale",
          selectionId: d.selectionId,
        }),
      );
    }
    if (handoff)
      options = {
        root: stat.isDirectory() ? file : path.dirname(file),
        targetFile: stat.isFile() ? file : null,
        initial: boot,
        reload,
        wait,
        timeout,
      };
  }
  const server = http.createServer((req, res) => {
    const allowedHost =
      req.headers.host === address ||
      req.headers.host === "localhost:" + server.address()?.port;
    if (!allowedHost) return res.writeHead(404).end();
    if (modelUrl && req.url === "/model/models")
      return require("./model-relay.cjs").models(req, res, modelUrl);
    if (modelUrl && req.url==="/model/chat/completions")
      return require("./model-relay.cjs").relay(req,res,modelUrl);
    if (channel && req.method === "POST") return channel.handle(req, res);
    if (req.url !== "/" || req.method !== "GET")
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
  if (options) {
    channel = require("./handoff.cjs").session({ ...options, server });
    boot = { ...boot, handoff: { id: channel.id, key: channel.key } };
  }
  if(modelUrl)boot={...boot,modelUrl};
  if (boot) {
    const data = JSON.stringify(boot).replaceAll("<", "\\u003c");
    page = page.replace(
      "<body>",
      () =>
        '<body><script type="application/json" id="boot">' + data + "</script>",
    );
  }
  let address;
  server.listen(port, "127.0.0.1", () => {
    address = "127.0.0.1:" + server.address().port;
    const url = "http://" + address + "/";
    console.log(url);
    if (channel)
      console.log(
        JSON.stringify({ status: "waiting", session: channel.id, url }),
      );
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
