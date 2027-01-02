const { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const pages = [
  ["dashboard", 0, "导航别动，首屏多放一行数据，整体克制一点", "#264f94"],
  ["login", null, "保留输入框，紧凑，圆角8", "#c15522"],
  ["portfolio", 1, "保留导航，极简，宽松", "#542d68"],
  ["marketing", 2, "导航别动，圆角16，无阴影", "#035635"],
];
const login =
  '<main style="max-width:430px;padding:40px"><h1>Sign in</h1><form><input type="email" placeholder="test@example.invalid"><input type="password"><button>Sign in</button></form></main>';
async function start(p, path, n) {
  await p.goto(pathToFileURL(path).href);
  if (n == null)
    await p.setInputFiles("#picker", {
      name: "login.html",
      buffer: Buffer.from(login),
      mimeType: "text/html",
    });
  else await p.locator("#samples button").nth(n).click();
  await p.click("#quadToggle");
  await p.waitForFunction(
    () =>
      document.querySelectorAll("#quad section[data-ready=true]").length === 4,
  );
}
module.exports = { pages, start };
if (require.main === module)
  (async () => {
    const b = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    });
    try {
      const p = await b.newPage({
        locale: "zh-CN",
        viewport: { width: 1440, height: 960 },
      });
      p.setDefaultTimeout(8000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      let requests = 0,
        reply;
      await p.route(/^https?:/, (r) => {
        const req = r.request();
        if (!req.url().startsWith("https://fixture.invalid/")) {
          errors.push(req.url());
          return r.abort();
        }
        requests++;
        const data = JSON.parse(req.postDataJSON().messages[1].content);
        if (data.measurements) {
          assert(data.measurements.cards.D);
          assert(!JSON.stringify(data).includes("Orbit"));
          reply = {
            suggestions: [
              {
                card: "B",
                region: "table",
                reason: "999 full rows",
                goal: { density: "compact" },
              },
              { card: "F", region: "unknown", reason: "ignored", goal: {} },
            ],
          };
        }
        return r.fulfill({
          json: { choices: [{ message: { content: JSON.stringify(reply) } }] },
        });
      });
      const save = async () => {
        const job = p.waitForEvent("download");
        await p.click("#goalSave");
        return JSON.parse(fs.readFileSync(await (await job).path()));
      };
      const submit = async (review = false) => {
        await p.click(review ? "#modelPanel summary" : "#modelToggle");
        await p.fill(
          "#model-url",
          "https://fixture.invalid/v1/chat/completions",
        );
        await p.fill("#model-model", "demo");
        await p.click("#previewRequest");
        await p.click("#sendOnce");
        await p.waitForFunction(() =>
          document
            .querySelector("#modelStatus")
            .textContent.includes("建议已返回"),
        );
      };
      for (const [id, n, text, color] of pages) {
        await start(p, "index.html", n);
        await p.click("#goalsBtn");
        const file = "examples/intents/" + id + ".json";
        reply = JSON.parse(fs.readFileSync(file));
        const { preserve, avoid, ...entries } = reply;
        for (const k of preserve)
          await p.check('#goals input[value="' + k + '"]');
        for (const k of ["density", "radius", "rows", "shadow", "vibe"])
          if (entries[k])
            await p.selectOption("#goal-" + k, String(entries[k]));
        if (entries.muted) await p.check("#goals input[name=muted]");
        assert.deepEqual(await save(), reply);
        await p.click("#goalReset");
        await p.setInputFiles("#goalFile", file);
        await p.waitForSelector("#goals input[name=preserve]:checked");
        assert.deepEqual(await save(), reply);
        await p.click("#goalReset");
        await p.fill("#goalPrompt", text);
        await p.click("#parseGoal");
        assert.deepEqual(await save(), reply);
        await p.click("#goalReset");
        assert.equal(await p.inputValue("#goalPrompt"), "");
        await p.fill("#goalPrompt", text);
        await submit();
        assert.deepEqual(await save(), reply);
        await p.evaluate(async (color) => {
          const c = document.createElement("canvas");
          c.width = 200;
          c.height = 120;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#eeeeee";
          ctx.fillRect(0, 0, 200, 120);
          ctx.fillStyle = color;
          ctx.fillRect(20, 20, 160, 36);
          const dt = new DataTransfer();
          dt.items.add(
            new File([await new Promise((r) => c.toBlob(r))], "example.png", {
              type: "image/png",
            }),
          );
          document
            .querySelector("#goals")
            .dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
        }, color);
        await p.waitForSelector("#refSwatches span");
        assert.equal((await save()).reference.palette[2], color);
        await p.click("#goalApply");
        await p.waitForSelector("#quad section[data-ready]");
        await p.click("#evalBtn");
        await p.waitForSelector("#evalTable");
        if (id === "dashboard") {
          await submit(true);
          assert.equal(await p.locator("#modelIdeas button").count(), 1);
          assert.doesNotMatch(
            await p.innerText("#modelIdeas"),
            /999 full rows/,
          );
          const rows = await p
            .locator("#evalTable tr")
            .filter({ hasText: "完整数据行" })
            .locator("td")
            .allTextContents();
          assert(
            (await p.innerText(".suggestionFacts")).includes(
              "完整数据行 " + rows[2],
            ),
          );
          await p.click("#modelIdeas button");
          assert.equal(await p.inputValue("#goal-target"), "table");
          assert.equal(await p.inputValue("#goal-density"), "compact");
        } else
          assert.match(await p.innerText("#evalTable"), /完整数据行\s+未验证/);
        await p.keyboard.press("Escape");
        console.log(
          id,
          "manual, local text, assistant JSON, mock model, reference and evaluation PASS",
        );
      }
      assert.equal(requests, 5);
      // Replay a real local model's over-specified response using synthetic input.
      await start(p, "index.html", 0);
      await p.click("#goalsBtn");
      await p.fill("#goalPrompt", "整体改成高级简约风格");
      reply = {
        target: "all",
        preserve: [],
        avoid: ["layout", "components"],
        rows: 2,
        density: "balanced",
        radius: 8,
        muted: true,
        shadow: "soft",
        vibe: "minimal",
        layoutFrom: "A",
        colorsFrom: "A",
      };
      await submit();
      const minimal = await save();
      assert.equal(minimal.vibe, "minimal");
      assert.deepEqual(minimal.avoid, []);
      for (const k of ["layoutFrom", "colorsFrom", "rows"])
        assert.equal(minimal[k], undefined);
      await p.click("#goalCancel");
      await p.click("#goalsBtn");
      await p.fill("#goalPrompt", "保持导航不变，只修改卡片");
      reply = {
        target: "cards",
        preserve: ["nav"],
        avoid: ["layout", "components"],
        rows: 1,
        density: "balanced",
        radius: 8,
        muted: true,
        shadow: "soft",
        vibe: "minimal",
      };
      await submit();
      const cards = await save();
      assert.equal(cards.target, "cards");
      assert.deepEqual(cards.preserve, ["nav"]);
      assert.deepEqual(cards.avoid, []);
      assert.equal(cards.rows, undefined);
      assert.equal(requests, 7);
      assert.deepEqual(errors, []);
      console.log("Local model response replay and scope protection PASS");
    } finally {
      await b.close();
    }
  })();
