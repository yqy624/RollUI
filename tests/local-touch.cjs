const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
      locale: "en-US",
      offline: true,
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined }),
    );
    await p.goto(pathToFileURL("index.html").href);
    await p.tap("#samples button");
    await p.waitForSelector("#roll:enabled");
    assert.equal(await p.innerText("#editArea"), "Edit area");
    const base = p.frames().length;
    for (const [width, height] of [
      [390, 844],
      [740, 360],
      [1120, 780],
    ]) {
      await p.setViewportSize({ width, height });
      await p.tap("#editArea");
      await p.waitForSelector("#editTarget:enabled");
      const frame = p.frameLocator("#editPreview iframe:visible");
      if (width === 390) {
        assert(await p.isChecked("#editPhone"));
        await frame.locator("button").first().tap();
      } else {
        const option = await p
          .locator("#editTarget option")
          .filter({ hasText: "button ·" })
          .first()
          .getAttribute("value");
        await p.selectOption("#editTarget", option);
      }
      await p.locator("#edit-radius").fill("15");
      assert.equal(
        await p.isEnabled("#applyArea"),
        true,
        await p.innerText("#editStatus"),
      );
      assert(
        await p
          .locator("#localEdit")
          .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
      );
      await p.tap("#makeBrief");
      await p.tap("#copyBrief");
      assert.match(await p.innerText("#editBrief p"), /manually/);
      assert(
        await p
          .locator("#briefText")
          .evaluate(
            (n) => n.selectionEnd === n.value.length && n.selectionStart === 0,
          ),
      );
      await p.keyboard.press("Escape");
      await p.keyboard.press("Escape");
      await p.waitForSelector("#localEdit", { state: "detached" });
      assert.equal(p.frames().length, base);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Narrow screen, touch, English, clipboard fallback, Escape and cleanup PASS",
    );
  } finally {
    await b.close();
  }
})();
