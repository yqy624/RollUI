const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const source =
  process.env.ROLLUI_LOGIN_HTML ||
  require("node:path").resolve("../23-ppt-new/ai-ppt-view/src/code.html");
const file = fs.readFileSync(source);
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1600, height: 1200 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(pathToFileURL("index.html").href);
    await page.setInputFiles("#picker", source);
    const frame = page.frameLocator("#viewport iframe");
    const main = frame.locator("main");
    await main.waitFor({ timeout: 5000 });
    const snap = async (name) => {
      if (process.env.SNAP)
        await page.screenshot({ path: process.env.SNAP + "/" + name + ".png" });
    };
    const inspect = () =>
      main.evaluate((m) => {
        const d = m.ownerDocument,
          w = d.defaultView,
          style = (e) => w.getComputedStyle(e),
          r = (e) => e.getBoundingClientRect();
        const card = m.querySelector(".glass-card"),
          a = r(m.firstElementChild),
          b = r(card);
        const f = d.querySelector("form"),
          button = f.querySelector("button"),
          fields = [...f.querySelectorAll("input")];
        const order = [...fields, button].map(r);
        const icons = fields.slice(0, 2).every((e) => {
          const box = r(e),
            i = r(e.nextElementSibling.querySelector("svg"));
          return (
            i.width > 0 &&
            i.left > box.left + box.width * 0.75 &&
            i.right <= box.right &&
            i.top >= box.top &&
            i.bottom <= box.bottom
          );
        });
        const mode =
          b.right <= a.left + 1
            ? "left"
            : a.right <= b.left + 1
              ? "right"
              : b.top >= a.bottom - 1 &&
                  Math.abs(b.left + b.width / 2 - w.innerWidth / 2) < 2
                ? "stack"
                : "invalid";
        return {
          mode,
          icons,
          reachable:
            r(button).bottom <= w.innerHeight ||
            style(d.body).overflowY !== "hidden",
          ordered: order.every((v, i) => !i || order[i - 1].bottom <= v.top),
          overflow:
            d.documentElement.scrollWidth - d.documentElement.clientWidth,
          button: r(button).width,
          form: r(f).width,
          inputs: order.slice(0, 2).map((o) => o.width),
          color: style(button).backgroundColor,
          bg: style(m).backgroundImage,
          brand: style(m.querySelector(".text-primary")).color,
          variant: m.dataset.rui,
          css: d
            .querySelector("style[data-roll-utilities]")
            .textContent.includes("widtheight"),
        };
      });
    const original = await inspect();
    console.log(original);
    assert.equal(original.color, "rgb(67, 173, 208)");
    assert.equal(original.brand, "rgb(0, 100, 125)");
    assert.equal(original.css, false);
    await snap("before");
    const counts = { right: 0, left: 0, stack: 0 },
      backgrounds = new Set();
    for (let i = 0; i <= 30; i++) {
      if (i) await page.locator("#roll").evaluate((el) => el.click());
      const s = await inspect(),
        msg = JSON.stringify({ i, ...s });
      assert(
        s.reachable &&
          s.ordered &&
          s.icons &&
          s.overflow <= 0 &&
          s.mode !== "invalid",
        msg,
      );
      assert(
        s.button >= 260 &&
          Math.abs(s.button - s.form) < 1 &&
          s.inputs.every((v) => Math.abs(v - s.form) < 1),
        msg,
      );
      assert.notEqual(s.color, "rgba(0, 0, 0, 0)");
      if (!i) continue;
      assert.notEqual(s.bg, original.bg, msg);
      backgrounds.add(s.bg);
      if (s.variant) {
        if (!counts[s.mode]) await snap(s.mode);
        counts[s.mode]++;
      }
    }
    console.log(counts, backgrounds.size);
    assert(Object.values(counts).every((n) => n >= 2) && backgrounds.size >= 3);
    await page.click("#compare");
    assert.deepEqual(await inspect(), original);
    await page.click("#compare");
    const previous = await inspect();
    await page.selectOption("#mode", "visual");
    await page.click("#roll");
    assert.notEqual((await inspect()).bg, original.bg);
    await page.click("#undo");
    assert.deepEqual(await inspect(), previous);
    // Reproduce the short desktop viewport where the form extends below each card.
    await page.setViewportSize({ width: 1512, height: 786 });
    await page.click("#quadToggle");
    await page.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready]").length === 4,
    );
    const frames = page.locator("#quad iframe");
    for (let i = 0; i < 4; i++) {
      const r = await frames.nth(i).boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.wheel(0, 3000);
      await page.waitForFunction(
        (i) => {
          const root =
            document.querySelectorAll("#quad iframe")[i].contentDocument
              .scrollingElement;
          return (
            root.scrollTop > 0 &&
            root.scrollTop + root.clientHeight >= root.scrollHeight - 1
          );
        },
        i,
        { timeout: 3000 },
      );
      assert.deepEqual(
        await frames.evaluateAll((fs) =>
          fs.map((f) => f.contentWindow.scrollY > 0),
        ),
        [0, 1, 2, 3].map((j) => j <= i),
      );
    }
    await snap("quad-bottom");
    assert.deepEqual(errors, []);
    assert(file.equals(fs.readFileSync(source)));
    console.log("Real login PASS");
  } finally {
    await browser.close();
  }
})();
