const { build } = require("esbuild"),
  fs = require("node:fs"),
  path = require("node:path");
async function live(root, kind) {
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const css = "<style>" + read("style.css") + "</style>";
  if (kind === "html") return read("index.html").replace(/<link[^>]*>/, css);
  const code =
    kind === "react"
      ? 'import React from "react";import {createRoot} from "react-dom/client";import App from "./App.jsx";createRoot(document.getElementById("root")).render(<App/>);'
      : 'import {createApp} from "vue";import App from "./App.vue";createApp(App).mount("#root");';
  const result = await build({
    stdin: { contents: code, resolveDir: root, loader: "jsx" },
    write: false,
    bundle: true,
    nodePaths: [path.resolve("node_modules")],
    define: {
      "process.env.NODE_ENV": '"production"',
      __VUE_OPTIONS_API__: "true",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
    },
    loader: { ".css": "empty" },
    plugins: [
      {
        name: "fixture-vue",
        setup(b) {
          b.onLoad({ filter: /\.vue$/ }, ({ path: file }) => {
            const { parse, compileScript } = require("vue/compiler-sfc");
            const { descriptor } = parse(fs.readFileSync(file, "utf8"), {
              filename: file,
            });
            return {
              contents: compileScript(descriptor, {
                id: path.basename(file),
                inlineTemplate: true,
              }).content,
            };
          });
        },
      },
    ],
  });
  return (
    '<!doctype html><meta charset="utf-8">' +
    css +
    '<div id="root"></div><script>' +
    result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    "</script>"
  );
}
module.exports = live;
if (require.main === module) {
  const kind = process.argv[2] || "react";
  if (!["html", "react", "vue"].includes(kind))
    throw Error("html | react | vue");
  live(path.join(__dirname, "live", kind), kind).then((html) => {
    const server = require("node:http").createServer((req, res) =>
      res
        .writeHead(200, { "Content-Type": "text/html;charset=utf-8" })
        .end(html),
    );
    server.listen(0, "127.0.0.1", () =>
      console.log("http://127.0.0.1:" + server.address().port),
    );
  });
}
