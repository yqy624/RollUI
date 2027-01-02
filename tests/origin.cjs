const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
require("./v1-helper.cjs")(async (p, assert) => {
  await p.context().setOffline(true);
  const f = p.frameLocator("#viewport iframe");
  const point = async (selector, n = 0) => {
    await f.locator(selector).nth(n).click({button:"right"});
    return p.innerText("#stats");
  };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "origin-"));
  try {
    fs.writeFileSync(
      path.join(root, "App.tsx"),
      'import Card from "./Card";\nexport default function App(){return <main>\n<button>Same</button>\n<button>Same</button>\n{list.map(e=><button>{e.title}</button>)}\n<Card/><Card/></main>}',
    );
    fs.writeFileSync(
      path.join(root, "Card.tsx"),
      "export default function Card(){return <article>Shared</article>}",
    );
    await p.reload();
    await p.setInputFiles("#folderPicker", root);
    assert.match(await point("button"), /App.tsx:3:1/);
    assert.match(await point("button", 1), /App.tsx:4:1/);
    assert.match(await point("button", 3), /App.tsx:5:14.*#2.*待确认/);
    assert.match(await point("article", 1), /Card.tsx:1:.*#2.*待确认/);
    for (const [name, source, match] of [
      [
        "a.vue",
        '<template><main><Widget/>\n<button v-for="x in items">{{x}}</button></main></template>',
        /a.vue:2:1.*#2.*待确认/,
      ],
      [
        "a.html",
        "<main><button>A</button>\n  <button>A</button></main>",
        /a.html:2:3/,
      ],
    ]) {
      await p.reload();
      await p.setInputFiles("#picker", {
        name,
        buffer: Buffer.from(source),
        mimeType: "text/plain",
      });
      assert.match(await point("button", 1), match);
      const html = await f.locator("body").innerHTML();
      assert(!/data-rui-[a-f0-9]{8}/.test(html));
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(
    "1.5-A HTML, TSX, Vue positions, repeated and shared instances PASS",
  );
});
