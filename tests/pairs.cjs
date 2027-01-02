const fs = require("node:fs");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  await p.click("#quadToggle");
  await p.waitForSelector("#quad section[data-ready]");
  await p.locator(".holdCard").nth(2).click();
  await p.click("#evalBtn");
  await p.click("#openPairs");
  const ready = () => p.waitForSelector("#pairExport:enabled");
  await ready();
  assert.equal(await p.inputValue("#pairPick0"), "4");
  assert.equal(await p.locator("#pairGrid iframe").count(), 4);
  await snap("held-compare");
  const file = async (i, html, name = "sample.html") => {
    await p.setInputFiles("#pairFile" + i, {
      name,
      buffer: Buffer.from(html),
      mimeType: "text/plain",
    });
    await p.waitForFunction(
      ([i, name]) =>
        document.querySelector("#pairPick" + i).selectedOptions[0]?.text ===
        name,
      [i, name],
    );
    await ready();
  };
  const html = (extra) =>
    "<style>body{margin:0}main{height:1800px}button{display:block;width:100px;height:48px}" +
    extra +
    '</style><main><button id="save">Save</button></main><script>fetch("https://example.com")</script>';
  await file(0, html(""), "old.html");
  await file(1, html("@media(max-width:500px){main{width:620px}}"), "new.html");
  await snap("overflow");
  assert.match(await p.innerText("#pairList"), /0 → 230px/);
  await p.click("#pairList .pairLocate");
  p.once("dialog", (d) => d.accept("Intentional"));
  await p.locator("#pairList button").nth(1).click();
  assert.match(await p.innerText("#pairSummary"), /待核对 0/);
  await p.selectOption("#pairWide", "768");
  await ready();
  assert.match(await p.innerText("#pairSummary"), /待核对 0/);
  await file(1, html(""), "fixed.html");
  assert.equal(await p.locator("#pairList>div").count(), 0);
  await file(1, html("main{width:622px}"), "next.html");
  assert.equal(await p.locator("#pairList [data-kind=overflow]").count(), 1);
  assert.match(await p.innerText("#pairSummary"), /待核对 1/);
  await p.check("#pairSync");
  const frames = p.locator("#pairGrid iframe");
  await frames.first().evaluate((f) => f.contentWindow.scrollTo(0, 400));
  await p.waitForFunction(
    () =>
      document.querySelectorAll("#pairGrid iframe")[1].contentWindow.scrollY >
      0,
  );
  await p.fill("#pairNote", "Recheck after fix");
  const saved = p.waitForEvent("download");
  await p.click("#pairExport");
  const report = fs.readFileSync(await (await saved).path(), "utf8");
  assert.match(report, /Recheck after fix/);
  assert(!report.includes("fetch("));
  for (const [i, k] of [0, 1].entries())
    await file(
      i,
      "<main><button>Save</button><button>Save</button></main>",
      "same" + k + ".html",
    );
  assert.equal(await p.locator("#pairList [data-kind=uncertain]").count(), 4);
  await p.locator("#pairList button").nth(1).click();
  await frames.nth(1).contentFrame().locator("button").first().click();
  await ready();
  assert.equal(await p.locator("#pairList [data-kind=uncertain]").count(), 3);
  await p.setInputFiles("#pairFile0", "examples/interaction/sign-in.png");
  await p.waitForSelector("#pairGrid canvas");
  assert.match(await p.innerText("#pairSummary"), /未验证/);
  await p.setInputFiles("#pairFile1", "examples/interaction/sign-in.png");
  await p.waitForSelector("#pairGrid section:nth-child(2) canvas");
  await p.locator("#pairGrid canvas").nth(1).click();
  assert.match(await p.inputValue("#pairNote"), /新版/);
  for (const w of [390, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 830 });
    await snap("pair-" + w);
    assert(
      await p
        .locator("#pairs")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
  }
  await p.keyboard.press("Escape");
  await p.waitForSelector("#pairs", { state: "detached" });
  assert.equal(await p.locator("#quad section").count(), 4);
  console.log(
    "Pinned comparison, external versions, matching, recheck, screenshots and report PASS",
  );
});
