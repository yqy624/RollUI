const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  url = require("node:url");
module.exports = async function run(test, address) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 980 },
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && r.url() !== address) errors.push(r.url());
    });
    await p.goto(address || url.pathToFileURL(path.resolve("index.html")).href);
    if (!address) await p.click("#samples button");
    const snap = async (name) => {
      if (process.env.ROLLUI_SHOTS)
        await p.screenshot({
          path: path.join(process.env.ROLLUI_SHOTS, name + ".png"),
        });
    };
    await test(p, assert, snap);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
};
