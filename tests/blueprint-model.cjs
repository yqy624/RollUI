// Explicit image opt-in with a local interception. Only synthetic pixels.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 700, height: 140 },
    });
    p.setDefaultTimeout(5000);
    const requests = [],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route(/^https?:/, (r) => {
      const req = r.request();
      if (req.url() !== "https://model.invalid/v1/chat/completions") {
        errors.push(req.url());
        return r.abort();
      }
      if (req.method() === "POST") requests.push(req.postDataJSON());
      return r.fulfill({
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
        },
        json: {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  type: "button",
                  label: "Create project",
                  size: 90,
                  color: "#ffffff",
                  fill: "#112233",
                  script: "ignored",
                  controls: [
                    {
                      type: "button",
                      label: "加购",
                      box: [550, 640, 850, 760],
                      behavior: "cart",
                    },
                    {
                      type: "button",
                      label: "Bad",
                      box: [0, 0, 100, 100],
                      behavior: "script",
                    },
                    {
                      type: "button",
                      label: "Overlap",
                      box: [550, 640, 850, 760],
                      behavior: "login",
                    },
                  ],
                }),
              },
            },
          ],
        },
      });
    });
    await p.setContent(
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:34px"><b>Other component</b><button style="border:none;background:#1155aa;color:white;width:180px;height:50px">Create project</button></div>',
    );
    const buffer = await p.screenshot();
    await p.setViewportSize({ width: 1280, height: 850 });
    await p.goto(pathToFileURL("index.html").href);
    await p.setInputFiles("#designFile", {
      name: "private.png",
      mimeType: "image/png",
      buffer,
    });
    await p.locator(".bp-leaf").last().click();
    await p.click("#bpRead");
    await p.fill("#model-url", "https://model.invalid/v1/chat/completions");
    await p.fill("#model-model", "mock");
    await p.click("#previewRequest");
    assert.equal(await p.locator("#sendPreview").count(), 0);
    await p.check("#model-vision");
    await p.check("#model-attach");
    await p.click("#previewRequest");
    await p.locator("#sendPreview img").evaluate((img) => img.decode());
    assert.equal(
      await p.locator("#sendPreview img").evaluate((img) => img.naturalWidth),
      180,
    );
    assert.equal(requests.length, 0);
    await p.click("#sendOnce");
    await p.waitForSelector("#bpApply");
    assert.equal(requests.length, 1);
    assert(!JSON.stringify(requests).includes("private.png"));
    assert.equal(await p.inputValue("#bpAction"), "hotspot");
    await p.click("#bpApply");
    assert.equal(await p.inputValue("#bpAction"), "button");
    await p.fill("#bpDetail", "Project created");
    await p.click("#bpPreview");
    const preview = p.frameLocator("#blueprint iframe");
    const button = preview.locator("button.bp-button");
    assert(
      await button.evaluate(
        (el) =>
          el.clientWidth >= el.scrollWidth &&
          el.clientHeight >= el.scrollHeight,
      ),
    );
    await button.click();
    assert.equal(
      await preview.locator(":popover-open p").innerText(),
      "Project created",
    );
    await p.reload();
    await p.click("#designSample");
    await p.waitForSelector(".bp-live iframe");
    await p.click("#bpBack");
    await p.click("#bpPlanBtn");
    await p.fill("#bpInstruction", "给按钮加上加购反馈");
    await p.fill("#model-url", "https://model.invalid/v1/chat/completions");
    await p.fill("#model-model", "mock");
    await p.check("#model-vision");
    await p.check("#model-attach");
    await p.click("#previewRequest");
    assert.equal(requests.length, 1);
    await p.click("#sendOnce");
    await p.waitForSelector("#bpApplyPlan");
    assert.match(JSON.stringify(requests[1]), /给按钮加上加购反馈/);
    assert.equal(await p.locator("#bpPlan>div:last-child label").count(), 1);
    assert.equal(await p.locator("[data-act=cart]").count(), 0);
    await p.click("#bpApplyPlan");
    await p.click("#bpQuad");
    const first = p.locator(".bp-live").first();
    await first.frameLocator("iframe").locator("[data-act=cart]").click();
    await first.getByText(/购物车 · 1/).waitFor();
    await p.context().setOffline(true);
    await p.locator(".bp-grid .holdCard").first().click();
    for (let i = 0; i < 25; i++) await p.click("#bpAgain");
    assert.equal(
      await first.frameLocator("iframe").locator("[data-act=cart]").count(),
      1,
    );
    assert.equal(requests.length, 2);
    assert.deepEqual(errors, []);
    console.log(
      "Design crop preview, explicit single request, review, fitted native button PASS",
    );
  } finally {
    await browser.close();
  }
})();
