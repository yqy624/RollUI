require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.waitForSelector("#viewport iframe");
  await p.click("#quadToggle");
  for (const action of [
    () => p.click("#roll"),
    () => p.keyboard.press("Space"),
  ]) {
    const old = await p.$("#quad iframe");
    await action();
    assert(!(await old.evaluate((el) => el.isConnected)));
    await p.waitForFunction(
      () =>
        [...document.querySelectorAll("#quad iframe")].filter((f) =>
          f.contentDocument?.querySelector("[data-rui],[data-roll-source]"),
        ).length === 4,
    );
    const cards = await p
      .locator("#quad iframe")
      .evaluateAll((fs) =>
        fs.map((f) => [f.sandbox.value, f.contentDocument.body.innerHTML]),
      );
    assert(cards.every(([s]) => s === "allow-same-origin"));
    assert.equal(new Set(cards.map((c) => c[1])).size, 4);
    assert.equal(await p.locator("#quad i").count(), 20);
  }
  await snap("quad");
  await p.click("#quad section button");
  await p.locator(".pick").nth(2).click();
  assert.equal(await p.locator("#quad iframe").count(), 0);
  for (const [index, width] of [
    [1, 768],
    [2, 390],
    [0, 1382],
  ]) {
    await p.locator("#devices button").nth(index).click();
    await p.waitForFunction(
      (w) =>
        Math.abs(document.querySelector("#viewport iframe").clientWidth - w) <=
        1,
      width,
    );
    await p.waitForTimeout(300);
  }
  await p.click("#tuneBtn");
  for (const [k, v] of [
    ["font", "3"],
    ["radius", "16"],
    ["density", "airy"],
  ])
    await p.selectOption("#" + k, v);
  const read = () =>
    p
      .frameLocator("#viewport iframe")
      .locator("body")
      .evaluate((b) => {
        const c = b.ownerDocument.defaultView.getComputedStyle(b);
        return [
          c.fontFamily,
          c.getPropertyValue("--rui-radius"),
          c.getPropertyValue("--rui-space"),
        ];
      });
  const expected = await read();
  assert.match(expected[0], /Consolas/);
  assert.deepEqual(expected.slice(1), ["16px", "24px"]);
  await snap("tune");
  await p.click("#ok");
  async function exact() {
    await p.click("#share");
    await p.waitForFunction(() =>
      document.querySelector("#code").value.startsWith("ROLL4-"),
    );
    return p.inputValue("#code");
  }
  const code = await exact();
  await p.keyboard.press("Escape");
  await p.click("#undo");
  assert.notDeepEqual(await read(), expected);
  await p.click("#share");
  await p.click("[data-tab=import]");
  await p.fill("#code", code);
  await p.click("#applyCode");
  await p.waitForSelector("#shareDialog", { state: "hidden" });
  assert.deepEqual(await read(), expected);
  assert.equal(await exact(), code);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 820 });
  for (const mode of ["single", "quad"]) {
    if (mode === "quad") await p.click("#quadToggle");
    await p.waitForTimeout(350);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    await snap(mode + "-mobile");
  }
  console.log("Quad + responsive PASS");
});
