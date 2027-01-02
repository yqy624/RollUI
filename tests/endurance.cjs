// Run separately so profiling and GC do not interfere with the normal suite.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
    });
    p.setDefaultTimeout(10000);
    const failures = [];
    p.on("pageerror", (e) => failures.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) failures.push(r.url());
    });
    await p.goto(pathToFileURL("index.html").href);
    await p.click("#samples button");
    await p.click("#quadToggle");
    const ready = () =>
      p.waitForFunction(
        () =>
          document.querySelectorAll("#quad section[data-ready=true]").length ===
          4,
      );
    await ready();
    const session = await p.context().newCDPSession(p);
    const pinned = process.argv.includes("--hold");
    const reference = pinned ? await p.locator("#quad iframe").last().elementHandle() : null;
    if (pinned) await p.locator("#quad .holdCard").last().click();
    const initial = p.frames().length;
    const times = [];
    const sample = async (i) => {
      await session.send("HeapProfiler.collectGarbage");
      const { usedSize } = await session.send("Runtime.getHeapUsage");
      const { documents, nodes, jsEventListeners } = await session.send(
        "Memory.getDOMCounters",
      );
      console.log(i, "rounds", {
        heapMiB: +(usedSize / 1048576).toFixed(1),
        frames: p.frames().length,
        documents,
        nodes,
        jsEventListeners,
      });
      assert.equal(p.frames().length, initial);
      assert.equal(await p.locator("body>iframe,dialog.handoff").count(), 0);
      assert.deepEqual(failures, []);
    };
    await sample(0);
    for (let i = 1; i <= 200; i++) {
      const previous = await p.locator("#quad iframe").first().elementHandle();
      const start = performance.now();
      await p.keyboard.press("Space");
      await ready();
      assert(!(await previous.evaluate((el) => el.isConnected)));
      await previous.dispose();
      times.push(Math.round(performance.now() - start));
      if (i % 25 === 0) {
        await p.click("#goalsBtn");
        assert(await p.isHidden("#modelPanel"));
        await p.click("#goalCancel");
        await p.click("#evalBtn");
        await p.locator("#evalTable").waitFor();
        await p.keyboard.press("Escape");
        await p.waitForSelector("#evaluate", { state: "detached" });
        if (pinned) {
          assert(await reference.evaluate(el=>el.isConnected));
          assert.equal(await p.locator("#quad .heldCard").count(),1);
        } else {
          await p.click("#quadToggle");
          assert.equal(await p.locator("#quad iframe").count(), 0);
          await p.click("#quadToggle");
          await ready();
        }
        await sample(i);
      }
    }
    await p.click(".pick");
    assert.equal(p.frames().length, initial - 4);
    const sorted = times.sort((a, b) => a - b);
    console.log("200 offline 4-Up rounds PASS", {
      pinned,
      medianMs: sorted[99],
      p95Ms: sorted[189],
      maxMs: sorted.at(-1),
      failures,
    });
  } finally {
    await browser.close();
  }
})();
