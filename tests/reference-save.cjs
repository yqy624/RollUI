const fs = require("node:fs");
require("./v1-helper.cjs")(async (p, assert) => {
  await p.context().setOffline(true);
  await p.click("#quadToggle");
  await p.waitForSelector("#quad section[data-ready]");
  await p.locator(".holdCard").nth(1).click();
  await p.click("#evalBtn");
  await p.click("#openPairs");
  const ready = () => p.waitForSelector("#pairExport:enabled");
  await ready();
  await p.selectOption("#pairWide", "768");
  await ready();
  p.once("dialog", (d) => d.accept());
  const download = p.waitForEvent("download");
  await p.click("#pairSave");
  const buffer = fs.readFileSync(await (await download).path());
  const entry = JSON.parse(buffer);
  assert.equal(entry.checkWidth, 768);
  assert.equal(entry.entries.length, 2);
  const expected = entry.entries[1].data;
  await p.click("#pairChoose0");
  await p.waitForSelector("#pairs", { state: "detached" });
  assert(await p.isHidden("#quad"));
  const current = async () => {
    await p.click("#share");
    const saved = p.waitForEvent("download");
    await p.click("#saveProject");
    const archive = JSON.parse(fs.readFileSync(await (await saved).path()));
    await p.keyboard.press("Escape");
    return archive.entries.find((e) => e.id === archive.selected).data;
  };
  assert.deepEqual(await current(), expected);
  await p.reload();
  await p.setInputFiles("#picker", {
    name: "kept.rollui",
    buffer,
    mimeType: "application/json",
  });
  await p.waitForSelector("#favorite.on");
  assert.deepEqual(await current(), expected);
  await p.click("#export");
  await p.click("#singlePair");
  await ready();
  assert.equal(await p.inputValue("#pairWide"), "768");
  assert.equal(await p.inputValue("#pairPick0"), "1");
  console.log("Direct pick, private reference and reload with width PASS");
});
