const { chromium } = require("playwright"),
  { pathToFileURL } = require("url"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      offline: true,
    });
    const errors = [];
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4100);
    await p.goto(pathToFileURL("examples/interaction-lab.html").href);

    const [a, bb, c, d] = await p.locator("article").all();
    const submit = (el) => el.locator(".action").first().click();
    await bb.locator("input[type=password]").fill("bad");
    await bb.locator("input[type=password]").press("Enter");
    await submit(a);
    await c.locator("input[type=email]").fill("");
    await submit(c);
    await p.click("#roll");
    await a.getByText("登录成功").waitFor();
    assert.match(await bb.innerText(), /登录失败/);
    assert.match(await c.innerText(), /请填写工作邮箱/);
    assert(!/失败|登录成功/.test(await d.innerText()));
    if (process.env.ROLLUI_SHOTS)
      await p.screenshot({
        path: process.env.ROLLUI_SHOTS + "/lab-states.png",
      });
    await p.click("#edit");
    await a.locator(".art .cover").click();
    const art = () =>
      a
        .locator(".art")
        .evaluate((n) => [
          n.innerHTML,
          getComputedStyle(n).backgroundColor,
          n.getBoundingClientRect().x,
        ]);
    const before = await art();
    await p.click("#roll");
    assert.deepEqual(await art(), before);
    await p.click("#run");
    await p.selectOption("#response", "success");
    await submit(bb);
    await bb.getByText("登录成功").waitFor();
    await p.selectOption("#scene", "request");
    await p.selectOption("#response", "timeout");
    await submit(a);
    await a.getByText(/模拟请求超时/).waitFor();
    await submit(d);
    await d.getByText("重置").click();
    await p.selectOption("#response", "fail");
    await submit(c);
    await c.getByText(/提交失败/).waitFor();
    await p.selectOption("#response", "auto");
    await c.locator("textarea").fill("甲");
    await c.locator("textarea").press("Space");
    await c.locator("textarea").press("b");
    assert.equal(await c.locator("textarea").inputValue(), "甲 b");
    await submit(c);
    await c.getByText("提交成功").waitFor();
    await a.getByText("放大").click();
    assert.equal(await p.locator("article:visible").count(), 1);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("article:visible").count(), 4);
    for (const [width, height] of [
      [390, 844],
      [768, 900],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      if (process.env.ROLLUI_SHOTS)
        await p.screenshot({
          path: process.env.ROLLUI_SHOTS + "/lab-" + width + ".png",
        });
      assert(
        await p.evaluate(
          () =>
            innerWidth === document.documentElement.scrollWidth &&
            [...document.querySelectorAll("article")].every(
              (n) => n.clientWidth === n.scrollWidth,
            ),
        ),
      );
    }
    assert(!/模拟请求超时/.test(await d.innerText()));
    assert.deepEqual(errors, []);
    console.log(
      "Offline preview, login, validation, independent state, locks, reroll, timeout, reset, submit, keyboard and 3 widths PASS",
    );
  } finally {
    await b.close();
  }
})();
