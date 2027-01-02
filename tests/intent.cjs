require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
  const colors = () =>
    p
      .locator("#quad section")
      .evaluateAll((ss) =>
        ss.map((s) =>
          [...s.querySelectorAll("i")].map((i) => i.style.backgroundColor),
        ),
      );
  const layouts = () =>
    p
      .locator("#quad iframe")
      .evaluateAll((fs) =>
        fs.map((f) =>
          [...f.contentDocument.querySelectorAll("section,nav")].map((el) =>
            el.dataset.rui?.slice(9),
          ),
        ),
      );
  await p.click("#quadToggle");
  await ready();
  const color = (await colors())[0],
    layout = (await layouts())[1];
  await p.click("#goalsBtn");
  await p.fill("#goalPrompt", "保持 B 的布局，用 A 的色彩");
  await p.click("#parseGoal");
  assert.equal(await p.inputValue("#goal-layoutFrom"), "B");
  assert.equal(await p.inputValue("#goal-colorsFrom"), "A");
  await p.click("#goalApply");
  await ready();
  assert.deepEqual(await colors(), Array(4).fill(color));
  assert.deepEqual(await layouts(), Array(4).fill(layout));
  await p.click("#undo");
  await ready();
  await p.click("#goalsBtn");
  await p.setInputFiles("#goalFile", {
    name: "intent.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        kind: "rollui.intent",
        version: 1,
        target: "bogus",
        radius: 113,
        script: "alert(1)",
      }),
    ),
  });
  await p.waitForFunction(() => document.querySelector("#goalApply").disabled);
  assert.match(await p.innerText("#goalSummary"), /script/);
  await p.click("#goalReset");
  await p.fill("#goalPrompt", "只把这组卡片改紧凑");
  await p.click("#parseGoal");
  assert.equal(await p.inputValue("#goal-target"), "cards");
  await p.click("#goalApply");
  await ready();
  const f = p.frameLocator("#quad iframe").first();
  assert.equal(
    await f
      .locator("article")
      .first()
      .evaluate((e) => getComputedStyle(e).paddingTop),
    "5px",
  );
  assert.equal(await f.locator("nav").getAttribute("style"), null);
  console.log(
    "2.0 alpha.2 offline parser, bounded suggestions, group scope, palette and layout references PASS",
  );
});
