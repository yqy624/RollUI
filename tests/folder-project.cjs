const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const rules = require("../bin/project.cjs");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "roll-folder-"));
const fixture = {
  "index.html":
    '<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>',
  "node_modules/index.html": "ignored",
  "dist/index.html": "ignored",
  "src/util.tsx": "export const id = (x:number)=>x",
  "src/main.tsx": 'import "./styles.css"; const unrelated = "entry-private";',
  "tailwind.config.js":
    'export default { colors: { brand: "#112233" }, private: "config-private" }',
  "src/styles.css": "main{padding:31px}",
  "src/Login.tsx":
    'import {Brand} from "./Brand";import {ArrowRight} from "lucide-react";export function Login(){return <main><Brand/><h1>{register?"创建":"欢迎回来"}</h1>{error && <div role="alert">{error}</div>}<button>{busy?"请稍候…":register?"注册":"登录"}<ArrowRight/></button>{docs.map(d=><article>{d.title}</article>)}</main>}',
  "src/Brand.tsx": "export function Brand(){return <strong>Brand</strong>}",
  "src/List.vue":
    '<script setup>import ShareDialog from "./ShareDialog.vue";const tabs=[{label:"我的"},{label:"公开"}]</script><template><main><ShareDialog/><span>{{ documents.length }}</span><h2>{{ activeFilter === "public" ? "公开文档" : "我的文档" }}</h2><button v-for="f in tabs">{{ f.label }}</button><div class="card-grid"><article v-for="doc in filtered">{{ doc.title }} {{ doc.creatorName || "未知" }}</article></div></main></template><style>.card-grid{display:grid}</style>',
  "src/ShareDialog.vue": "<template><aside>Share</aside></template>",
  "demo.html":
    '<link rel="stylesheet" href="/static/css/site.css?v=3#id"><img src="fish.svg"><h1>Site</h1>',
  "css/site.css": '@import "./base.css";h1{background-image:url(../fish.svg)}',
  "css/base.css": "h1{color:rgb(1,2,3)}",
  "fish.svg":
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle r="10"/></svg>',
};
async function verify(p) {
  const f = p.frameLocator("#viewport iframe");
  await f.locator("strong").waitFor();
  assert.equal(await p.innerText("#name"), "src/Login.tsx");
  assert.equal(await f.locator("h1").innerText(), "欢迎回来");
  assert.equal((await f.locator("button").innerText()).trim(), "登录");
  assert.equal(await f.locator("[role=alert]").count(), 0);
  assert.equal((await f.locator('svg[width="18"] path').count()) > 0, true);
  assert.equal(await f.locator("article").count(), 3);
  const padding = async () =>
    assert.equal(
      await f.locator("main").evaluate((n) => getComputedStyle(n).padding),
      "31px",
    );
  await padding();
  async function change(name) {
    await p.click("#change");
    assert.doesNotMatch(
      await p.innerText("#projectMenu"),
      /index\.html|util\.tsx/,
    );
    await p.locator("#projectMenu").getByText(name, { exact: true }).click();
  }
  await change("src/List.vue");
  await f.locator("aside").waitFor();
  assert.equal(await f.locator("span").innerText(), "3");
  await padding();
  assert.equal(await f.locator("h2").innerText(), "我的文档");
  assert.deepEqual(await f.locator("button").allTextContents(), [
    "我的",
    "公开",
  ]);
  assert.equal(await f.locator(".card-grid article").count(), 3);
  assert.equal(
    await f.locator("article").last().innerText(),
    "示例文档 3 未知",
  );
  await change("demo.html");
  await f.locator("img").waitFor();
  assert.equal(await f.locator("img").evaluate((n) => n.naturalWidth), 20);
  assert.equal(
    await f.locator("h1").evaluate((n) => getComputedStyle(n).color),
    "rgb(1, 2, 3)",
  );
  assert.match(
    await f.locator("h1").evaluate((n) => getComputedStyle(n).backgroundImage),
    /data:image\/svg/,
  );
  assert.doesNotMatch(
    await p.innerText("#warning"),
    /缺少外部样式|外部图片未载入/,
  );
}
(async () => {
  let child;
  try {
    for (const [key, value] of Object.entries(fixture)) {
      const dest = path.join(root, key);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, value);
    }
    const items = Array.from({ length: 301 }, (_, i) => ({
      path: i + ".html",
      size: 1,
      read: () => [65],
    }));
    assert.equal((await rules.collect(items)).length, 300);
    await require("./v1-helper.cjs")(async (p) => {
      await p.reload();
      await p.setInputFiles("#folderPicker", root);
      await p.waitForSelector("#roll:enabled");
      await p.click("#share");
      const download = p.waitForEvent("download");
      await p.click("#saveProject");
      const saved = fs.readFileSync(await (await download).path());
      assert.doesNotMatch(
        saved.toString(),
        /entry-private|config-private|List.vue|demo.html|fish.svg/,
      );
      assert.match(saved.toString(), /#112233/);
      await p.reload();
      await p.setInputFiles("#picker", {
        name: "folder.rollui",
        buffer: saved,
        mimeType: "application/json",
      });
      await p.waitForFunction(() =>
        document.querySelector("#toast").textContent.includes("已恢复"),
      );
      assert.equal(
        await p
          .frameLocator("#viewport iframe")
          .locator("main")
          .evaluate((n) => getComputedStyle(n).padding),
        "31px",
      );
      assert.equal(
        await p.frameLocator("#viewport iframe").locator("strong").innerText(),
        "Brand",
      );
      await p.reload();
      await p.setInputFiles("#folderPicker", root);
      await verify(p);
      await p.reload();
      await p.evaluate(() => {
        const batches = [["ignore.txt"], ["last.html"], []];
        const entry = {
          name: "project",
          isDirectory: true,
          createReader: () => ({
            readEntries: (ok) =>
              ok(
                batches.shift().map((name) => ({
                  name,
                  file: (done) => done(new File(["<h1>Last batch</h1>"], name)),
                })),
              ),
          }),
        };
        window.ondrop({
          preventDefault() {},
          dataTransfer: {
            items: [{ webkitGetAsEntry: () => entry }],
            files: [],
          },
        });
      });
      await p
        .frameLocator("#viewport iframe")
        .getByText("Last batch")
        .waitFor();
      await p.setInputFiles("#picker", {
        name: "plain.html",
        mimeType: "text/html",
        buffer: Buffer.from(
          '<link rel="stylesheet" href="absent.css"><nav><svg viewBox="0 0 24 24"><circle r="5"/></svg></nav>',
        ),
      });
      const svg = p.frameLocator("#viewport iframe").locator("nav svg");
      await svg.waitFor();
      assert((await svg.boundingBox()).width <= 48);
    });
    child = spawn(process.execPath, [
      "bin/rollui.cjs",
      root,
      "--port",
      "0",
      "--no-open",
    ]);
    const url = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("CLI timeout")), 10000);
      child.stdout.once("data", (s) => {
        clearTimeout(timer);
        resolve(String(s).trim());
      });
    });
    await require("./v1-helper.cjs")(verify, url);
    console.log("Folder project PASS");
  } finally {
    child?.kill();
    fs.rmSync(root, { recursive: true, force: true });
  }
})();
