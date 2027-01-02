// Optional check with an actual 1.5 single file. Replay identical design codes
// instead of comparing unrelated random rolls.
const { chromium } = require("playwright"),
  { unzipSync } = require("fflate"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { pages, start } = require("./scenarios.cjs");
async function measure(p) {
  await p.click("#export");
  await p.click("#openHandoff");
  const job = p.waitForEvent("download");
  await p.click("#saveHandoff");
  const pack = unzipSync(fs.readFileSync(await (await job).path()));
  await p.keyboard.press("Escape");
  const { views, checks } = JSON.parse(Buffer.from(pack["design.json"]));
  return { views, checks };
}
async function compare(oldFile) {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const ctx = await b.newContext({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 960 },
    });
    const a = await ctx.newPage(),
      z = await ctx.newPage();
    ctx.setDefaultTimeout(9500);
    for (const [id, n] of pages) {
      await start(a, oldFile, n);
      await a.click("#quadToggle");
      await start(z, "index.html", n);
      await z.click("#quadToggle");
      let fallbacks = 0,
        overflows = 0;
      const seen = new Set();
      for (let i = 0; i < 8; i++) {
        await a.click("#roll");
        await a.click("#share");
        await a.waitForFunction(() =>
          document.getElementById("code").value.startsWith("ROLL4-"),
        );
        const code = await a.inputValue("#code");
        await a.keyboard.press("Escape");
        await z.click("#share");
        await z.click("[data-tab=import]");
        await z.fill("#code", code);
        await z.click("#applyCode");
        await z.waitForSelector("#shareDialog", { state: "hidden" });
        const baseline = await measure(a);
        const next = await measure(z);
        assert.deepEqual(next, baseline);
        for (const m of next.checks) {
          fallbacks += Object.keys(m.fallback).length;
          if (m.overflow) overflows++;
        }
        seen.add(
          JSON.stringify(
            Object.values(next.views).map((view) =>
              Object.values(view.target).map((v) => [
                v.display,
                v.width,
                v.height,
                v.order,
                v.gap,
                v["grid-template-columns"],
                v["flex-direction"],
              ]),
            ),
          ),
        );
      }
      console.log(
        id,
        "8 replays",
        seen.size,
        "distinct",
        8 - seen.size,
        "duplicates",
        fallbacks,
        "fallbacks",
        overflows,
        "overflows; identical across versions",
      );
    }
  } finally {
    await b.close();
  }
}
if (!process.argv[2]) throw Error("Pass the previous 1.5 index.html");
compare(process.argv[2]);
