// Stage 2 verification: De-Slop 4-Up (4 Human Archetypes: Precision SaaS,
// Editorial Craft, Swiss Grid, Calm Workspace) across Marketing, B2B Dashboard,
// and Login Form pages; measurable CSS/density differentiation; 390/768/1440px
// zero horizontal overflow; 2.2 thumbtack pin + Space derivation + Ctrl+Z undo.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");

const MARKETING_PAGE = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;background:linear-gradient(135deg,#312e81,#7e22ce,#ec4899);color:#fff}
nav{display:flex;justify-content:space-between;align-items:center;padding:16px 28px}
section.hero{text-align:center;padding:56px 24px}
section.hero h1{font-size:44px;margin:0 0 14px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;max-width:1120px;margin:0 auto;padding:20px}
article.card{background:rgba(255,255,255,0.14);backdrop-filter:blur(16px);border-radius:24px;padding:24px;box-shadow:0 16px 40px rgba(0,0,0,0.35)}
.subcard{background:rgba(0,0,0,0.28);border-radius:16px;padding:14px;margin-top:12px;box-shadow:0 6px 16px rgba(0,0,0,0.25)}
button{padding:12px 22px;border-radius:24px;border:0;background:#8b5cf6;color:#fff;font-weight:700}
</style></head><body>
<nav><strong>🚀 NovaFlow AI</strong><button>✨ 立即开始</button></nav>
<section class="hero">
  <h1>🔥 下一代全自动增长引擎 ✨</h1>
  <p>连接多端渠道与客户线索，自动化编排转化工作流。</p>
  <button>💎 免费创建工作区</button>
</section>
<section class="grid3">
  <article class="card"><h3>⚡ 实时线索评分</h3><p>毫秒级识别高意向客户。</p><div class="subcard"><strong>💡 内嵌规则卡</strong></div></article>
  <article class="card"><h3>🎯 多触点自动化</h3><p>统一管理邮件与消息触达。</p><div class="subcard"><strong>🌟 内嵌规则卡</strong></div></article>
  <article class="card"><h3>🤖 归因看板</h3><p>追踪每个渠道的真实转化。</p><div class="subcard"><strong>🚀 内嵌规则卡</strong></div></article>
</section>
</body></html>`;

const B2B_DASHBOARD = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;background:linear-gradient(120deg,#1e1b4b,#581c87);color:#f8fafc}
main{max-width:1200px;margin:0 auto;padding:56px 32px}
header{margin-bottom:44px;text-align:center}
h1{font-size:42px;margin:28px 0}
.filters{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:32px}
input,select{padding:14px 16px;border-radius:18px;border:1px solid #a855f7}
button{padding:12px 20px;border-radius:20px;border:0;background:#9333ea;color:#fff}
.panel{background:rgba(255,255,255,0.1);backdrop-filter:blur(18px);border-radius:24px;padding:28px}
table{width:100%;border-collapse:collapse}
th,td{padding:20px 16px;text-align:left;border-bottom:1px solid rgba(255,255,255,0.15)}
</style></head><body>
<main>
  <header><h1>🚀 企业订单与结算监控台 ✨</h1><p>实时追踪全渠道结算批次与异常对账单。</p></header>
  <div class="filters"><input placeholder="搜索批次号或商户"><select><option>全部状态</option><option>待清分</option></select><button>⚡ 筛选记录</button></div>
  <div class="panel"><table>
    <thead><tr><th>批次编号</th><th>商户名称</th><th>笔数</th><th>结算金额</th></tr></thead>
    <tbody>${Array.from({ length: 14 }, (_, i) => `<tr><td>BATCH-${202701 + i}</td><td>企业客户 #${i + 1}</td><td>${120 + i * 17}</td><td>¥ ${(18400 + i * 2350).toLocaleString()}</td></tr>`).join("")}</tbody>
  </table></div>
</main>
</body></html>`;

const LOGIN_FORM = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Arial,sans-serif;background:linear-gradient(135deg,#4f46e5,#9333ea,#ec4899);padding:20px}
.login-box{width:100%;max-width:420px;background:rgba(255,255,255,0.9);backdrop-filter:blur(20px);border-radius:28px;padding:32px;box-shadow:0 24px 50px rgba(88,28,135,0.45)}
h1{margin:0 0 8px;font-size:28px;text-align:center}
form{display:grid;gap:14px;margin-top:18px}
label{display:grid;gap:6px;font-size:14px;font-weight:600}
input{width:100%;padding:13px 15px;border-radius:18px;border:1px solid #c084fc}
button{width:100%;padding:14px;border-radius:22px;border:0;background:linear-gradient(90deg,#6366f1,#ec4899);color:#fff;font-weight:700}
</style></head><body>
<article class="login-box">
  <h1>✨ 登录 SuperCloud 🚀</h1>
  <p>使用企业 SSO 或工作邮箱继续访问控制台。</p>
  <form>
    <label>工作邮箱<input type="email" placeholder="name@company.com"></label>
    <label>访问口令<input type="password" placeholder="••••••••"></label>
    <button type="submit">🔥 立即登录</button>
  </form>
</article>
</body></html>`;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 920 },
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });

    await page.goto(pathToFileURL("index.html").href);

    const openFixtureAndDeslop = async (name, html) => {
      await page.setInputFiles("#picker", {
        name,
        mimeType: "text/html",
        buffer: Buffer.from(html),
      });
      await page.waitForSelector("body.edit #viewport iframe");
      await page.waitForSelector("#roll:enabled");
      await page.click("#quadToggle");
      await page.waitForFunction(
        () => document.querySelectorAll("#quad section[data-ready=true]").length === 4,
      );
      await page.locator("#quad .remix").first().click();
      await page.click("[data-keep=deslop]");
      await page.waitForFunction(
        () =>
          document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
            .length === 4,
      );
    };

    const checkNoOverflowAtThreeWidths = async () => {
      for (const width of [1440, 768, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(160);
        const overflows = await page.locator("#quad iframe").evaluateAll((frames) =>
          frames.map((f) => {
            const d = f.contentDocument.documentElement;
            return Math.max(0, d.scrollWidth - d.clientWidth);
          }),
        );
        assert.deepEqual(
          overflows,
          [0, 0, 0, 0],
          `Expected 0px overflow across A/B/C/D at ${width}px, got ${JSON.stringify(overflows)}`,
        );
      }
      await page.setViewportSize({ width: 1440, height: 920 });
    };

    // 1. Marketing Landing Page
    await openFixtureAndDeslop("marketing.html", MARKETING_PAGE);
    const headers = await page.locator("#quad section").evaluateAll((secs) =>
      secs.map((s) => ({
        archetype: s.dataset.archetype,
        title: s.querySelector("strong").textContent,
        note: s.querySelector("small")?.textContent || "",
      })),
    );
    assert.deepEqual(
      headers.map((h) => h.archetype),
      ["precision", "editorial", "swiss", "calm"],
    );
    assert(headers.every((h) => h.note.length >= 6));

    const marketingMetrics = await page.locator("#quad iframe").evaluateAll((frames) =>
      frames.map((f) => {
        const d = f.contentDocument,
          v = d.defaultView;
        const card = d.querySelector("article.card");
        const sub = d.querySelector(".subcard");
        const h1 = d.querySelector("h1");
        const grid = d.querySelector(".grid3");
        const cs = v.getComputedStyle(card);
        const hs = v.getComputedStyle(h1);
        return {
          bodyBgImg: v.getComputedStyle(d.body).backgroundImage,
          h1Text: h1.textContent,
          h1Font: hs.fontFamily,
          h1Align: v.getComputedStyle(d.querySelector("section.hero")).textAlign,
          cardRadius: cs.borderRadius,
          cardShadow: cs.boxShadow,
          cardBorderLeft: cs.borderLeftWidth,
          cardBorderTop: cs.borderTopWidth,
          subShadow: v.getComputedStyle(sub).boxShadow,
          subRadius: v.getComputedStyle(sub).borderRadius,
          layoutKind: grid.dataset.ruiLayout || "",
        };
      }),
    );

    // Every slot stripped neon gradients, decorative emojis, and inner card soup
    for (const m of marketingMetrics) {
      assert.equal(m.bodyBgImg, "none");
      assert(!/[🔥✨🚀]/.test(m.h1Text));
      assert.equal(m.subShadow, "none");
      assert.equal(m.subRadius, "0px");
      assert.equal(m.h1Align, "left");
    }
    // Distinct measurable corner radii, shadows, font stacks, and border strategies
    assert.deepEqual(
      marketingMetrics.map((m) => m.cardRadius),
      ["6px", "4px", "0px", "8px"],
    );
    assert.equal(marketingMetrics[0].cardShadow, "none");
    assert.equal(marketingMetrics[1].cardShadow, "none");
    assert.equal(marketingMetrics[2].cardShadow, "none");
    assert.notEqual(marketingMetrics[3].cardShadow, "none");
    assert.match(marketingMetrics[1].h1Font, /Georgia/i);
    assert.match(marketingMetrics[2].h1Font, /Helvetica/i);
    assert.equal(marketingMetrics[2].layoutKind, "hairline");
    assert.equal(marketingMetrics[1].layoutKind, "bento");
    assert.equal(marketingMetrics[0].layoutKind, "asymmetric");

    await checkNoOverflowAtThreeWidths();

    // Test 2.2 thumbtack pin on Slot B (Editorial Craft) + Space variant derivation + Ctrl+Z undo
    const pinnedHandle = await page.locator("#quad iframe").nth(1).elementHandle();
    await page.locator("#quad .holdCard").nth(1).click();
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true]").length === 4 &&
        document.querySelector("#quad section").dataset.archetype === "editorial",
    );
    assert(await pinnedHandle.evaluate((el) => el.isConnected));
    await pinnedHandle.dispose();
    const derivedArchetypes = await page
      .locator("#quad section")
      .evaluateAll((secs) => secs.map((s) => s.dataset.archetype));
    assert.deepEqual(derivedArchetypes, [
      "editorial",
      "editorial",
      "editorial",
      "editorial",
    ]);

    // Ctrl+Z restores the full 4-archetype round
    await page.keyboard.press("Control+z");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true]").length === 4 &&
        document.querySelector("#quad section").dataset.archetype === "precision",
    );
    const undoneArchetypes = await page
      .locator("#quad section")
      .evaluateAll((secs) => secs.map((s) => s.dataset.archetype));
    assert.deepEqual(undoneArchetypes, ["precision", "editorial", "swiss", "calm"]);

    // Also pick Slot C and verify single-page 1440 / 768 / 390 device buttons have 0 overflow
    await page.locator("#quad .pick").nth(2).click();
    for (const i of [0, 1, 2]) {
      await page.locator("#devices button").nth(i).click();
      await page.waitForTimeout(180);
      const excess = await page
        .frameLocator("#viewport iframe")
        .locator("html")
        .evaluate((el) => Math.max(0, el.scrollWidth - el.clientWidth));
      assert.equal(excess, 0);
    }
    await page.click("#home");
    await page.click("#ok");

    // 2. B2B Data Dashboard
    await openFixtureAndDeslop("dashboard.html", B2B_DASHBOARD);
    const dashMetrics = await page.locator("#quad iframe").evaluateAll((frames) =>
      frames.map((f) => {
        const d = f.contentDocument,
          v = d.defaultView;
        const td = d.querySelector("tbody td");
        const rows = [...d.querySelectorAll("tbody tr")];
        const visibleRows = rows.filter((r) => {
          const b = r.getBoundingClientRect();
          return b.top >= 0 && b.bottom <= v.innerHeight;
        }).length;
        return {
          tabular: v.getComputedStyle(td).fontVariantNumeric,
          cellPadTop: parseFloat(v.getComputedStyle(td).paddingTop),
          visibleRows,
        };
      }),
    );
    for (const m of dashMetrics) {
      assert.match(m.tabular, /tabular-nums/);
    }
    // Compact Precision/Calm workspace presents more visible data rows than airy Editorial
    assert(
      dashMetrics[0].visibleRows > dashMetrics[1].visibleRows &&
        dashMetrics[3].visibleRows >= dashMetrics[1].visibleRows,
      "Expected compact archetypes to reveal more table rows above fold: " +
        JSON.stringify(dashMetrics),
    );
    await checkNoOverflowAtThreeWidths();
    await page.click("#home");
    if (await page.locator("dialog[open] #ok").count()) await page.click("#ok");

    // 3. Login Form
    await openFixtureAndDeslop("login.html", LOGIN_FORM);
    const loginMetrics = await page.locator("#quad iframe").evaluateAll((frames) =>
      frames.map((f) => {
        const d = f.contentDocument,
          v = d.defaultView;
        const box = d.querySelector(".login-box");
        const inputs = [...d.querySelectorAll("input")];
        return {
          bgImg: v.getComputedStyle(d.body).backgroundImage,
          boxRadius: v.getComputedStyle(box).borderRadius,
          inputsVisible: inputs.length === 2 && inputs.every((i) => i.offsetWidth > 120),
          inputBorder: v.getComputedStyle(inputs[0]).borderTopWidth,
        };
      }),
    );
    for (const m of loginMetrics) {
      assert.equal(m.bgImg, "none");
      assert(m.inputsVisible);
      assert.equal(m.inputBorder, "1px");
    }
    assert.equal(
      new Set(loginMetrics.map((m) => m.boxRadius)).size,
      4,
      "Expected 4 distinct card radii on login form: " + JSON.stringify(loginMetrics),
    );
    await checkNoOverflowAtThreeWidths();

    assert.deepEqual(errors, []);
    console.log("Stage 2 De-Slop 4-Up Archetypes & B2B High-Density Layouts PASS", {
      archetypes: headers.map((h) => h.archetype),
      radii: marketingMetrics.map((m) => m.cardRadius),
      dashboardVisibleRows: dashMetrics.map((m) => m.visibleRows),
    });
  } finally {
    await browser.close();
  }
})();
