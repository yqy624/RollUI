const { unzipSync } = require("fflate"),
  fs = require("node:fs");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  await p.click("#quadToggle");
  await p.click("#goalsBtn");
  await p.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 150;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ea5826";
    ctx.fillRect(0, 0, 150, 150);
    ctx.fillStyle = "#245edd";
    ctx.fillRect(150, 0, 150, 150);
    const dt = new DataTransfer();
    dt.items.add(
      new File([await new Promise((r) => c.toBlob(r))], "private.png", {
        type: "image/png",
      }),
    );
    document
      .querySelector("#goals")
      .dispatchEvent(
        new DragEvent("drop", { dataTransfer: dt, bubbles: true }),
      );
  });
  await p.waitForSelector("#refSwatches span");
  const adjust = (id, v) =>
    p.locator("#ref-" + id).evaluate((s, v) => {
      s.value = v;
      s.dispatchEvent(new Event("input"));
    }, v);
  await adjust("zoom", 220);
  await adjust("x", 100);
  assert.equal(
    await p.locator("#refSwatches span").nth(2).getAttribute("title"),
    "#245edd",
  );
  await adjust("layout", 75);
  await p.selectOption("#ref-columns", "3");
  await adjust("components", 80);
  await p.selectOption("#ref-radius", "24");
  await adjust("colors", 0);
  await adjust("components", 0);
  await adjust("layout", 0);
  const saved = p.waitForEvent("download");
  await p.click("#goalSave");
  assert.equal(
    JSON.parse(fs.readFileSync(await (await saved).path())).reference,
    undefined,
  );
  await adjust("colors", 100);
  await snap("reference");
  await p.click("#goalApply");
  await p.waitForFunction(
    () => document.querySelectorAll("#quad section[data-ready]").length === 4,
  );
  await p.click(".pick");
  assert.equal(
    await p
      .frameLocator("#viewport iframe")
      .locator("[data-rui],[data-roll-source]")
      .count(),
    0,
  );
  await p.click("#export");
  await p.click("#openHandoff");
  await p.waitForSelector("#saveHandoff");
  const job = p.waitForEvent("download");
  await p.click("#saveHandoff");
  const files = unzipSync(fs.readFileSync(await (await job).path()));
  const raw = Buffer.from(files["design.json"]).toString(),
    d = JSON.parse(raw);
  assert(!/base64|private.png/.test(raw));
  assert.equal(d.design.theme.palette[2], "#245edd");
  assert.equal(d.design.intent.reference.layout, 0);
  assert(Object.keys(d.views[390].target).length);
  for (const w of Object.values(d.views))
    for (const [id, css] of Object.entries(w.target))
      for (const k of [
        "display",
        "grid-template-columns",
        "gap",
        "padding",
        "border-radius",
        "width",
        "height",
        "font-family",
      ])
        assert.equal(css[k], w.before[id][k], id + " " + k);
  console.log(
    "2.0 beta.1 local image drop, crop, palette-only geometry and offline handoff PASS",
  );
});
