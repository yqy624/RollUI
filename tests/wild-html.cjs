const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const actions =
  '<div class="actions"><button>返回</button><button>继续</button></div>';
const cards = Array.from(
  { length: 4 },
  (_, i) =>
    '<article class="card"><h3>Plan ' +
    (i + 1) +
    "</h3><p>项目成员可按月订阅并随时调整使用额度。</p><button>订阅</button></article>",
).join("");
const traps = [
  "{width:1600px!important}",
  " button{visibility:hidden}",
  " button{height:180px!important}",
  "{width:100px!important}",
  " button{position:absolute!important;left:20px;top:10px}",
  " button:last-child{transform:translateY(100px)}",
]
  .map(
    (rule, i) =>
      "<style>.bad" +
      i +
      "[data-rui]" +
      rule +
      '</style><section class="trap bad' +
      i +
      '" style="position:relative"><button>Save</button><button>Send</button></section>',
  )
  .join("");
const fixtures = {
  material: require("node:fs").readFileSync(
    "tests/material-login.html",
    "utf8",
  ),
  tailwind:
    '<script src="https://cdn.tailwindcss.com"></script><header class="flex items-center justify-between px-4"><b>Cloud</b><a>Home</a></header><main class="max-w-6xl mx-auto p-4"><h1 class="text-3xl font-bold">Pricing</h1><section class="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-lg border">' +
    cards +
    "</section></main>",
  admin:
    '<header><form><input placeholder="Search"><button>Go</button></form></header><main><div><section><h1>订单</h1><p>本周</p><div style="overflow:auto"><table style="min-width:640px"><thead><tr><th>客户</th><th>订单号</th><th>状态</th></tr></thead><tbody>' +
    "<tr><td>Northwind</td><td>123456789</td><td><button>完成</button></td></tr>".repeat(
      5,
    ) +
    "</tbody></table></div></section></div>" +
    actions +
    "</main>",
  docs:
    '<nav><a>Docs</a> <a>API</a></nav><div class="cols"><aside><nav><a>Getting started</a><br><a>Sessions</a></nav></aside><main><h1>Client API</h1><pre style="overflow:auto">const session = await client.getSession()</pre><p>Read the reference.</p>' +
    actions +
    "</main></div>",
  event:
    '<section class="hero"><h1>关于举办全国高校青年设计师数字化交互创新与多学科融合应用实践成果展览暨学术交流大会的通知</h1><p>请于十月三日前提交作品。</p>' +
    actions +
    "</section>",
  login:
    '<main style="max-width:360px;margin:auto"><div><a>注册</a><a>登录</a></div><form><fieldset><legend>Account</legend><label>Email<input type="email"></label><label>Password<input type="password"></label><button>Sign in</button></fieldset></form></main>',
  blog: '<nav><a>Archive</a> <a>About</a></nav><article><h1>Field notes</h1><figure><img width="240" alt="Landscape" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="><figcaption>Plate 3</figcaption></figure><p>Some prose with <a>inline links</a> and <strong>emphasis</strong>.</p></article>',
  nested:
    '<div><div><div class="cols">' +
    '<div class="item"><div>03</div><div><div>Studio information</div><div>About our work</div></div></div>'.repeat(
      2,
    ) +
    "</div></div></div>",
  search:
    '<header><nav><a>Store</a><form><input type="search"><button>Find</button></form></nav></header><div class="cols">' +
    cards +
    "</div>",
  newsletter:
    '<main><h1>Weekly</h1><p>Roundup</p><section class="cols">' +
    cards +
    "</section><section><h2>Manage your subscription</h2><div><button>暂停所有产品的每周更新邮件和其他提醒通知</button><button>取消</button></div></section></main>",
  checkout:
    '<div class="cols"><section><h2>Shipping</h2><p>Shenzhen</p></section><section><h2>Summary</h2><p>Free delivery</p></section></div><footer><button>1</button><button>2</button><button>3</button><button>4</button><button>5</button></footer>' +
    actions,
  dashboard:
    '<section><h1>Overview</h1><p>This year</p><div class="cols">' +
    cards +
    '</div></section><div style="height:60px;display:flex;align-items:center">' +
    actions +
    "</div>",
  conflict: traps + "<main><h1>Profile</h1>" + actions + "</main>",
};
fixtures.materialPlain = fixtures.material
  .replace("<form>", '<div class="fields">')
  .replace("</form>", "</div>");
function run({ mode, width, name }) {
  const frame = document.querySelector("#viewport iframe");
  const d = frame.contentDocument,
    w = frame.contentWindow,
    root = d.documentElement;
  const verify = (ok, msg) => {
    if (!ok) throw Error([name, width, mode, msg].join(" "));
  };
  verify(root.clientWidth === width, "actual width " + root.clientWidth);
  if (name === "tailwind") {
    const s = w.getComputedStyle(d.querySelector("section"));
    verify(
      s.display === "grid" &&
        s.gap === "16px" &&
        s.gridTemplateColumns.split(" ").length === (width === 390 ? 1 : 2) &&
        w.getComputedStyle(d.querySelector("header")).paddingLeft === "16px",
      "utilities",
    );
  }
  const rect = (e) => e.getBoundingClientRect();
  const visible = (e) =>
    rect(e).width &&
    rect(e).height &&
    e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const baseline = [...d.body.querySelectorAll("*")]
    .filter(visible)
    .map((e) => [e, rect(e)]);
  const signatures = new Set();
  const leaves = baseline.filter(
    ([e]) => !e.children.length && e.textContent.trim(),
  );
  verify(document.querySelector("#mode").value === "mix", "default mode");
  let mirror = 0,
    stack = 0,
    split = 0;
  const inputs = [...d.querySelectorAll("input")];
  const select = document.querySelector("#mode"),
    roll = document.querySelector("#roll");
  select.value = mode;
  select.dispatchEvent(new Event("change"));
  verify(!roll.disabled, "no eligible groups");
  for (let i = 0; i <= 20; i++) {
    if (i === 1) {
      const range = document.querySelector("#range");
      range.value = 100;
      range.dispatchEvent(new Event("input"));
      range.dispatchEvent(new Event("change"));
    } else if (i) roll.click();
    verify(root.scrollWidth === width, "overflow " + i);
    for (const [e, r] of baseline) {
      const a = rect(e);
      verify(visible(e), "hidden " + e.tagName);
      verify(
        !(r.width > 220 && a.width < 130 && e.textContent.trim()),
        "thin " + e.tagName,
      );
    }
    for (const [e, r] of leaves)
      verify(rect(e).height <= r.height * 2.4, "tall " + e.tagName);
    if (name.startsWith("material")) {
      const icons = [...d.querySelectorAll('[class*="material-"]')];
      verify(
        icons.length === 8 &&
          icons.every(
            (e) =>
              !e.textContent.trim() &&
              !e.dataset.rui &&
              visible(
                e.querySelector("svg[aria-hidden=true][stroke=currentColor]"),
              ),
          ),
        "icon",
      );
      verify(
        new Set(icons.map((e) => e.innerHTML)).size === 8,
        "distinct icons",
      );
      const [account, password, otp] = inputs.map(rect);
      verify(
        account.bottom <= password.top &&
          password.bottom <= otp.top &&
          rect(d.querySelector(".captcha button")).left >= otp.right,
        "field order",
      );
      if (i) {
        const a = rect(d.querySelector("#intro")),
          b = rect(d.querySelector("#login"));
        if (b.right <= a.left) mirror++;
        if (b.top >= a.bottom && Math.abs(b.left + b.width / 2 - width / 2) < 2)
          stack++;
        if (d.querySelector("#intro").style.background) split++;
        verify(
          /Layout changes|布局换位/.test(
            document.querySelector("#stats").textContent,
          ),
          "status",
        );
      }
    }
    for (const parent of [d.body, ...d.body.querySelectorAll("*")]) {
      if (parent.closest("svg")) continue;
      const kids = [...parent.children].filter(
        (e) => visible(e) && e.id !== "badge",
      );
      for (let j = 0; j < kids.length; j++)
        for (const sib of kids.slice(j + 1)) {
          const a = rect(kids[j]),
            b = rect(sib);
          verify(
            Math.min(a.right, b.right) - Math.max(a.left, b.left) <= 1 ||
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) <= 1,
            "overlap " + kids[j].outerHTML.slice(0, 80) + " / " + sib.tagName,
          );
        }
    }
    if (i) {
      for (const trap of d.querySelectorAll(".trap"))
        verify(
          !trap.dataset.rui && trap.style.borderColor,
          "rollback " + trap.className,
        );
      verify(
        !d.querySelector("aside") || !d.querySelector("[data-rui-part=shell]"),
        "sidebar",
      );
      signatures.add(
        JSON.stringify(
          baseline.map(([e]) => {
            const r = rect(e);
            return [r.x, r.y, r.width, r.height];
          }),
        ),
      );
    }
  }
  if (name.startsWith("material") && width === 1280) {
    console.log(mode, { mirror, stack, split });
    verify(mirror >= 2 && stack >= 2 && split >= 2, "macro slots");
  }
  return signatures.size;
}
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    let rolls = 0,
      varied = 0;
    for (const [name, body] of Object.entries(fixtures)) {
      const results = [];
      for (const width of [1280, 390])
        for (const mode of ["mix", "layout"]) {
          await p.goto(pathToFileURL("index.html").href);
          await p.addStyleTag({
            content:
              "#viewport iframe{width:" +
              width +
              "px!important;max-width:none!important;height:850px!important}",
          });
          const base =
            name === "tailwind"
              ? ""
              : "<style>*{box-sizing:border-box}input,img{max-width:100%}label{display:block}.cols{display:grid;gap:16px;grid-template-columns:1fr 2fr}@media(max-width:680px){.cols{grid-template-columns:1fr}}</style>";
          await p.setInputFiles("#picker", {
            name: name + ".html",
            mimeType: "text/html",
            buffer: Buffer.from(
              name.startsWith("material")
                ? body
                : base + "<body>" + body + "</body>",
            ),
          });
          await p
            .frameLocator("#viewport iframe")
            .locator("body > *:visible")
            .first()
            .waitFor({ timeout: 4000 });
          const n = await p.evaluate(run, { width, mode, name });
          results.push(n);
          if (n > 1) varied++;
          rolls += 20;
        }
      console.log(name, results);
    }
    assert.equal(rolls, 1120);
    assert(varied === 56, "too few varied cases: " + varied);
    assert.deepEqual(errors, []);
    console.log(
      "Wild HTML PASS",
      rolls,
      "rolls,",
      varied,
      "/56 cases with distinct geometries",
    );
  } finally {
    await b.close();
  }
})();
