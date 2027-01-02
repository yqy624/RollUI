// Exercise the actual intent editor and inspect the rendered previews, not just the JSON.
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
  const parse = async (text) => {
    await p.fill("#goalPrompt", text);
    await p.click("#parseGoal");
  };
  await p.click("#quadToggle");
  await ready();
  await p.click("#goalsBtn");
  await parse("没有匹配条件的短句");
  assert(await p.isDisabled("#goalApply"));
  await p.selectOption("#goal-radius", "8");
  assert(await p.isEnabled("#goalApply"));
  await p.click("#goalReset");
  assert.equal(await p.inputValue("#goalPrompt"), "");
  await parse("整体改成高级简约风格");
  assert.equal(await p.inputValue("#goal-vibe"), "minimal");
  await p.click("#goalApply");
  await ready();
  assert(
    (await p.locator("#quad strong").allTextContents()).every((s) =>
      s.includes("极简"),
    ),
  );
  await snap("brief-minimal");
  await p.click("#undo");
  await ready();
  await p.click("#goalsBtn");
  await parse("只修改卡片");
  assert.equal(await p.inputValue("#goal-target"), "cards");
  await p.click("#goalReset");
  await parse("保持导航不变，只修改卡片");
  assert(await p.isChecked("#goals [value=nav][type=checkbox]"));
  assert.equal(await p.inputValue("#goal-target"), "cards");
  assert.equal(await p.locator("#goals [name=avoid]:checked").count(), 0);
  await p.click("#goalApply");
  async function checkCards() {
    await ready();
    assert.equal(await p.getAttribute("#goalsBtn", "aria-pressed"), "true");
    const rendered = await p.locator("#quad iframe").evaluateAll((fs) =>
      fs.map((f) => {
        const d = f.contentDocument;
        return {
          changes: [...d.querySelectorAll("[data-rui],[data-roll-source]")].map(
            (el) => el.tagName,
          ),
          nav: d.querySelector("nav").outerHTML,
          cards: [...d.querySelectorAll("article")]
            .map(
              (el) =>
                el.getAttribute("data-rui")?.slice(9) ||
                el.parentElement.dataset.rollSource,
            )
            .join("|"),
        };
      }),
    );
    assert(
      rendered.every(
        (r) => r.changes.length && r.changes.every((t) => t === "ARTICLE"),
      ),
      JSON.stringify(rendered.map((r) => r.changes)),
    );
    assert.equal(new Set(rendered.map((r) => r.nav)).size, 1);
    assert(new Set(rendered.map((r) => r.cards)).size > 1);
  }
  await checkCards();
  await snap("brief-cards");
  await p.keyboard.press("Space");
  await checkCards();
  await p.selectOption("#mode", "component");
  await checkCards();
  await p.click("#lockPalette");
  await checkCards();
  await p.click("#goalsBtn");
  assert(await p.isChecked("#goals [value=nav][type=checkbox]"));
  await p.click("#goalReset");
  await p.click("#goalApply");
  await ready();
  assert.equal(await p.getAttribute("#goalsBtn", "aria-pressed"), "false");
  console.log(
    "Offline plain-language goals, scoped card changes, reroll and mode changes PASS",
  );
});
