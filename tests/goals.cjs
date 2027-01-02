const fs = require("node:fs"),
  { unzipSync } = require("fflate");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
  const read = () =>
    p
      .locator("#quad section")
      .evaluateAll((ss) =>
        ss.map((s) =>
          s
            .querySelector("iframe")
            .contentDocument.body.innerHTML.replace(/r[0-9a-f]{8}-/g, "r-"),
        ),
      );
  await p.click("#quadToggle");
  await ready();
  const before = await read();
  await p.click("#goalsBtn");
  await p.selectOption("#goal-density", "compact");
  await p.check("#goals input[value=nav]");
  await p.selectOption("#goal-radius", "8");
  await p.selectOption("#goal-rows", "1");
  const download = p.waitForEvent("download");
  await p.click("#goalSave");
  const file = fs.readFileSync(await (await download).path());
  await p.click("#goalCancel");
  assert.deepEqual(await read(), before);
  await p.click("#goalsBtn");
  await p.setInputFiles("#goalFile", {
    name: "intent.json",
    buffer: file,
    mimeType: "application/json",
  });
  await p.waitForFunction(
    () => document.querySelector("#goal-density").value === "compact",
  );
  await snap("goals");
  await p.click("#goalApply");
  await ready();
  assert.equal(await p.getAttribute("#goalsBtn", "aria-pressed"), "true");
  await p.click("#undo");
  await ready();
  assert.deepEqual(await read(), before);
  await p.click("#goalsBtn");
  await p.setInputFiles("#goalFile", {
    name: "intent.json",
    buffer: file,
    mimeType: "application/json",
  });
  await p.waitForFunction(
    () => document.querySelector("#goal-density").value === "compact",
  );
  await p.click("#goalApply");
  await ready();
  await p.click(".pick");
  assert.match(await p.innerText("#nlock"), /1/);
  await p.click("#export");
  await p.click("#openHandoff");
  await p.waitForSelector("#saveHandoff");
  const zip = p.waitForEvent("download");
  await p.click("#saveHandoff");
  const files = unzipSync(fs.readFileSync(await (await zip).path()));
  assert.deepEqual(
    JSON.parse(Buffer.from(files["design.json"])).design.intent,
    JSON.parse(file),
  );
  console.log(
    "2.0 alpha.1 offline edit, cancel, undo, intent round-trip and handoff PASS",
  );
});
