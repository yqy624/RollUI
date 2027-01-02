require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  await p.click("#quadToggle");
  await p.click("#goalsBtn");
  await p.fill("#goalPrompt", "导航别动，首屏多放一行数据，整体克制一点");
  await p.click("#parseGoal");
  await p.click("#goalApply");
  await p.waitForSelector("#quad section[data-ready]");
  await p.click("#evalBtn");
  await p.waitForSelector("#evalTable");
  for (const w of [390, 768, 1440]) {
    await p.click('#evalWidths [value="' + w + 'x900"]');
    await p.waitForSelector("#evalTable");
    assert.equal(await p.locator("#evalTable tr:first-child td").count(), 5);
    const locks = await p
      .locator("#evalTable tr")
      .filter({ hasText: "锁定项偏差" })
      .locator("td")
      .allTextContents();
    assert.deepEqual(locks.slice(1), ["0", "0", "0", "0"]);
    assert.match(await p.innerText("#evalTable"), /增加 1 行/);
    assert.equal(await p.locator("body>iframe").count(), 0);
  }
  await snap("review");
  await p.locator("#evalActions div").nth(1).locator("button").first().click();
  assert.equal(await p.inputValue("#goal-layoutFrom"), "B");
  await p.click("#goalCancel");
  for (const locale of ["zh", "en"]) {
    if (locale === "en") await p.click("#lang");
    for (const w of [390, 768, 1440]) {
      await p.setViewportSize({ width: w, height: 900 });
      for (const [button, dialog] of [
        ["#goalsBtn", "#goals"],
        ["#evalBtn", "#evaluate"],
      ]) {
        await p.click(button);
        if (dialog === "#evaluate") await p.waitForSelector("#evalTable");
        assert(
          await p
            .locator(dialog)
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          locale + " " + w + " " + dialog,
        );
        await snap(locale + w + dialog.slice(1));
        if (dialog === "#goals") {
          assert(await p.isHidden("#modelPanel"));
          const toggle = p.getByRole("button", {
            name: locale === "zh" ? "模型解析" : "Use model",
          });
          const box = await toggle.boundingBox();
          assert(box && box.y >= 0 && box.y + box.height <= 900);
          await toggle.click();
          assert(await p.isVisible("#model-url"));
          assert((await p.locator("#model-url").boundingBox()).height >= 32);
          assert(
            await p
              .locator(dialog)
              .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          );
          await snap(locale + w + "model");
          await toggle.click();
          assert(await p.isHidden("#modelPanel"));
        }
        await p.keyboard.press("Escape");
      }
    }
  }
  console.log(
    "2.0 rc baseline, four candidates, goal feedback, three widths & two languages PASS",
  );
});
