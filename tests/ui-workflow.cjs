// Stage 3 verification: Bilingual Landing & streamlined Viewbar across
// 1440 / 768 / 390px viewports with zero horizontal overflow, built-in
// Heavy AI-Slop Sample 1-click diagnosis & 4-Up wash workflow, and the
// 3 Visual Anti-Slop Aesthetic Knobs (live single-page + unpinned 4-Up + undo).
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });

    await page.goto(pathToFileURL("index.html").href);

    const assertNoOverflow = async (contextLabel) => {
      const ok = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      assert(ok, "Horizontal overflow detected at " + contextLabel);
    };

    // 1. Bilingual Landing page & 3 classical samples intact across 1440 / 768 / 390
    assert.equal(await page.locator("#samples button").count(), 3);
    for (const lang of ["zh", "en"]) {
      if (lang === "en") await page.click("#lang");
      const btnText = await page.innerText("#slopSample");
      assert.match(
        btnText,
        lang === "en" ? /De-Slop Sample/i : /洗掉 AI 味/,
      );
      for (const [w, h] of [
        [1440, 900],
        [768, 1024],
        [390, 844],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        await assertNoOverflow(`landing-${lang}-${w}`);
      }
    }
    // Switch back to zh-CN at 1440x900
    await page.click("#lang");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Click built-in Heavy AI-Slop Sample -> 1-click direct De-Slop 4-Up + prominent diagnostic capsule
    await page.click("#slopSample");
    await page.waitForSelector("#slopWashBanner:not([hidden])");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
          .length === 4,
    );
    assert.match(await page.innerText("#slopWashBanner"), /100\/100.*≤10/);

    // In De-Slop 4-Up mode, topbar #slopBadge shows clean washed transition (e.g. "100 → 0")
    await page.waitForFunction(
      () => document.querySelector("#slopBadge")?.dataset.grade === "clean",
    );
    const quadBadgeText = (await page.innerText("#slopBadge")).trim();
    assert.match(quadBadgeText, /100\s*→\s*\d+/);

    // Expand findings drawer directly from the capsule button
    await page.click("#bannerToggleSlop");
    await page.waitForSelector("#slopPanel:not([hidden])");
    assert((await page.locator("#slopFindings .slopItem").count()) >= 5);

    // Click a finding to switch to single-page view & highlight on canvas (original unwashed doc -> heavy score)
    await page.locator("#slopFindings .slopItem").first().click();
    await page.waitForSelector("#viewport .slopHighlight");
    const initialScore = Number(await page.innerText("#slopBadge"));
    const initialGrade = await page.getAttribute("#slopBadge", "data-grade");
    assert(initialScore >= 80, "Expected heavy AI-slop sample >= 80 in original view, got " + initialScore);
    assert.equal(initialGrade, "heavy");

    // Check viewbar zero overflow across 1440 / 768 / 390 in both zh and en (single view)
    await page.click("#closeSlopPanel");
    for (const lang of ["zh", "en"]) {
      if (lang === "en") await page.click("#lang");
      for (const [w, h] of [
        [1440, 900],
        [768, 1024],
        [390, 844],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        await assertNoOverflow(`single-viewbar-${lang}-${w}`);
      }
    }
    await page.click("#lang");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 3. Re-open AI-Slop panel and click 1-Click De-Slop 4-Up
    await page.click("#slopBtn");
    await page.click("#startDeslopQuad");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
          .length === 4,
    );

    // Check viewbar zero overflow in 4-Up mode across 1440 / 768 / 390 in both zh and en
    for (const lang of ["zh", "en"]) {
      if (lang === "en") await page.click("#lang");
      for (const [w, h] of [
        [1440, 900],
        [768, 1024],
        [390, 844],
      ]) {
        await page.setViewportSize({ width: w, height: h });
        await assertNoOverflow(`quad-viewbar-${lang}-${w}`);
      }
    }
    await page.click("#lang");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 4. Test the 3 Visual Aesthetic Knobs in 4-Up mode with Slot A pinned
    await page.locator("#quad .holdCard").first().click();
    const pinnedRadiusBefore = await page
      .locator("#quad iframe")
      .first()
      .evaluate((f) =>
        f.contentDocument.defaultView.getComputedStyle(
          f.contentDocument.querySelector(".card"),
        ).borderRadius,
      );
    await page.click("#tuneBtn");
    await page.click('#knobEdge button[data-val="12"]');
    await page.click('#knobDensity button[data-val="compact"]');
    await page.click("#ok");
    await page.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready=true]").length === 4,
    );
    const quadRadiiAfterKnob = await page.locator("#quad iframe").evaluateAll((fs) =>
      fs.map(
        (f) =>
          f.contentDocument.defaultView.getComputedStyle(
            f.contentDocument.querySelector(".card"),
          ).borderRadius,
      ),
    );
    // Pinned Slot A kept its exact original 6px radius; unpinned Slots B, C, D switched to 12px!
    assert.equal(quadRadiiAfterKnob[0], pinnedRadiusBefore);
    assert.deepEqual(quadRadiiAfterKnob.slice(1), ["12px", "12px", "12px"]);

    // Undo restores the previous 4-Up radii
    await page.click("#undo");
    await page.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready=true]").length === 4,
    );
    const quadRadiiUndone = await page.locator("#quad iframe").evaluateAll((fs) =>
      fs.map(
        (f) =>
          f.contentDocument.defaultView.getComputedStyle(
            f.contentDocument.querySelector(".card"),
          ).borderRadius,
      ),
    );
    assert.deepEqual(quadRadiiUndone, ["6px", "4px", "0px", "8px"]);

    // Pick Slot A (Precision SaaS) -> verify live AI-Slop score badge drops to clean (<= 24)
    await page.locator("#quad .pick").first().click();
    const washedScore = Number(await page.innerText("#slopBadge"));
    const washedGrade = await page.getAttribute("#slopBadge", "data-grade");
    assert(washedScore <= 24, "Expected clean score <= 24 after pick, got " + washedScore);
    assert.equal(washedGrade, "clean");

    // 5. Test the 3 Visual Aesthetic Knobs in Single-Page mode + Undo
    await page.click("#tuneBtn");
    await page.click('#knobDensity button[data-val="airy"]');
    await page.click('#knobEdge button[data-val="0"]');
    await page.click('#knobVariance button[data-val="editorial"]');
    await page.click("#ok");

    const singleTuned = await page
      .frameLocator("#viewport iframe")
      .locator("html")
      .evaluate((html) => {
        const v = html.ownerDocument.defaultView;
        const card = html.querySelector(".card");
        const grid = html.querySelector(".cards");
        return {
          space: v.getComputedStyle(html).getPropertyValue("--rui-space").trim(),
          radius: v.getComputedStyle(card).borderRadius,
          layout: grid.dataset.ruiLayout,
        };
      });
    assert.equal(singleTuned.space, "24px");
    assert.equal(singleTuned.radius, "0px");
    assert.equal(singleTuned.layout, "bento");

    // Single Ctrl+Z undoes the entire tune session back to Precision 6px
    await page.keyboard.press("Control+z");
    const singleUndoneRadius = await page
      .frameLocator("#viewport iframe")
      .locator(".card")
      .first()
      .evaluate((el) => el.ownerDocument.defaultView.getComputedStyle(el).borderRadius);
    assert.equal(singleUndoneRadius, "6px");

    assert.deepEqual(errors, []);
    console.log("Stage 3 Streamlined UI, AI-Slop Sample & 3 Aesthetic Knobs PASS", {
      sampleScoreBefore: initialScore,
      sampleScoreAfterPick: washedScore,
      quadRadiiAfterKnob,
      singleTuned,
    });
  } finally {
    await browser.close();
  }
})();
