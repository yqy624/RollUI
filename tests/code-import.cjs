const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
function inspect(rolls = 0) {
  const reports = [];
  for (let i = 0; i <= rolls; i++) {
    if (i) document.querySelector("#roll").click();
    const doc = document.querySelector("#viewport iframe").contentDocument;
    const fields = [...doc.querySelectorAll("form input, form button")];
    const boxes = fields.map((n) => n.getBoundingClientRect());
    reports.push({
      order: fields.map((n) => n.name || n.tagName),
      ordered: boxes.every(
        (r, i) =>
          r.width > 0 &&
          r.height > 0 &&
          (!i || r.top >= boxes[i - 1].bottom - 1),
      ),
      extra: doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
      outer: document.documentElement.scrollWidth - innerWidth,
      mode: document.querySelector("#mode").value,
    });
  }
  return rolls ? reports : reports[0];
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      locale: "en-US",
      permissions: ["clipboard-read", "clipboard-write"],
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(5000);
    const start = () => page.goto(pathToFileURL("index.html").href);
    const f = page.frameLocator("#viewport iframe");
    const validate = async (ext) => {
      const isVue = ext === "vue";
      await f.locator("form").waitFor();
      assert.match(
        await page.innerText("#warning"),
        new RegExp("Static preview extracted from " + (isVue ? "Vue" : "JSX")),
      );
      assert.equal(
        await f
          .locator(
            "script,template,[onclick],[onsubmit],[v-for],[v-if],[className]",
          )
          .count(),
        0,
      );
      assert.equal(await f.locator('label[for="email"]').count(), 1);
      assert.equal(await f.locator("style[data-roll-utilities]").count(), 1);
      const text = await f.locator("body").innerText();
      assert.doesNotMatch(
        text,
        /Internal notes|Do not run|Private value|Hidden branch|Guest view|[{}]/,
      );
      if (isVue) {
        assert.equal(await f.locator("a").count(), 2);
        assert.equal(
          await f.locator("article.card.p-4.rounded-xl.border").count(),
          1,
        );
        assert.match(text, /Project activity/);
        assert.deepEqual(await f.locator("h2").allTextContents(), [
          "name",
          "title",
        ]);
        assert.equal(
          await f
            .locator("article")
            .first()
            .evaluate((el) => getComputedStyle(el).backgroundColor),
          "rgb(243, 247, 255)",
        );
        assert.equal(await f.locator("style[scoped]").count(), 0);
      } else {
        assert.equal(await f.locator("article").count(), 5);
        assert.equal(await f.locator("button").count(), 2);
        assert.equal(await f.locator("body>div>main").count(), 1);
        assert.match(text, /shared with name/);
        assert.deepEqual(
          await f
            .locator("form")
            .evaluate((el) => [
              el.style.maxWidth,
              el.style.paddingTop,
              el.style.lineHeight,
              getComputedStyle(el).display,
            ]),
          ["480px", "16px", "1.5", "grid"],
        );
      }
      const expected = {
        order: ["email", "accessLevel", "BUTTON"],
        ordered: true,
        extra: 0,
        outer: 0,
        mode: "mix",
      };
      assert.deepEqual(await page.evaluate(inspect), expected);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        for (const report of await page.evaluate(inspect, 20))
          assert.deepEqual(report, expected);
      }
      await page.click("#share");
      await page.click("[data-tab=css]");
      const css = await page.inputValue("#code");
      for (const key of [
        "ink",
        "paper",
        "accent",
        "white",
        "edge",
        "radius",
        "shadow",
        "font",
      ])
        assert(css.includes("--rui-" + key + ": "));
      assert.match(
        css,
        /:root \{[\s\S]*module.exports = \{\s+theme: \{\s+extend: \{\s+colors: \{/,
      );
      for (const [id, expectedText] of [
        ["copyCode", css],
        ["copyCss", css.split("\n\n")[0]],
        ["copyTailwind", css.split("\n\n")[1]],
      ]) {
        await page.click("#" + id);
        await page.waitForFunction(
          async (expected) =>
            (await navigator.clipboard.readText()) === expected,
          expectedText,
        );
      }
      assert(
        await page.evaluate(() => {
          const d = document.querySelector("#shareDialog");
          return d.scrollWidth <= d.clientWidth;
        }),
      );
      await page.click("[data-tab=prompt]");
      assert.match(
        await page.inputValue("#code"),
        /Recreate this RollUI design[\s\S]*#[0-9a-f]{6}/i,
      );
      assert.doesNotMatch(
        await page.inputValue("#code"),
        /teammate@|Private value|Do not run/,
      );
      await page.keyboard.press("Escape");
      assert.deepEqual(errors, []);
    };

    for (const ext of ["tsx", "vue"])
      for (const method of ["paste", "file"]) {
        await page.setViewportSize({ width: 1440, height: 960 });
        await start();
        const file = "tests/team." + ext,
          raw = fs.readFileSync(file, "utf8");
        if (method === "paste") {
          await page.click("#paste");
          await page.selectOption("#codeExample", ext);
          assert(await page.inputValue("#sourceCode"));
          await page.evaluate((raw) => navigator.clipboard.writeText(raw), raw);
          await page.click("#clipboard");
          await page.waitForFunction(
            (raw) => document.querySelector("#sourceCode").value === raw,
            raw,
          );
          await page.click("#importCode");
        } else if (ext === "tsx") await page.setInputFiles("#picker", file);
        else
          await page.evaluate((raw) => {
            const dataTransfer = new DataTransfer();
            dataTransfer.items.add(new File([raw], "team.vue"));
            window.dispatchEvent(new DragEvent("drop", { dataTransfer }));
          }, raw);
        await validate(ext);
        console.log(ext, method, "PASS · 40 rolls");
      }
    await start();
    await page.click("#samples button");
    await page.click("#pasteEdit");
    await page.fill(
      "#sourceCode",
      'export const Profile = <T,>({item}: Props<T>) => (<Card<T> className="p-6"><h2>{item.name}</h2><Button onClick={() => alert("x")}>Open</Button></Card>)',
    );
    await page.click("#importCode");
    assert.equal(await f.locator("article h2").innerText(), "name");
    assert.deepEqual(errors, []);
    console.log("Code import PASS");
  } finally {
    await browser.close();
  }
})();
