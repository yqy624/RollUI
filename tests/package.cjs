const { unzipSync, strFromU8 } = require("fflate"),
  fs = require("node:fs");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  await p.reload();
  await p.setInputFiles("#picker", {
    name: "PrivateView.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      "<main><h1>SECRET_TEXT</h1><article>Chart</article><button>Submit</button></main>",
    ),
  });
  await p.click("#roll");
  await p.click("#export");
  await p.click("#openHandoff");
  await p.waitForSelector("#saveHandoff");
  const job = async () => {
    const d = p.waitForEvent("download", { timeout: 12000 });
    await p.click("#saveHandoff");
    return unzipSync(fs.readFileSync(await (await d).path()));
  };
  const plain = await job();
  assert.equal(Object.keys(plain).length, 5);
  for (const bytes of Object.values(plain))
    assert.doesNotMatch(
      strFromU8(bytes),
      /SECRET_TEXT|PrivateView|<main>|history|preferences/,
    );
  const d = JSON.parse(strFromU8(plain["design.json"]));
  assert.deepEqual(Object.keys(d.views), ["390", "768", "1440"]);
  assert(d.groups.length);
  assert((await import("../src/design-ir.js")).validateDesignIR(d));
  assert.match(strFromU8(plain["tokens.css"]), /--rui-ink:/);
  assert.equal(
    JSON.parse(strFromU8(plain["changes.json"])).selectionId,
    d.selectionId,
  );
  await p.check("#includePaths");
  await p.check("#includeShots");
  await snap("handoff");
  const full = await job();
  const design = JSON.parse(strFromU8(full["design.json"]));
  assert.equal(design.page.name, "PrivateView.html");
  assert.deepEqual(design.views, d.views);
  assert.equal(design.selectionId, d.selectionId);
  for (const width of [390, 768, 1440]) {
    const png = Buffer.from(full["preview/" + width + ".png"]);
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), 900);
    if (process.env.ROLLUI_SHOTS)
      fs.writeFileSync(
        process.env.ROLLUI_SHOTS + "/screen" + width + ".png",
        png,
      );
    assert(png.length > 4000);
  }
  await p.keyboard.press("Escape");
  const load = async () => {
    await p.click("#export");
    await p.locator("#content input[type=file]").setInputFiles({
      name: "review.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          kind: "rollui.review",
          version: 1,
          selectionId: d.selectionId,
        }),
      ),
    });
  };
  await load();
  await p.waitForSelector("#reviewList [data-result=unknown]");
  await p.keyboard.press("Escape");
  await p.frameLocator("#viewport iframe").locator("h1").click({button:"right"});
  await load();
  await p.waitForFunction(() =>
    document.getElementById("toast").textContent.includes("选稿不匹配"),
  );
  assert.equal(await p.locator("#review").count(), 0);
  console.log("1.5-C offline ZIP, no source, PNG opt-in PASS");
});
