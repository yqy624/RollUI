require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const frame = p.frameLocator("#viewport iframe");
  const inspect = async () => {
    await p.click("#export");
    await p.click("#openHandoff");
    await p.waitForSelector("#diffCounts");
    return p.locator("#diffCounts span").allTextContents();
  };
  assert.match((await inspect())[0], / 0$/);
  await p.keyboard.press("Escape");
  await frame.locator("h1").click({button:"right"});
  await p.click("#quadToggle");
  await p.click(".pick");
  await p.click("#tuneBtn");
  await p.selectOption("#radius", "16");
  await p.click("#ok");
  const counts = await inspect();
  assert.match(counts[0], / [1-9]/);
  assert.match(counts[1], / 1$/);
  await p
    .locator("#changeList details")
    .evaluateAll((rows) => rows.forEach((row) => (row.open = true)));
  await p.waitForSelector("#changeList details[open] strong");
  assert.match(await p.innerText("#changeList"), /390px[\s\S]*1440px/);
  await snap("changes");
  await p.keyboard.press("Escape");
  assert.deepEqual(await inspect(), counts);
  assert.equal(await p.locator("body > iframe").count(), 0);
  console.log("1.5-B responsive measurements, selected design and locks PASS");
});
