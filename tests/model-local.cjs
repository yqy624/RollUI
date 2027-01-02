// Opt-in test with a running local vision model. Synthetic content only.
const { chromium } = require("playwright"),
  { launch } = require("./session-helper.cjs"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  let s;
  try {
    s = await launch(b);
    const p = s.p;
    await p.click("#samples button");
    await p.click("#quadToggle");
    await p.click("#goalsBtn");
    await p.fill("#goalPrompt", "保留导航，首屏多放一行数据，整体克制一点");
    await p.click("#modelToggle");
    await p.fill(
      "#model-model",
      process.env.ROLLUI_LOCAL_MODEL || "qwen3-vl:4b-instruct-8k",
    );
    const submit = async () => {
      await p.click("#previewRequest");
      const answer = p.waitForResponse((r) => r.request().method() === "POST", {
        timeout: 46000,
      });
      await p.click("#sendOnce");
      const response = await answer;
      assert.equal(new URL(response.url()).hostname, "127.0.0.1");
      const input = response.request().postDataJSON().messages[1].content;
      if (typeof input === "string") assert(!input.includes('"reference"'));
      console.log(
        response.status(),
        (await response.json()).choices?.[0]?.message.content.slice(0, 360),
      );
      await p.waitForFunction(
        () =>
          document.querySelector("#modelStatus").textContent.includes("建议"),
        null,
        { timeout: 3500 },
      );
    };
    await submit();
    assert(await p.isChecked("input[value=nav]"));
    assert.equal(await p.inputValue("#goal-rows"), "1");
    await p.fill(
      "#goalPrompt",
      "Estimate the visual properties in visual only.",
    );
    await p.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 210;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#efefef";
      ctx.fillRect(0, 0, 480, 210);
      for (const x of [10, 245]) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, 10, 225, 190);
        ctx.fillStyle = "#4868df";
        ctx.fillRect(x + 10, 20, 205, 110);
        ctx.fillStyle = "#181821";
        ctx.fillRect(x + 10, 146, 145, 10);
      }
      const f = new DataTransfer();
      f.items.add(
        new File([await new Promise((r) => c.toBlob(r))], "demo.png", {
          type: "image/png",
        }),
      );
      document
        .querySelector("#goals")
        .dispatchEvent(new DragEvent("drop", { dataTransfer: f }));
    });
    await p.waitForSelector("#refSwatches span");
    await p.check("#model-vision");
    await p.check("#model-attach");
    await submit();
    assert.match(await p.innerText("#goalSummary"), /视觉估计/);
    await p.click("#goalApply");
    await p.waitForSelector("#quad section[data-ready=true]");
    await p.click("#evalBtn");
    await p.waitForSelector("#evalTable");
    await p.click("#modelPanel summary");
    await submit();
    await p.waitForSelector("#modelIdeas button");
    assert.match(
      await p.innerText("#modelIdeas .suggestionFacts"),
      /完整数据行/,
    );
    await p.click("#clearModel");
    console.log("Local model text + vision + review PASS");
  } finally {
    s?.stop();
    await b.close();
  }
})();
