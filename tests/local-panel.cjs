const fs = require("node:fs"),
  { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const ctx = await browser.newContext({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 940 },
    });
    ctx.setDefaultTimeout(6000);
    const errors = [];
    ctx.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    const p = await ctx.newPage();
    const start = () => p.goto(pathToFileURL("index.html").href);
    const html = `<!doctype html><style>
*{box-sizing:border-box} body{margin:20px} button{border:0;border-radius:4px;padding:8px} article{padding:14px;border:1px solid #ccc;margin-bottom:20px} form{display:flex;gap:20px} form button{flex:none;width:190px}.tiny{width:70px;overflow:hidden}
</style><h1>Team Secret</h1><article><h2>First</h2><button>Account</button></article><article><h2>Second</h2><button style="border-radius:7px!important">Account</button></article>
<form><button>Go</button><button>Cancel</button></form><input value="secret@example.com">
<div class="tiny"><button>X</button></div>`;
    await start();
    await p.setInputFiles("#picker", {
      name: "private-name.html",
      mimeType: "text/html",
      buffer: Buffer.from(html),
    });
    const main = p.frameLocator("#viewport iframe"),
      preview = p.frameLocator("#editPreview iframe:visible");
    const buttons = (f) => f.locator("article button");
    const read = async (f) =>
      buttons(f).evaluateAll((els) =>
        els.map((e) => getComputedStyle(e).borderRadius),
      );
    const open = async () => {
      await p.click("#editArea");
      await p.waitForSelector("#editTarget:enabled");
    };
    const close = () => p.click("#localEdit > div:first-child button");
    const download = async (selector) => {
      const promise = p.waitForEvent("download");
      await p.click(selector);
      return fs.readFileSync(await (await promise).path());
    };
    await p.waitForSelector("#roll:enabled");
    assert.deepEqual(await read(main), ["4px", "7px"]);
    await open();
    await buttons(preview).nth(1).click();
    await p.click("#editOptions button:last-child");
    assert.deepEqual(await read(preview), ["4px", "32px"]);
    await p.click("#areaBefore");
    assert.deepEqual(await read(preview), ["4px", "7px"]);
    assert(await p.isDisabled("#applyArea"));
    await p.click("#areaBefore");
    assert.deepEqual(await read(preview), ["4px", "32px"]);
    await p.check("#editPhone");
    assert.deepEqual(await read(preview), ["4px", "32px"]);
    await p.click('#editWidths button[value="1440"]');
    assert.deepEqual(await read(preview), ["4px", "7px"]);
    await p.fill("#editNote", "Only adjust the corner");
    await p.click("#makeBrief");
    const text = await p.inputValue("#briefText");
    assert.match(text, /640px/);
    assert.match(text, /article:nth-of-type\(2\)/);
    assert.match(text, /Only adjust the corner/);
    assert.match(text, /border-radius = 32px/);
    assert.doesNotMatch(
      text,
      /Team Secret|private-name|secret@example|<button|Account/,
    );
    await p.fill("#briefText", text + " TEST");
    assert.equal((await download("#saveBrief")).toString(), text + " TEST");
    await p.keyboard.press("Escape");
    await close();
    assert.deepEqual(await read(main), ["4px", "7px"]);
    await open();
    await p.check("#editPhone");
    await buttons(preview).nth(1).click();
    await p.fill("#edit-radius", "31");
    await p.click("#applyArea");
    assert.deepEqual(await read(main), ["4px", "7px"]);
    await p.locator("#devices button").last().click();
    await p.waitForFunction(
      () => document.querySelector("#viewport iframe").clientWidth === 390,
    );
    assert.deepEqual(await read(main), ["4px", "31px"]);
    await p.click("#compare");
    assert.deepEqual(await read(main), ["4px", "7px"]);
    await p.click("#compare");
    assert.deepEqual(await read(main), ["4px", "31px"]);
    await p.click("#export");
    const copy = await download("#ok");
    assert.doesNotMatch(copy.toString(), /edit-pick|Only adjust|<script/i);
    const out = await ctx.newPage();
    await out.setContent(copy.toString());
    for (const w of [390, 640, 641, 768, 1440]) {
      await out.setViewportSize({ width: w, height: 800 });
      assert.deepEqual(await read(out), ["4px", w <= 640 ? "31px" : "7px"]);
    }
    await out.close();
    await p.click("#share");
    const saved = await download("#saveProject");
    await p.keyboard.press("Escape");
    await p.click("#undo");
    assert.deepEqual(await read(main), ["4px", "7px"]);
    await start();
    await p.setInputFiles("#picker", {
      name: "file.rollui",
      mimeType: "application/json",
      buffer: saved,
    });
    await p.waitForSelector("#roll:enabled");
    await p.locator("#devices button").last().click();
    await p.waitForFunction(
      () => document.querySelector("#viewport iframe").clientWidth === 390,
    );
    assert.deepEqual(await read(main), ["4px", "31px"]);
    console.log(
      "Local edit isolate, cancel, preview, phone breakpoint, handoff, undo, save and reopen PASS",
    );
    await open();
    await preview.locator("form button").first().click();
    await p.click("#editParent");
    await p.click("#editOptions button:nth-child(3)");
    assert.match(await p.innerText("#editStatus"), /390px.*溢出.*→ 0px/);
    assert.equal(
      await preview
        .locator("form")
        .evaluate((e) => getComputedStyle(e).flexWrap),
      "wrap",
    );
    assert.equal(
      await p.isEnabled("#applyArea"),
      true,
      await p.innerText("#editStatus"),
    );
    await p.click("#applyArea");
    assert.equal(
      await main.locator("form").evaluate((e) => getComputedStyle(e).flexWrap),
      "wrap",
    );
    await open();
    await preview.locator(".tiny button").click();
    await p.fill("#edit-padding", "64");
    assert.equal(await p.isEnabled("#applyArea"), false);
    assert.match(await p.innerText("#editStatus"), /风险/);
    await close();
    await buttons(main).nth(1).click({ button: "right" });
    await open();
    await buttons(preview).nth(1).click();
    assert.match(await p.innerText("#editStatus"), /锁定/);
    await p.click("#editParent");
    assert.match(await p.innerText("#editStatus"), /锁定/);
    await close();
    await buttons(main).nth(1).click({ button: "right" });
    await main
      .locator("article")
      .first()
      .click({ button: "right", position: { x: 5, y: 5 } });
    await open();
    await buttons(preview).first().click();
    assert.match(await p.innerText("#editStatus"), /锁定/);
    await close();
    await p.click("#quadToggle");
    assert.equal(await p.isVisible("#editArea"), false);
    await p.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
    await p.click("#quadToggle");
    await p.waitForFunction(
      () => document.querySelector("#viewport iframe").clientWidth === 390,
    );
    assert.deepEqual(await read(main), ["4px", "31px"]);
    console.log(
      "Parent, wrapping, clipping guard, lock protection and grid PASS",
    );
    for (const type of ["react", "vue"]) {
      await start();
      await p.setInputFiles("#folderPicker", "tests/live/" + type);
      await p.waitForSelector("#roll:enabled");
      await open();
      await buttons(preview).nth(1).click();
      await p.fill("#edit-radius", "19");
      await p.click("#makeBrief");
      assert.match(await p.inputValue("#briefText"), /先确认对应元素/);
      await p.keyboard.press("Escape");
      await p.click("#applyArea");
      assert.deepEqual(await read(main), ["0px", "19px"]);
      await open();
      await buttons(preview).nth(1).click();
      await p.click("#resetArea");
      await p.click("#applyArea");
      assert.deepEqual(await read(main), ["0px", "0px"]);
    }
    console.log("React and Vue repeated instances and reset PASS");
    await start();
    await p.setInputFiles("#picker", "examples/local-edit/filters.html");
    await p.waitForSelector("#roll:enabled");
    await open();
    await p.check("#editPhone");
    await preview.locator("input").click();
    await p.click("#editParent");
    await p.click("#editOptions button:nth-child(3)");
    assert.match(
      await p.innerText("#editStatus"),
      /390px.*溢出 [1-9]\d* → 0px/,
    );
    await p.click("#applyArea");
    assert.equal(
      await main.locator("form").evaluate((n) => getComputedStyle(n).flexWrap),
      "nowrap",
    );
    await p.locator("#devices button").last().click();
    await p.waitForFunction(
      () => document.querySelector("#viewport iframe").clientWidth === 390,
    );
    assert.equal(
      await main.locator("form").evaluate((n) => getComputedStyle(n).flexWrap),
      "wrap",
    );
    assert.equal(
      await main.locator("html").evaluate((n) => n.scrollWidth - n.clientWidth),
      0,
    );
    console.log(
      "Filter sample phone overflow resolved and desktop layout retained PASS",
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
