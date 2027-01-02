const { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { unzipSync } = require("fflate");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 960 },
    });
    p.setDefaultTimeout(8000);
    const errors = [],
      requests = [],
      logs = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => logs.push(m.text()));
    await p.route(/^https?:/, (r) => {
      const req = r.request();
      if (!req.url().startsWith("https://model.invalid/")) {
        errors.push(req.url());
        return r.abort();
      }
      if (req.method() === "POST") requests.push(req);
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
                  preserve: ["nav"],
                  density: "compact",
                  radius: 8,
                  script: "injected",
                }),
              },
            },
          ],
        },
      });
    });
    await p.goto(pathToFileURL("index.html").href);
    await p.click("#samples button");
    await p.click("#quadToggle");
    const ready = () =>
      p.waitForFunction(
        () =>
          document.querySelectorAll("#quad section[data-ready=true]").length ===
          4,
      );
    await ready();
    await p.click("#goalsBtn");
    await p.fill("#goalPrompt", "demo text 197");
    await p.click("#modelToggle");
    await p.fill("#model-url", "https://model.invalid/v1/chat/completions");
    await p.fill("#model-model", "demo");
    await p.fill("#model-key", "test-secret-123");
    assert(await p.isDisabled("#model-attach"));
    await p.click("#previewRequest");
    assert.equal(requests.length, 0);
    assert.match(await p.innerText("#sendPreview"), /demo text 197/);
    assert.doesNotMatch(await p.innerText("#sendPreview"), /secret-123/);
    await p.click("#sendOnce");
    await p.waitForFunction(
      () => document.querySelector("#goal-density").value === "compact",
    );
    assert.match(await p.innerText("#goalSummary"), /script/);
    assert.equal(requests.length, 1);
    const req = requests[0];
    assert.equal(req.headers().authorization, "Bearer test-secret-123");
    assert.deepEqual(JSON.parse(req.postDataJSON().messages[1].content), {
      text: "demo text 197",
      target: "all",
    });
    assert.doesNotMatch(req.postData(), /Orbit|财务|base64|test-secret|<main>/);
    await p.click("#clearModel");
    assert.equal(await p.inputValue("#model-key"), "");
    await p.context().setOffline(true);
    await p.click("#goalApply");
    await ready();
    for (let i = 0; i < 50; i++) {
      const old = await p.$("#quad iframe");
      await p.keyboard.press("Space");
      await ready();
      assert(!(await old.evaluate((el) => el.isConnected)));
    }
    await p.click("#quad section button");
    await p.click(".pick");
    await p
      .frameLocator("#viewport iframe")
      .locator("article .badge")
      .first()
      .hover();
    await p.click("#localBar button:nth-child(2)");
    await p.locator("#localPanel section button:enabled").first().click();
    await p.click("#localBar button:last-child");
    await p.click("#favorite");
    for (const mode of ["share", "html", "zip"]) {
      if (mode === "share") {
        await p.click("#share");
        await p.waitForFunction(() =>
          document.querySelector("#code").value.startsWith("ROLL4-"),
        );
        const code = await p.inputValue("#code");
        assert.doesNotMatch(
          require("node:zlib")
            .gunzipSync(Buffer.from(code.slice(6), "base64url"))
            .toString(),
          /test-secret|demo text|injected/,
        );
        await p.keyboard.press("Escape");
        continue;
      }
      await p.click("#export");
      if (mode === "zip") {
        await p.click("#openHandoff");
        await p.waitForSelector("#saveHandoff");
      }
      const pending = p.waitForEvent("download");
      await p.click(mode === "zip" ? "#saveHandoff" : "#ok");
      const buf = fs.readFileSync(await (await pending).path());
      for (const file of mode === "zip" ? Object.values(unzipSync(buf)) : [buf])
        assert.doesNotMatch(
          Buffer.from(file).toString(),
          /test-secret|demo text 197|injected/,
        );
      if (mode === "zip") await p.keyboard.press("Escape");
    }
    assert.equal(requests.length, 1);
    assert.deepEqual(errors, []);
    assert(!logs.some((m) => m.includes("test-secret-123")));
    assert(
      !(await p.evaluate(() =>
        JSON.stringify(localStorage).includes("test-secret"),
      )),
    );
    console.log(
      "2.0 beta.2 mock HTTPS, preview, 1 request, 50 offline rounds, favorite, code and exports PASS",
    );
  } finally {
    await b.close();
  }
})();
