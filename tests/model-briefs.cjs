// Opt-in comparison of the offline parser and an installed loopback model.
// Synthetic prompts only. Model suggestions can vary across installations.
const { chromium } = require("playwright");
const { launch } = require("./session-helper.cjs");
const assert = require("node:assert/strict");
const cases = [
  ["整体改成高级简约风格", { vibe: "minimal" }],
  ["保持导航不变，只修改卡片", { target: "cards" }],
  ["保留 A 的颜色，使用 B 的布局", { colorsFrom: "A", layoutFrom: "B" }],
];
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  let session;
  try {
    session = await launch(browser);
    const p = session.p;
    const endpoint = "http://127.0.0.1:11434/v1/chat/completions";
    let count = 0;
    await p.route(/^https?:/, (route) => {
      if (route.request().url() !== endpoint) return route.abort();
      if (route.request().method() === "POST") count++;
      return route.continue();
    });
    await p.click("#samples button");
    await p.click("#quadToggle");
    for (const [text, expected] of cases) {
      for (const model of [false, true]) {
        await p.click("#goalsBtn");
        await p.fill("#goalPrompt", text);
        const before = count;
        if (model) {
          await p.click("#modelToggle");
          assert.equal(await p.inputValue("#model-url"), endpoint);
          await p.fill(
            "#model-model",
            process.env.ROLLUI_LOCAL_MODEL || "qwen3-vl:4b-instruct-8k",
          );
          await p.click("#previewRequest");
          assert.equal(count, before);
          const job = p.waitForResponse(
            (r) => r.url() === endpoint && r.request().method() === "POST",
            { timeout: 46000 },
          );
          await p.click("#sendOnce");
          const response = await job;
          assert.equal(response.status(), 200);
          const request = response.request().postDataJSON();
          assert.deepEqual(JSON.parse(request.messages[1].content), {
            target: "all",
            text,
          });
          console.log(
            "Model reply",
            (await response.json()).choices[0].message.content.slice(0, 450),
          );
          await p.waitForFunction(() =>
            document
              .querySelector("#modelStatus")
              .textContent.includes("建议已返回"),
          );
        } else await p.click("#parseGoal");
        assert.equal(count, before + Number(model));
        for (const [k, v] of Object.entries({
          rows: "",
          colorsFrom: "",
          layoutFrom: "",
          ...expected,
        })) {
          assert.equal(await p.inputValue("#goal-" + k), v);
        }
        if (expected.target === "cards") {
          assert(await p.isChecked("#goals input[value=nav]"));
          assert(!(await p.isChecked("#goals input[value=components]")));
        }
        assert(await p.isEnabled("#goalApply"));
        console.log(
          model ? "model" : "offline",
          text,
          await p.innerText("#goalSummary"),
        );
        await p.click("#goalCancel");
      }
    }
    assert.equal(count, 3);
    console.log("Three offline briefs and three confirmed local requests PASS");
  } finally {
    session?.stop();
    await browser.close();
  }
})();
