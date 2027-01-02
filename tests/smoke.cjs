const fs = require("node:fs"),
  path = require("node:path"),
  url = require("node:url");
const tmp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "rollui-"));
const { chromium } = require("playwright"),
  assert = require("assert");
(async () => {
  let b = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    let p = await b.newPage({ locale:'zh-CN', viewport: { width: 1300, height: 900 } });
    p.setDefaultTimeout(2700);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("request", (r) => {
      if (r.url().startsWith("http")) throw Error(r.url());
    });
    await p.goto("file://" + process.cwd() + "/index.html");
    await p.waitForTimeout(300);
    const snap = async (name) => {
      await p.waitForTimeout(140);
      await p.screenshot({ path: path.join(tmp, name + ".png") });
    };
    await snap("rollhome");
    await p.click("#samples button:nth-child(1)");
    await p.waitForTimeout(200);
    console.log(await p.locator("#stats").innerText());
    await p.click("#roll");
    await snap("rolled");
    await p.click("#home");
    await p.click("#ok");
    const html =
      '<html><head><style>button{background:red;color:white;border:0;padding:15px;margin:4px}</style></head><body><script>window.bad=true</script><img src="https://example.com/bad">' +
      Array.from(
        { length: 11 },
        (_, i) => '<button class="b' + i + '">操作' + i + "</button>",
      ).join("") +
      "</body></html>";
    await p.evaluate((html) => {
      const dt = new DataTransfer();
      dt.items.add(new File([html], "测试.html", { type: "text/html" }));
      window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
    }, html);
    let f = p.frameLocator("#viewport iframe"),
      buttons = f.locator("button");
    await buttons.first().click({button:"right"});
    await p.click("#roll");
    let styles = () =>
      buttons.evaluateAll((bs) => bs.map((b) => b.getAttribute("style")));
    let r = await styles();
    console.log(await p.locator("#stats").innerText());
    assert(!r[0]);
    assert.equal(r.filter(Boolean).length, 8);
    await p.locator("#range").evaluate((e) => {
      e.value = 60;
      e.dispatchEvent(new Event("input"));
      e.dispatchEvent(new Event("change"));
    });
    let n = await styles();
    assert.equal(n.filter(Boolean).length, 6);
    assert.notDeepEqual(r, n);
    await p.click("#undo");
    assert.deepEqual(await styles(), r);
    await p.click("#compare");
    assert.equal((await styles()).filter(Boolean).length, 0);
    await p.click("#compare");
    await p.click("#export");
    let download = p.waitForEvent("download");
    await p.click("#ok");
    let d = await download;
    console.log(d.suggestedFilename());
    await d.saveAs(path.join(tmp, "out-rollui.html"));
    await p.setViewportSize({ width: 390, height: 830 });
    await snap("rsmall");
    await p.click("#home");
    await p.click("#ok");
    await snap("hsmall");
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.click("#samples button:nth-child(3)");
    await p.click("#locks");
    await p.click("#list button:first-child");
    assert.match(await p.innerText("#stats"), /个元素/);
    await f.locator("button").first().click({button:"right"});
    for (let i = 0; i < 5; i++) await p.click("#roll");
    assert.equal(await f.locator("button").first().getAttribute("style"), null);
    await p.click("#home");
    await p.click("#ok");
    await p.setInputFiles("#picker", {
      name: "small.html",
      mimeType: "text/html",
      buffer: Buffer.from("<h1>单元素</h1>"),
    });
    await p.click("#roll");
    assert(await f.locator("h1").getAttribute("style"));
    await p.goto(url.pathToFileURL(path.join(tmp, "out-rollui.html")).href);
    buttons = p.locator("button");
    assert.deepEqual(await styles(), r);
    assert.equal(await p.locator("script").count(), 0);
    console.log("PASS");
  } finally {
    await b.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
