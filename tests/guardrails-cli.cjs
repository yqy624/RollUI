// Stage 4 verification: Browser Anti-Slop Guardrail Pack export (.mdc, CLAUDE.md,
// DESIGN.md, tokens.css, tailwind.tokens.json), `rollui-cli guard` write &
// overwrite protection, and `rollui-cli lint` across React TSX / Vue / HTML
// (accurate file:line reporting + non-zero exit code on violations -> exit 0 after fix).
const { chromium } = require("playwright"),
  { spawnSync } = require("node:child_process"),
  { unzipSync, strFromU8 } = require("fflate"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");

function runCli(args, cwd = process.cwd()) {
  return spawnSync(
    process.execPath,
    [path.resolve("bin/rollui.cjs"), ...args],
    { cwd, encoding: "utf8" },
  );
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rollui-guardrails-"));
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const ctx = await browser.newContext({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });

    // 1. Browser workflow: 1-click wash AI-Slop sample -> pick Precision SaaS -> export Guardrails ZIP + Handoff design.json
    await page.goto(pathToFileURL("index.html").href);
    await page.click("#slopSample");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
          .length === 4,
    );
    await page.locator("#quad .pick").first().click();

    // Lock nav so locked region appears in exported guardrail contracts
    await page
      .frameLocator("#viewport iframe")
      .locator("nav")
      .first()
      .click({ button: "right" });

    await page.click("#export");
    await page.click("#guardrailsTab");
    await page.waitForSelector("#guardrailPreview");

    const tabNames = await page
      .locator("#guardFileTabs button")
      .evaluateAll((bs) => bs.map((b) => b.dataset.guardFile));
    assert.deepEqual(tabNames, [
      ".cursor/rules/rollui-anti-slop.mdc",
      "CLAUDE.md",
      "DESIGN.md",
      "tokens.css",
      "tailwind.tokens.json",
    ]);

    const mdcText = await page.inputValue("#guardrailPreview");
    assert.match(mdcText, /^---\ndescription: RollUI Anti-AI-Slop/);
    assert.match(mdcText, /globs: \["\*\*\/\*\.tsx"/);
    assert.match(mdcText, /alwaysApply: false/);
    assert.match(mdcText, /Explicit Anti-Slop Prohibitions/);
    assert.match(mdcText, /purple-neon-gradient/);
    assert.match(mdcText, /Protected \/ Locked Regions/);

    // Copy single file & download Guardrails ZIP
    await page.click('#guardFileTabs button[data-guard-file="tailwind.tokens.json"]');
    await page.click("#copyGuardrailFile");
    await page.waitForFunction(() =>
      document.querySelector("#guardrailStatus").textContent.includes("tailwind.tokens.json"),
    );
    const parsedTw = JSON.parse(await page.inputValue("#guardrailPreview"));
    assert(parsedTw.colors.ink && parsedTw.colors.paper && parsedTw.colors.accent);

    const zipDownload = page.waitForEvent("download");
    await page.click("#downloadGuardrailZip");
    const zipEntries = unzipSync(
      fs.readFileSync(await (await zipDownload).path()),
    );
    assert.deepEqual(Object.keys(zipEntries).sort(), [...tabNames].sort());
    const designMdFromZip = strFromU8(zipEntries["DESIGN.md"]);
    assert.match(designMdFromZip, /rollui_contract: v1/);
    assert.match(designMdFromZip, /WCAG AA/);

    // Switch back to Files tab and grab a real design.json via Design Handoff
    await page.click('#exportTabs button[data-export-tab="files"]');
    await page.click("#openHandoff");
    await page.waitForSelector("#saveHandoff");
    const handoffDl = page.waitForEvent("download", { timeout: 12000 });
    await page.click("#saveHandoff");
    const handoffZip = unzipSync(fs.readFileSync(await (await handoffDl).path()));
    const designJsonPath = path.join(tmp, "design.json");
    fs.writeFileSync(designJsonPath, Buffer.from(handoffZip["design.json"]));
    assert.deepEqual(errors, []);

    // 2. CLI `rollui-cli guard` write & overwrite protection
    const projDir = path.join(tmp, "app-project");
    fs.mkdirSync(path.join(projDir, "src"), { recursive: true });

    const guard1 = runCli(["guard", projDir, "--from", designJsonPath]);
    assert.equal(guard1.status, 0, guard1.stderr || guard1.stdout);
    for (const rel of tabNames) {
      assert(fs.existsSync(path.join(projDir, rel)), "Missing " + rel);
    }

    // Tamper with CLAUDE.md and verify `guard` without `--force` refuses to overwrite
    const claudePath = path.join(projDir, "CLAUDE.md");
    fs.appendFileSync(claudePath, "\nUSER_CUSTOM_ARCHITECTURE_NOTE\n");
    const guardBlocked = runCli(["guard", projDir, "--from", designJsonPath]);
    assert.notEqual(guardBlocked.status, 0);
    assert.match(guardBlocked.stderr, /Refusing to overwrite/);
    assert.match(fs.readFileSync(claudePath, "utf8"), /USER_CUSTOM_ARCHITECTURE_NOTE/);

    // With `--force`, safely overwrites
    const guardForced = runCli([
      "guard",
      projDir,
      "--from",
      designJsonPath,
      "--force",
    ]);
    assert.equal(guardForced.status, 0, guardForced.stderr);
    assert.doesNotMatch(
      fs.readFileSync(claudePath, "utf8"),
      /USER_CUSTOM_ARCHITECTURE_NOTE/,
    );

    // 3. CLI `rollui-cli lint` against React (.tsx), Vue (.vue), and HTML (.html) violations
    fs.writeFileSync(
      path.join(projDir, "src/Landing.tsx"),
      [
        "export function Landing() {",
        "  return (",
        '    <section className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-[13px]">',
        '      <h1 className="bg-clip-text text-transparent">🚀 AI Super Rocket</h1>',
        '      <button style={{ color: "#ff00aa" }}>✨ Start Free</button>',
        "    </section>",
        "  );",
        "}",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(projDir, "src/Pricing.vue"),
      [
        "<template>",
        '  <section class="text-center">',
        "    <h1>🔥 Super Plans</h1>",
        '    <div class="grid grid-cols-3 gap-6">',
        '      <div class="card rounded-3xl backdrop-blur-lg shadow-xl">',
        '        <div class="card rounded-2xl shadow-md">Inner</div>',
        "      </div>",
        '      <div class="card rounded-3xl backdrop-blur-lg">Pro</div>',
        '      <div class="card rounded-3xl">Team</div>',
        "    </div>",
        "  </section>",
        "</template>",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(projDir, "src/Banner.html"),
      [
        "<!doctype html>",
        '<div style="background:linear-gradient(135deg,#4f46e5,#ec4899);padding:17px">',
        "  <h2>⚡ Flash AI Deal</h2>",
        "</div>",
      ].join("\n"),
    );

    const lintFailText = runCli([
      "lint",
      projDir,
      "--design",
      path.join(projDir, "DESIGN.md"),
    ]);
    assert.equal(lintFailText.status, 1);
    // Exact file:line references present in human-readable output
    assert.match(lintFailText.stdout, /Landing\.tsx:3:/);
    assert.match(lintFailText.stdout, /Landing\.tsx:4:/);
    assert.match(lintFailText.stdout, /Landing\.tsx:5:/);
    assert.match(lintFailText.stdout, /Pricing\.vue:3:/);
    assert.match(lintFailText.stdout, /Banner\.html:2:/);
    assert.match(lintFailText.stdout, /Banner\.html:3:/);

    const lintFailJson = runCli([
      "lint",
      projDir,
      "--design",
      path.join(projDir, "DESIGN.md"),
      "--json",
    ]);
    assert.equal(lintFailJson.status, 1);
    const report = JSON.parse(lintFailJson.stdout);
    assert.equal(report.ok, false);
    assert.equal(report.filesScanned, 3);
    assert(report.totalViolations >= 8);
    const hitRules = new Set(
      report.files.flatMap((f) => f.violations.map((v) => v.rule)),
    );
    for (const r of [
      "purple-neon-gradient",
      "emoji-chrome",
      "hero-three-card-cliche",
      "card-in-card-soup",
      "token-sprawl",
    ]) {
      assert(hitRules.has(r), "Expected CLI lint to detect rule: " + r);
    }

    // Also test --max-slop threshold flag
    const lintBudgetPass = runCli([
      "lint",
      projDir,
      "--max-slop",
      "100",
      "--json",
    ]);
    assert.equal(lintBudgetPass.status, 0);

    // 4. Fix all 3 files to follow tokens.css & restrained anti-slop rules -> verify exit 0 & 0 violations
    fs.writeFileSync(
      path.join(projDir, "src/Landing.tsx"),
      [
        "export function Landing() {",
        "  return (",
        '    <section className="p-6" style={{ background: "var(--rui-paper)", color: "var(--rui-ink)" }}>',
        "      <h1>Enterprise Ledger Automation</h1>",
        '      <button style={{ background: "var(--rui-accent)", borderRadius: "var(--rui-radius)" }}>Create Workspace</button>',
        "    </section>",
        "  );",
        "}",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(projDir, "src/Pricing.vue"),
      [
        "<template>",
        '  <section class="text-left p-6">',
        "    <h1>Subscription Tiers</h1>",
        '    <div class="grid grid-cols-2 gap-4">',
        '      <article class="rounded border p-4">Standard Plan</article>',
        '      <article class="rounded border p-4">Enterprise Plan</article>',
        "    </div>",
        "  </section>",
        "</template>",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(projDir, "src/Banner.html"),
      [
        "<!doctype html>",
        '<div style="background:var(--rui-white);border:1px solid var(--rui-edge);padding:16px">',
        "  <h2>Q1 Settlement Cutover Notice</h2>",
        "</div>",
      ].join("\n"),
    );

    const lintClean = runCli([
      "lint",
      projDir,
      "--design",
      path.join(projDir, "DESIGN.md"),
      "--json",
    ]);
    assert.equal(lintClean.status, 0, lintClean.stdout + lintClean.stderr);
    const cleanReport = JSON.parse(lintClean.stdout);
    assert.equal(cleanReport.ok, true);
    assert.equal(cleanReport.totalViolations, 0);
    assert.equal(cleanReport.maxScore, 0);

    const lintCleanText = runCli([
      "lint",
      projDir,
      "--design",
      path.join(projDir, "DESIGN.md"),
    ]);
    assert.equal(lintCleanText.status, 0);
    assert.match(lintCleanText.stdout, /RollUI Anti-Slop Lint PASS/);

    console.log("Stage 4 Anti-Slop Guardrail Pack & rollui-cli lint/guard PASS", {
      exportedFiles: tabNames.length,
      detectedViolationsBeforeFix: report.totalViolations,
      sampleCliOutputLine: lintFailText.stdout.split("\n")[0],
      violationsAfterFix: cleanReport.totalViolations,
    });
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})();
