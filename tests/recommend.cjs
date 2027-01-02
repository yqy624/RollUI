require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const done = () =>
    p.waitForFunction(
      () => document.querySelectorAll("#quad [data-ready]").length === 4,
    );
  await p.click("#quadToggle");
  await done();
  const names = () => p.locator("#quad strong").allTextContents();
  const style = (await names())[1].slice(3);
  await p.locator(".remix").nth(1).click();
  await p.selectOption(".vote select", "colors");
  await p.click("[data-vote='1']");
  await p.click("#preferences");
  await p.check("#recommend");
  await p.click("#prefsDone");
  await p.keyboard.press("Space");
  assert(!(await p.isVisible("#prefsPanel")));
  await done();
  assert.equal((await names())[0].slice(3), style);
  assert.equal(await p.locator("#quad small").count(), 4);
  const colors = () =>
    p
      .locator("#quad section")
      .evaluateAll((ss) =>
        ss.map((s) =>
          [...s.querySelectorAll("i")]
            .map((i) => i.style.backgroundColor)
            .join("/"),
        ),
      );
  let c = await colors();
  assert.equal(c[0], c[1]);
  assert.equal(c[0], c[2]);
  await snap("recommended");
  await p.click(".remix");
  await p.click("[data-keep=layout]");
  await done();
  assert(
    !(await p.locator("#quad small").allTextContents()).includes("换个布局"),
  );
  await p.click("#preferences");
  await p.uncheck("#recommend");
  await p.click("#prefsDone");
  await p.click("#roll");
  await done();
  assert.equal(await p.locator("#quad small").count(), 0);
  await p.selectOption("#vibe", "dark");
  await done();
  assert((await names()).every((s) => s.includes("极夜暗黑")));
  await p.click("#preferences");
  await p.check("#recommend");
  await p.click("#prefsDone");
  await p.click("#roll");
  await done();
  assert((await names()).every((s) => s.includes("极夜暗黑")));
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("mobile-recommended");
  await p.click(".remix");
  await p.click("[data-keep=colors]");
  await done();
  await p.click(".remix");
  await p.click("[data-keep=layout]");
  await done();
  const radii = await p
    .locator("#quad iframe")
    .evaluateAll((fs) =>
      fs.map((f) =>
        f.contentDocument.documentElement.style.getPropertyValue(
          "--rui-radius",
        ),
      ),
    );
  assert.equal(new Set(radii).size, 4);
  await p.click("#lang");
  await done();
  await p.locator(".remix").last().click();
  const menu = await p.locator("#remixMenu").boundingBox();
  assert(
    menu.x >= 0 &&
      menu.y >= 0 &&
      menu.x + menu.width <= 390 &&
      menu.y + menu.height <= 844,
  );
  await p.keyboard.press("Escape");
  assert(
    await p.evaluate(() =>
      [...document.querySelectorAll("#quad section")].every(
        (el) =>
          el.scrollWidth <= el.clientWidth && el.lastChild.clientHeight > 30,
      ),
    ),
  );
  console.log(
    "1.1-C offline recommendations, hard filters and random mode PASS",
  );
});
