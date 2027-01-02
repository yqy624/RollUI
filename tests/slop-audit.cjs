// Stage 1 verification: deterministic AI-Slop Detector, click-to-highlight,
// non-destructive 4,624 component clean/fx restraint tiering, De-Slop wash,
// and 100% ROLL4- backward compatibility.
const { build } = require("esbuild"),
  { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");

const SLOP_FIXTURE = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;background:linear-gradient(135deg,#312e81 0%,#7e22ce 50%,#ec4899 100%);color:#f8fafc}
nav{display:flex;justify-content:space-between;align-items:center;padding:17px 29px;backdrop-filter:blur(16px);background:rgba(255,255,255,0.08)}
.hero{text-align:center;padding:53px 23px 31px}
.hero h1{font-size:44px;line-height:1.35;letter-spacing:0px;margin:13px auto;background:linear-gradient(90deg,#818cf8,#c084fc,#f472b6);-webkit-background-clip:text;background-clip:text;color:transparent}
.badge{display:inline-block;padding:7px 15px;border-radius:19px;background:#6366f1;color:#fff}
.cta{padding:15px 27px;border-radius:23px;border:0;background:linear-gradient(90deg,#6366f1,#d946ef);color:#fff;box-shadow:0 0 28px rgba(168,85,247,0.75);font-weight:700}
.features{display:grid;grid-template-columns:repeat(3,1fr);gap:21px;max-width:1100px;margin:0 auto;padding:19px}
.card{background:rgba(255,255,255,0.12);backdrop-filter:blur(20px);border:1px solid rgba(192,132,252,0.45);border-radius:24px;padding:23px;box-shadow:0 18px 42px rgba(88,28,135,0.45)}
.inner-card{background:rgba(30,27,75,0.65);border:1px solid #ec4899;border-radius:18px;padding:15px;margin-top:13px;box-shadow:0 8px 20px rgba(0,0,0,0.35)}
.accent-a{color:#22d3ee}.accent-b{color:#f59e0b}.accent-c{color:#10b981}.accent-d{color:#ef4444}
table{width:100%;max-width:1060px;margin:24px auto;border-collapse:collapse}
td,th{padding:13px;text-align:left}
</style></head><body>
<nav><strong>🚀 AI SuperSaaS ✨</strong><button class="cta">⚡ 立即开启魔法</button></nav>
<section class="hero">
  <span class="badge">🔥 下一代颠覆性智能引擎</span>
  <h1>✨ 用 AI 重塑你的超级生产力工作流 🚀</h1>
  <p>正常业务说明段落：保留语义正文，这里讲述产品如何连接本地数据源并生成报表。</p>
  <button class="cta">💎 免费试用 Pro</button>
</section>
<section class="features">
  <article class="card"><div class="icon">🚀</div><h3>⚡ 极速智能生成</h3><p class="accent-a">毫秒级响应</p><div class="inner-card"><strong class="accent-b">💡 智能子卡片 A</strong><p>套娃说明</p></div></article>
  <article class="card"><div class="icon">🎯</div><h3>🌟 全自动洞察</h3><p class="accent-c">多维分析</p><div class="inner-card"><strong class="accent-d">🔥 智能子卡片 B</strong><p>套娃说明</p></div></article>
  <article class="card"><div class="icon">💎</div><h3>🤖 无缝团队协同</h3><p>实时同步</p><div class="inner-card"><strong>✨ 智能子卡片 C</strong><p>套娃说明</p></div></article>
</section>
<table><tr><th>指标</th><th>本月数值</th><th>同比</th></tr>
<tr><td>活跃席位</td><td>12840</td><td>+18.4%</td></tr>
<tr><td>处理工单</td><td>94320</td><td>+42.1%</td></tr></table>
</body></html>`;

const CLEAN_FIXTURE = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,sans-serif;background:#fafafa;color:#18181b}
nav{display:flex;justify-content:space-between;align-items:center;padding:16px 32px;border-bottom:1px solid #e4e4e7;background:#ffffff}
main{max-width:1120px;margin:0 auto;padding:40px 32px}
.intro{display:grid;grid-template-columns:1.4fr 1fr;gap:32px;align-items:start;text-align:left}
h1{font-family:Georgia,serif;font-size:40px;line-height:1.12;letter-spacing:-0.03em;margin:0 0 12px}
button{padding:8px 16px;border-radius:6px;border:1px solid #18181b;background:#18181b;color:#ffffff;font-weight:600}
.panel{border:1px solid #e4e4e7;border-radius:8px;padding:20px;background:#ffffff}
table{width:100%;border-collapse:collapse;margin-top:24px;font-variant-numeric:tabular-nums}
th,td{padding:12px 16px;border-bottom:1px solid #e4e4e7;text-align:left;font-variant-numeric:tabular-nums}
</style></head><body>
<nav><strong>Ledger Ops</strong><button>新建账单</button></nav>
<main>
  <section class="intro">
    <div><h1>企业应收账款台账</h1><p>所有凭证与对账批次在本地核验后归档。</p></div>
    <aside class="panel"><strong>结算周期</strong><p>T+1 自动清分</p></aside>
  </section>
  <table><tr><th>批次号</th><th>笔数</th><th>结算金额</th></tr>
  <tr><td>2027-0101</td><td>1,420</td><td>¥ 284,500.00</td></tr>
  <tr><td>2027-0102</td><td>1,185</td><td>¥ 196,240.00</td></tr></table>
</main>
</body></html>`;

(async () => {
  // Verify library.json raw entry count and hash integrity (never reordered)
  const libRaw = JSON.parse(fs.readFileSync("src/library.json", "utf8"));
  assert.equal(libRaw.entries.length, 4624);
  assert.equal(libRaw.entries[0].path, "repos/galaxy/Buttons/0x-Sarthak_hungry-penguin-30.html");

  const bundle = await build({
    stdin: {
      contents: `
        import { auditDOM, auditSource, highlightSlopElements } from "./src/slop-audit.js";
        import { ready, choices, cleanChoices, materialTier, restraintStats, assetFor, sourceId } from "./src/library.js";
        import { scan, colors } from "./src/engine.js";
        import { mount, createPlan } from "./src/templates.js";
        import { snapshot, restore, encode, decode } from "./src/codec.js";
        window.stage1 = { auditDOM, auditSource, highlightSlopElements, ready, choices, cleanChoices, materialTier, restraintStats, assetFor, sourceId, scan, colors, mount, createPlan, snapshot, restore, encode, decode };
      `,
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    charset: "utf8",
  });

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const ctx = await browser.newContext({
      offline: false,
      viewport: { width: 1280, height: 900 },
    });
    const hostHtml =
      '<!doctype html><body><div id="host" style="position:relative;width:1200px;height:760px"><iframe id="f" style="width:1200px;height:760px;border:0"></iframe><div id="layer" style="position:absolute;inset:0;pointer-events:none"></div></div></body>';
    await ctx.route("**/*", (r) =>
      r.request().url() === "https://rollui.test/"
        ? r.fulfill({ body: hostHtml, contentType: "text/html" })
        : r.abort(),
    );
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url() !== "https://rollui.test/" && /^https?:/.test(r.url()))
        errors.push(r.url());
    });

    await page.goto("https://rollui.test/");
    await ctx.setOffline(true);
    await page.addScriptTag({ content: bundle.outputFiles[0].text });

    const result = await page.evaluate(
      async ({ slopHtml, cleanHtml }) => {
        const S = window.stage1;
        await S.ready;

        // 1. Static source scanner check
        const staticSlop = S.auditSource(slopHtml, "slop.html");
        const staticClean = S.auditSource(cleanHtml, "clean.html");

        // 2. Restraint stats & pool filtering across 4,624 components
        const stats = S.restraintStats();
        const cleanDraws = [];
        for (let i = 0; i < 160; i++) {
          for (const role of ["按钮", "卡片", "输入框"]) {
            const id = S.assetFor(role, false, false);
            if (id != null) cleanDraws.push(S.materialTier(id));
          }
        }

        // 3. Load clean benchmark in iframe and audit DOM
        const f = document.getElementById("f");
        const loadDoc = (html) =>
          new Promise((resolve) => {
            f.onload = () => resolve(f.contentDocument);
            f.srcdoc = html;
          });
        const cleanDoc = await loadDoc(cleanHtml);
        const cleanAudit = S.auditDOM(cleanDoc);

        // 4. Load high-slop fixture in iframe and audit DOM
        const slopDoc = await loadDoc(slopHtml);
        const beforeAudit = S.auditDOM(slopDoc);

        // Test click-to-highlight locator on each finding
        const layer = document.getElementById("layer");
        const highlighted = S.highlightSlopElements(
          slopDoc,
          layer,
          beforeAudit.findings[0].elements,
          beforeAudit.findings[0].titleZh,
        );
        const highlightBoxes = layer.querySelectorAll(".slopHighlight").length;

        // 5. Apply De-Slop wash (solid surface, strip UI emojis, unbox nested cards, clean pool)
        const groups = S.scan(slopDoc);
        const cleanPal = ["#18181b", "#fafafa", "#2563eb", "#ffffff", "#e4e4e7"];
        const state = {
          single: false,
          vibe: "minimal",
          deslop: true,
          stripEmoji: true,
          unboxCards: true,
          allowFx: false,
          stage: cleanPal,
          pins: {},
          values: groups.map(() => null),
          locks: [],
          pct: 100,
          mode: "mix",
          plan: null,
        };
        const plan = S.createPlan(groups, groups.map((_, i) => i), state);
        for (const [idx, style] of plan) state.values[idx] = style;
        S.mount(groups, state.values, state.stage, state);
        const afterAudit = S.auditDOM(slopDoc);
        const proseKept = slopDoc.querySelector(".hero p").textContent.includes("连接本地数据源");
        const h1TextAfter = slopDoc.querySelector("h1").textContent;
        const innerShadowAfter = slopDoc.defaultView.getComputedStyle(
          slopDoc.querySelector(".inner-card"),
        ).boxShadow;

        // 6. Verify ROLL4- exact code round-trip (both legacy and deslop state)
        const legacyState = {
          single: false,
          vibe: "minimal",
          stage: S.colors[20],
          pins: {},
          values: groups.map(() => null),
          locks: [0],
          pct: 80,
          mode: "mix",
          plan: null,
        };
        const legacyCode = await S.encode({
          kind: "exact",
          signature: "0123456789abcdef0123456789abcdef",
          state: S.snapshot(legacyState),
        });
        const decodedLegacy = S.restore((await S.decode(legacyCode)).state, groups);

        const deslopState = { ...state, radius: 6, archetype: "precision" };
        const deslopCode = await S.encode({
          kind: "exact",
          signature: "0123456789abcdef0123456789abcdef",
          state: S.snapshot(deslopState),
        });
        const decodedDeslop = S.restore((await S.decode(deslopCode)).state, groups);

        // 7. Undo / compare restores original emojis & gradients non-destructively
        S.mount(groups, [], null);
        const restoredH1 = slopDoc.querySelector("h1").textContent;
        const restoredAudit = S.auditDOM(slopDoc);

        return {
          staticSlopScore: staticSlop.score,
          staticSlopRules: staticSlop.findings.map((x) => x.rule),
          staticCleanScore: staticClean.score,
          stats,
          fxLeakCount: cleanDraws.filter((t) => t !== "clean").length,
          cleanDrawsCount: cleanDraws.length,
          cleanScore: cleanAudit.score,
          cleanGrade: cleanAudit.grade.id,
          beforeScore: beforeAudit.score,
          beforeGrade: beforeAudit.grade.id,
          beforeRules: beforeAudit.findings.map((x) => x.rule),
          highlighted,
          highlightBoxes,
          afterScore: afterAudit.score,
          afterGrade: afterAudit.grade.id,
          proseKept,
          h1TextAfter,
          innerShadowAfter,
          legacyRestoredClean: decodedLegacy.deslop === undefined && decodedLegacy.locks[0] === 0,
          deslopRestoredOk:
            decodedDeslop.deslop === true &&
            decodedDeslop.radius === 6 &&
            decodedDeslop.archetype === "precision",
          restoredH1,
          restoredScore: restoredAudit.score,
        };
      },
      { slopHtml: SLOP_FIXTURE, cleanHtml: CLEAN_FIXTURE },
    );

    assert.deepEqual(errors, []);
    // All 4,624 components accounted for; clean & fx both populated; 0 fx leaks in clean mode
    assert.equal(result.stats.total, 4624);
    assert(result.stats.clean > 1000 && result.stats.fx > 500);
    assert(result.cleanDrawsCount >= 400);
    assert.equal(result.fxLeakCount, 0);

    // Clean benchmark scores low ("clean", 0~24) in both DOM & static scanners
    assert.equal(result.cleanGrade, "clean");
    assert(result.cleanScore <= 24, "Expected clean score <= 24, got " + result.cleanScore);
    assert(result.staticCleanScore <= 24);

    // High-slop fixture triggers all 6 deterministic rules and "heavy" grade (>= 55)
    assert.equal(result.beforeGrade, "heavy");
    assert(result.beforeScore >= 65, "Expected heavy score >= 65, got " + result.beforeScore);
    for (const rule of [
      "purple-neon-gradient",
      "emoji-chrome",
      "hero-three-card-cliche",
      "card-in-card-soup",
      "token-sprawl",
      "flat-typography",
    ]) {
      assert(result.beforeRules.includes(rule), "Missing DOM rule: " + rule);
    }
    assert(result.staticSlopScore >= 55);
    assert(result.highlighted >= 1 && result.highlightBoxes >= 1);

    // De-Slop wash drops AI-Slop score dramatically into "clean" tier
    assert(
      result.afterScore <= 24 && result.afterScore < result.beforeScore - 45,
      `Expected washed score <= 24, got ${result.afterScore} (before ${result.beforeScore})`,
    );
    assert.equal(result.afterGrade, "clean");
    assert(result.proseKept);
    assert(!/[✨🚀]/.test(result.h1TextAfter), "Expected H1 emojis stripped: " + result.h1TextAfter);
    assert.equal(result.innerShadowAfter, "none");

    // Non-destructive rollback & ROLL4- compatibility
    assert(/[✨🚀]/.test(result.restoredH1));
    assert.equal(result.restoredScore, result.beforeScore);
    assert(result.legacyRestoredClean);
    assert(result.deslopRestoredOk);

    console.log("Stage 1 AI-Slop Detector & 4,624 Restraint Filter PASS", {
      totalComponents: result.stats.total,
      cleanPool: result.stats.clean,
      fxFiltered: result.stats.fx,
      slopScoreBefore: result.beforeScore,
      slopScoreAfterWash: result.afterScore,
      cleanBenchmarkScore: result.cleanScore,
    });
  } finally {
    await browser.close();
  }
})();
