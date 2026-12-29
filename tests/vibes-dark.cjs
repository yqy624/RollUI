const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { gzipSync, gunzipSync } = require("node:zlib");
const fs = require("node:fs");
// Captured from the dashboard in commit 3128633, before the palette extension.
const legacy =
  "ROLL4-H4sIAAAAAAAAA22P0QqDMAxF_yXPeWhM67S_Ij7Utoqsc2PWMRj--6gOxjoJCeFyObl5wXmcHGjwT2MjIMzjMJm43D1okMapvmPJpSprwV7I3pLrasPSWeo52aOJHvQrLYMHzYkwDcGD7k2YPcLl6hLrMj4B4WYj6EoghKs9z6CbFuFhwuLT3ghUKJCxwGkJYRstNknZ-1clFFvl3qIiZGQkrr9ysSHUASJZj84pJD5VOYEyrzqMxp83fgnlYeC9CEky5ddk5pV_edt1fQO4lZM1wwEAAA";
const decode = (code) =>
  JSON.parse(gunzipSync(Buffer.from(code.slice(6), "base64url")));
const encode = (data) =>
  "ROLL4-" + gzipSync(JSON.stringify(data)).toString("base64url");
function inspect() {
  const doc = document.querySelector("#viewport iframe").contentDocument;
  const style = (el) => doc.defaultView.getComputedStyle(el);
  function light(rgb) {
    const c = rgb.match(/[\d.]+/g).map(Number);
    return c.slice(0, 3).reduce((sum, n, i) => {
      const v = n / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      );
    }, 0.05);
  }
  function back(el) {
    while (el) {
      const bg = style(el).backgroundColor;
      if (bg !== "rgba(0, 0, 0, 0)") return bg;
      el = el.assignedSlot || el.parentElement || el.getRootNode().host;
    }
    throw Error("Missing surface color");
  }
  const report = [];
  for (const el of doc.querySelectorAll(
    "body,main,article,h1,h2,h3,p,span,button,label,input,select,textarea,th,td,a",
  )) {
    if (
      !el.offsetWidth ||
      !el.offsetHeight ||
      el.dataset.rollSource ||
      el.matches("[aria-hidden=true]")
    )
      continue;
    if (
      !el.matches("body,article,input,textarea,select,button,td,th") &&
      ![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
    )
      continue;
    const fg = style(el).color,
      bg = back(el),
      a = light(fg),
      b = light(bg);
    report.push([el.tagName, fg, bg, Math.max(a / b, b / a), b]);
  }
  const card = doc.querySelector("article");
  const face = style(card.parentElement.shadowRoot?.lastElementChild || card);
  const geom = [...doc.querySelectorAll("nav,section,article,h1")].map((n) => {
    const { x, y, width, height } = n.getBoundingClientRect();
    return [x, y, width, height];
  });
  return {
    report,
    geom,
    stage: style(doc.body).background,
    paper: style(doc.body).backgroundColor,
    ink: style(doc.body).color,
    border: face.borderTop,
    radius: face.borderTopLeftRadius,
    shadow: face.boxShadow,
    font: style(doc.querySelector("h1")).fontFamily,
    overflow: doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
    swatches: [...document.querySelectorAll("#swatches b")].map(
      (el) => el.style.backgroundColor,
    ),
  };
}
(async () => {
  const { colors, vibeOf } = await import("../src/engine.js");
  const { fonts } = await import("../src/theme.js");
  assert.equal(fonts.length, 6);
  assert.equal(colors.length, 36);
  assert.equal(new Set(colors.map((p) => p[0])).size, 36);
  assert.deepEqual(colors.slice(0, 6), [
    ["#20364b", "#e7f1fa", "#2363ae", "#fff", "#accbea"],
    ["#193e36", "#e3f2e7", "#206352", "#fff", "#99cbb4"],
    ["#32254f", "#f0ecff", "#6443c5", "#fff", "#bbacf0"],
    ["#532515", "#fff0db", "#b73c17", "#fff", "#f1b394"],
    ["#23242b", "#f2f2f0", "#252831", "#fff", "#bdbfca"],
    ["#582341", "#ffebf3", "#a92160", "#fff", "#edabc8"],
  ]);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    const start = () => p.goto(pathToFileURL("index.html").href);
    const code = async (kind = "exact") => {
      await p.click("#share");
      await p.click('[data-tab="' + kind + '"]');
      await p.waitForFunction(() =>
        document.querySelector("#code").value.startsWith("ROLL4-"),
      );
      const text = await p.inputValue("#code");
      await p.keyboard.press("Escape");
      await p.focus("#roll");
      return text;
    };
    const use = async (text, valid = true) => {
      await p.click("#share");
      await p.click("[data-tab=import]");
      await p.fill("#code", text);
      await p.click("#applyCode");
      if (valid) await p.waitForSelector("#shareDialog", { state: "hidden" });
      else {
        await p.waitForFunction(() =>
          document.querySelector("#shareDialog p").textContent.includes("无效"),
        );
        await p.keyboard.press("Escape");
      }
    };
    const read = () => p.evaluate(inspect);
    const checkContrast = ({ report, overflow }) => {
      assert.equal(overflow, 0);
      for (const row of report) assert(row[3] >= 4.5, JSON.stringify(row));
    };
    await start();
    await p.click("#samples button");
    await use(legacy);
    assert.equal(await code(), legacy);
    await start();
    await p.click("#samples button");
    const vibes = await p
      .locator("#vibe option")
      .evaluateAll((nodes) => nodes.map((el) => el.value));
    assert.deepEqual(vibes, [
      "all",
      "dark",
      "brutal",
      "editorial",
      "minimal",
      "glass",
      "nature",
      "retro",
    ]);
    for (const vibe of vibes) {
      await p.selectOption("#vibe", vibe);
      await p.keyboard.press("Space");
      const data = decode(await code()).state;
      assert.equal(data.vibe, vibe);
      const r = await read();
      assert.equal(r.swatches.length, 5);
      assert.equal(r.paper, r.swatches[1]);
      if (vibe !== "all") assert.equal(vibeOf(colors[data.stage]), vibe);
      if (vibe === "brutal") {
        assert.match(r.border, /^2px solid/);
        assert.match(r.shadow, /4px 4px 0px/);
        assert(parseFloat(r.radius) <= 6);
      }
      if (vibe === "editorial") assert.match(r.font, /Georgia/);
      if (vibe === "minimal") assert.match(r.border, /^1px solid/);
    }
    await p.selectOption("#vibe", "dark");
    const base = await read();
    await p.click("#lockPalette");
    const layouts = new Set();
    for (let i = 0; i < 15; i++) {
      await p.keyboard.press("Space");
      const view = await read();
      checkContrast(view);
      assert.deepEqual(view.swatches, base.swatches);
      assert.equal(view.stage, base.stage);
      layouts.add(JSON.stringify(view.geom));
    }
    assert(layouts.size > 3, "Space should still change layout");
    await p.click("#lockPalette");
    await p.keyboard.press("Space");
    assert.notDeepEqual((await read()).swatches, base.swatches);
    for (const color of ["#ffffff", "#000000", "#888888", "#2563eb"]) {
      await p.locator("#brand").fill(color);
      await p.keyboard.press("Space");
      checkContrast(await read());
    }
    await p.click("#lockPalette");
    const exact = await code(),
      data = decode(exact),
      saved = await read();
    assert.equal(data.state.stage[2], "#2563eb");
    assert(
      data.state.values.some(
        (v) => Array.isArray(v?.[3]) && v[3][2] === "#2563eb",
      ),
    );
    const portable = await code("portable");
    await p.click("#share");
    const download = p.waitForEvent("download");
    await p.click("#saveProject");
    const project = await (await download).path();
    await p.keyboard.press("Escape");
    await p.click("#clearBrand");
    assert.notDeepEqual((await read()).swatches, saved.swatches);
    await use(exact);
    assert.deepEqual(await read(), saved);
    assert.equal(await code(), exact);
    const bad = decode(exact);
    bad.state.stage[0] = "url(bad)";
    await use(encode(bad), false);
    assert.deepEqual(await read(), saved);
    await start();
    await p.click("#samples button");
    await use(portable);
    assert.deepEqual((await read()).swatches, saved.swatches);
    await start();
    await p.setInputFiles("#projectFile", project);
    await p.waitForFunction(() =>
      document.querySelector("#toast").textContent.includes("已恢复"),
    );
    assert.equal(await code(), exact);
    assert.equal(await p.getAttribute("#lockPalette", "aria-pressed"), "true");
    assert.deepEqual(await read(), saved);
    for (const width of [390, 375, 844]) {
      await p.setViewportSize({ width, height: width === 844 ? 390 : 844 });
      for (let i = 0; i < 2; i++) {
        await p.keyboard.press("Space");
        assert(
          await p.evaluate(() =>
            [
              ...document.querySelectorAll(
                "body,header,#dock,.bar,.paletteTools",
              ),
            ].every((n) => n.scrollWidth <= n.clientWidth),
          ),
        );
        assert.equal((await read()).overflow, 0);
        await p.click("#lang");
      }
    }
    await start();
    await p.setViewportSize({ width: 1200, height: 900 });
    await p.setInputFiles("#picker", {
      name: "dark.html",
      mimeType: "text/html",
      buffer:
        Buffer.from(`<style>body{background:white;color:black}main{background:linear-gradient(red,blue)}article,td,button,input,textarea{background:white;color:#fff}p,label,th{color:black!important}label,input,textarea{display:block}</style>
 <main><h1>Overview</h1><article><p>Balance</p><form><label>Login<input type="email" placeholder="user"></label><select><option>Team</option></select><textarea></textarea><button>Join</button></form></article><table><tr><th>Month</th><td>March</td></tr></table></main>`),
    });
    await p.waitForSelector("#roll:enabled");
    const gradient = () =>
      p
        .frameLocator("#viewport iframe")
        .locator("main")
        .evaluate((el) => getComputedStyle(el).backgroundImage);
    const initial = await gradient();
    await p.click("#lockPalette");
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press("Space");
      assert.equal(await gradient(), initial);
    }
    await p.click("#lockPalette");
    await p.selectOption("#vibe", "dark");
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press("Space");
      const r = await read();
      checkContrast(r);
      for (const row of r.report.filter((x) =>
        /^(BODY|ARTICLE|TD|TH|INPUT|TEXTAREA|SELECT|P)$/.test(x[0]),
      ))
        assert(row[4] < 0.15, JSON.stringify(row));
    }
    assert.deepEqual(errors, []);
    assert(fs.statSync("index.html").size <= 4511620 + 80000);
    console.log(
      "Vibes PASS · 36 palettes, 8 filters, AA, 15 locked rolls, original code, brand and project round trips",
    );
  } finally {
    await browser.close();
  }
})();
