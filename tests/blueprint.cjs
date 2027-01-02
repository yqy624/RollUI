// Exercise the downloaded HTML and project in an offline browser, including
// raster equality at 1x and independent interaction in a second document.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 640 },
      locale: "zh-CN",
      offline: true,
    });
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    const errors = [];
    p.context().on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    const load = () => p.goto(pathToFileURL("index.html").href);
    const download = async (selector) => {
      const done = p.waitForEvent("download");
      await p.click(selector);
      return fs.readFileSync(await (await done).path());
    };
    const asFile = (name, buffer, mimeType = "image/png") => ({
      name,
      buffer,
      mimeType,
    });
    await p.setContent(`<style>
 *{box-sizing:border-box}body{background:#f3f5fa;padding:30px;font:18px system-ui;margin:0;color:#152e4f}header{display:flex;align-items:center;justify-content:space-between;margin-bottom:28px}button{border:0;background:#1541b7;color:white;padding:14px 26px;border-radius:10px;font:bold 18px system-ui}main{display:flex;gap:20px}article{flex:1;background:white;padding:22px;height:180px;border-radius:12px}strong{display:block;font-size:42px;margin:15px 0}section{padding:22px;background:white;height:280px;margin-top:22px;border-radius:12px}aside{margin-top:24px;background:linear-gradient(174deg,#fff 40%,#528bf3 41%,#e4fffc);height:180px}</style><header><b>Studio / 总览</b><button>＋ 新建项目</button></header><main><article>本月访客<strong>12,365</strong> ↑ 28%</article><article>新用户<strong>862</strong> ↑ 12%</article><article>转化率<strong>23.4%</strong> ↑ 17%</article></main><section>访问趋势<aside></aside></section>`);
    const png = await p.screenshot();
    const jpeg = await p.screenshot({ type: "jpeg" });
    await p.setViewportSize({ width: 1440, height: 960 });
    await load();
    const fileChooser = p.waitForEvent("filechooser");
    await p.click("#chooseDesign");
    await (await fileChooser).setFiles(asFile("dashboard.png", png));
    await p.waitForSelector("#blueprint");
    const items = p.locator(".bp-leaf");
    assert.equal(await items.count(), 6);
    const initial = await download("#bpExport");
    const out = await p.context().newPage();
    out.setDefaultTimeout(5000);
    await out.setViewportSize({ width: 1000, height: 640 });
    await out.setContent(initial.toString());
    const rendered = await out.screenshot();
    const different = await p.evaluate(
      async (pair) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1000;
        canvas.height = 640;
        const c = canvas.getContext("2d");
        const arrays = [];
        for (const encoded of pair) {
          const img = new Image();
          img.src = "data:image/png;base64," + encoded;
          await img.decode();
          c.drawImage(img, 0, 0);
          arrays.push(c.getImageData(0, 0, 1000, 640).data);
        }
        return arrays[0].reduce(
          (count, v, i) => count + (v !== arrays[1][i]),
          0,
        );
      },
      [png, rendered].map((v) => v.toString("base64")),
    );
    assert.equal(different, 0);
    await out.click("input[type=checkbox]");
    assert(await out.isChecked("input[type=checkbox]"));
    await p.bringToFront();
    console.log(
      "Design image 1000x640 pixel equality and native checkbox PASS",
    );
    const locked = await items.first().boundingBox();
    await p.click("#bpLock");
    let before;
    for (let i = 0; i < 15; i++) {
      await p.click("#bpRoll");
      const order = await items.evaluateAll((list) =>
        list.map((n) => n.ariaLabel),
      );
      assert.notDeepEqual(before, order);
      before = order;
      assert.deepEqual(await items.first().boundingBox(), locked);
      const cards = await items.evaluateAll((list) =>
        list
          .map((n) => n.getBoundingClientRect())
          .filter((r) => r.width === 304),
      );
      assert.equal(cards.length, 3);
      assert.deepEqual(
        cards.map((r) => r.x - cards[0].x),
        [0, 320, 640],
      );
      assert(cards.every((r) => r.y === cards[0].y));
    }
    await p.click("#bpQuad");
    assert.equal(await p.locator(".bp-grid>div").count(), 4);
    await p.locator(".bp-grid button").first().click();
    await p.click("#bpReset");
    await items.nth(2).click();
    await p.click("#bpRight");
    await p.click("#bpUndo");
    await p.selectOption("#bpAction", "note");
    const message = "详情 <em>原样显示</em>";
    await p.fill("#bpLabel", message);
    await p.locator("#bpLabel").blur();
    await p.click("#bpBox");
    async function draw(item, x, y) {
      const r = await item.boundingBox();
      await p.mouse.move(r.x + x, r.y + y);
      await p.mouse.down();
      await p.mouse.move(r.x + x + 105, r.y + y + 40, { steps: 4 });
      await p.mouse.up();
    }
    await draw(items.nth(2), 20, 15);
    await p.click("#bpAdd");
    await draw(items.nth(2), 25, 20);
    assert.match(await p.innerText(".bp-status"), /重叠/);
    await draw(items.nth(2), 25, 100);
    await p.selectOption("#bpAction", "input");
    await p.click("#bpRight");
    await p.click("#bpPreview");
    const frame = p.frameLocator("#blueprint iframe");
    await frame.locator(".bp-input").fill("offline");
    await frame.locator(".bp-note").click();
    assert.equal(await frame.locator(":popover-open p").innerText(), message);
    await frame.locator(":popover-open button").click();
    await p.click("#bpPreview");
    await items.last().click();
    await p.click("#bpSplitx");
    await items.last().click();
    assert.equal(await items.count(), 7);
    await p.click("#bpUndo");
    assert.equal(await items.count(), 6);
    await items.last().click();
    await p.selectOption("#bpAction", "heading");
    await p.fill("#bpLabel", "真实标题");
    await p.locator("#bpLabel").blur();
    const saved = await download("#bpSave");
    await p.bringToFront();
    await p.click("#bpClose");
    await p.waitForSelector("#blueprint", { state: "detached" });
    await p.setInputFiles(
      "#picker",
      asFile("again.rollui-design.json", saved, "application/json"),
    );
    await p.waitForSelector("#blueprint");
    const html = (await download("#bpExport")).toString();
    assert(!html.includes("offline") && !html.includes("<script"));
    await out.bringToFront();
    await out.setContent(html);
    assert.equal(await out.innerText("h2"), "真实标题");
    await out.fill(".bp-input", "test");
    await out.click(".bp-note");
    assert.equal(await out.innerText(":popover-open p"), message);
    await out.keyboard.press("Escape");
    for (const width of [390, 768, 1440]) {
      await out.setViewportSize({ width, height: 840 });
      assert(
        await out.evaluate(() => {
          const nodes = [
            ...document.querySelectorAll(".bp-part:not(:has(.bp-part))"),
          ].map((n) => n.getBoundingClientRect());
          return (
            document.documentElement.scrollWidth === innerWidth &&
            nodes.every((a, i) =>
              nodes
                .slice(i + 1)
                .every(
                  (b) =>
                    a.right <= b.left + 0.05 ||
                    b.right <= a.left + 0.05 ||
                    a.bottom <= b.top + 0.05 ||
                    b.bottom <= a.top + 0.05,
                ),
            )
          );
        }),
      );
    }
    await p.bringToFront();
    await p.click("#bpClose");
    await p.waitForSelector("#blueprint", { state: "detached" });
    const invalid = JSON.parse(saved);
    invalid.tree.children[0].x++;
    await p.setInputFiles(
      "#picker",
      asFile(
        "broken.rollui-design.json",
        Buffer.from(JSON.stringify(invalid)),
        "application/json",
      ),
    );
    await p.waitForSelector("#toast:visible");
    assert.equal(await p.locator("#blueprint").count(), 0);
    await p.setInputFiles("#picker", asFile("photo.jpg", jpeg, "image/jpeg"));
    await p.bringToFront();
    await p.click("#bpClose");
    await p.waitForSelector("#blueprint", { state: "detached" });
    console.log(
      "Grouped shuffles, locks, 4-up, split, control bounds, popovers, project round trip and JPEG PASS",
    );
    // Gradient, multi-field card and real clipboard-style file input.
    await p.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 900;
      c.height = 540;
      const ctx = c.getContext("2d");
      const gradient = ctx.createLinearGradient(0, 0, 900, 540);
      gradient.addColorStop(0, "#2256cc");
      gradient.addColorStop(1, "#dd6766");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 900, 540);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 42px sans-serif";
      ctx.fillText("Welcome", 40, 180);
      ctx.fillStyle = "#eee";
      ctx.fillRect(480, 50, 370, 440);
      for (const y of [155, 230, 305]) {
        ctx.fillStyle = y === 305 ? "#2255aa" : "#fff";
        ctx.fillRect(520, y, 290, 44);
      }
      const dt = new DataTransfer();
      dt.items.add(
        new File(
          [await new Promise((resolve) => c.toBlob(resolve, "image/webp", 1))],
          "screen.webp",
          { type: "image/webp" },
        ),
      );
      document.body.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: dt, bubbles: true }),
      );
    });
    await p.waitForSelector("#blueprint");
    assert.equal(await items.count(), 2);
    assert.equal(await p.locator(".bp-input").count(), 2);
    assert.equal(await p.locator(".bp-hotspot").count(), 1);
    await items.nth(1).click();
    await p.click("#bpLeft");
    assert.equal(await items.first().locator(".bp-control").count(), 3);
    await p.click("#bpPreview");
    await frame.locator(".bp-input").first().fill("demo");
    await frame.locator("input[type=password]").fill("demo123");
    await frame.locator(".bp-hotspot").click();
    await p
      .locator(".rui-response")
      .getByText(/登录成功/)
      .waitFor();
    await p.click("#bpPreview");
    await p.click("#bpUndo");
    await download("#bpSave");
    await p.click("#bpClose");
    await p.waitForSelector("#blueprint", { state: "detached" });
    console.log(
      "Offline WebP clipboard, two-column gradient and grouped inputs PASS",
    );
    await p.setInputFiles(
      "#picker",
      asFile(
        "form.html",
        Buffer.from(
          "<main><form><input id=demo><input type=checkbox><button>Send</button></form><details><summary>Open</summary>visible</details></main>",
        ),
        "text/html",
      ),
    );
    await p.frameLocator("#viewport iframe").locator("#demo").waitFor();
    await p.click("#tryPage");
    const demo = p.frameLocator(".bp-dialog iframe");
    await demo.locator("#demo").fill("a b");
    await demo.locator("input[type=checkbox]").check();
    await demo.locator("summary").click();
    assert(await demo.locator("details[open]").count());
    await demo.locator("button").click();
    assert.match(await p.innerText(".bp-bar span"), /未执行/);
    await p.click("#tryClose");
    assert.equal(
      await p.frameLocator("#viewport iframe").locator("#demo").inputValue(),
      "",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Sandbox preview input, disclosure, submission block, edit state and no HTTP requests PASS",
    );
  } finally {
    await browser.close();
  }
})();
