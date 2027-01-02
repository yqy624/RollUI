const { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 980 },
      offline: true,
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    const load = () => p.goto(pathToFileURL("index.html").href);
    const download = async (selector) => {
      const d = p.waitForEvent("download");
      await p.click(selector);
      return await d;
    };
    await load();
    await p.setInputFiles("#designFile", "examples/interaction/sign-in.png");
    await p.click("#bpQuad");
    const cards = p.locator(".bp-grid>div");
    const area = (i) => cards.nth(i).locator(".bp-live");
    const frame = (i) => area(i).locator("iframe").contentFrame();
    const button = (i) => frame(i).locator("[data-act=login]");
    const pwd = (i) => frame(i).locator("input[type=password]");
    const account = (i) => frame(i).locator("input[type=text]");
    const result = (i, re) =>
      area(i).locator(".rui-response").getByText(re).first().waitFor();
    assert.equal(await cards.count(), 4);
    for (let i = 0; i < 4; i++) {
      await account(i).fill("visitor " + i);
      await pwd(i).fill(i === 0 ? "bad" : "demo123");
      await button(i).click();
    }
    await result(0, /登录失败/);
    await result(1, /确认执行/);
    await result(2, /登录成功/);
    await result(3, /登录成功/);
    if (process.env.ROLLUI_SHOTS)
      await p.screenshot({
        path: process.env.ROLLUI_SHOTS + "/interactive-grid.png",
      });
    await area(1).getByRole("button", { name: "确认", exact: true }).click();
    await result(1, /登录成功/);
    await pwd(0).fill("demo123");
    await area(0).getByRole("button", { name: "重试" }).click();
    await result(0, /登录成功/);
    for (let i = 0; i < 4; i++)
      await area(i).getByRole("button", { name: "关闭" }).click();
    await button(0).click({ button: "right" });
    assert.equal(await frame(0).locator("[data-locked]").count(), 1);
    assert.equal(await frame(1).locator("[data-locked]").count(), 0);
    await p.click("#bpAgain");
    assert.equal(await frame(0).locator("[data-locked]").count(), 1);
    for (let i = 0; i < 4; i++)
      assert.equal(await account(i).inputValue(), "visitor " + i);
    await p.selectOption("#bpOutcome", "timeout");
    await pwd(3).press("Enter");
    await cards.nth(3).getByText("重置").click();
    await cards.nth(1).getByText("放大").click();
    assert.equal(await p.locator(".bp-grid>div:visible").count(), 1);
    await cards.nth(1).getByText("缩小").click();
    await p.waitForTimeout(1550);
    assert.equal(await area(3).locator(".rui-response").count(), 0);
    await cards.nth(1).locator(".bp-choose").click();
    const save = await download("#bpSave");
    const project = fs.readFileSync(await save.path(), "utf8");
    assert(!project.includes("visitor 1"));
    assert.equal(JSON.parse(project).tree.variant, 1);
    await p.click("#bpClose");
    await p.setInputFiles("#picker", {
      name: "edited.rollui-design.json",
      mimeType: "application/json",
      buffer: Buffer.from(project),
    });
    const file = await download("#bpDemo");
    const html = fs.readFileSync(await file.path(), "utf8");
    assert(!html.includes("visitor 1"));
    if (process.env.ROLLUI_SHOTS)
      await file.saveAs(process.env.ROLLUI_SHOTS + "/sign-in.demo.html");
    const path = (await file.path()) + ".html";
    await file.saveAs(path);
    await p.goto(pathToFileURL(path).href);
    await p.fill("input[type=text]", "demo");
    await p.fill("input[type=password]", "demo123");
    await p.click("[data-act=login]");
    await p.getByRole("button", { name: "确认", exact: true }).click();
    await p.getByText(/登录成功/).waitFor();
    console.log(
      "Image to four interactions, lock, state isolation, reset, re-open and offline demo PASS",
    );
    await load();
    await p.setInputFiles("#picker", {
      name: "trial.html",
      mimeType: "text/html",
      buffer: Buffer.from(
        '<main><h1>Board</h1><form><input name=q type=text><button>搜索</button></form><article>One</article><article>Two</article><button>加入购物车</button><button>收藏</button><button>更多</button><a href="https://example.invalid/">Go</a></main>',
      ),
    });
    const single = p.frameLocator("#viewport iframe");
    await single.getByText("收藏").click();
    await p
      .locator("#viewport .rui-response")
      .getByText(/已开启/)
      .waitFor();
    assert.match(await p.innerText("#nlock"), /0/);
    await single.getByText("收藏").click({ button: "right" });
    assert.match(await p.innerText("#nlock"), /1/);
    await single.getByText("收藏").click({ button: "right" });
    await p.click("#quadToggle");
    await p.waitForFunction(
      () => document.querySelectorAll("#quad [data-ready]").length === 4,
    );
    const q = p.locator("#quad section").first(),
      f = q.frameLocator("iframe");
    await f.locator("input").fill("One");
    await f.locator("input").press("Space");
    await f.locator("input").press("Enter");
    await q.getByText(/1 条匹配/).waitFor();
    await f.getByText("加入购物车").click();
    await q.getByText(/购物车 · 1/).waitFor();
    await q.getByText("移出一件").click();
    await q.getByText(/购物车 · 0/).waitFor();
    await f.getByText("更多").click();
    await q.locator(".rui-response").getByText("查看详情").click();
    await f.locator("h1").click({ button: "right" });
    assert.match(await q.locator("strong").first().innerText(), /锁定 1/);
    await p.click("#roll");
    await q.locator(".pick").click();
    assert.match(await p.innerText("#nlock"), /1/);
    assert.deepEqual(errors, []);
    console.log(
      "HTML left action, right lock, keyboard, search, cart, menu, pick and no HTTP PASS",
    );
  } finally {
    await b.close();
  }
})();
