const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  url = require("node:url");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1310, height: 960 } });
    p.setDefaultTimeout(3000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    for (let j = 1; j <= 3; j++) {
      await p.goto(url.pathToFileURL(path.resolve("index.html")).href);
      await p.click("#samples button:nth-child(" + j + ")");
      const f = p.frameLocator("#viewport iframe");
      await f.locator("nav").waitFor();
      const read = () =>
        f.locator("body").evaluate((el) => ({
          text: el.textContent.replace(/\s/g, "").split("").sort().join(""),
          shape: [
            ...el.querySelectorAll("nav,article,section,h1,.picture,button"),
          ].map((n) => {
            const r = n.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height].map(Math.round);
          }),
          extra:
            el.ownerDocument.documentElement.scrollWidth -
            el.ownerDocument.documentElement.clientWidth,
          nav: el.querySelector("nav").dataset.rui,
          grid: el.querySelector("section").dataset.rui,
          html: el.innerHTML.replaceAll(' style=""', ""),
        }));
      const before = await read();
      if (process.env.SNAP)
        await p
          .locator("#viewport")
          .screenshot({ path: path.join(process.env.SNAP, j + "-base.png") });
      const slide = (v) =>
        p.locator("#range").evaluate((el, v) => {
          el.value = v;
          el.dispatchEvent(new Event("input"));
          el.dispatchEvent(new Event("change"));
        }, v);
      await slide(90);
      const r = await read();
      await slide(10);
      await slide(90);
      assert.notEqual((await read()).html, r.html);
      await slide(0);
      assert.equal((await read()).html, before.html);
      await slide(90);
      const designs = new Set();
      for (let i = 0; i < 10; i++) {
        await p.click("#roll");
        const s = await read();
        assert.equal(s.text, before.text);
        assert.equal(s.extra, 0);
        designs.add(JSON.stringify(s.shape));
        console.log(j, i, s.nav, s.grid, s.extra);
        if (i < 5 && process.env.SNAP)
          await p
            .locator("#viewport")
            .screenshot({
              path: path.join(process.env.SNAP, j + "-" + i + ".png"),
            });
        await p.click("#compare");
        assert.equal((await read()).html, before.html);
        await p.click("#compare");
        if (i === 4) assert.equal(designs.size, 5);
      }
      await p.setViewportSize({ width: 390, height: 835 });
      for (let i = 0; i < 5; i++) {
        await p.click("#roll");
        let s = await read();
        assert.equal(s.extra, 0, "narrow screen overflow");
      }
      await p.setViewportSize({ width: 1310, height: 960 });
    }
    assert.deepEqual(errors, []);
    console.log("layout PASS");
  } finally {
    await b.close();
  }
})();
