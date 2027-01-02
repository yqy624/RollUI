const { exact, project } = require("./fixtures/v1.json");
const { pathToFileURL } = require("node:url");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const start = () => p.goto(pathToFileURL("index.html").href);
  await start();
  await p.setInputFiles("#picker", {
    name: "old.rollui",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await p.waitForSelector("#favorite.on");
  assert.match(await p.innerText("#nlock"), /1/);
  const readCode = async () => {
    await p.click("#share");
    await p.waitForFunction(() =>
      document.querySelector("#code").value.startsWith("ROLL4-"),
    );
    const code = await p.inputValue("#code");
    await p.keyboard.press("Escape");
    return code;
  };
  assert.equal(await readCode(), exact);
  await p.click("#versions");
  assert.equal(
    await p.locator("#rail [data-entry]").count(),
    project.entries.length,
  );
  await start();
  await p.click("#samples button");
  await p.click("#share");
  await p.click("[data-tab=import]");
  await p.fill("#code", exact);
  await p.click("#applyCode");
  await p.waitForSelector("#shareDialog", { state: "hidden" });
  assert.equal(await readCode(), exact);
  const wait = () =>
    p.waitForFunction(
      () =>
        [...document.querySelectorAll("#quad iframe")].filter((f) =>
          f.contentDocument?.querySelector("[data-rui],[data-roll-source]"),
        ).length === 4,
    );
  const read = async () => {
    await wait();
    return p
      .locator("#quad iframe")
      .evaluateAll((fs) =>
        fs.map((f) =>
          f.contentDocument.body.innerHTML.replace(/r[0-9a-f]{8}-/g, "r-"),
        ),
      );
  };
  const colors = () =>
    p
      .locator("#quad section")
      .evaluateAll((ss) =>
        ss.map((s) =>
          [...s.querySelectorAll("i")]
            .map((i) => i.style.backgroundColor)
            .join("/"),
        ),
      );
  const remix = async (key, n = 0) => {
    await p.locator(".remix").nth(n).click();
    await p.click("[data-keep=" + key + "]");
    await wait();
  };
  await p.click("#quadToggle");
  const original = await read(),
    pal = (await colors())[1];
  await remix("colors", 1);
  assert.deepEqual(await colors(), Array(4).fill(pal));
  const one = await read();
  const layout = () =>
    p
      .locator("#quad iframe")
      .evaluateAll((fs) =>
        fs.map((f) =>
          [...f.contentDocument.querySelectorAll("nav,section")].map((el) => [
            el.dataset.rui?.slice(9),
            el.ownerDocument.defaultView
              .getComputedStyle(el)
              .gridTemplateColumns.split(" ").length,
          ]),
        ),
      );
  const selected = (await layout())[0];
  await remix("layout");
  assert.equal(await p.locator("[data-remove]").count(), 2);
  assert.deepEqual(await layout(), Array(4).fill(selected));
  await p.keyboard.press("Space");
  assert.deepEqual(await colors(), Array(4).fill(pal));
  await p.click("#undo");
  await p.keyboard.press("Control+z");
  assert.deepEqual(await read(), one);
  await p.click("#undo");
  assert.deepEqual(await read(), original);
  await remix("similar");
  await p.click("[data-remove=similar]");
  assert.equal(await p.locator("[data-remove]").count(), 0);
  await p.click("#quadToggle");
  await p.locator("#brand").fill("#146573");
  await p.click("#quadToggle");
  await remix("colors");
  assert((await colors()).every((pal) => pal.includes("rgb(20, 101, 115)")));
  await p.click(".pick");
  assert.equal(await p.inputValue("#brand"), "#146573");
  assert.match(await p.innerText("#nlock"), /1/);
  assert.equal(await p.getAttribute("#lockPalette", "aria-pressed"), "false");
  await p.click("#undo");
  await wait();
  await p.locator("#range").fill("0");
  assert(await p.isDisabled(".remix"));
  await p.locator("#range").fill("45");
  await wait();
  assert.equal(await p.locator("[data-remove=colors]").count(), 1);
  await p.click("#lang");
  await wait();
  assert.equal(await p.innerText("[data-remove=colors]"), "Keep palette");
  await p.click("#lang");
  await p.click("#quadToggle");
  assert(!/继续探索/.test(await p.innerText("#stats")));
  await start();
  for (let i = 0; i < 3; i++) {
    await p.locator("#samples button").nth(i).click();
    await p.frameLocator("#viewport iframe").locator("h1").first().click({button:"right"});
    await p.click("#quadToggle");
    await remix("colors");
    const keep = await colors();
    for (let j = 0; j < 20; j++) {
      await p.keyboard.press("Space");
      await wait();
      assert.deepEqual(await colors(), keep);
      assert.match(await p.innerText("#nlock"), /1/);
    }
    await p.click(".pick");
    const down = p.waitForEvent("download");
    await p.click("#export");
    await p.click("#ok");
    assert.match((await down).suggestedFilename(), /html$/);
    await start();
  }
  console.log("1.1-A offline, 1.0 fixtures, directed rounds and undo PASS");
});
