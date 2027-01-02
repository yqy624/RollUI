import { english, t } from "./i18n.js";
import { degraded, layoutRole } from "./templates.js";
import { sourceName, provider } from "./library.js";

const hex = (s) =>
  s.replace(
    /rgb\((\d+), (\d+), (\d+)\)/g,
    (_, r, g, b) =>
      "#" +
      [r, g, b].map((n) => Number(n).toString(16).padStart(2, "0")).join(""),
  );
function spec(el, props) {
  const style = el.ownerDocument.defaultView.getComputedStyle(el);
  return props
    .map((k) => [k, style.getPropertyValue(k)])
    .filter(
      ([, value]) =>
        value &&
        /^[\d\w.,%#()\s-]+$/.test(value) &&
        !/(url|attr|image|var)\(/i.test(value),
    )
    .map(([k, v]) => k + ": " + hex(v))
    .join("; ");
}
const layoutProps = [
  "display",
  "grid-template-columns",
  "gap",
  "align-items",
  "justify-content",
  "flex-direction",
  "text-align",
];
const appearance = [
  "color",
  "background-color",
  "border-top",
  "border-radius",
  "box-shadow",
  "padding",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
];
function layout(el, g, v) {
  const en = english(),
    id = v.id;
  if (g.role === "工具栏") {
    const shell = el.closest('[data-rui-part="shell"]');
    if (shell) {
      const side = en
        ? ["left sidebar", "right sidebar", "bottom navigation"]
        : ["左侧栏", "右侧栏", "底部导航"];
      return (
        (en ? "Desktop ≥860px " : "桌面端 ≥860px ") +
        side[id] +
        " · " +
        spec(shell, layoutProps)
      );
    }
    return (
      (en ? "Inline navigation " : "行内导航 ") +
      spec(el.firstElementChild || el, layoutProps)
    );
  }
  const grid = g.role === "卡片布局";
  const note = grid
    ? (en
        ? [
            "equal columns",
            "leading tile spans two rows",
            "trailing tile spans two rows",
            "compact two-column grid",
            "full-width last tile",
            "single column",
            "offset first tile",
            "offset last tile",
          ]
        : [
            "均分列",
            "首卡跨两行",
            "尾卡跨两行",
            "紧凑双列",
            "尾卡通栏",
            "单列",
            "首卡下移",
            "尾卡下移",
          ])[id]
    : "";
  const children = [...el.children]
    .slice(0, 6)
    .map((x, i) => ({ i: i + 1, r: x.getBoundingClientRect() }))
    .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
  return [
    note,
    spec(el, layoutProps),
    (en ? "Visual order " : "视觉顺序 ") + children.map((x) => x.i).join(" → "),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function recipe(api) {
  const s = api.state(),
    gs = api.groups(),
    en = english(),
    palettes = new Set(s.stage ? [s.stage.join(" / ")] : []),
    layouts = [],
    details = [];
  const doc = api.doc(),
    width = doc.documentElement.clientWidth;
  const locked = new Set(s.locks.flatMap((i) => gs[i].nodes));
  const effective = (el) => {
    for (let n = el; n; n = n.parentElement) if (locked.has(n)) return true;
    return false;
  };
  gs.forEach((g, i) => {
    const v = s.values[i],
      el = g.nodes[0],
      lock = g.nodes.some(effective);
    if (!v && !lock) return;
    const tag =
      (lock ? (en ? "[LOCKED] " : "[锁定] ") : "") +
      t(g.role) +
      " #" +
      (i + 1) +
      " ×" +
      g.nodes.length;
    const shape = degraded.has(el) ? null : v?.mode === "visual" ? v.prior : v;
    for (const item of [v, v?.prior])
      if (item?.pal && (!s.stage || lock))
        palettes.add(
          item.pal
            .map((hex) =>
              hex.length === 4
                ? "#" + [...hex.slice(1)].map((x) => x + x).join("")
                : hex,
            )
            .join(" / "),
        );
    if (layoutRole(g.role))
      layouts.push(
        tag + " · " + (shape ? layout(el, g, shape) : spec(el, layoutProps)),
      );
    const src = shape?.source;
    const shadow = el.parentElement?.shadowRoot;
    const target =
      shadow?.querySelector("button,a,input") || shadow?.lastElementChild || el;
    const name =
      src != null && shape?.mode !== "visual"
        ? provider(src) + "/" + sourceName(src)
        : "";
    details.push(
      [
        tag,
        shape?.id != null ? "v" + (shape.id + 1) : "",
        name,
        spec(target, appearance),
      ]
        .filter(Boolean)
        .join(" · "),
    );
  });
  return [
    en
      ? "Recreate this RollUI design in the existing React, Next.js or Vue project. Preserve data, routes, event handlers, semantics and keyboard access."
      : "在现有 React、Next.js 或 Vue 项目中复刻以下 RollUI 设计。保留数据、路由、事件、语义与键盘操作。",
    en
      ? "Use scoped CSS and reusable tokens. Match locked groups first. Resolve groups by role and order. Keep unrelated components unchanged."
      : "使用组件作用域 CSS 和可复用变量。按角色和顺序匹配组件，优先保留锁定项，其他未列出的组件保持原样。",
    en
      ? "1. Design tokens · ink / surface / accent / white / edge"
      : "1. 设计变量 · 文字 / 底色 / 强调色 / 白色 / 边线",
    designTokens(api)[0],
    ...([...palettes].length
      ? [...palettes]
      : [spec(doc.body, ["color", "background-color"])]),
    (en ? "2. Layout · measured at " : "2. 布局 · 测量宽度 ") + width + "px",
    ...(layouts.length
      ? layouts
      : [en ? "Keep existing layout." : "保持现有布局。"]),
    en ? "3. Component CSS · computed values" : "3. 组件 CSS · 实际计算值",
    ...(details.length
      ? details
      : [en ? "Keep original component styles." : "保持原组件样式。"]),
    en
      ? "4. Check narrow screens at 390px and desktop at 1440px. Convert measured grid widths to proportional tracks, collapse columns on mobile, verify focus, contrast and overflow."
      : "4. 在 390px 和 1440px 下检查。网格实测宽度转成比例，手机端收为单列，核对焦点、对比度与溢出。",
  ].join("\n");
}

// Pick a representative visible surface and read the styles actually mounted,
// including presentation shells inside an open shadow root.
export function designTokens(api) {
  const d = api.doc(),
    view = d.defaultView;
  const style = (el) => view.getComputedStyle(el);
  function find(selector) {
    const node = [...d.querySelectorAll(selector)].find(
      (el) => el.offsetWidth && el.offsetHeight,
    );
    return node?.parentElement.shadowRoot?.lastElementChild || node;
  }
  const surface =
    find("article,.card,.panel,.glass-card,table") ||
    find("input,button") ||
    d.body;
  const action = find("button,.btn,[role=button]") || find("a,h1") || d.body;
  const bg = (node, fallback) => {
    for (let el = node; el; el = el.parentElement || el.getRootNode().host) {
      const color = hex(style(el).backgroundColor);
      if (color.startsWith("#")) return color;
    }
    return fallback;
  };
  const ink = hex(style(d.body).color);
  const paper = bg(d.body, "#ffffff");
  const palette = api.state().stage || [
    ink,
    paper,
    bg(action, hex(style(action).color)),
    bg(surface, paper),
    hex(style(surface).borderTopColor),
  ];
  const colors = Object.fromEntries(
    ["ink", "paper", "accent", "white", "edge"].map((k, i) => [k, palette[i]]),
  );
  const css = {
    ...colors,
    density: api.state().density || "auto",
    space: style(d.documentElement).getPropertyValue("--rui-space") || "normal",
    radius:
      api.state().radius != null
        ? api.state().radius + "px"
        : style(surface).borderRadius,
    shadow: hex(style(surface).boxShadow),
    font: style(d.body).fontFamily,
    "font-heading": style(find("h1,h2") || d.body).fontFamily,
  };
  const declarations = Object.entries(css)
    .filter(([, v]) => !/[;{}<>\\]/.test(v))
    .map(([key, value]) => "  --rui-" + key + ": " + value + ";")
    .join("\n");
  const config = Object.entries(colors)
    .map(([key, value]) => "        " + key + ": " + JSON.stringify(value))
    .join(",\n");
  return [
    ":root {\n" + declarations + "\n}",
    "/* tailwind.config.js */\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n" +
      config +
      "\n      }\n    }\n  }\n};",
  ];
}

// Generated from the same immutable decision as the machine-readable files.
export function handoffNotes(design, changes, constraints) {
  const en = english(),
    id = design.selectionId;
  return [
    "# RollUI · " + id,
    "",
    en ? "## Implementation" : "## 实施顺序",
    en
      ? "1. Verify the source digest and resolve pending instances before editing. Check other consumers of shared components."
      : "1. 核对源文件摘要，先确认标记的实例及共享组件的影响范围。",
    en
      ? "2. Apply tokens.css in component scope. Follow changes.json using fluid tracks instead of hardcoded widths. Preserve the selected appearance of locked subtrees."
      : "2. 在组件作用域应用 tokens.css，按 changes.json 还原设计。网格实测值转为响应式比例。保留锁定子树的选稿外观。",
    en
      ? "3. Preserve routes, events, data bindings, forms, ARIA and keyboard behavior. Do not replace the application with a static export."
      : "3. 保留路由、事件、绑定、表单、ARIA 和键盘操作。勿用静态导出覆盖原工程。",
    "",
    (en ? "Locked" : "锁定") + " · " + (constraints.locked.join(", ") || "—"),
    (en ? "Confirm first" : "待确认") +
      " · " +
      (constraints.pending.join(", ") || "—"),
    "",
    en ? "## Selected changes" : "## 定稿变更",
    ...design.groups.map(
      (g) =>
        "- " +
        g.id +
        " · " +
        t(g.role) +
        " · " +
        g.instances.map((n) => n.id).join(", "),
    ),
    "",
    ...design.checks.map(
      (c) =>
        "- " +
        c.width +
        " × " +
        design.height +
        " · " +
        changes.filter((x) => x.width === c.width).length +
        (en ? " changed · overflow " : " 项变化 · 溢出 ") +
        c.overflow +
        "px · " +
        (en ? "fallbacks " : "回退 ") +
        (Object.keys(c.fallback).join(", ") || "—"),
    ),
    "",
    en ? "## Acceptance" : "## 验收清单",
    en
      ? "- [ ] Compare the three viewport widths, spacing, typography, contrast and overflow. Review fallback reasons in design.json."
      : "- [ ] 在三个宽度复核布局、间距、字体、对比度和溢出，检查 design.json 中的回退原因。",
    en
      ? "- [ ] Test navigation, forms, keyboard and data updates in the live project. Return review.json with this selectionId, measurements, tests and issues."
      : "- [ ] 在运行中的工程验证导航、表单、键盘和动态数据。返回含本次 selectionId、实测值、测试与未解决项的 review.json。",
    "",
  ].join("\n");
}
