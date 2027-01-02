const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
        locale: "zh-CN",
        offline: true,
        viewport: { width: 1440, height: 960 },
      }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    p.setDefaultTimeout(5000);
    for (const image of [false, true]) {
      await p.goto(pathToFileURL("index.html").href);
      if (image) await p.click("#designSample");
      else
        await p.setInputFiles("#picker", {
          name: "page.html",
          mimeType: "text/html",
          buffer: Buffer.from(
            '<main style="height:3000px"><h1>Heading</h1><input type=text><button>Save</button><article><h2>Test</h2><p>content</p></article></main>',
          ),
        });
      if (!image) await p.click("#quadToggle");
      const root = image ? ".bp-grid" : "#quad",
        slots = p.locator(root + " .holdCard"),
        frames = p.locator(root + " iframe");
      const ready = () =>
        p.waitForFunction(
          (root) =>
            document.querySelectorAll(root + " [data-ready]").length === 4,
          root,
        );
      await ready();
      const target = frames.nth(1),
        field = target.contentFrame().locator("input[type=text]").first();
      await field.fill("stay local");
      if (!image)
        await target.evaluate((f) => f.contentWindow.scrollTo(0, 200));
      const original = await target.elementHandle(),
        other = await frames.first().elementHandle();
      await slots.nth(1).click();
      for (let k = 0; k < 12; k++) {
        await p.keyboard.press("Space");
        await ready();
        assert(await original.evaluate((n) => n.isConnected));
        assert.equal(await field.inputValue(), "stay local");
        if (!image)
          assert.equal(
            await original.evaluate((f) => f.contentWindow.scrollY),
            200,
          );
      }
      if (!image) assert(!(await other.evaluate((n) => n.isConnected)));
      await slots.nth(2).click();
      await slots.nth(3).click();
      await slots.first().click();
      assert.equal(await p.locator(root + " .heldCard").count(), 3);
      await slots.nth(1).click();
      await p.click(image ? "#bpAgain" : "#roll");
      await ready();
      if (!image) {
        assert(!(await original.evaluate((n) => n.isConnected)));
        await p.click("#undo");
        await ready();
        assert.equal(await p.locator(root + " .heldCard").count(), 2);
        await p.locator(".pick").nth(2).click();
        assert(await p.isHidden("#quad"));
      } else await p.locator(".bp-choose").nth(2).click();
      assert.deepEqual(errors, []);
    }
    console.log(
      "Offline holds, live frame state, release, limit, undo and pick PASS",
    );
  } finally {
    await b.close();
  }
})();
