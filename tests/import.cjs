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
    const p = await b.newPage({ viewport: { width: 1250, height: 820 } });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url.pathToFileURL(path.resolve("index.html")).href);
    const input =
      '<html><head><style>body{padding:18px}nav,.grid{display:flex;gap:20px}.card{flex:1;padding:24px}button{padding:12px}</style></head><body><header><nav><a>Home</a><a>Posts</a><a>About</a></nav></header><main><section class="hero"><h1>夏季课程</h1><p>共三门课程</p><button>报名课程</button></section><div class="grid">' +
      ["设计", "美术", "摄影"]
        .map(
          (x) =>
            '<div class="card"><h3>' +
            x +
            "</h3><p>" +
            x +
            "入门</p><button>了解详情</button></div>",
        )
        .join("") +
      "</div></main></body></html>";
    await p.setInputFiles("#picker", {
      name: "class.html",
      mimeType: "text/html",
      buffer: Buffer.from(input),
    });
    const f = p.frameLocator("#viewport iframe");
    const card = f.locator(".card").first();
    await card.waitFor();
    const slide = (v) =>
      p.locator("#range").evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      }, v);
    await slide(100);
    const inspect = (el) =>
      JSON.stringify(
        [el, ...el.querySelectorAll("*")].map((n) => [
          n.tagName,
          n.textContent.trim(),
          [...n.attributes]
            .map((a) => a.name + "=" + a.value)
            .filter((v) => v !== "style=")
            .sort(),
        ]),
      );
    const btn = f.locator(".card button").first(),
      locked = await btn.evaluate(inspect);
    await btn.click({button:"right"});
    for (let i = 0; i < 6; i++) {
      await p.click("#roll");
      assert.equal(await btn.evaluate(inspect), locked);
    }
    await btn.click({button:"right"});
    for (const m of ["component", "visual", "layout", "mix"]) {
      await p.selectOption("#mode", m);
      await p.click("#roll");
      assert.equal(await f.locator(".card").count(), 3);
    }
    const read = () => f.locator("body").evaluate(inspect);
    await slide(90);
    let first = await read();
    await slide(20);
    await slide(90);
    assert.notEqual(await read(), first);
    const out = await read();
    await p.click("#export");
    const promise = p.waitForEvent("download");
    await p.click("#ok");
    const d = await promise;
    const html = fs.readFileSync(await d.path(), "utf8");
    await p.setContent(html);
    assert.equal(await p.locator("body").evaluate(inspect), out);
    assert.deepEqual(errors, []);
    console.log("External HTML: lock, 4 modes, reroll and export PASS");
  } finally {
    await b.close();
  }
})();
