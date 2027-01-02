const { build } = require("esbuild"),
  { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({ offline: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const source = await build({
      stdin: {
        contents: `
          import { choices, skin, ready } from "./src/library.js";
          import { materialTraits } from "./src/material-traits.js";
          window.report = ready.then(() =>
            ["按钮", "卡片", "输入框", "标签", "表格"].map(role => {
              const ids = choices(role);
              const tagged = ids.filter(id => Object.keys(materialTraits(skin(id))).length);
              return [role, ids.length, tagged.length];
            })
          );`,
        resolveDir: process.cwd(),
      },
      write: false,
      bundle: true,
      charset: "utf8",
    });
    await p.addScriptTag({ content: source.outputFiles[0].text });
    const report = await p.evaluate(() => window.report);
    assert.deepEqual(errors, []);
    assert.equal(report.length, 5);
    assert(report.every((x) => x[2] > 0 && x[2] <= x[1]));
    console.log(
      "Offline component tags PASS",
      report.map(([role, total, tagged]) => role + " " + tagged + "/" + total),
    );
  } finally {
    await b.close();
  }
})();
