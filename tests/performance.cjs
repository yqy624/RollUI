// Run from the repository root with a saved baseline single file.
const baseline = process.argv[2];
if (!baseline) throw Error("Pass the baseline index.html");
const { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const result = {};
  try {
    for (const [label, file] of [
      ["baseline", baseline],
      ["current", "index.html"],
      ["current", "index.html"],
      ["baseline", baseline],
    ]) {
      const p = await b.newPage({
        offline: true,
        locale: "zh-CN",
        viewport: { width: 1440, height: 980 },
      });
      p.setDefaultTimeout(10000);
      const stats = (result[label] ??= {
        size: fs.statSync(file).size,
        opens: [],
        times: [],
      });
      const t = Date.now();
      await p.goto(pathToFileURL(file).href);
      await p.click("#samples button");
      await p.waitForSelector("#roll:enabled");
      stats.opens.push(Date.now() - t);
      await p.click("#quadToggle");
      await p.waitForFunction(
        () =>
          document.querySelectorAll("#quad section[data-ready=true]").length ===
          4,
      );
      for (let i = 0; i < 20; i++) {
        stats.times.push(
          await p.evaluate(async () => {
            const t = performance.now();
            const old = document.querySelector("#quad iframe");
            document.body.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: " ",
                code: "Space",
                bubbles: true,
              }),
            );
            if (old.isConnected) throw Error("Round not replaced");
            while (
              document.querySelectorAll("#quad section[data-ready=true]")
                .length !== 4
            ) {
              if (performance.now() - t > 10000) throw Error("Render timeout");
              await new Promise(requestAnimationFrame);
            }
            await new Promise(requestAnimationFrame);
            return Math.round(performance.now() - t);
          }),
        );
      }
      await p.close();
    }
    for (const [k, st] of Object.entries(result)) {
      const t = st.times.sort((a, b) => a - b);
      console.log(
        k,
        st.size,
        st.opens,
        "n",
        t.length,
        "median",
        (t[19] + t[20]) / 2,
        "p95",
        t[37],
      );
    }
  } finally {
    await b.close();
  }
})();
