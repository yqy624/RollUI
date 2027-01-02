// Real layout in the offline editor, never injected business code.
require("./v1-helper.cjs")(async (p, assert) => {
  await p.context().setOffline(true);
  await p.click("#export");
  await p.click("#singlePair");
  const ready = () => p.waitForSelector("#pairExport:enabled");
  let id = 0;
  async function load(i, rules, ext = "html", tag = "Save") {
    const css =
      "*{box-sizing:border-box}body{margin:0}main{width:240px}button{display:block;width:120px;height:44px}" +
      rules;
    const markup = '<main><button id="save">' + tag + "</button></main>";
    const source =
      ext === "vue"
        ? "<template>" + markup + "</template><style>" + css + "</style>"
        : ext === "jsx"
          ? "export default function App(){return (" + markup + ")}"
          : "<style>" + css + "</style>" + markup;
    const name = "source" + ++id + "." + ext;
    await p.setInputFiles("#pairFile" + i, {
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(source),
    });
    await p.waitForFunction(
      ([name, i]) =>
        document.querySelector("#pairPick" + i).selectedOptions[0].text ===
        name,
      [name, i],
    );
    await ready();
  }
  await load(0, "");
  let detected = 0,
    falsePositives = 0;
  for (let i = 0; i < 5; i++) {
    for (const [kind, css] of [
      ["overflow", "main{width:" + (500 + i * 37) + "px}"],
      ["clip", "main{overflow:hidden;width:" + (55 + i * 6) + "px}"],
      [
        "covered",
        "body:after{content:'';position:fixed;background:#222;inset:0 0 auto;height:" +
          (30 + i * 3) +
          "px;z-index:5}",
      ],
      [
        "visibility",
        "@media(max-width:" + (425 + i * 36) + "px){button{display:none}}",
      ],
    ]) {
      await load(1, css);
      if (
        await p.locator('[data-kind="' + kind + '"][data-status=new]').count()
      )
        detected++;
    }
    for (const css of [
      "main{display:flex;flex-wrap:wrap;gap:" + i + "px}",
      "main{width:" + (50 + i * 5) + "px;overflow:auto}",
      "button{padding:" + i + "px;border-radius:24px;animation:none}",
      "@media(max-width:500px){main{margin-left:" + i + "px}}",
    ]) {
      await load(1, css);
      if (await p.locator("#pairList>div").count()) {
        falsePositives++;
        console.log(css, await p.innerText("#pairList"));
      }
    }
  }
  console.log(
    "20 seeded cases",
    detected,
    "detected. 20 normal changes",
    falsePositives,
    "flagged.",
  );
  assert(detected >= 18);
  assert(falsePositives <= 2);
  await load(1, "main{width:500px}", "vue");
  assert(await p.locator("[data-kind=overflow]").count());
  await load(1, "", "jsx", "Rename");
  assert.equal(await p.locator("[data-kind=uncertain]").count(), 0);
  await load(1, "", "html", "A much longer label that will wrap");
  assert.equal(await p.locator("[data-kind=uncertain]").count(), 0);
  console.log("Cross-source HTML, Vue, JSX and stable ID matching PASS");
});
