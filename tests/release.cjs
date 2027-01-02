const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const site = "https://rollui.test/";
    const ctx = await b.newContext({
      locale: "en-US",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await ctx.route("**/*", (r) =>
      r.request().url().startsWith(site)
        ? r.fulfill({ path: "index.html", contentType: "text/html" })
        : r.abort(),
    );
    const p = await ctx.newPage();
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (s) => p.click(s);
    const snap = async (n) => {
      if (process.env.SNAP)
        await p.screenshot({ path: process.env.SNAP + "/" + n + ".png" });
    };
    await p.goto(site);
    assert.equal(await p.innerText("#choose"), "Choose file");
    await click("#lang");
    assert.equal(await p.innerText("#choose"), "选择文件");
    await p.reload();
    assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
    await click("#lang");
    await snap("en");
    await click("#samples button");
    await p.locator("#range").fill("100");
    await p.click("#roll");
    const f = p.frameLocator("#viewport iframe");
    await f.locator("h1").click({button:"right"});
    await click("#versions");
    await p.waitForTimeout(200);
    await snap("editor");
    await click("#versions");
    await click("#share");
    await click("[data-tab=prompt]");
    const text = await p.inputValue("#code");
    for (const pattern of [
      /#\w{6}/,
      /LOCKED/,
      /Navigation/,
      /Card grid/,
      /Galaxy\//,
      /border-radius/,
      /React/,
    ])
      assert.match(text, pattern);
    assert.doesNotMatch(text, /财务概览|Orbit|<div|<script/);
    await click("#copyCode");
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), text);
    await snap("prompt");
    const clipboard = () => p.evaluate(() => navigator.clipboard.readText());
    for (const kind of ["portable", "part"]) {
      await click("[data-tab=" + kind + "]");
      await p.selectOption("#linkSample", "0");
      await click("#copyLink");
      await p.waitForFunction(
        () => document.querySelector("#shareDialog p").textContent === "Copied",
      );
      const link = await clipboard();
      assert(link.startsWith(site + "#sample=0&code=ROLL4-"));
      const another = await ctx.newPage();
      another.setDefaultTimeout(4000);
      await another.goto(link);
      await another.waitForSelector("#undo:enabled");
      assert.match(await another.innerText("#toast"), /Applied/);
      assert(
        await another
          .frameLocator("#viewport iframe")
          .locator("[data-rui]")
          .count(),
      );
      await another.close();
    }
    await p.keyboard.press("Escape");
    await click("#lang");
    await snap("editor-zh");
    await click("#share");
    await click("[data-tab=prompt]");
    assert.match(await p.inputValue("#code"), /锁定/);
    await p.keyboard.press("Escape");
    await click("#lang");
    await p.setViewportSize({ width: 390, height: 844 });
    await click("#share");
    await click("[data-tab=prompt]");
    await snap("mobile");
    assert(
      await p.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector("#shareDialog").scrollWidth <=
            document.querySelector("#shareDialog").clientWidth,
      ),
    );
    await p.goto(site + "?invalid#sample=1&code=ROLL4-xyz");
    await p.waitForSelector("#toast:not([hidden])");
    assert.deepEqual(errors, []);
    const notices = fs.readFileSync("THIRD-PARTY.txt", "utf8");
    for (const expected of [
      "dompurify",
      "parse5",
      "entities",
      "lucide",
      "Uiverse.io",
      "Mark Mead",
      "Khatab Wedaa",
    ])
      assert(notices.includes(expected));
    console.log("Release PASS");
  } finally {
    await b.close();
  }
})();
