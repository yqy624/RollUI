import { vibeOf } from "./engine.js";
import { SLOP_EMOJI_RE } from "./slop-audit.js";
import { cleanCopyOffline } from "./copy-deslop.js";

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
export function tokens(pal, vibe, state) {
  const [ink, paper, accent, face, edge] = pal;
  const family = !vibe || vibe === "all" ? vibeOf(pal) : vibe;
  let [body, heading, radius, shadow, line] = {
    dark: [0, 0, 14, "0 8px 20px #0003", 1],
    brutal: [2, 2, 4, "4px 4px 0 " + ink, 2],
    editorial: [0, 1, 3, "0 2px 0 " + edge, 1],
    minimal: [2, 2, 0, "none", 1],
    glass: [0, 4, 20, "0 10px 26px " + ink + "18", 1],
    nature: [4, 1, 16, "0 4px 14px " + ink + "14", 1],
    retro: [3, 5, 6, "3px 3px 0 " + edge, 2],
  }[family];
  if (state?.deslop || state?.archetype) {
    const presets = {
      precision: [0, 0, 6, "none", 1],
      editorial: [0, 1, 4, "none", 1],
      swiss: [2, 2, 0, "none", 1],
      calm: [0, 0, 8, "0 1px 3px rgba(15,23,42,0.08)", 1],
    };
    if (presets[state.archetype]) {
      [body, heading, radius, shadow, line] = presets[state.archetype];
    } else {
      radius = Math.min(radius, 8);
      if (family !== "brutal") shadow = "none";
    }
  }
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
export function paintTheme(doc, groups, state, css, attempt, sheet, rememberText) {
  const { stage, vibe, locks, values, pins } = state;
  const deslop = !!(state.deslop || state.archetype);
  const unbox = deslop && state.unboxCards !== false;
  const stripEmoji = deslop && state.stripEmoji !== false;
  const current = tokens(stage, vibe, state),
    pinned = new Map(),
    roles = new Map(),
    lockedTree = new Set();
  const view = doc.defaultView;
  const untouched = new Set();
  groups.forEach((g, i) => {
    for (const el of g.nodes) {
      roles.set(el, g.role);
      if (!values[i]) untouched.add(el);
      if (locks.includes(i)) {
        const pin = pins?.[i];
        pinned.set(el, pin ? tokens(pin.pal, pin.vibe) : null);
        lockedTree.add(el);
        for (const sub of el.querySelectorAll("*")) lockedTree.add(sub);
      }
    }
  });
  // A transparent or unstyled locked group still inherits text from the
  // document. Capture it before painting the surrounding theme.
  if (state.intent) {
    for (const [el, pin] of pinned) {
      if (pin) continue;
      const original = view.getComputedStyle(el);
      css(el, {
        "font-family": original.fontFamily,
        color: original.color,
        "font-size": original.fontSize,
      });
    }
  }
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
  const backgrounds = new Map(),
    gradientText = new Set(),
    blurred = new Set(),
    cardSurfaces = new Set();
  for (const el of elements) {
    const st = view.getComputedStyle(el);
    const hasGrad = st.backgroundImage.includes("gradient(");
    if (st.backgroundColor !== transparent || st.backgroundImage !== "none")
      backgrounds.set(el, hasGrad);
    if (
      hasGrad &&
      (st.webkitBackgroundClip === "text" ||
        st.backgroundClip === "text" ||
        el.matches("h1,h2,h3,h4,h5,h6,span,strong,em"))
    )
      gradientText.add(el);
    if (
      (st.backdropFilter && st.backdropFilter !== "none") ||
      (st.webkitBackdropFilter && st.webkitBackdropFilter !== "none")
    )
      blurred.add(el);
    if (
      unbox &&
      el !== doc.body &&
      !el.matches(
        "button,a,input,select,textarea,label,span,small,nav,header,footer,table,tr,td,th,thead,tbody,.badge,.tag,.chip,.pill,p,h1,h2,h3,h4,h5,h6",
      ) &&
      el.offsetWidth >= 90 &&
      el.offsetHeight >= 44 &&
      ((parseFloat(st.borderRadius) || 0) >= 8 || roles.get(el) === "卡片" || el.matches(cards)) &&
      (st.backgroundColor !== transparent ||
        hasGrad ||
        (parseFloat(st.borderTopWidth) || 0) >= 1 ||
        st.boxShadow !== "none")
    )
      cardSurfaces.add(el);
  }
  if (stripEmoji && rememberText) {
    const chrome =
      "h1,h2,h3,h4,h5,h6,[role=heading],button,[role=button],.btn,.button,nav a,nav strong,nav span,strong,b,em,summary,figcaption,dt,.badge,.tag,.chip,.pill,[class*=icon],[class*=badge],[class*=pill],[class*=tag],th,label";
    for (const el of elements) {
      if (lockedTree.has(el)) continue;
      const soloIcon =
        el.childElementCount === 0 &&
        el.textContent.trim().length <= 6 &&
        el.parentElement?.matches("article,.card,.feature,.tile,.box,div,section");
      if (!el.matches(chrome) && !el.closest(chrome) && !soloIcon) continue;
      let strippedAny = false;
      for (const n of [...el.childNodes]) {
        if (n.nodeType !== 3) continue;
        SLOP_EMOJI_RE.lastIndex = 0;
        if (!SLOP_EMOJI_RE.test(n.data)) continue;
        SLOP_EMOJI_RE.lastIndex = 0;
        strippedAny = true;
        let nextText = n.data.replace(SLOP_EMOJI_RE, "").replace(/[ \t]{2,}/g, " ");
        if (!n.previousSibling) nextText = nextText.replace(/^\s+/, "");
        if (!n.nextSibling) nextText = nextText.replace(/\s+$/, "");
        rememberText(n, false);
        n.data = nextText;
      }
      if (strippedAny) {
        const iconContainer =
          el.closest("[class*=icon]") || (soloIcon ? el : null);
        if (
          iconContainer &&
          !iconContainer.textContent.trim() &&
          !iconContainer.querySelector("img,input,svg:not([data-rui-part] svg)")
        ) {
          css(iconContainer, { display: "none" });
          if (iconContainer.parentElement?.hasAttribute("data-roll-source")) {
            css(iconContainer.parentElement, { display: "none" });
          }
        }
      }
      if (el.parentElement?.shadowRoot) {
        const walker = doc.createTreeWalker(el.parentElement.shadowRoot, 4);
        while (walker.nextNode()) {
          const sn = walker.currentNode;
          SLOP_EMOJI_RE.lastIndex = 0;
          if (SLOP_EMOJI_RE.test(sn.data)) {
            SLOP_EMOJI_RE.lastIndex = 0;
            rememberText(sn, false);
            sn.data = sn.data.replace(SLOP_EMOJI_RE, "").replace(/[ \t]{2,}/g, " ").trim();
          }
        }
      }
    }
  }
  if (deslop && state.washCopy && rememberText) {
    const copySel =
      'h1,h2,h3,h4,[role=heading],button,[role=button],.btn,.button,.cta,.pill,.badge,.tag,.hero p,section > p,article p,[data-rui-part="label"]';
    for (const el of elements) {
      if (lockedTree.has(el) || (!el.matches(copySel) && !el.closest(copySel))) continue;
      for (const n of [...el.childNodes]) {
        if (n.nodeType !== 3) continue;
        const trimmed = n.data.trim();
        if (trimmed.length < 2 || trimmed.length > 220) continue;
        const cleaned = cleanCopyOffline(trimmed);
        if (cleaned && cleaned !== trimmed) {
          const lead = n.data.match(/^\s*/)?.[0] || "";
          const tail = n.data.match(/\s*$/)?.[0] || "";
          rememberText(n, false);
          n.data = lead + cleaned + tail;
        }
      }
      if (el.shadowRoot) {
        const walker = doc.createTreeWalker(el.shadowRoot, 4);
        while (walker.nextNode()) {
          const sn = walker.currentNode;
          if (sn.parentElement?.matches?.("style,script")) continue;
          const trimmed = sn.data.trim();
          if (trimmed.length < 2 || trimmed.length > 220) continue;
          const cleaned = cleanCopyOffline(trimmed);
          if (cleaned && cleaned !== trimmed) {
            const lead = sn.data.match(/^\s*/)?.[0] || "";
            const tail = sn.data.match(/\s*$/)?.[0] || "";
            rememberText(sn, false);
            sn.data = lead + cleaned + tail;
          }
        }
      }
    }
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
    const isUnlocked = !lockedTree.has(el);
    let nestedCard = false;
    if (unbox && isUnlocked && (card || cardSurfaces.has(el))) {
      for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) {
        if (cardSurfaces.has(p)) {
          nestedCard = true;
          break;
        }
      }
    }
    if (deslop && isUnlocked && blurred.has(el)) {
      styles["backdrop-filter"] = "none";
      styles["-webkit-backdrop-filter"] = "none";
    }
    let fg = parent?.fg || ink;
    if (full) {
      fg = ink;
      styles.background =
        backgrounds.get(el) && !deslop
          ? `linear-gradient(125deg,${paper},${face}) ${paper}`
          : paper;
      if (deslop) styles["background-image"] = "none";
    } else if (deslop && isUnlocked && gradientText.has(el) && !button && !tag && !card) {
      styles.background = "transparent";
      styles["background-image"] = "none";
      styles["-webkit-background-clip"] = "border-box";
      styles["background-clip"] = "border-box";
      fg = title ? ink : parent?.fg || ink;
    } else if (button || tag) {
      styles.background =
        deslop && tag
          ? mix(accent, paper, 0.86)
          : accent;
      fg =
        deslop && tag
          ? contrast(accent, mix(accent, paper, 0.86)) >= 4.5
            ? accent
            : ink
          : onAccent;
    } else if (nestedCard) {
      styles.background = "transparent";
      styles["background-image"] = "none";
      fg = ink;
    } else if (
      field ||
      card ||
      nav ||
      el.matches("table,td,th,tr,thead,tbody")
    ) {
      styles.background =
        state.archetype === "swiss" && card && !el.querySelector("input,form")
          ? paper
          : el.matches("th")
            ? paper
            : face;
      if (deslop) styles["background-image"] = "none";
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
      styles.background =
        deslop && el.matches("header,section,main") && !cardSurfaces.has(el)
          ? paper
          : face;
      if (deslop) styles["background-image"] = "none";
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
    if (nestedCard) {
      styles["box-shadow"] = "none";
      styles["border-radius"] = "0px";
      shapes.set(el, {
        "box-sizing": "border-box",
        border: "0",
        "border-top": "1px solid " + edge,
        "padding-top": "10px",
        "padding-bottom": "4px",
        "padding-inline": "0px",
        "margin-top": "10px",
        "line-height": "1.5",
      });
    } else if (button || tag || card || field || nav || el.matches("table") || (unbox && cardSurfaces.has(el))) {
      styles["box-shadow"] =
        (field && family !== "brutal") ||
        (tag && family !== "brutal") ||
        (deslop && family !== "brutal" && state.archetype !== "calm")
          ? "none"
          : shadow;
      const effRadius = state.radius != null ? state.radius : radius;
      styles["border-radius"] =
        (card || nav || cardSurfaces.has(el) ? effRadius : Math.min(effRadius, 8)) + "px";
      styles["border-color"] = edge;
      if (!el.matches("option"))
        shapes.set(
          el,
          state.archetype === "swiss" && (card || cardSurfaces.has(el))
            ? {
                "box-sizing": "border-box",
                border: "0",
                "border-top": "1px solid " + edge,
              }
            : {
                "box-sizing": "border-box",
                border: line + "px solid " + edge,
              },
        );
    } else if (deslop && isUnlocked) {
      styles["box-shadow"] = "none";
    }
    if (el.matches("th,td")) {
      const cellRule = { "border-bottom": "1px solid " + edge };
      if (deslop && isUnlocked && !state.density) {
        cellRule.padding =
          state.archetype === "editorial"
            ? "13px 16px"
            : state.archetype === "swiss"
              ? "10px 14px"
              : "6px 10px";
      }
      shapes.set(el, cellRule);
    }
    if (
      deslop &&
      isUnlocked &&
      !state.density &&
      state.archetype &&
      !nestedCard
    ) {
      const archDensity =
        state.archetype === "editorial"
          ? "airy"
          : state.archetype === "swiss"
            ? "balanced"
            : "compact";
      if (card || cardSurfaces.has(el)) {
        const prev = shapes.get(el) || {};
        shapes.set(el, {
          ...prev,
          padding:
            archDensity === "airy"
              ? "24px"
              : archDensity === "balanced"
                ? "18px 16px"
                : "12px 14px",
        });
      } else if (
        archDensity === "compact" &&
        el.matches("main,section,header") &&
        doc.body.querySelector("table,form")
      ) {
        shapes.set(el, {
          ...(shapes.get(el) || {}),
          "padding-top": "12px",
          "padding-bottom": "12px",
          "margin-top": "0px",
          "margin-bottom": "8px",
        });
      } else if (
        archDensity === "compact" &&
        title &&
        doc.body.querySelector("table,form")
      ) {
        shapes.set(el, {
          ...(shapes.get(el) || {}),
          "margin-top": "4px",
          "margin-bottom": "8px",
        });
      }
    }
    if (
      deslop &&
      el.matches("table,th,td,.stat,[class*=metric],[class*=kpi],[class*=price]")
    )
      styles["font-variant-numeric"] = "tabular-nums";
    if (el === doc.body || button || field || title || role === "正文")
      type.set(el, {
        "font-family": title ? heading : body,
        ...(deslop && title
          ? {
              "letter-spacing":
                state.archetype === "editorial" ? "-0.018em" : "-0.028em",
              "line-height": el.matches("h1") ? "1.1" : "1.2",
            }
          : {}),
      });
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
  if (state.tintOnly && state.intent?.reference && !state.intent.vibe) {
    for (const style of colors.values()) {
      delete style["border-radius"];
      delete style["box-shadow"];
    }
    paint(colors);
    return;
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
