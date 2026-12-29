import { vibeOf } from "./engine.js";

export const fonts = [
  'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
  'Georgia, "Iowan Old Style", "Noto Serif CJK SC", serif',
  '"Helvetica Neue", Helvetica, Arial, "Microsoft YaHei", sans-serif',
  '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
  'ui-rounded, "Nunito Sans", "Trebuchet MS", system-ui, sans-serif',
  '"Bodoni MT", Didot, "Times New Roman", "Songti SC", serif',
];
const channels = (hex) =>
  (hex.length === 4
    ? [...hex.slice(1)].map((x) => x + x)
    : hex.slice(1).match(/../g)
  ).map((x) => parseInt(x, 16));
const hex = (rgb) =>
  "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
function light(color) {
  return channels(color).reduce((sum, n, i) => {
    const c = n / 255;
    return (
      sum +
      [0.2126, 0.7152, 0.0722][i] *
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    );
  }, 0.05);
}
export function contrast(a, b) {
  const ratio = light(a) / light(b);
  return Math.max(ratio, 1 / ratio);
}
function mix(a, b, amount) {
  const to = channels(b);
  return hex(channels(a).map((n, i) => n + (to[i] - n) * amount));
}
export function brandPalette(color, vibe) {
  const tint = (base, amount) => mix(base, color, amount);
  if (vibe === "dark")
    return [
      tint("#ffffff", 0.07),
      tint("#09090b", 0.04),
      color,
      tint("#18181b", 0.07),
      tint("#27272a", 0.18),
    ];
  const ink = tint("#0e1014", vibe === "brutal" ? 0.02 : 0.15);
  return [
    ink,
    tint(
      vibe === "editorial" ? "#fff7e5" : "#ffffff",
      vibe === "brutal" ? 0.24 : 0.09,
    ),
    color,
    "#ffffff",
    vibe === "brutal" ? ink : tint("#dedee3", 0.24),
  ];
}
function tokens(pal, vibe) {
  const [ink, paper, accent, face, edge] = pal;
  const family = vibe === "all" ? vibeOf(pal) : vibe;
  const [body, heading, radius, shadow, line] = {
    dark: [0, 0, 14, "0 8px 20px #0003", 1],
    brutal: [2, 2, 4, "4px 4px 0 " + ink, 2],
    editorial: [0, 1, 3, "0 2px 0 " + edge, 1],
    minimal: [2, 2, 0, "none", 1],
    glass: [0, 4, 20, "0 10px 26px " + ink + "18", 1],
    nature: [4, 1, 16, "0 4px 14px " + ink + "14", 1],
    retro: [3, 5, 6, "3px 3px 0 " + edge, 2],
  }[family];
  // Use brand colors unchanged for fills. Choose a separate readable foreground.
  const onAccent = [ink, face, "#fff", "#000"].find(
    (c) => contrast(c, accent) >= 4.5,
  );
  const link = [accent, mix(accent, ink, 0.45), ink].find(
    (c) => contrast(c, paper) >= 4.5 && contrast(c, face) >= 4.5,
  );
  return {
    ink,
    paper,
    accent,
    face,
    edge,
    body: fonts[body],
    heading: fonts[heading],
    radius,
    shadow,
    line,
    onAccent,
    link,
    family,
  };
}
const controls =
  "button,[role=button],.btn,.button,input:is([type=submit],[type=button],[type=reset])";
const fields = "input,textarea,select,option";
const cards =
  "article,.card,.panel,.box,.tile,.stat,.feature,.widget,.glass-card,[data-rui-part=split-panel]";
const badge = ".tag,.badge,.chip,.pill";
const headings = "h1,h2,h3,h4,h5,h6,[role=heading]";
const transparent = "rgba(0, 0, 0, 0)";

// Theme the complete stage, including unrolled text and form descendants.
// Keep paint independent of structural variation and transactionally check
// typography/borders, which can affect line breaks and the position of fields.
export function paintTheme(doc, groups, state, css, attempt, sheet) {
  const { stage, vibe, locks, values, pins } = state;
  const current = tokens(stage, vibe),
    pinned = new Map(),
    roles = new Map();
  const view = doc.defaultView;
  const untouched = new Set();
  groups.forEach((g, i) => {
    for (const el of g.nodes) {
      roles.set(el, g.role);
      if (!values[i]) untouched.add(el);
      if (locks.includes(i)) {
        const pin = pins?.[i];
        pinned.set(el, pin ? tokens(pin.pal, pin.vibe) : null);
      }
    }
  });
  const root = doc.documentElement;
  css(root, {
    background: current.paper,
    color: current.ink,
    "color-scheme": current.family === "dark" ? "dark" : "light",
  });
  const elements = [doc.body, ...doc.body.querySelectorAll("*")].filter(
    (el) =>
      el.namespaceURI === doc.body.namespaceURI &&
      !el.matches("style,script,br,slot"),
  );
  const backgrounds = new Map();
  for (const el of elements) {
    const st = view.getComputedStyle(el);
    if (st.backgroundColor !== transparent || st.backgroundImage !== "none")
      backgrounds.set(el, st.backgroundImage.includes("gradient("));
  }
  const colors = new Map(),
    shapes = new Map(),
    type = new Map();
  const context = new Map();
  for (const el of elements) {
    const parent = context.get(el.parentElement);
    const t = pinned.has(el) ? pinned.get(el) : parent ? parent.theme : current;
    context.set(el, { theme: t });
    if (!t) continue;
    const host = el.closest("[data-roll-source]");
    if (host && !host.shadowRoot?.querySelector("style[data-roll-utilities]"))
      continue;
    if (host === el) {
      context.set(el, { theme: t, fg: parent?.fg || t.ink });
      continue;
    }
    const {
      ink,
      paper,
      accent,
      face,
      edge,
      body,
      heading,
      radius,
      shadow,
      line,
      onAccent,
      link,
      family,
    } = t;
    const role = roles.get(el),
      part = el.dataset.ruiPart;
    const button = role === "按钮" || el.matches(controls),
      field = !button && el.matches(fields);
    const tag = role === "标签" || el.matches(badge);
    const card = role === "卡片" || el.matches(cards);
    const nav = role === "工具栏" || el.matches("nav");
    const title = el.matches(headings);
    const bg = backgrounds.has(el);
    const full =
      el === doc.body ||
      (!card &&
        !nav &&
        el.parentElement === doc.body &&
        el.offsetWidth >= view.innerWidth * 0.8 &&
        (el.matches("main,#root,#app") ||
          el.offsetHeight >= view.innerHeight * 0.65));
    const styles = { "border-color": edge };
    let fg = parent?.fg || ink;
    if (full) {
      fg = ink;
      styles.background = backgrounds.get(el)
        ? `linear-gradient(125deg,${paper},${face}) ${paper}`
        : paper;
    } else if (button || tag) {
      styles.background = accent;
      fg = onAccent;
    } else if (
      field ||
      card ||
      nav ||
      el.matches("table,td,th,tr,thead,tbody")
    ) {
      styles.background = el.matches("th") ? paper : face;
      fg = ink;
    } else if (
      el.matches(".bars i") ||
      part === "card-accent" ||
      part === "title-accent"
    ) {
      styles.background = el.matches(".bars i:not(:nth-child(3n))")
        ? mix(accent, face, 0.42)
        : accent;
    } else if (el.matches(".picture,.picture *") || part === "symbol") {
      context.set(el, { theme: t, fg });
      continue;
    } else if (
      bg &&
      (el.textContent.trim() ||
        el.matches("main,section,aside,header,footer,form,div"))
    ) {
      styles.background = face;
      fg = ink;
    }
    if (
      (el.matches("a,nav strong,h2") || role === "链接") &&
      !button &&
      fg === ink
    )
      fg = link;
    context.set(el, { theme: t, fg });
    styles.color = fg;
    if (el.matches("input,textarea")) styles["caret-color"] = fg;
    if (el.textContent.trim() || button || field) {
      styles["text-shadow"] = "none";
      styles["-webkit-text-fill-color"] = "currentColor";
      if (view.getComputedStyle(el).opacity !== "0") styles.opacity = "1";
    }
    if (button || tag || card || field || nav || el.matches("table")) {
      styles["box-shadow"] =
        (field && family !== "brutal") || (tag && family !== "brutal")
          ? "none"
          : shadow;
      styles["border-radius"] =
        (card || nav ? radius : Math.min(radius, 10)) + "px";
      styles["border-color"] = edge;
      if (!el.matches("option"))
        shapes.set(el, {
          "box-sizing": "border-box",
          border: line + "px solid " + edge,
        });
    }
    if (el.matches("th,td"))
      shapes.set(el, { "border-bottom": "1px solid " + edge });
    if (el === doc.body || button || field || title || role === "正文")
      type.set(el, { "font-family": title ? heading : body });
    if (host === el.parentElement) {
      const shell = host.shadowRoot.lastElementChild;
      colors.set(shell, styles);
      colors.set(el, {
        color: fg,
        background: "transparent",
        "box-shadow": "none",
      });
      if (shapes.has(el)) {
        shapes.set(shell, shapes.get(el));
        shapes.delete(el);
      }
      if (type.has(el)) {
        type.set(shell, type.get(el));
        type.delete(el);
      }
    } else colors.set(el, styles);
  }
  // Unselected native buttons keep their original inline attributes.
  const paths = new Map();
  function selector(el) {
    if (el === doc.body) return "body";
    if (!paths.has(el))
      paths.set(
        el,
        selector(el.parentElement) +
          " > :nth-child(" +
          ([...el.parentElement.children].indexOf(el) + 1) +
          ")",
      );
    return paths.get(el);
  }
  function paint(map) {
    let rules = "";
    for (const [el, style] of map) {
      if (untouched.has(el) && !el.hasAttribute("style")) {
        rules +=
          ":root " +
          selector(el) +
          "{" +
          Object.entries(style)
            .map(([k, v]) => k + ":" + v + "!important")
            .join(";") +
          "}";
      } else css(el, style);
    }
    if (rules) sheet.append(rules);
  }
  paint(colors);
  sheet.append(
    "input::placeholder,textarea::placeholder{color:currentColor!important;opacity:.86!important}",
  );
  // A tight field should not cause unrelated cards and headings to lose
  // their styling. Bound retries to a few semantic sets on large pages.
  for (const map of [type, shapes]) {
    if (attempt(() => paint(map))) continue;
    for (const selector of [headings, cards, controls, fields]) {
      const subset = [...map].filter(([el]) => el.matches(selector));
      if (subset.length) attempt(() => paint(subset));
    }
  }
}
