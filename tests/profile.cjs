const { readFileSync } = require("node:fs");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  async function open(i) {
    await p.reload();
    await p.locator("#samples button").nth(i).click();
    await p.click("#quadToggle");
    await p.click("#preferences");
    await p.click("summary");
  }
  await p.click("#quadToggle");
  await p.click(".remix");
  await p.click('[data-vote="1"]');
  await p.click("#preferences");
  await p.click("summary");
  await p.fill("#prefName", "My style");
  await p.click("#prefSave");
  assert(await p.isVisible("#prefSaved"));
  const wait = p.waitForEvent("download");
  await p.click("#prefDownload");
  const raw = readFileSync(await (await wait).path(), "utf8");
  const data = JSON.parse(raw);
  assert.deepEqual(Object.keys(data), ["kind", "version", "name", "weights"]);
  assert.equal(data.name, "My style");
  assert.equal(Object.keys(data.weights).length, 5);
  await open(1);
  assert(await p.isDisabled("#recommend"));
  await p.click("#prefLoad");
  assert(await p.isChecked("#recommend"));
  assert.equal(await p.inputValue("#prefName"), data.name);
  await p.click("#prefDelete");
  assert(!(await p.isVisible("#prefSaved")));
  await p.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("disabled");
      },
    }),
  );
  await open(2);
  const upload = (buffer) =>
    p.setInputFiles("#prefInput", {
      name: "style.json",
      mimeType: "application/json",
      buffer: Buffer.from(buffer),
    });
  await upload(raw);
  await p.waitForSelector("#recommend:checked");
  const summary = await p.innerText("#prefSummary");
  await upload(JSON.stringify({ ...data, weights: { "style.unsafe": 1 } }));
  await p.waitForFunction(() =>
    document.querySelector("#prefStatus").textContent.includes("无效"),
  );
  assert.equal(await p.innerText("#prefSummary"), summary);
  await p.click("#prefSave");
  assert.match(await p.innerText("#prefStatus"), /下载/);
  const backup = p.waitForEvent("download");
  await p.click("#prefDownload");
  assert.equal(readFileSync(await (await backup).path(), "utf8"), raw);
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("profile");
  assert(
    await p.evaluate(
      () =>
        document.querySelector("#prefsPanel").scrollWidth <=
        document.querySelector("#prefsPanel").clientWidth,
    ),
  );
  await p.click("#prefsDone");
  await p.click("#roll");
  await p.waitForSelector("#quad small");
  console.log(
    "1.1-D local save, cross-project reuse, invalid profiles and storage fallback PASS",
  );
});
