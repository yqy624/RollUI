const fs = require("node:fs"),
  path = require("node:path");
require("./v1-helper.cjs")(async (p, assert, snap) => {
  await p.selectOption("#vibe", "editorial");
  await p.frameLocator("#viewport iframe").locator("button").first().hover();
  await p.click("#localBar button:nth-child(2)");
  await p.click('#localPanel section button:has-text("模板")');
  await p.click("#localBar button:last-child");
  assert(
    await p
      .frameLocator("#viewport iframe")
      .locator("[data-roll-source]")
      .count(),
  );
  await p
    .frameLocator("#viewport iframe")
    .locator("body")
    .evaluate((el) => el.append("PRIVATE_TEST_COPY"));
  for (const format of ["html", "tsx", "vue", "md", "png"]) {
    await p.click("#export");
    if (format !== "html")
      await p.check('#formats input[value="' + format + '"]');
    else await snap("export");
    const pending = p.waitForEvent("download");
    await p.click("#ok");
    const file = await pending,
      buf = fs.readFileSync(await file.path()),
      out = buf.toString();
    assert(
      file
        .suggestedFilename()
        .endsWith(
          format === "md"
            ? "DESIGN.md"
            : format === "png"
              ? ".rollui-card.png"
              : ".rollui." + format,
        ),
    );
    if (format === "html") assert.match(out, /shadowrootmode/);
    if (["tsx", "vue"].includes(format)) {
      assert.doesNotMatch(out, /shadowrootmode/);
      assert.match(out, /\.rui-s\d+/);
      assert.match(out, /PRIVATE_TEST_COPY/);
      if (format === "tsx") {
        assert.doesNotMatch(out, /\sclass=/);
        require("esbuild").transformSync(out, { loader: "tsx" });
      } else assert.match(out, /<style scoped>/);
    }
    if (format === "md") {
      for (const token of [
        "WCAG",
        "--rui-ink",
        "--rui-edge",
        "字体",
        "圆角",
        "栅格",
        "锁定",
      ])
        assert(out.includes(token));
      assert(!out.includes("PRIVATE_TEST_COPY"));
    }
    if (format === "png") {
      assert.equal(buf.readUInt32BE(), 0x89504e47);
      assert.equal(buf.readUInt32BE(16), 1600);
      assert.equal(buf.readUInt32BE(20), 1000);
      if (process.env.ROLLUI_SHOTS)
        await file.saveAs(path.join(process.env.ROLLUI_SHOTS, "poster.png"));
    }
  }
  console.log("5 exports PASS");
});
