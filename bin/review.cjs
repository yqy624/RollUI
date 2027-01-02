const fs = require("node:fs"),
  path = require("node:path");
function readReview(file) {
  const root = path.dirname(file);
  let remaining = 64 * 1024 * 1024;
  function read(name) {
    const p = path.join(root, name);
    if (
      !fs.lstatSync(p).isFile() ||
      fs.realpathSync(p) !== p ||
      (remaining -= fs.statSync(p).size) < 0
    )
      throw Error("Invalid review file");
    return fs.readFileSync(p);
  }
  const data = JSON.parse(read(path.basename(file)));
  if (fs.existsSync(path.join(root, "design.json")))
    data.design = JSON.parse(read("design.json"));
  if (
    !data.selectionId ||
    data.design?.selectionId !== data.selectionId ||
    data.kind !== "rollui.review" ||
    data.version !== 1
  )
    throw Error("Selection mismatch / 选稿不匹配");
  data.images ??= {};
  for (const width of [390, 768, 1440])
    for (const kind of ["preview", "actual"]) {
      const name = kind + "/" + width + ".png";
      if (fs.existsSync(path.join(root, name)))
        data.images[name] =
          "data:image/png;base64," + read(name).toString("base64");
    }
  return data;
}
// The host supplies a running Playwright page and reviewed component mappings.
// No project code executes in the RollUI preview process.
async function captureReview(
  page,
  design,
  selectors,
  { screenshots = false, tests = [], issues = [] } = {},
) {
  const { measureElement, widths, previewHeight } =
    await import("../src/measure.js");
  const views = {},
    images = {};
  for (const width of widths) {
    await page.setViewportSize({ width, height: previewHeight });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });
    const values = {};
    for (const [id, selector] of Object.entries(selectors)) {
      if (!Object.hasOwn(design.views[width].target, id))
        throw Error("Unknown instance " + id);
      const el = page.locator(selector);
      if ((await el.count()) !== 1) {
        issues.push(width + "px: " + id + " ambiguous or missing");
        continue;
      }
      values[id] = await el.evaluate(measureElement);
    }
    views[width] = { height: previewHeight, values };
    if (screenshots)
      images["actual/" + width + ".png"] =
        "data:image/png;base64," +
        (await page.screenshot({ animations: "disabled" })).toString("base64");
  }
  return {
    kind: "rollui.review",
    version: 1,
    selectionId: design.selectionId,
    design,
    views,
    tests,
    issues,
    images,
  };
}
module.exports = { readReview, captureReview };
