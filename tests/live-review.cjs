const { chromium } = require("playwright"),
  { begin, launch } = require("./session-helper.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const live = require("./live-project.cjs");
const { captureReview } = require("../bin/review.cjs");
const { pathToFileURL } = require("node:url");
async function behavior(p) {
  await p.locator("a").focus();
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => location.hash === "#all");
  await p.keyboard.press("Tab");
  assert(
    await p
      .locator("article button")
      .first()
      .evaluate((el) => el === document.activeElement),
  );
  await p.keyboard.press("Enter");
  assert.equal(await p.innerText("output"), "North");
  await p.locator("article button").last().click();
  assert.equal(await p.innerText("output"), "South");
  await p.fill("input", "Ada");
  await p.keyboard.press("Enter");
  assert.equal(await p.innerText("output"), "Hello Ada");
}
function mapping(design) {
  const selectors = {},
    counts = new Map();
  const instances = design.groups
    .flatMap((group) => group.instances)
    .sort((a, b) => a.index - b.index);
  for (const {
    id,
    origin: { tag },
  } of instances) {
    const i = (counts.get(tag) || 0) + 1;
    counts.set(tag, i);
    if (tag === "button" && i === 3) selectors[id] = "form button";
    else if (["article", "h2", "button"].includes(tag))
      selectors[id] =
        "article:nth-of-type(" + i + ")" + (tag === "article" ? "" : " " + tag);
    else selectors[id] = tag;
  }
  return selectors;
}
async function implementation(browser, root, kind, directory) {
  const design = JSON.parse(
    fs.readFileSync(path.join(directory, "design.json")),
  );
  const selectors = mapping(design);
  const changes = JSON.parse(
    fs.readFileSync(path.join(directory, "changes.json")),
  ).changes;
  const pending = JSON.parse(
    fs.readFileSync(path.join(directory, "constraints.json")),
  ).pending;
  if (kind !== "html") assert(pending.length >= 2);
  // Both shared instances belong to this fixture and need the same change.
  assert(
    changes.length > 0 &&
      changes.every(
        (c) => !c.locked && c.diff["border-radius"]?.[1] === "16px",
      ),
  );
  const local = [...new Set(changes.map((c) => "main " + selectors[c.id]))];
  fs.appendFileSync(
    path.join(root, "style.css"),
    "\n" + local.join(",\n") + "{border-radius:16px}\n",
  );
  const p = await browser.newPage({ offline: true, locale: "zh-CN" });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5500);
  const html = await live(root, kind);
  await p.setContent(html);
  await p.waitForSelector("article button");
  const report = await captureReview(p, design, selectors, {
    screenshots: true,
  });
  for (const w of [390, 768, 1440]) {
    await p.setViewportSize({ width: w, height: 900 });
    await behavior(p);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    report.tests.push({
      name: w + "px · Navigation, keyboard, events, data & form",
      passed: true,
    });
    const view = report.views[w].values;
    for (const id in selectors) {
      assert(view[id], "Missing " + id + " " + selectors[id]);
      for (const k of [
        "color",
        "gap",
        "border-radius",
        "padding",
        "display",
        "grid-template-columns",
      ])
        assert.equal(
          view[id][k],
          design.views[w].target[id][k],
          kind + " " + id + " " + k + " " + w,
        );
    }
  }
  assert.deepEqual(errors, []);
  const file = path.join(directory, "review.json");
  fs.writeFileSync(file, JSON.stringify(report));
  const review = await launch(browser, "review", file);
  try {
    await review.p.waitForSelector("#reviewList details");
    for (const w of [390, 768, 1440]) {
      await review.p.click('#reviewWidths button[value="' + w + '"]');
      assert.equal(await review.p.locator("#reviewImages img").count(), 2);
      assert.equal(
        await review.p
          .locator("#reviewList [data-locked=true][data-result=match]")
          .count(),
        1,
      );
      assert.equal(
        await review.p.locator("#reviewList [data-result=unknown]").count(),
        0,
      );
      assert.equal(
        await review.p.locator("#reviewList [data-result=diff]").count(),
        0,
      );
      await review.p.waitForFunction(() =>
        [...document.querySelectorAll("#reviewImages img")].every(
          (i) => i.naturalWidth > 0,
        ),
      );
    }
    await review.p.locator("#reviewImages button").first().click();
    await review.p.waitForSelector("#reviewZoom img");
    await review.p.keyboard.press("Escape");
    await review.p.waitForSelector("#reviewZoom", { state: "detached" });
    assert.deepEqual(review.errors, []);
    if (process.env.ROLLUI_SHOTS)
      await review.p.screenshot({
        path: path.join(process.env.ROLLUI_SHOTS, kind + "-review.png"),
      });
    console.log(kind, await review.p.innerText("#reviewStats"));
    const d = review.p.waitForEvent("download");
    await review.p.click("#acceptReview");
    assert.equal(
      JSON.parse(fs.readFileSync(await (await d).path())).accepted,
      true,
    );
  } finally {
    review.stop();
    await review.p.close();
  }
  await p.goto(pathToFileURL("index.html").href);
  const upload = (data) =>
    p.evaluate((text) => {
      const dt = new DataTransfer();
      dt.items.add(new File([text], "review.json"));
      window.dispatchEvent(new DragEvent("drop", { dataTransfer: dt }));
    }, JSON.stringify(data));
  await upload({ ...report, selectionId: "wrong" });
  await p.waitForSelector("#toast:not([hidden])");
  assert.equal(await p.locator("#review").count(), 0);
  report.views[1440].values[design.groups[0].instances[0].id].color =
    "rgb(255, 0, 0)";
  delete report.views[390];
  await upload(report);
  await p.waitForSelector("#review");
  assert((await p.locator("#reviewList [data-result=diff]").count()) >= 1);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#reviewWidths button[value='390']");
  assert.equal(
    await p.locator("#reviewList [data-result=unknown]").count(),
    Object.keys(selectors).length,
  );
  assert(
    await p
      .locator("#review")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  const feedback = p.waitForEvent("download");
  await p.click("#feedbackFile");
  assert.equal(
    JSON.parse(fs.readFileSync(await (await feedback).path())).selectionId,
    design.selectionId,
  );
  await p.close();
  console.log(
    "1.5-E",
    kind,
    "three widths, behavior, review, stale & partial reports PASS",
  );
}
module.exports = implementation;
if (require.main === module)
  (async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    });
    try {
      for (const kind of ["react", "vue", "html"]) {
        const root = fs.mkdtempSync(
          path.join(os.tmpdir(), "rui-" + kind + "-"),
        );
        let session;
        try {
          fs.cpSync(path.join(__dirname, "live", kind), root, {
            recursive: true,
          });
          session = await begin(browser, root, "--wait");
          const p = session.p;
          await p.frameLocator("#viewport iframe").locator("h1").click({button:"right"});
          await p.click("#tuneBtn");
          await p.selectOption("#radius", "16");
          await p.click("#ok");
          await session.open();
          await p.check("#includePaths");
          await p.check("#includeShots");
          await p.click("#confirmHandoff");
          const result = await session.result();
          assert.equal(result.status, "confirmed");
          assert.deepEqual(session.errors, []);
          await implementation(browser, root, kind, result.directory);
        } finally {
          session?.stop();
          fs.rmSync(root, { recursive: true, force: true });
        }
      }
    } finally {
      await browser.close();
    }
  })();
