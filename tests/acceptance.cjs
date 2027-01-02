// End-to-end, offline from the first navigation. An alternate HTML file lets
// us reproduce the same failure against a saved build.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      locale: "zh-CN",
      offline: true,
      viewport: { width: 1440, height: 900 },
    });
    const failures = [];
    page.setDefaultTimeout(7500);
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) failures.push(r.url());
    });
    page.on("pageerror", (e) => failures.push(e.message));
    const open = () =>
      page.goto(pathToFileURL(process.argv[2] || "index.html").href);
    const ready = () =>
      page.waitForFunction(
        () =>
          document.querySelectorAll("#quad section[data-ready]").length === 4,
      );
    const download = async (selector) => {
      const done = page.waitForEvent("download");
      await page.click(selector);
      return fs.readFileSync(await (await done).path());
    };
    for (const kind of ["html", "react", "vue"]) {
      await open();
      await page.setInputFiles("#folderPicker", "tests/live/" + kind);
      await page.waitForSelector("#roll:enabled");
      const heading = page
        .frameLocator("#viewport iframe")
        .locator("h1")
        .first();
      assert.equal(await heading.innerText(), "Team");
      await heading.click({button:"right"});
      await page.click("#quadToggle");
      await ready();
      await page.locator(".remix").nth(1).click();
      await page.click("[data-keep=colors]");
      await ready();
      await page.keyboard.press("Space");
      await ready();
      await page.click("#undo");
      await ready();
      await page.locator(".pick").nth(2).click();
      assert.match(await page.innerText("#nlock"), /1/);
      await page.click("#favorite");
      await page.click("#share");
      const saved = await download("#saveProject");
      await open();
      await page.setInputFiles("#picker", {
        name: "saved.rollui",
        buffer: saved,
        mimeType: "application/json",
      });
      await page.waitForSelector("#favorite.on");
      assert.match(await page.innerText("#nlock"), /1/);
      const preview = page.frameLocator("#viewport iframe");
      assert.equal(await preview.locator("article").count(), 2);
      assert.equal(
        await preview
          .locator("main")
          .evaluate((n) => getComputedStyle(n).padding),
        "24px",
      );
      await page.click("#export");
      const html = await download("#ok");
      assert.match(html.toString(), /Team/);
      assert.doesNotMatch(html.toString(), /<script\b/i);
      await open();
      await page.setInputFiles("#picker", {
        name: "result.html",
        buffer: html,
        mimeType: "text/html",
      });
      assert.equal(await heading.innerText(), "Team");
      console.log(
        kind,
        "offline folder, lock, remix, undo, save, reopen and export PASS",
      );
    }
    await open();
    await page.setInputFiles("#picker", {
      name: "warning.html",
      mimeType: "text/html",
      buffer: Buffer.from(
        '<link rel="stylesheet" href="https://example.invalid/style.css"><script>throw Error()</script><main><h1>Login</h1><form><input><button>Go</button></form></main>',
      ),
    });
    await page.click("#quadToggle");
    for (const lang of ["zh", "en"]) {
      if (lang === "en") await page.click("#lang");
      for (const [width, height] of [
        [667, 375],
        [844, 390],
        [390, 844],
        [768, 900],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        await ready();
        await page.waitForFunction(() =>
          [...document.querySelectorAll("#quad iframe")].every(
            (f) =>
              Math.abs(
                f.getBoundingClientRect().width - f.parentElement.clientWidth,
              ) < 1,
          ),
        );
        const fit = await page.evaluate(() => {
          const frames = [...document.querySelectorAll("#quad iframe")];
          const previews = frames.map((f) =>
            Math.round(f.getBoundingClientRect().height),
          );
          const controls = [
            ...document.querySelectorAll(
              "#quad button,#roll,#goalsBtn,#evalBtn",
            ),
          ];
          const clipped = controls
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.bottom > innerHeight + 1 ||
                !b.contains(
                  document.elementFromPoint(
                    r.x + r.width / 2,
                    r.y + r.height / 2,
                  ),
                )
              );
            })
            .map((b) => b.id || b.textContent);
          return { previews, clipped };
        });
        assert(
          fit.previews.every((h) => h >= 50 && h < height / 2) &&
            !fit.clipped.length,
          JSON.stringify({ lang, width, fit }),
        );
        await page.locator(".remix").last().click();
        await page.waitForSelector("#remixMenu");
        await page.keyboard.press("Escape");
        if (process.env.ROLLUI_SHOTS)
          await page.screenshot({
            path: process.env.ROLLUI_SHOTS + "/" + lang + width + "-board.png",
          });
      }
    }
    assert.deepEqual(failures, []);
    console.log(
      "Offline short and tall previews, controls, menus, no network requests PASS",
    );
  } finally {
    await browser.close();
  }
})();
