const { begin, launch } = require("./session-helper.cjs"),
  { chromium } = require("playwright"),
  { unzipSync } = require("fflate");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "rui-handoff-"));
  const file = path.join(root, "index.html");
  fs.writeFileSync(
    file,
    "<main><h1>Private</h1><button>Same</button><button>Same</button></main>",
  );
  const running = [];
  try {
    const plain = await launch(browser, root);
    running.push(plain);
    assert.equal((await fetch(plain.url, { method: "POST" })).status, 404);
    assert(!fs.existsSync(path.join(root, ".rollui")));
    plain.stop();
    const a = await begin(browser, root, "--wait"),
      b = await begin(browser, root);
    running.push(a, b);
    assert.notEqual(a.waiting.session, b.waiting.session);
    for (const s of [a, b]) {
      await s.p.frameLocator("#viewport iframe").locator("h1").click({button:"right"});
      await s.p.click("#roll");
      await s.open();
      const download = s.p.waitForEvent("download");
      await s.p.click("#saveHandoff");
      const files = unzipSync(fs.readFileSync(await (await download).path()));
      const request = s.p.waitForRequest((r) => r.method() === "POST");
      await s.p.click("#confirmHandoff");
      const posted = await request;
      const { files: body, selectionId } = JSON.parse(posted.postData());
      const { verify } = require("../bin/handoff.cjs");
      assert.throws(() => verify(body, "wrong"), /mismatch/);
      const rules = JSON.parse(body["constraints.json"]);
      rules.locked = [];
      assert.throws(
        () =>
          verify(
            { ...body, "constraints.json": JSON.stringify(rules) },
            selectionId,
          ),
        /mismatch/,
      );
      const result = await s.result();
      assert.equal(result.status, "confirmed");
      assert.equal(result.session, s.waiting.session);
      for (const [key, bytes] of Object.entries(files))
        assert.deepEqual(
          fs.readFileSync(path.join(result.directory, key)),
          Buffer.from(bytes),
        );
      assert.equal(
        JSON.parse(fs.readFileSync(path.join(result.directory, "design.json")))
          .selectionId,
        result.selectionId,
      );
      assert.deepEqual(s.errors, []);
      if (s === b) {
        const dupe = await fetch(posted.url(), {
          method: "POST",
          headers: {
            Origin: new URL(s.url).origin,
            "Content-Type": "application/json",
          },
          body: posted.postData(),
        });
        assert.equal(dupe.status, 409);
      } else assert.equal((await s.exit)[0], 0);
    }
    for (const action of ["cancelled", "closed", "stale", "timeout"]) {
      const c = await begin(
        browser,
        root,
        "--wait",
        "--timeout",
        action === "timeout" ? "2" : "20",
      );
      running.push(c);
      if (action === "closed") await c.p.close({ runBeforeUnload: true });
      if (action === "cancelled") {
        await c.open();
        await c.p.click("#cancelSession");
      }
      if (action === "stale") {
        await c.open();
        fs.appendFileSync(file, "<!--changed-->");
        await c.p.click("#confirmHandoff");
      }
      assert.equal((await c.result()).status, action);
      assert.equal((await c.exit)[0], 2);
    }
    const dirs = fs.readdirSync(path.join(root, ".rollui/handoffs"));
    assert.equal(dirs.length, 2);
    const verify = () =>
      require("node:child_process").spawnSync(process.execPath, [
        "bin/rollui.cjs",
        "verify",
        path.join(root, ".rollui/handoffs", dirs[0], "design.json"),
        root,
      ]);
    assert.equal(verify().status, 2);
    fs.writeFileSync(
      file,
      fs.readFileSync(file, "utf8").replace("<!--changed-->", ""),
    );
    assert.equal(verify().status, 0);
    console.log(
      "1.5-D CLI parity, concurrent sessions, duplicate, stale, cancelled, closed, timeout, read-only PASS",
    );
  } finally {
    for (const s of running) s.stop();
    await browser.close();
    fs.rmSync(root, { force: true, recursive: true });
  }
})();
