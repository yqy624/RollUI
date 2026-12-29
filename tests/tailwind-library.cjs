const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const source = `<style>body{padding:24px}main{max-width:640px}article,button,input,table{padding:12px;margin:16px 0;display:block}</style>
<main><button id="save">Save changes</button><article>Project settings</article>
<input placeholder="Find projects"><span class="badge">New</span>
<table><tr><th>Workspace</th><td>Studio</td></tr></table></main>`;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage({ locale: "en-US" });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await p.goto(pathToFileURL("index.html").href);
    await p.setInputFiles("#picker", {
      name: "local.html",
      mimeType: "text/html",
      buffer: Buffer.from(source),
    });
    await p.click("#localLaunch");
    const select = "#localPanel select:first-of-type";
    await p.waitForSelector("#localPanel section button");
    assert.equal(await p.locator(select + " option").count(), 5);
    const counts = { HyperUI: 0, "Meraki UI": 0 };
    const f = p.frameLocator("#viewport iframe");
    const targets = ["#save", "article", "input", ".badge", "table"];
    for (const [i, target] of targets.entries()) {
      await p.selectOption(select, String(i));
      for (const name of Object.keys(counts)) {
        if (
          !(await p
            .locator('#sourceFilter option[value="' + name + '"]')
            .count())
        )
          continue;
        await p.selectOption("#sourceFilter", name);
        counts[name] += Number(
          (await p.innerText("#localPanel strong")).match(/\d+$/)[0],
        );
        const tile = p.locator("#localPanel section > button:enabled").first();
        assert(
          await tile.evaluate(
            (el) =>
              !!el
                .querySelector("span")
                .shadowRoot.querySelector("[data-roll-source]")
                ?.shadowRoot?.querySelector("[data-roll-utilities]"),
          ),
        );
        const id = await tile.getAttribute("data-id");
        await tile.click();
        const mounted = await f.locator(target).evaluate((el) => {
          const host = el.parentElement;
          return [
            host.dataset.rollSource,
            host.shadowRoot?.querySelector("style")?.textContent,
            el.ownerDocument.documentElement.scrollWidth -
              el.ownerDocument.documentElement.clientWidth,
          ];
        });
        assert.equal(mounted[0], id, target + " " + name);
        assert.match(mounted[1], /@layer rolluiBase/);
        assert.equal(mounted[2], 0);
      }
    }
    assert.deepEqual(counts, { HyperUI: 594, "Meraki UI": 228 });
    await p.click('#localPanel button[title="Close"]');
    const down = p.waitForEvent("download");
    await p.click("#export");
    await p.click("#ok");
    const dir = fs.mkdtempSync(
      require("node:path").join(require("node:os").tmpdir(), "roll-library-"),
    );
    const path = dir + "/export.html";
    await (await down).saveAs(path);
    const output = fs.readFileSync(path, "utf8");
    assert.match(output, /shadowrootmode="open"/);
    await p.goto(pathToFileURL(path).href);
    fs.rmSync(dir, { recursive: true, force: true });
    assert.equal(await p.innerText("#save"), "Save changes");
    for (const target of targets)
      assert(
        await p
          .locator(target)
          .evaluate(
            (el) =>
              el.parentElement.shadowRoot.querySelector(
                "style[data-roll-utilities]",
              ).sheet.cssRules.length > 0,
          ),
      );
    assert.deepEqual(errors, []);
    console.log("Tailwind library PASS", counts);
  } finally {
    await browser.close();
  }
})();
