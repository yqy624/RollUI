import { applyEdits } from "./local-edit.js";
import { applyDetails } from "./intent.js";
import { fonts } from "./theme.js";
import galaxy from "./galaxy.json";
import { transplant, fullControl } from "./transplant.js";
import { paintTheme } from "./theme.js";
import { guard } from "./geometry.js";
import { isFxStyle } from "./material-traits.js";
export const unchanged = new WeakSet();
export const degraded = new WeakMap();
import { variant, palette, colors, simpleLayout, slots } from "./engine.js";
import license from "./assets.txt";
import { assetFor, skin, tailwind, license as meraki } from "./library.js";
export const notices = license + "\n" + meraki;
const cleanGalaxyIds = galaxy
  .map((g, i) =>
    !isFxStyle(g.css, "按钮") && !(parseFloat(g.css["border-radius"]) > 16)
      ? i
      : -1,
  )
  .filter((i) => i >= 0);
export const restrainMaterials = (state) =>
  !state?.allowFx &&
  !!(
    state?.deslop ||
    state?.archetype ||
    ["minimal", "editorial", "dark", "glass", "nature"].includes(state?.vibe)
  );
const layouts = ["工具栏", "卡片布局", "首屏", "分栏", "标题区", "操作区"];
export const layoutRole = (role) => layouts.includes(role);
export const canUse = (mode, role) =>
  mode === "layout"
    ? layoutRole(role)
    : mode === "component"
      ? !layoutRole(role)
      : true;
export const sizes = {
  工具栏: 7,
  卡片布局: 8,
  首屏: 7,
  分栏: 7,
  卡片: 9,
  按钮: 9,
  标签: 6,
  标题: 7,
  正文: 6,
  表格: 6,
  输入框: 6,
  链接: 6,
};
const random = (n) =>
  Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n);
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    let j = random(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
// Draw from compatible candidates, excluding recent choices without cycling a fixed order.
const recent = new Map();
export function resetDraw() {
  recent.clear();
}
function draw(key, n) {
  const last = recent.get(key) || [];
  const available = Array.from({ length: n }, (_, i) => i).filter(
    (i) => !last.includes(i),
  );
  const id = available[random(available.length)];
  recent.set(key, [id, ...last].slice(0, Math.min(4, n - 1)));
  return id;
}
export function createPlan(groups, pool, state) {
  const pal =
      state.paletteLocked || state.brand
        ? state.stage || state.values.find((v) => v?.pal)?.pal || colors[0]
        : palette(state.vibe, state.stage),
    options = new Map(),
    mode = state.mode;
  const order = shuffle(pool.slice());
  if (mode === "mix") {
    // Give structural groups a seat even at low percentages.
    const primary = order.filter((i) => layoutRole(groups[i].role));
    if (state.pct >= 65)
      order.sort(
        (a, b) =>
          Number(layoutRole(groups[b].role)) -
          Number(layoutRole(groups[a].role)),
      );
    else if (primary.length)
      order.unshift(...order.splice(order.indexOf(primary[0]), 1));
  }
  return order.map((i) => {
    const g = groups[i],
      key = g.role + (state.single ? i : ""),
      restrain = restrainMaterials(state);
    if (!options.has(key)) {
      // Keep a mix of Galaxy and utility sources when cards and buttons coexist.
      const paired = { 按钮: "卡片", 卡片: "按钮" }[g.role];
      const galaxyOnly =
        !state.single && paired && tailwind(options.get(paired)?.source);
      options.set(key, {
        id: draw(key, sizes[g.role] || 6),
        asset:
          g.role === "按钮"
            ? restrain && cleanGalaxyIds.length
              ? cleanGalaxyIds[draw("galaxyClean", cleanGalaxyIds.length)]
              : draw("galaxy", galaxy.length)
            : 0,
        source: assetFor(g.role, galaxyOnly, !restrain),
      });
    }
    const { id, asset } = options.get(key);
    const chosenId =
      state.deslop && layoutRole(g.role) && state.deslopVariant != null
        ? state.deslopVariant
        : id;
    const num = restrain ? [0, 1, 2, 4][random(4)] : random(6);
    const prev = state.values[i];
    const prior =
      mode === "visual"
        ? prev?.mode === "visual"
          ? prev.prior
          : prev
        : undefined;
    return [
      i,
      buildStyle(g, {
        mode,
        id: chosenId,
        asset,
        pal,
        num,
        prior,
        source: options.get(key).source,
      }),
    ];
  });
}
export function buildStyle(g, v) {
  const css =
    v.mode === "visual" && layoutRole(g.role)
      ? {
          background: v.pal[1],
          "border-radius": ["0", "14px", "32px"][v.id % 3],
        }
      : variant(g, v.pal, v.num);
  return { ...v, css };
}
const identifiers = new WeakMap();
const undo = new WeakMap();
export function mount(groups, values, stagePalette, state) {
  if (!groups.length) return;
  const doc = groups[0].nodes[0].ownerDocument;
  const freeze = doc.createElement("style");
  freeze.textContent = "*{transition:none!important}";
  doc.head.append(freeze);
  undo.get(doc)?.();
  const targets = state?.edits?.length ? doc.body.querySelectorAll("*") : null;
  const reverse = [],
    rules = [],
    saved = new Set();
  const sheet = doc.createElement("style");
  undo.set(doc, () => {
    sheet.remove();
    for (const fn of reverse.reverse()) fn();
  });
  function remember(el) {
    if (saved.has(el)) return;
    saved.add(el);
    const attrs = ["style", "data-rui", "data-rui-part", "data-rui-layout"].map((k) => [
      k,
      el.getAttribute(k),
    ]);
    reverse.push(() => {
      for (const [k, v] of attrs)
        v === null ? el.removeAttribute(k) : el.setAttribute(k, v);
    });
  }
  const savedTexts = new Set();
  function rememberText(node, replaceChildren = false) {
    if (savedTexts.has(node)) return;
    savedTexts.add(node);
    if (replaceChildren) {
      const oldKids = [...node.childNodes].map((c) => c.cloneNode(true));
      reverse.push(() => node.replaceChildren(...oldKids));
    } else {
      const orig = node.data;
      reverse.push(() => {
        node.data = orig;
      });
    }
  }
  function css(el, styles) {
    remember(el);
    for (const [k, v] of Object.entries(styles))
      el.style.setProperty(k, v, "important");
  }
  function node(el, tag, part, styles = {}) {
    const child = doc.createElement(tag);
    child.dataset.ruiPart = part;
    css(child, styles);
    el.append(child);
    reverse.push(() => child.remove());
    return child;
  }
  function wrap(el, tag, part, nodes, styles) {
    const children = [...el.childNodes];
    const box = node(el, tag, part, styles);
    if (nodes.length) el.insertBefore(box, nodes[0]);
    box.append(...nodes);
    reverse.push(() => el.replaceChildren(...children));
    return box;
  }
  function mark(el, part, styles, first = false) {
    const x = node(el, "span", part, {
      "box-sizing": "border-box",
      display: "inline-block",
      "flex-shrink": "0",
      ...styles,
    });
    x.setAttribute("aria-hidden", "true");
    if (first) el.prepend(x);
    return x;
  }
  if (!identifiers.has(doc)) {
    const prefix = "r" + crypto.randomUUID().slice(0, 8);
    identifiers.set(
      doc,
      new Map(
        groups
          .flatMap((g) => g.nodes)
          .map((node, i) => [node, prefix + "-" + i]),
      ),
    );
  }
  const full = new Set(groups.flatMap((g) => g.nodes).filter(fullControl));
  function maintainWidth(el) {
    if (full.has(el))
      css(el, {
        width: "100%",
        "box-sizing": "border-box",
        "max-width": "100%",
      });
    if (
      el.matches("input") &&
      el.parentElement.querySelector(":scope > .absolute,:scope > svg")
    )
      css(el, { "padding-right": "3rem" });
  }
  function apply(el, role, v) {
    if (role === "卡片" && el.querySelector("input,select,textarea,form")) {
      const pal = v.pal || ["#20364b", "#e7f1fa", "#2363ae"];
      css(el, {
        "border-color": pal[2],
        "border-radius": "16px",
        "box-shadow": "0 8px 24px " + pal[0] + "20",
      });
      return;
    }
    if (
      role === "按钮" &&
      !v.local &&
      el.closest("form,[role=form],fieldset,.captcha,.fields,div:has(> input)")
    ) {
      css(el, {
        background: v.pal[0],
        color: v.pal[3],
        "border-color": v.pal[0],
        "border-radius": ["6px", "12px", "24px"][v.id % 3],
        "font-weight": "600",
      });
      return;
    }
    if (v.local) {
      transplant(el, role, v.source, reverse, full.has(el));
      return;
    }
    const {
      id: n,
      mode,
      pal: [ink, paper, accent, white, edge],
    } = v;
    if (mode === "visual") {
      if (v.prior) apply(el, role, v.prior);
      css(el, v.css);
      return;
    }
    const key = identifiers.get(doc).get(el) + "-" + n;
    remember(el);
    el.dataset.rui = key;
    const q = '[data-rui="' + key + '"]';
    const wide = (rule) => rules.push("@media(min-width:860px){" + rule + "}");
    const small = (rule) => rules.push("@media(max-width:859px){" + rule + "}");
    const layoutOnly = mode === "layout";
    const frame = {
      display: "flex",
      gap: "14px",
      "align-items": "center",
      "flex-wrap": "wrap",
      "min-width": "0",
      "box-sizing": "border-box",
    };
    const parts = [...el.childNodes].filter(
      (c) => c.nodeType === 1 || c.textContent.trim(),
    );
    if (role === "工具栏") {
      const parent = el.parentElement;
      const branch =
        parent.matches("header") && !parent.querySelector("h1,form,section")
          ? parent
          : el;
      const root = branch.parentElement;
      const canRail =
        mode !== "component" &&
        !doc.querySelector(
          "aside,.sidebar,[class*=side-bar],[role=complementary],header form,header input",
        ) &&
        !/grid|flex/.test(doc.defaultView.getComputedStyle(root).display) &&
        ![...root.children].some(
          (c) =>
            /grid|flex/.test(doc.defaultView.getComputedStyle(c).display) &&
            c.children.length === 2 &&
            c.querySelector("main,nav"),
        ) &&
        root.matches("body,main,.container,.app,.wrapper,#app,#root") &&
        root.children.length > 1 &&
        branch === root.firstElementChild &&
        ![...root.childNodes].some(
          (n) => n.nodeType === 3 && n.textContent.trim(),
        );
      const side = canRail && n < 2;
      const bottom = canRail && n === 2;
      wrap(el, "div", "nav-items", [...el.childNodes], {
        ...frame,
        width: "100%",
        "justify-content":
          n === 3 ? "center" : n === 4 ? "space-around" : "space-between",
      });
      css(el, {
        "box-sizing": "border-box",
        display: "block",
        position: "relative",
        inset: "auto",
        width: "100%",
        height: "auto",
        "max-width": "100%",
        margin: "0 auto 18px",
        padding: el.offsetHeight < 36 ? "5px 12px" : "14px 18px",
        ...(layoutOnly
          ? {}
          : {
              background: n === 6 ? white : paper,
              color: ink,
              border: n === 5 ? "2px solid " + ink : "1px solid " + edge,
              "border-radius": n === 3 ? "44px" : n === 5 ? "0" : "16px",
            }),
      });
      rules.push(
        q +
          " > div > * {max-width:100%!important;min-width:0!important;overflow-wrap:anywhere}" +
          q +
          " ul," +
          q +
          " > div > :is(div,span):has(> :nth-child(2)){flex-wrap:wrap!important}" +
          q +
          " a," +
          q +
          " > div > :is(ul,ol,div,span) > :is(a,span,li){white-space:nowrap!important;word-break:keep-all!important}",
      );
      if (side || bottom) {
        const siblings = [...root.childNodes].filter((c) => c !== branch);
        const body = wrap(root, "div", "content", siblings, {
          "min-width": "0",
          width: "100%",
        });
        const shell = wrap(root, "div", "shell", [branch, body], {
          "min-width": "0",
          width: "100%",
        });
        if (bottom) shell.append(branch);
        if (side) {
          const host = '[data-rui-part="shell"]:has(' + q + ")";
          const rail = branch === el ? q : host + " > header";
          if (branch !== el)
            wide(
              rail +
                "{display:block!important;position:static!important;width:100%!important;height:auto!important;min-width:0!important}" +
                q +
                "{min-height:65vh!important}",
            );
          wide(
            host +
              "{display:grid!important;grid-template-columns:" +
              (n ? "minmax(0,1fr) 210px" : "210px minmax(0,1fr)") +
              "!important;gap:26px!important;align-items:stretch!important}" +
              rail +
              "{grid-column:" +
              (n ? 2 : 1) +
              "!important;grid-row:1!important;min-height:65vh!important;padding:28px 16px!important}" +
              q +
              " > div," +
              q +
              " ul{flex-direction:column!important;align-items:stretch!important;gap:22px!important}" +
              q +
              " > div > :is(ul,ol,div,span,nav):has(> :nth-child(2)){display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:10px!important}" +
              q +
              " a," +
              q +
              " > div > :is(ul,ol,div,span,nav) > :is(a,span,li){white-space:nowrap!important;overflow-wrap:normal!important;word-break:keep-all!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important}" +
              q +
              " > div > span:not(:has(> *)){white-space:pre-line!important;line-height:1.35!important}" +
              host +
              ' > [data-rui-part="content"]{grid-row:1;grid-column:' +
              (n ? 1 : 2) +
              "}",
          );
        }
      }
      return;
    }
    if (role === "操作区") {
      const current = doc.defaultView.getComputedStyle(el);
      if (current.display.endsWith("grid") || current.flexDirection.startsWith("column")) return;
      css(el, {
        display: "flex", "align-items": "center", "flex-wrap": "wrap",
        gap: [6,8,10,12,14,16][n]+"px",
        "justify-content": ["start","center","end","space-between","space-evenly","start"][n],
      });
      return;
    }
    if (role === "标题区") {
      const heading = el.querySelector(":scope > h1");
      const others = [...el.childNodes].filter((x) => x !== heading);
      const copy = wrap(el, "div", "hero-copy", others, { "min-width": "0" });
      const deslopHero = !!(state?.deslop && state?.variance !== "style");
      const splitHero =
        deslopHero
          ? state?.variance === "editorial" || state?.archetype === "editorial" || n % 2 === 1
          : [3, 4, 5].includes(n);
      css(el, {
        display: "grid",
        gap: state?.density === "compact" ? "14px" : "22px",
        "align-items": deslopHero ? "start" : "center",
        "justify-items": deslopHero ? "start" : "stretch",
        "text-align": deslopHero
          ? "left"
          : ["left", "center", "right", "left", "left", "center"][n],
        padding:
          state?.density === "compact"
            ? "16px 20px"
            : deslopHero
              ? "clamp(16px,3vw,42px)"
              : "clamp(18px,4vw,68px)",
        "box-sizing": "border-box",
        height: "auto",
      });
      if (splitHero)
        wide(
          q +
            "{grid-template-columns:" +
            (!deslopHero && n === 4 ? "1fr 1.45fr" : "1.4fr 1fr") +
            "!important}",
        );
      css(copy, { order: !deslopHero && n === 4 ? "-1" : "1" });
      if (n === 5 || (deslopHero && state?.archetype === "editorial"))
        css(copy, { "border-left": "2px solid " + edge, "padding-left": "18px" });
      rules.push(
        q +
          " > h1{margin:0!important;font-size:" +
          (heading.textContent.trim().length > 20 ? "2rem" : state?.density === "compact" ? "2.15rem" : "2.75rem") +
          "!important;overflow-wrap:anywhere!important}",
      );
      small(q + "{grid-template-columns:1fr!important}");
      return;
    }
    if (role === "分栏") {
      const panels = slots(el);
      const core =
        panels.find(
          (panel) =>
            panel.matches("form") ||
            panel.querySelector("input,select,textarea"),
        ) || panels.at(-1);
      const stack = n === 2 || n === 3;
      const reverseOrder = [1, 4, 6].includes(n);
      const split = [0, 4, 5].includes(n);
      css(el, {
        display: "grid",
        "grid-template-columns": stack
          ? "minmax(0,1fr)"
          : panels.length === 2 && n === 5
            ? "minmax(0,1.3fr) minmax(0,1fr)"
            : "repeat(" + panels.length + ",minmax(0,1fr))",
        "grid-auto-flow": "row",
        "grid-template-rows": "auto",
        "grid-template-areas": "none",
        gap: 12 + n * 3 + "px",
        "align-items": split ? "stretch" : "center",
        "justify-items": "center",
        height: "auto",
        "max-height": "none",
        ...(el.matches("main") && el.querySelector("form")
          ? { "padding-block": "32px 76px" }
          : {}),
        "box-sizing": "border-box",
      });
      panels.forEach((panel, i) => {
        css(panel, {
          order: String(stack ? Number(panel === core) : reverseOrder ? -i : i),
          "grid-area": "auto",
          ...(panel.querySelector("form")
            ? {
                height: "auto",
                "min-height": "min-content",
                "margin-inline": "0",
              }
            : {}),
          "box-sizing": "border-box",
          width: "100%",
          "min-width": "0",
          "max-width": stack
            ? panel === core
              ? n === 2
                ? "480px"
                : "620px"
              : "1050px"
            : "100%",
          ...(split
            ? {
                background: panel === core ? white : ink,
                color: panel === core ? ink : white,
                padding: "20px",
                "border-radius": "16px",
              }
            : {}),
        });
        if (split) panel.dataset.ruiPart = "split-panel";
      });
      small(q + "{grid-template-columns:minmax(0,1fr)!important}");
      // Inline declarations outrank media rules. Keep desktop tracks on the sheet.
      const tracks = el.style.gridTemplateColumns;
      el.style.removeProperty("grid-template-columns");
      wide(q + "{grid-template-columns:" + tracks + "!important}");
      if (stack) {
        for (const panel of panels) {
          if (panel === core) continue;
          for (const row of panel.querySelectorAll(
            ".features,ul,div:has(> .feature),div[class*=space-y]:has(> div > h3),div[class*=space-y]:has(> div > div > h3)",
          )) {
            if (
              row.children.length < 3 ||
              row.children.length > 6 ||
              row.querySelector("input,form,textarea,select")
            )
              continue;
            const selector = '[data-rui-part="' + key + '-features"]';
            remember(row);
            row.dataset.ruiPart = key + "-features";
            wide(
              q +
                " " +
                selector +
                "{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:12px!important}",
            );
          }
        }
      }
      return;
    }
    if (role === "卡片布局" || role === "首屏") {
      
      const grid = role === "卡片布局";
      const wasGrid = grid && doc.defaultView.getComputedStyle(el).display.endsWith("grid");
      css(el, {
        display: "grid",

        "align-items": grid ? "stretch" : "center",
        "box-sizing": "border-box",
        height: "auto",
        "min-width": "0",
      });
      let cols;
      if (grid) {
        const kids = slots(el);
        const deslopGrid = !!(
          state?.deslop &&
          state?.variance !== "style" &&
          kids.length >= 3 &&
          !el.querySelector("input,select,textarea,form,table")
        );
        if (deslopGrid) {
          const layoutKind =
            state?.archetype === "swiss"
              ? "hairline"
              : state?.variance === "editorial" || state?.archetype === "editorial"
                ? "bento"
                : state?.archetype
                  ? "asymmetric"
                  : ["asymmetric", "bento", "hairline"][n % 3];
          el.dataset.ruiLayout = layoutKind;
          rules.push(
            q +
              " > *{min-width:0!important;box-sizing:border-box!important;overflow-wrap:anywhere!important;text-align:left!important}" +
              q +
              " > * :is(.inner,footer,[class*='meta']){line-height:1.5!important;height:auto!important}" +
              q +
              " > * :is(footer,[class*='meta'],[class*='flex']){flex-wrap:wrap!important;row-gap:4px!important;line-height:1.45!important;height:auto!important}" +
              q +
              " > * .inner > :is(strong,p){display:block!important;line-height:1.5!important;margin:4px 0 0!important}",
          );
          if (layoutKind === "hairline") {
            css(el, {
              gap: "0px",
              "border-top": "1px solid " + edge,
              "border-bottom": "1px solid " + edge,
            });
            wide(
              q +
                "{grid-template-columns:repeat(" +
                Math.min(3, kids.length) +
                ",minmax(0,1fr))!important}" +
                q +
                " > *{border:0!important;border-radius:0!important;box-shadow:none!important;padding:18px 20px!important}" +
                q +
                " > * + *{border-left:1px solid " +
                edge +
                "!important}",
            );
            small(
              q +
                "{grid-template-columns:minmax(0,1fr)!important}" +
                q +
                " > *{border:0!important;border-radius:0!important;box-shadow:none!important;padding:16px 12px!important}" +
                q +
                " > * + *{border-top:1px solid " +
                edge +
                "!important}",
            );
            return;
          }
          if (layoutKind === "bento" && kids.length === 3) {
            css(el, { gap: state?.density === "compact" ? "10px" : "16px" });
            wide(
              q +
                "{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)!important;align-items:stretch!important}" +
                q +
                " > :first-child{grid-row:span 2!important}",
            );
            small(
              q +
                "{grid-template-columns:minmax(0,1fr)!important}" +
                q +
                " > *{grid-row:auto!important;grid-column:auto!important}",
            );
            return;
          }
          // asymmetric primary + supporting columns
          css(el, { gap: state?.density === "compact" ? "10px" : "14px" });
          wide(
            q +
              "{grid-template-columns:minmax(0,1.55fr) repeat(" +
              (Math.min(3, kids.length) - 1) +
              ",minmax(0,1fr))!important}",
          );
          small(q + "{grid-template-columns:minmax(0,1fr)!important}");
          return;
        }
        const natural = doc.defaultView.getComputedStyle(el).gridTemplateColumns;
        // Keep author-defined responsive tracks. Only synthesize tracks for
        // legacy block/flex lists. Never promote an arbitrary sibling.
        css(el, { "grid-auto-rows": "1fr", gap: (10 + 2*n)+"px" });
        if (!natural || natural === "none" || !wasGrid)
          css(el, {"grid-template-columns":
            "repeat(auto-fit,minmax(min(100%, "+[218,240,260,284,304,324,344,364][n]+"px),1fr))"});
        rules.push(q+" > *{min-width:0!important;box-sizing:border-box!important;overflow-wrap:anywhere!important}");
        return;
      } else {
        cols = [
          "1.15fr 1fr",
          "1fr 1.35fr",
          "1fr",
          "1fr",
          "1.6fr 1fr",
          "1fr 1.65fr",
          "1fr 1fr",
        ][n];
        if ([1, 3, 4].includes(n))
          rules.push(q + " > :last-child{order:-1!important}");
        if ([2, 3, 6].includes(n)) css(el, { "text-align": "center" });
        if (n === 5) css(el, { "align-items": "end" });
        if (n === 6)
          css(el, {
            padding: "4%",
            border: "2px solid currentColor",
            "border-radius": "24px",
          });
        rules.push(
          q +
            " > :is(.picture,img,figure,video){width:100%!important;max-width:100%!important;object-fit:cover!important;margin:0!important}" +
            q +
            " > .picture{height:" +
            ([2, 3].includes(n)
              ? "clamp(180px,28vh,320px)"
              : "clamp(260px,42vw,490px)") +
            "!important}",
        );
        rules.push(
          q +
            " > .picture:has(> b){max-width:" +
            ([2, 3].includes(n) ? "290px" : "470px") +
            "!important;justify-self:center!important;aspect-ratio:1!important;height:auto!important}",
        );
        if (
          role === "首屏" &&
          (el.querySelector("h1")?.textContent.trim().length || 0) <= 20
        )
          rules.push(
            q +
              " > div:not(.picture){container-type:inline-size}" +
              q +
              " h1{font-size:clamp(32px,min(18cqw,6.2vw),82px)!important;overflow-wrap:anywhere!important} @media(max-width:700px){" +
              q +
              " h1{font-size:clamp(32px,12vw,55px)!important}}",
          );
      }
      el.style.removeProperty("gap");
      wide(q + "{gap:28px!important}");
      el.style.removeProperty("grid-template-columns");
      wide(q + "{grid-template-columns:" + cols + "!important}");
      small(
        q +
          "{grid-template-columns:minmax(0,1fr)!important;gap:" +
          (10 + n * 2) +
          "px!important}",
      );
      rules.push(
        q +
          " > *{min-width:0!important;max-width:100%!important;box-sizing:border-box!important;overflow-wrap:anywhere!important}",
      );
      small(
        q +
          " > *{width:100%!important;grid-column:auto!important;grid-row:auto!important}",
      );
      return;
    }
    css(el, { ...v.css, ...skin(v.source) });
    if (role === "按钮" || role === "标签" || role === "链接") {
      if (role === "按钮" && el.parentElement.children.length>1 &&
        [...el.parentElement.children].every(c=>c.matches("button,a,.btn,[role=button]"))) {
        css(el,{"box-sizing":"border-box","max-width":"100%","white-space":"nowrap"});
        return;
      }
      if (el.matches("input,textarea,select") || !parts.length) return;
      const tag = role === "标签",
        link = role === "链接";
      const label = wrap(el, "span", "label", [...el.childNodes], {
        ...(state?.vibe ? { display: "inline-block" } : {}),
        "min-width": "0",
        "overflow-wrap": "anywhere",
      });
      const compact = tag || link;
      if (role === "按钮") {
        const raw = galaxy[v.asset].css;
        const skin = {};
        for (const k of [
          "border-radius",
          "font-weight",
          "border-style",
          "border-width",
          "box-shadow",
          "letter-spacing",
          "border",
          "padding",
        ]) {
          const val = raw[k];
          if (!val) continue;
          if (k === "padding" && !/^\d+px \d+px$/.test(val)) continue;
          if (k === "letter-spacing" && !/^[012]px$/.test(val)) continue;
          if (k === "box-shadow" && /inset|em|%/.test(val)) continue;
          skin[k] = val.replace(
            /#[0-9a-f]+|rgba?\([^)]*\)/gi,
            k === "box-shadow" ? ink + "30" : accent,
          );
        }
        if (v.source == null) css(el, skin);
        css(el, { "border-width": "1px" });
      }
      css(el, {
        display: "inline-flex",
        "align-items": "center",
        "justify-content": "center",
        gap: compact ? "6px" : "12px",
        "box-sizing": "border-box",
        "max-width": "100%",
        height: "auto",
        "white-space": "normal",
        ...(compact
          ? { padding: link ? "3px" : "5px 10px" }
          : {
              "min-height": "36px",
              "padding-inline": "16px",
              "padding-block": "9px",
            }),
      });
      const shape = mark(
        el,
        "symbol",
        {
          width: "8px",
          height: "8px",
          "border-radius": "100%",
          background: "currentColor",
        },
        [0, 3, 5].includes(n),
      );
      if (n === 1 || n === 2 || n === 6 || n === 8) {
        css(shape, {
          display: "grid",
          "place-items": "center",
          width: compact ? "14px" : "1.65em",
          height: compact ? "14px" : "1.65em",
          background: n === 1 ? ink : "transparent",
          color: n === 1 ? white : "inherit",
          border: n === 2 ? "1px solid" : "0",
          "border-radius": n === 1 ? "50%" : "4px",
        });
        shape.innerHTML =
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.25 8.25 21 12m0 0-3.75 3.75M21 12H3"/></svg>';
        if (n === 6)
          css(label, { "padding-right": "12px", "border-right": "1px solid" });
        if (n === 8) css(shape, { transform: "rotate(-45deg)" });
      }
      if (n === 3)
        css(shape, { "border-radius": "0", transform: "rotate(45deg)" });
      if (n === 4) css(shape, { width: "1.4em", height: "2px" });
      if (n === 5)
        css(shape, {
          background: "none",
          border: "2px solid",
          "border-radius": "0",
          width: "10px",
          height: "10px",
        });
      if (n === 7) css(el, { "flex-direction": "column", gap: "4px" });
      return;
    }
    if (role === "卡片" && parts.length) {
      // Don't reparent the header, body or actions inside a collection or nested sub-card.
      const isNestedSubCard = !!el.parentElement?.closest(
        "article,li,.card,.feature,.tile,[class*=-card]",
      );
      if (
        isNestedSubCard ||
        state?.deslop ||
        (el.parentElement.children.length > 1 &&
          (el.matches("article,li,.card,[class*=-card]") ||
            el.parentElement.matches(".grid,[class*=grid]")))
      ) {
        css(el, {
          "box-sizing": "border-box",
          "min-width": "0",
          "overflow-wrap": "anywhere",
          ...(isNestedSubCard ? { "line-height": "1.5" } : {}),
        });
        return;
      }
      const header = parts[0];
      const simple =
        !el.querySelector(
          "table,form,article,section,canvas,nav,.bars,.chart,[role=img]",
        ) && parts.length <= 8;
      css(el, {
        "box-sizing": "border-box",
        "min-width": "0",
        "overflow-wrap": "anywhere",
        padding: "20px",
        height: "auto",
      });
      if (simple && parts.length > 1) {
        const head = wrap(el, "div", "card-title", [header], {
          "font-weight": "600",
        });
        const body = wrap(
          el,
          "div",
          "card-content",
          parts.filter((x) => x !== header),
          { "min-width": "0" },
        );
        if (n !== 2) el.prepend(head);
        else el.append(head);
        css(el, {
          display: "flex",
          "flex-direction": "column",
          gap: "14px",
          "justify-content": "center",
          "align-items": "stretch",
        });
        if (n === 1 || n === 6) {
          css(head, {
            padding: "12px",
            background: n === 1 ? ink : paper,
            color: n === 1 ? white : ink,
            "border-radius": "8px",
          });
          rules.push(
            q +
              ' > [data-rui-part="card-title"] > :is(h1,h2,h3,h4){margin:0!important}',
          );
          if (header.nodeType === 1)
            css(head, {
              background: "transparent",
              color: "inherit",
              "border-bottom": "2px solid " + edge,
            });
        }
        if (n === 2)
          css(head, { "border-top": "1px solid", "padding-top": "10px" });
        if (n === 3 || n === 7) {
          css(el, {
            "flex-direction": n === 3 ? "row" : "row-reverse",
            "align-items": "center",
            "flex-wrap": "wrap",
          });
          css(head, {
            flex: "1 1 95px",
            "border-left": "4px solid " + accent,
            "padding-left": "12px",
          });
          css(body, { flex: "2 1 120px" });
        }
        if (n === 4) css(el, { "text-align": "center" });
        if (n === 5)
          css(head, { "border-bottom": "2px solid", "padding-bottom": "12px" });
      }
      if (!simple || [0, 4, 8].includes(n))
        mark(
          el,
          "card-accent",
          {
            display: "block",
            height: n === 4 ? "14px" : "5px",
            width: n === 4 ? "14px" : n === 8 ? "100%" : "38px",
            background: accent,
            "border-radius": "22px",
            margin: n === 4 ? "0 auto" : "0 0 8px",
          },
          n !== 8,
        );
      return;
    }
    if (
      role === "标题" &&
      el.closest("[data-rui-part=card-content],[data-rui-part=card-title]")
    ) {
      css(el, {
        margin: "5px 0",
        "overflow-wrap": "anywhere",
        "font-size": "clamp(21px,2.55vw,35px)",
      });
      return;
    }
    if (
      role === "标题" &&
      el.closest("[data-rui-part=hero-copy],.hero,section[data-rui]")
    ) {
      css(el, {
        "overflow-wrap": "anywhere",
        "text-align": "inherit",
        "line-height": "1.06",
      });
      return;
    }
    if (role === "标题") {
      css(el, {
        "overflow-wrap": "anywhere",
        "text-align": [
          "left",
          "center",
          "right",
          "left",
          "center",
          "left",
          "left",
        ][n],
      });
      if (n === 3)
        css(el, {
          "border-left": "0.12em solid " + accent,
          "padding-left": ".35em",
        });
      if (n === 5)
        css(el, { "border-bottom": "2px solid", "padding-bottom": ".3em" });
      if ([0, 1, 2, 4, 6].includes(n))
        mark(
          el,
          "title-accent",
          {
            display: n === 6 ? "inline-block" : "block",
            height: n === 6 ? ".55em" : ".09em",
            width: n === 6 ? ".55em" : "1.3em",
            background: accent,
            margin: [
              ".2em 0",
              ".22em auto",
              ".2em 0 .2em auto",
              "0",
              ".2em auto",
              "0",
              "0 .2em 0 0",
            ][n],
            "border-radius": n === 6 ? "50%" : "0",
          },
          n === 0 || n === 4 || n === 6,
        );
    }
    if (role === "表格") {
      wrap(el.parentElement, "div", "table-scroll", [el], {
        overflow: "auto",
        "max-width": "100%",
      });
      const denseTable = !!(state?.deslop || state?.density === "compact");
      css(el, {
        width: "100%",
        "border-collapse": denseTable ? "collapse" : n % 2 ? "separate" : "collapse",
        "border-spacing": denseTable ? "0" : n % 2 ? "0 8px" : "0",
        ...(denseTable ? { "font-variant-numeric": "tabular-nums" } : {}),
      });
      rules.push(
        denseTable
          ? q +
              " :is(th,td){padding:" +
              (state?.density === "airy" ? "11px 14px" : "8px 12px") +
              "!important;text-align:left!important;font-variant-numeric:tabular-nums!important}" +
              q +
              " th{background:" +
              paper +
              "!important;color:" +
              ink +
              "!important;font-weight:600!important;border-bottom:1px solid " +
              edge +
              "!important}" +
              q +
              " td{background:" +
              white +
              "!important;color:" +
              ink +
              "!important;border-bottom:1px solid " +
              edge +
              "!important}"
          : q +
              " :is(th,td){padding:" +
              (8 + 2 * n) +
              "px!important;text-align:" +
              ["left", "center", "left", "right", "left", "center"][n] +
              "!important}" +
              q +
              " th{background:" +
              ink +
              "!important;color:white!important}" +
              q +
              " td{background:white!important;color:" +
              ink +
              "!important}" +
              q +
              " " +
              (n % 2 ? "td:first-child" : "tr:nth-child(even) td") +
              "{background:" +
              paper +
              "!important}",
      );
    }
    if (role === "输入框") {
      const cleanField = !!(state?.deslop || state?.archetype);
      css(el, {
        "box-sizing": "border-box",
        "max-width": "100%",
        padding: cleanField
          ? state?.density === "compact"
            ? "7px 11px"
            : "9px 12px"
          : ["10px 12px","12px 16px","8px 10px","12px 12px","9px 14px","11px 12px"][n],
        border: cleanField || n % 2 ? "1px solid " + edge : "none",
        ...(cleanField ? {} : { "border-bottom": "2px solid " + accent }),
      });
      if (cleanField)
        rules.push(
          q +
            ":focus," +
            q +
            ":focus-visible{outline:2px solid " +
            accent +
            "!important;outline-offset:1px!important;border-color:" +
            accent +
            "!important}",
        );
    }
  }
  doc.head.append(sheet);
  const check =
    (values.some(Boolean) || stagePalette) &&
    guard(doc, undefined, !state?.vibe);
  // A lock before the first draw protects the original colors, including
  // gradients which cannot be represented by a five-color swatch.
  const originalPaint = new Map();
  if (
    (state?.paletteLocked ||
      state?.intent?.avoid.includes("colors") ||
      (state?.intent && state.intent.target !== "all")) &&
    !stagePalette &&
    values.some(Boolean)
  ) {
    const scoped=state.intent && state.intent.target!=="all" ? new Set(groups.flatMap((g,i)=>values[i]?g.nodes.flatMap(el=>[el,...el.querySelectorAll("*")]):[])) : null;
    for (const el of [doc.body, ...doc.body.querySelectorAll("*")]) {
      if(scoped&&!scoped.has(el))continue;
      if (el.namespaceURI !== doc.body.namespaceURI) continue;
      const st = doc.defaultView.getComputedStyle(el);
      originalPaint.set(
        el,
        Object.fromEntries(
          [
            "color",
            "background-color",
            "background-image",
            "border-color",
            "box-shadow",
          ].map((key) => [key, st.getPropertyValue(key)]),
        ),
      );
    }
  }
  groups.forEach((g, i) => {
    const v = values[i];
    for (const el of g.nodes) {
      degraded.delete(el);
      unchanged.delete(el);
    }
    if (!v) return;
    const start = reverse.length,
      offset = rules.length;
    function rollback() {
      while (reverse.length > start) reverse.pop()();
      if (rules.length !== offset) {
        rules.length = offset;
        sheet.textContent = rules.join("\n");
      }
      saved.clear();
    }
    saved.clear();
    const eligible = g.nodes.every((el) => simpleLayout(el, g.role));
    if (eligible) {
      for (const el of g.nodes) {
        apply(el, g.role, v);
        maintainWidth(el);
      }
      if (rules.length !== offset) sheet.textContent = rules.join("\n");
    }
    const reason = eligible ? check() : "complex";
    if (!reason) return;
    rollback();
    if (v.local && tailwind(v.source)) {
      for (const el of g.nodes) unchanged.add(el);
      return;
    }
    for (const el of g.nodes) {
      degraded.set(el, reason);
      maintainWidth(el);
      const pal = v.pal || ["#20364b", "#e7f1fa", "#2363ae", "#fff", "#accbea"];
      css(el, {
        "border-color": pal[2],
        "border-radius": ["4px", "10px", "16px"][(v.id || 0) % 3],
        ...(!el.children.length && !el.matches("img,svg")
          ? { "background-color": pal[1], color: pal[0] }
          : {}),
      });
    }
    if (check()) {
      rollback();
      for (const el of g.nodes) unchanged.add(el);
    }
  });
  if (originalPaint.size) {
    saved.clear();
    for (const [el, paint] of originalPaint) css(el, paint);
  }
  const modern = (state?.vibe || state?.deslop || state?.archetype) && stagePalette;
  if (modern) {
    saved.clear();
    paintTheme(
      doc,
      groups,
      state,
      css,
      (fn) => {
        saved.clear();
        const start = reverse.length,
          length = sheet.childNodes.length;
        fn();
        if (check()) {
          while (reverse.length > start) reverse.pop()();
          while (sheet.childNodes.length > length) sheet.lastChild.remove();
          saved.clear();
          return false;
        }
        saved.clear();
        return true;
      },
      sheet,
      rememberText,
    );
  }
  const darkStages = new Set();
  const theme = stagePalette
    ? { pal: stagePalette }
    : values.find((v) => v?.pal && ["mix", "visual"].includes(v.mode));
  if (theme && !modern && !originalPaint.size) {
    const [ink, paper, accent] = theme.pal;
    const view = doc.defaultView;
    for (const stage of [doc.body, ...doc.body.children]) {
      const st = view.getComputedStyle(stage);
      if (
        stage !== doc.body &&
        (stage.offsetHeight < view.innerHeight * 0.65 ||
          stage.offsetWidth < view.innerWidth * 0.8)
      )
        continue;
      const gradient = st.backgroundImage.includes("gradient(");
      if (
        !gradient &&
        (st.backgroundImage !== "none" ||
          st.backgroundColor === "rgba(0, 0, 0, 0)")
      )
        continue;
      const dark = (gradient && !state?.deslop) || st.color === "rgb(255, 255, 255)";
      if (dark && !state?.deslop) darkStages.add(stage);
      css(stage, {
        background:
          dark && !state?.deslop
            ? "linear-gradient(125deg," + ink + "," + accent + ")"
            : paper,
      });
    }
  }
  if (
    doc.body.scrollHeight > doc.documentElement.clientHeight &&
    doc.body.querySelector("form") &&
    doc.defaultView.getComputedStyle(doc.body).overflowY === "hidden"
  )
    css(doc.body, { "overflow-y": "auto" });
  if (state && (state.font != null || state.radius != null || state.density)) {
    const font = fonts[state.font],
      radius = state.radius,
      space = { compact: 8, balanced: 16, airy: 24 }[state.density];
    const vars = {};
    if (font) vars["--rui-font"] = font;
    if (radius != null) vars["--rui-radius"] = radius + "px";
    if (space) {
      vars["--rui-density"] = state.density;
      vars["--rui-space"] = space + "px";
    }
    css(doc.documentElement, vars);
    // Do not overwrite user-locked subtrees or flush Swiss hairline grids when tuning.
    const lockedNodes = new Set();
    for (const i of state.locks || [])
      for (const n of groups[i]?.nodes || []) {
        lockedNodes.add(n);
        for (const sub of n.querySelectorAll("*")) lockedNodes.add(sub);
      }
    function tune(root) {
      for (const el of root.querySelectorAll("*")) {
        if (lockedNodes.has(el)) continue;
        if (el.shadowRoot) tune(el.shadowRoot);
        if (
          el.namespaceURI !== doc.body.namespaceURI ||
          el.matches("style,slot")
        )
          continue;
        const rules = {};
        if (font) rules["font-family"] = "var(--rui-font)";
        if (
          radius != null &&
          el.matches(
            "article,section,aside,nav,header,button,a,input,textarea,select,img,.card,.panel,[data-roll-source],[data-rui],.rui-shell,[style*='radius']",
          )
        )
          rules["border-radius"] = "var(--rui-radius)";
        if (space) {
          if (
            el.matches("main,form,section,article,nav,div,ul,header,footer") &&
            el.dataset.ruiLayout !== "hairline"
          )
            rules.gap = "var(--rui-space)";
          if (el.matches("article,.card,button,td,th"))
            rules["padding-block"] = "calc(var(--rui-space) * .65)";
        }
        if (Object.keys(rules).length) css(el, rules);
      }
    }
    if (font) css(doc.body, { "font-family": "var(--rui-font)" });
    tune(doc.body);
  }
  if (state?.intent) {
    saved.clear();
    const at = reverse.length,
      problem = guard(doc);
    applyDetails(groups, state, css);
    if (problem()) {
      while (reverse.length > at) reverse.pop()();
      for (const g of groups)
        for (const n of g.nodes) degraded.set(n, "intent-geometry");
    }
  }
  if (targets) reverse.push(applyEdits(doc, targets, state.edits));
  freeze.remove();
  if (modern || originalPaint.size) return;
  // Only correct opaque foregrounds over known solid card backgrounds.
  function luminance(value) {
    const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
    if (!rgb) return null;
    return rgb.slice(1).reduce((total, channel, i) => {
      const c = Number(channel) / 255;
      return (
        total +
        [0.2126, 0.7152, 0.0722][i] *
          (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      );
    }, 0.05);
  }
  const fixes = [];
  for (const stage of darkStages) {
    for (const el of stage.querySelectorAll(
      "h1,h2,h3,h4,p,strong,span,div,a",
    )) {
      if (
        !el.querySelector(":scope > svg") &&
        ![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
      )
        continue;
      let p = el;
      while (p && p !== stage) {
        const st = doc.defaultView.getComputedStyle(p);
        const alpha = st.backgroundColor.match(/^rgba\(.*?,\s*([\d.]+)\)$/);
        if (st.backgroundImage !== "none" || !alpha || Number(alpha[1]) > 0.35)
          break;
        p = p.parentElement;
      }
      if (p === stage) fixes.push([el, "#fff"]);
    }
  }
  for (const el of doc.querySelectorAll(
    '[data-rui-part^="card-"] :is(h1,h2,h3,h4,p,strong),[data-rui-part="split-panel"] :is(h1,h2,h3,h4,p,strong,label,button,a,span,.feature,[data-rui-part])',
  )) {
    const fg = luminance(doc.defaultView.getComputedStyle(el).color);
    if (!fg) continue;
    for (let parent = el; parent; parent = parent.parentElement) {
      const st = doc.defaultView.getComputedStyle(parent);
      if (st.backgroundImage !== "none") break;
      if (st.backgroundColor === "rgba(0, 0, 0, 0)") continue;
      const bg = luminance(st.backgroundColor);
      if (bg && Math.max(fg / bg, bg / fg) < 4.5)
        fixes.push([el, bg > 0.23 ? "#000" : "#fff"]);
      break;
    }
  }
  for (const [el, color] of fixes) css(el, { color });
}
