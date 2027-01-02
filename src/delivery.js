import { zipSync, strToU8 } from "fflate";
import { cloneNode } from "html-to-image/es/clone-node.js";
import { nodeToDataURL } from "html-to-image/es/util.js";
import { previewHeight } from "./measure.js";

import { serialize } from "./transplant.js";
import { english, t } from "./i18n.js";
import { contrast } from "./theme.js";
import { vibeOf } from "./engine.js";
import { designTokens, handoffNotes } from "./recipe.js";
import { layoutRole, degraded, unchanged } from "./templates.js";
import { buildGuardrailFiles, normalizeGuardrailSpec } from "./guardrails.js";
import { archetypeMeta, ARCHETYPES } from "./deslop.js";

function component(doc, react) {
  const css = [];
  let n = 0;
  // CSSOM keeps commas inside functional selectors and preserves media rules.
  function rules(sheet, scope) {
    return Array.from(sheet.cssRules, (r) => {
      if (r.selectorText) {
        const sel = r.selectorText;
        const prefix = scope ? "." + scope : " .rui-page";
        let depth = 0,
          quote = "",
          start = 0;
        const parts = [];
        for (let i = 0; i <= sel.length; i++) {
          const ch = sel[i];
          if (ch === "\\") {
            i++;
            continue;
          }
          if (quote) {
            if (quote === ch) quote = "";
            continue;
          }
          if (ch === "'" || ch === '"') {
            quote = ch;
            continue;
          }
          if (ch === "(" || ch === "[") depth++;
          if (ch === ")" || ch === "]") depth--;
          if (i === sel.length || (ch === "," && !depth)) {
            const part = sel.slice(start, i).trim();
            start = i + 1;
            parts.push(
              /^:host\b/.test(part)
                ? part.replace(/^:host/, prefix)
                : prefix + " " + part,
            );
          }
        }
        const selector = parts
          .join(",")
          .replace(/\.rui-page (?:html|:root)\b/g, ".rui-page")
          .replace(/(^|[\s>+~,])body\b/g, "$1.rui-body");
        return selector + "{" + r.style.cssText + "}";
      }
      if (r.cssRules && !r.name)
        return r.cssText.split("{")[0] + "{" + rules(r, scope) + "}";
      return r.cssText;
    }).join("\n");
  }
  for (const sheet of doc.styleSheets) css.push(rules(sheet));
  function copy(node) {
    if (node.nodeType !== 1) return node.cloneNode();
    const el = node.cloneNode(false);
    if (node.localName === "style") return doc.createTextNode("");
    if (node.shadowRoot) {
      const scope = "rui-s" + ++n;
      el.classList.add(scope);
      for (const sheet of node.shadowRoot.styleSheets)
        css.push(rules(sheet, scope));
    }
    const kids = node.shadowRoot?.childNodes || node.childNodes;
    for (const child of kids) {
      if (child.localName === "slot" && child.assignedNodes)
        el.append(...child.assignedNodes({ flatten: true }).map(copy));
      else el.append(copy(child));
    }
    return el;
  }
  function wrap(node, cls) {
    const el = doc.createElement("div");
    for (const attr of node.attributes) el.setAttribute(attr.name, attr.value);
    el.classList.add(cls);
    return el;
  }
  const root = wrap(doc.documentElement, "rui-page"),
    body = wrap(doc.body, "rui-body");
  root.append(body);
  body.append(...[...doc.body.childNodes].map(copy));
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (el.hasAttribute("style")) {
      const cls = "rui-i" + ++n;
      el.classList.add(cls);
      css.push(
        ".rui-page." +
          cls +
          ",.rui-page ." +
          cls +
          "{" +
          el.style.cssText +
          "}",
      );
      el.removeAttribute("style");
    }
  }
  const styles = css.join("\n").replace(/<\/style/gi, "<\\/style");
  if (!react) {
    root.setAttribute("v-pre", "");
    return (
      "<template>\n" +
      root.outerHTML +
      "\n</template>\n<style scoped>\n" +
      styles +
      "\n</style>\n"
    );
  }
  const names = {
    class: "className",
    for: "htmlFor",
    tabindex: "tabIndex",
    maxlength: "maxLength",
    readonly: "readOnly",
    colspan: "colSpan",
    rowspan: "rowSpan",
    autocomplete: "autoComplete",
    autofocus: "autoFocus",
    srcset: "srcSet",
    crossorigin: "crossOrigin",
    value: "defaultValue",
    checked: "defaultChecked",
  };
  function jsx(el) {
    if (el.nodeType === 3) return "{" + JSON.stringify(el.data) + "}";
    if (el.nodeType === 8)
      return "{/* " + el.data.replaceAll("*/", "* /") + " */}";
    const tag = el.localName;
    const attrs = [...el.attributes]
      .map(({ name, value }) => {
        if (!/^[a-zA-Z_][\w:.-]*$/.test(name) || name.includes(".")) return "";
        let key = Object.hasOwn(names, name) ? names[name] : name;
        if (name === "value" && tag !== "input" && tag !== "select")
          key = "value";
        if (el.namespaceURI.endsWith("svg") && !/^(data|aria)-/.test(name))
          key = name.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase());
        if (
          /^(disabled|checked|required|readonly|multiple|hidden|autofocus|open|controls|loop|muted|selected)$/.test(
            name,
          )
        )
          return " " + key;
        if (
          /^(tabindex|maxlength|colspan|rowspan|rows|cols|size|span|minlength)$/.test(
            name,
          ) &&
          /^\d+$/.test(value)
        )
          return " " + key + "={" + Number(value) + "}";
        return " " + key + "={" + JSON.stringify(value) + "}";
      })
      .join("");
    return (
      "<" +
      tag +
      attrs +
      (el.childNodes.length
        ? ">" + [...el.childNodes].map(jsx).join("") + "</" + tag + ">"
        : " />")
    );
  }
  return (
    'import type { JSX } from "react";\n\nexport default function RollUIPage(): JSX.Element {\n  return <><style>{' +
    JSON.stringify(styles) +
    "}</style>" +
    jsx(root) +
    "</>;\n}\n"
  );
}

function describe(doc, s, groups) {
  const tokens = designTokens({ doc: () => doc, state: () => s })[0];
  const vars = Object.fromEntries(
    [...tokens.matchAll(/--rui-([\w-]+): (.*);/g)].map(([, k, v]) => [k, v]),
  );
  const pal = Object.values(vars).slice(0, 5);
  const vibe =
    s.vibe && s.vibe !== "all" ? s.vibe : s.stage ? vibeOf(s.stage) : "all";
  const name = document.querySelector(
    '#vibe option[value="' + vibe + '"]',
  ).textContent;
  const style = (el) => doc.defaultView.getComputedStyle(el);
  const grids = [doc.body, ...doc.body.querySelectorAll("*")]
    .filter((el) => style(el).display.includes("grid"))
    .map(
      (el) =>
        style(el).gridTemplateColumns +
        " / " +
        style(el).gridTemplateRows +
        " · gap " +
        style(el).gap,
    );
  const scale = ["h1", "h2", "h3", "body", "small", "button"].map((tag) => {
    const st = style(doc.querySelector(tag) || doc.body);
    return (
      tag + " " + st.fontSize + " / " + st.lineHeight + " / " + st.fontWeight
    );
  });
  const en = english();
  const uses = en
    ? ["Text", "Background", "Accent", "Surface", "Border"]
    : ["正文", "背景", "强调", "表面", "边线"];
  const positioning = {
    dark: ["深色背景与高对比文字", "Dark surfaces and bright text"],
    brutal: ["粗边框与鲜明色块", "Bold borders and saturated blocks"],
    editorial: ["纸张底色与衬线标题", "Paper tones and serif headings"],
    minimal: ["中性色与清晰栅格", "Neutral tones and precise grids"],
    glass: ["柔和层次与圆角", "Soft layers and rounded edges"],
    nature: ["大地色与自然质感", "Earth tones and organic surfaces"],
    retro: ["复古套色与印刷质感", "Layered print colors"],
    all: ["沿用原稿视觉层次", "Preserve the original hierarchy"],
  };
  const radNum = parseInt(vars.radius, 10) || 6;
  const contractHeader = [
    "---",
    "rollui_contract: v1",
    "archetype: " + (s.archetype || vibe),
    "colors: [" + pal.map((c) => '"' + c + '"').join(", ") + "]",
    "radius_px: " + radNum,
    "max_radius_px: " + Math.max(radNum, 12),
    "density: " + (s.density || "balanced"),
    "spacing_grid_px: 4",
    "---",
  ].join("\n");
  const md = [
    contractHeader,
    "# RollUI 2.4.1 · " + name,
    positioning[vibe][Number(en)],
    en ? "## Palette · WCAG AA (normal text)" : "## 色板 · WCAG AA（普通正文）",
    tokens,
    ...pal.map((c, i) => {
      const bg = i === 0 ? pal[1] : pal[0];
      const ratio = [bg, c].every((v) => /^#[a-f\d]{6}$/i.test(v))
        ? contrast(bg, c)
        : 0;
      return (
        "- " +
        uses[i] +
        " · " +
        c +
        " / " +
        bg +
        " · " +
        (ratio
          ? ratio.toFixed(2) + ":1 " + (ratio >= 4.5 ? "PASS" : "FAIL")
          : "N/A")
      );
    }),
    en
      ? "## Typography · size / line height / weight"
      : "## 字体与字阶 · 字号 / 行高 / 粗细",
    ...scale.map((x) => "- " + x),
    en ? "## Radius and shadow" : "## 圆角与阴影",
    vars.radius + " · " + vars.shadow,
    (en
      ? "## Grid tracks · columns / rows at "
      : "## 栅格轨道 · 列 / 行，测量宽度 ") +
      doc.documentElement.clientWidth +
      "px",
    ...(grids.length
      ? grids.map((x) => "- " + x)
      : [en ? "No grid" : "无网格"]),
    en ? "## Locked groups" : "## 已锁定区块",
    s.locks.map((i) => "- " + t(groups[i].role) + " #" + (i + 1)).join("\n") ||
      (en ? "None" : "无"),
  ].join("\n\n");
  let layouts = 0,
    skins = 0;
  groups.forEach((g, i) => {
    if (s.values[i])
      for (const el of g.nodes)
        if (!unchanged.has(el)) {
          if (
            layoutRole(g.role) &&
            !degraded.has(el) &&
            s.values[i].mode !== "visual"
          )
            layouts++;
          else skins++;
        }
  });
  return { md, pal, name, vars, layouts, skins, grids, scale };
}
export function extractDesignContract(doc, s, groups, removedSlop = []) {
  const info = describe(doc, s, groups);
  const en = english();
  const radiusVal = parseInt(info.vars.radius, 10);
  const radiusPx = Number.isFinite(radiusVal) ? radiusVal : s.radius ?? 6;
  const spec = normalizeGuardrailSpec({
    en,
    archetype: s.archetype || null,
    vibe: s.vibe && s.vibe !== "all" ? s.vibe : s.stage ? vibeOf(s.stage) : "minimal",
    styleName: info.name,
    palette: info.pal,
    radiusPx,
    density:
      s.density ||
      (["compact", "balanced", "airy"].includes(info.vars.density)
        ? info.vars.density
        : "balanced"),
    space: info.vars.space,
    shadow: info.vars.shadow,
    fontBody: info.vars.font,
    fontHeading: info.vars["font-heading"] || info.vars.font,
    scale: info.scale,
    grids: info.grids,
    locked: (s.locks || []).map((i) => t(groups[i].role) + " #" + (i + 1)),
    removedSlop,
    measuredWidth: doc.documentElement.clientWidth,
  });
  const arch =
    archetypeMeta(s.archetype) || {
      id: spec.archetype || spec.vibe || "precision",
      zh: info.name || ARCHETYPES[0].zh,
      en: info.name || ARCHETYPES[0].en,
    };
  return {
    archetype: arch,
    tokens: {
      ink: spec.ink,
      paper: spec.paper,
      accent: spec.accent,
      surface: spec.surface,
      edge: spec.edge,
    },
    palette: [spec.ink, spec.paper, spec.accent, spec.surface, spec.edge],
    radiusPx: spec.radiusPx,
    density: spec.density,
    spacePx: spec.spacePx,
    variance: s.variance || "split",
    fontHeading: spec.fontHeading,
    fontBody: spec.fontBody,
    fontMono: spec.fontMono,
    lockedRegions: spec.locked,
    removedSlop: spec.removedSlop,
    allowFx: !!s.allowFx,
    stripEmoji: s.stripEmoji !== false,
    unboxCards: s.unboxCards !== false,
    rawSpec: spec,
  };
}
export function guardrailBundle(doc, s, groups, removedSlop = []) {
  return buildGuardrailFiles(extractDesignContract(doc, s, groups, removedSlop).rawSpec);
}
function poster(doc, s, groups, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d");
  const { pal, name, vars, layouts, skins } = describe(doc, s, groups);
  function rect(x, y, w, h, c, r = 0) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  const ink = "#212422";
  function text(str, x, y, size, color = ink, max = 1450) {
    ctx.fillStyle = color;
    ctx.font = "600 " + size + "px system-ui";
    ctx.fillText(str, x, y, max);
  }
  rect(0, 0, 1600, 1000, "#f4f3ef");
  text("RollUI", 72, 105, 68);
  text("01   /   ORIGINAL", 76, 192, 24);
  text("02   /   REMIX", 832, 192, 24);
  text(name, 1280, 105, 36, ink, 240);
  function draw(x, p) {
    ctx.save();
    rect(x, 222, 700, 400, p[1], 22);
    ctx.clip();
    const ratio = Math.min(
      700 / doc.documentElement.clientWidth,
      400 / doc.documentElement.clientHeight,
    );
    x += (700 - doc.documentElement.clientWidth * ratio) / 2;
    for (const el of [...doc.body.querySelectorAll("*")].slice(0, 2000)) {
      const b = el.getBoundingClientRect(),
        st = doc.defaultView.getComputedStyle(el);
      if (!b.width || !b.height || b.top * ratio > 400) continue;
      const left = x + b.x * ratio,
        top = 222 + b.y * ratio,
        w = b.width * ratio,
        h = b.height * ratio;
      if (st.backgroundColor !== "rgba(0, 0, 0, 0)")
        rect(
          left,
          top,
          w,
          h,
          st.backgroundColor,
          parseFloat(st.borderRadius) * ratio || 0,
        );
      if (el.matches("img,svg,input,button,[data-roll-source]"))
        rect(left, top, w, h, p[2], 5);
      else if (
        [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
      ) {
        ctx.globalAlpha = el.matches("h1,h2") ? 0.9 : 0.48;
        rect(
          left + 4,
          top + h * 0.38,
          Math.max(2, Math.min(w * 0.8, 290)),
          Math.min(18, h * 0.28),
          p[0],
          4,
        );
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  draw(830, pal);
  try {
    paint(groups, []);
    draw(70, ["#343735", "#fff", "#a8afa9"]);
  } finally {
    paint(groups, s.values, s.stage, s);
  }
  text("Original 原稿", 74, 712, 40);
  text(
    groups.length +
      " groups   /   " +
      groups.reduce((v, g) => v + g.nodes.length, 0) +
      " elements",
    76,
    776,
    26,
  );
  text(
    doc.documentElement.clientWidth + " px   ·   " + s.locks.length + " locked",
    76,
    832,
    24,
  );
  pal.forEach((c, i) => {
    rect(830 + i * 141, 660, 134, 48, c, 8);
    text(c, 831 + i * 141, 741, 21);
  });
  text(
    name +
      "   /   " +
      vars.font.split(",")[0].replaceAll('"', "") +
      "   /   R " +
      vars.radius,
    830,
    797,
    26,
    ink,
    690,
  );
  text(layouts + " layout changes   ·   " + skins + " restyled", 830, 847, 24);
  rect(70, 900, 1460, 2, "#dbdbd6");
  text(
    "RollUI v2.4.1 · Zero-Token Offline UI Remixer · github.com/yqy624/RollUI",
    74,
    955,
    25,
  );
  return canvas;
}
export function exportPage(format, file, doc, s, groups, notices, paint) {
  const a = document.createElement("a");
  a.download =
    format === "md"
      ? "DESIGN.md"
      : file.replace(/\.(html?|[jt]sx|vue)$/i, "") +
        ".rollui" +
        (format === "png" ? "-card.png" : "." + format);
  function download(blob) {
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  if (format === "png") {
    const bin = atob(
      poster(doc, s, groups, paint).toDataURL("image/png").split(",")[1],
    );
    return download(
      new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], {
        type: "image/png",
      }),
    );
  }
  const out =
    format === "html"
      ? "<!doctype html>\n" +
        serialize(doc) +
        "\n<!-- " +
        notices.replaceAll("--", "- -") +
        " -->"
      : format === "md"
        ? describe(doc, s, groups).md
        : component(doc, format === "tsx");
  download(
    new Blob([out], {
      type: (format === "html" ? "text/html" : "text/plain") + ";charset=utf-8",
    }),
  );
}

// Use only the DOM cloning part. Resource embedding would fetch external URLs.
// Rendering through SVG image mode keeps scripts and network resources disabled.
export async function capturePNG(doc, width) {
  await doc.fonts.ready;
  const clone = await cloneNode(
    doc.body,
    {
      filter: (node) =>
        !["script", "style", "iframe", "video", "canvas"].includes(
          node.localName,
        ),
    },
    true,
  );
  const img = new Image();
  img.src = await nodeToDataURL(clone, width, previewHeight);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = previewHeight;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, previewHeight);
  const rootColor = doc.defaultView.getComputedStyle(
    doc.documentElement,
  ).backgroundColor;
  ctx.fillStyle =
    rootColor === "rgba(0, 0, 0, 0)"
      ? doc.defaultView.getComputedStyle(doc.body).backgroundColor
      : rootColor;
  ctx.fillRect(0, 0, width, previewHeight);
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL("image/png");
}
export const fileList = [
  "design.json",
  "changes.json",
  "constraints.json",
  "tokens.css",
  "DESIGN.md",
];
export function handoffFiles(pack, paths, images) {
  const design = structuredClone(pack.design);
  if (!paths) {
    delete design.page.name;
    for (const g of design.groups)
      for (const n of g.instances) {
        delete n.origin.file;
        delete n.origin.component;
      }
  }
  const wrap = (data) =>
    JSON.stringify(
      { version: 1, selectionId: design.selectionId, ...data },
      null,
      2,
    );
  return {
    "design.json": JSON.stringify(design, null, 2),
    "changes.json": wrap({ changes: pack.changes }),
    "constraints.json": wrap(pack.constraints),
    "tokens.css": pack.css,
    "DESIGN.md": handoffNotes(design, pack.changes, pack.constraints),
    ...images,
  };
}
export function downloadPackage(files, id) {
  const bytes = Object.fromEntries(
    Object.entries(files).map(([name, text]) => [
      name,
      name.endsWith(".png")
        ? [
            Uint8Array.from(atob(text.split(",")[1]), (c) => c.charCodeAt(0)),
            { level: 0 },
          ]
        : strToU8(text),
    ]),
  );
  const a = document.createElement("a");
  a.download = "RollUI-" + id + ".zip";
  a.href = URL.createObjectURL(
    new Blob([zipSync(bytes, { level: 4 })], { type: "application/zip" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
