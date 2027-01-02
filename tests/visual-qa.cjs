// Stage 5 Multi-Viewport (1440x900, 768x1024, 390x844) & Bilingual (zh-CN / en) Visual Self-Check
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const viewports = [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ];
  const languages = ["zh", "en"];

  try {
    const errors = [];
    const outbound = [];

    for (const lang of languages) {
      for (const vp of viewports) {
        const ctx = await browser.newContext({
          offline: true,
          locale: lang === "en" ? "en-US" : "zh-CN",
          viewport: vp,
        });
        const p = await ctx.newPage();
        p.setDefaultTimeout(15000);
        p.on("pageerror", (e) => errors.push("pageerror: " + e.message));
        p.on("console", (m) => {
          if (m.type() === "error") errors.push("console.error: " + m.text());
        });
        p.on("request", (r) => {
          if (/^https?:/.test(r.url())) outbound.push(r.url());
        });

        const checkSurface = async (label) => {
          const report = await p.evaluate(() => {
            const docEl = document.documentElement;
            const pageOverflow = docEl.scrollWidth - window.innerWidth;
            const issues = [];

            const visible = (el) => {
              if (!el || el.hidden || el.closest("[hidden]")) return false;
              const dialog = el.closest("dialog");
              if (dialog && !dialog.open) return false;
              const st = getComputedStyle(el);
              if (st.display === "none" || st.visibility === "hidden") return false;
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            };

            const targets = document.querySelectorAll(
              "#slopSample, #slopBtn, #quadToggle, #editArea, #tuneBtn, #export, #slopPanel, #slopPanel button, dialog[open], dialog[open] .knobSeg button, dialog[open] .exportTabs button, dialog[open] #copyGuardrailFile, dialog[open] #downloadGuardrailZip",
            );
            for (const el of targets) {
              if (!visible(el)) continue;
              const r = el.getBoundingClientRect();
              const scrollStrip = el.closest(".guardrailTabs, .exportTabs, .viewCore, .viewMore, #viewbar");
              if (!scrollStrip) {
                if (r.left < -1 || r.right > window.innerWidth + 1.5) {
                  issues.push(
                    `${el.id || el.className || el.tagName} out of viewport (${Math.round(r.left)}..${Math.round(r.right)} vs ${window.innerWidth})`,
                  );
                }
              }
              if (el.tagName === "BUTTON" && (r.height < 22 || r.width < 22)) {
                issues.push(
                  `${el.id || el.textContent.trim()} squeezed (${Math.round(r.width)}x${Math.round(r.height)})`,
                );
              }
            }
            return {
              pageOverflow,
              docLang: docEl.lang,
              issues,
            };
          });

          assert(
            report.pageOverflow <= 1,
            `[${label} ${vp.width}x${vp.height} ${lang}] horizontal overflow: ${report.pageOverflow}px`,
          );
          assert.deepEqual(
            report.issues,
            [],
            `[${label} ${vp.width}x${vp.height} ${lang}] visual layout issues: ${report.issues.join("; ")}`,
          );
          assert.equal(
            report.docLang,
            lang === "en" ? "en" : "zh-CN",
            `[${label}] unexpected lang=${report.docLang}`,
          );
        };

        await p.goto(pathToFileURL("index.html").href);
        const currentLang = await p.evaluate(() => document.documentElement.lang);
        if ((lang === "en" && currentLang !== "en") || (lang === "zh" && currentLang === "en")) {
          await p.click("#lang");
        }

        // 1. Landing Page
        await checkSurface("landing");
        const calloutText = await p.innerText(".antiSlopCallout");
        assert(
          lang === "en"
            ? /Anti-AI-Slop/i.test(calloutText)
            : /专治前端 AI 味/.test(calloutText),
          `Landing callout missing localized copy in ${lang}`,
        );

        // 2. 1-Click De-Slop 4-Up Grid + Capsule Banner (#slopSample)
        await p.click("#slopSample");
        await p.waitForSelector("#slopWashBanner:not([hidden])");
        await p.waitForFunction(
          () =>
            document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
              .length === 4,
        );
        await checkSurface("deslop-4up");
        const headTexts = await p.locator("#quad section > div:first-child > strong").allInnerTexts();
        assert.equal(headTexts.length, 4);
        for (const ht of headTexts) assert(ht.trim().length >= 3);

        // 3. AI-Slop Diagnostic Drawer (including 390px 52vh bottom drawer)
        await p.click("#bannerToggleSlop");
        await p.waitForSelector("#slopPanel:not([hidden])");
        await checkSurface("slop-drawer");
        await p.click("#closeSlopPanel");

        // 4. Pick candidate A -> Three Aesthetic Knobs (#tuneBtn)
        await p.click("#quad section .pick");
        await p.waitForSelector("body.edit:not(.quad) #viewport iframe");
        await p.click("#tuneBtn");
        await p.waitForSelector("dialog[open] #knobDensity");
        await checkSurface("three-knobs");
        await p.click("dialog[open] #ok");

        // 5. Guardrail Export Modal (#export -> #guardrailsTab)
        await p.click("#export");
        await p.waitForSelector("dialog[open] #guardrailsTab");
        await p.click("dialog[open] #guardrailsTab");
        await p.waitForSelector("dialog[open] #guardrailPreview");
        await checkSurface("guardrail-modal");
        await p.click("dialog[open] #ok");

        await ctx.close();
      }
    }

    assert.deepEqual(errors, [], "Expected 0 console/page errors: " + errors.join(" | "));
    assert.deepEqual(outbound, [], "Expected 0 outbound HTTP(S) requests");
    console.log("Stage 5 Multi-Viewport (1440/768/390) & Bilingual (zh/en) Visual Self-Check PASS", {
      checkedSurfaces: viewports.length * languages.length * 5,
      consoleAndPageErrors: errors.length,
      outboundHttpRequests: outbound.length,
    });
  } finally {
    await browser.close();
  }
})();
