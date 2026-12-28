import { english, t } from "./i18n.js";
import { degraded, layoutRole } from "./templates.js";
import { sourceName } from "./library.js";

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
    palettes = new Set(),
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
      if (item?.pal)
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
        ? "Galaxy/" + sourceName(src)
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
