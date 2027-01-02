// Deterministic Anti-AI-Slop diagnostic engine shared by the offline browser
// sandbox (DOM + getComputedStyle) and the zero-dependency Node.js CLI scanner.
import { detectBuzzwords } from "./copy-deslop.js";

export const SLOP_EMOJI_RE =
  /(?:[\u{1F680}\u{2728}\u{1F4A1}\u{26A1}\u{1F525}\u{1F3AF}\u{1F31F}\u{1F48E}\u{1F916}\u{1F9E0}\u{1F6E1}\u{1F4C8}\u{1F389}\u{1F4AB}\u{1F52E}\u{1F308}\u{1F44B}\u{1F4AF}\u{1FA84}\u{1F3C6}\u{1F4E3}\u{1F514}\u{1F4AC}\u{1F3A8}\u{1F9E9}\u{1F64C}\u{1F44D}\u{1F449}\u{1F381}\u{1F310}]|[\u{1F300}-\u{1FAFF}])\uFE0F?/gu;

export const PURPLE_GRADIENT_CLASS_RE =
  /\b(?:from|via|to)-(?:indigo|purple|violet|fuchsia|pink)-(?:[3-9]00|950)(?:\/\d{1,3})?\b|\b(?:-?bg-linear-(?:to-[a-z]{1,2}|\d{1,3})|bg-gradient-to-[a-z]{1,2}|bg-radial(?:-\[[^\]]+\])?)\b(?=[^"'`<>]{0,140}\b(?:indigo|purple|violet|fuchsia|pink)-)/i;

export const GRADIENT_TEXT_CLASS_RE =
  /\bbg-clip-text\b(?=[^"'`<>]{0,100}\btext-transparent\b)|\btext-transparent\b(?=[^"'`<>]{0,100}\bbg-clip-text\b)/i;

export const ARBITRARY_SPACING_CLASS_RE =
  /\b(?:p[xytrbl]?|m[xytrbl]?|gap|space-[xy]|rounded)-\[(\d+)px\]/g;

export const SLOP_RULES = {
  "purple-neon-gradient": {
    maxPoints: 26,
    zh: "蓝紫/紫粉渐变与霓虹发光字",
    en: "Blue-purple/pink neon gradients & glow text",
    fixZh: "改用干净实色纸底/墨底、单强调色与 1px 低对比微边框，移除渐变发光字",
    fixEn: "Replace neon gradients and glowing text with solid surfaces, a single accent, and 1px hairline borders",
  },
  "emoji-chrome": {
    maxPoints: 20,
    zh: "UI 控件与标题滥用装饰性 Emoji",
    en: "Decorative AI emojis in headings & UI controls",
    fixZh: "剥离标题、按钮、导航与徽章中的口癖 Emoji，改用克制排版或线性 SVG 图标",
    fixEn: "Strip decorative emojis from headings, buttons, nav, and badges; use clean typography or linear icons",
  },
  "hero-three-card-cliche": {
    maxPoints: 20,
    zh: "居中大标语 + 三等分大圆角图标卡套路",
    en: "Centered hero + 3 equal rounded icon-cards cliché",
    fixZh: "打破居中三段式：改为左对齐主次分栏、首卡跨双列 Bento 栅格或细线无框列表",
    fixEn: "Break the centered 3-card template with left-aligned split narrative, asymmetric Bento spans, or hairline lists",
  },
  "card-in-card-soup": {
    maxPoints: 18,
    zh: "多层圆角阴影卡片套娃与过度毛玻璃",
    en: "Nested card-in-card shadow soup & heavy glass blur",
    fixZh: "去卡片套娃：剥离内层子卡多余圆角、阴影与模糊，改用 1px 分割线或留白",
    fixEn: "Unbox nested cards: remove inner shadows, large radii, and backdrop blur in favor of 1px dividers or whitespace",
  },
  "token-sprawl": {
    maxPoints: 12,
    zh: "野生色值与非栅格间距泛滥",
    en: "Wild chromatic colors & off-grid spacing sprawl",
    fixZh: "收敛至 5 色语义 Token，并将内边距、间距与圆角对齐 4px/8px 栅格节奏",
    fixEn: "Consolidate to 5 semantic color tokens and align padding, gap, and radius to a 4px/8px scale",
  },
  "flat-typography": {
    maxPoints: 12,
    zh: "单一默认字体且缺乏字距/等宽数字层级",
    en: "Flat single-font typography without tracking or tabular numbers",
    fixZh: "建立标题紧凑字距或衬线对比，并为数据表格与指标启用 tabular-nums 等宽对齐",
    fixEn: "Establish tight heading tracking or serif contrast, and enable tabular-nums on tables and metrics",
  },
  "ai-buzzword-copy": {
    maxPoints: 10,
    zh: "AI 营销口癖与破折号套话",
    en: "AI marketing buzzwords & em-dash hype copy",
    fixZh: "改用 Linear / Stripe 式具体、克制、零形容词堆砌的工程师产品文案",
    fixEn: "Rewrite hyperbolic AI slogans into concrete, restrained product copy",
  },
};

export function gradeForScore(score) {
  if (score >= 55)
    return { id: "heavy", zh: "重度 AI 味", en: "Heavy AI-Slop" };
  if (score >= 25)
    return { id: "mild", zh: "轻度模板感", en: "Mild Template Feel" };
  return { id: "clean", zh: "克制干净", en: "Clean & Restrained" };
}

function parseAlpha(aRaw) {
  if (aRaw == null || aRaw === "") return 1;
  const s = String(aRaw).trim();
  const n = s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
}

function parseHueDeg(hRaw) {
  const s = String(hRaw).trim().toLowerCase();
  const val = parseFloat(s);
  if (!Number.isFinite(val)) return 0;
  let deg = val;
  if (s.endsWith("turn")) deg = val * 360;
  else if (s.endsWith("rad")) deg = (val * 180) / Math.PI;
  else if (s.endsWith("grad")) deg = val * 0.9;
  return ((deg % 360) + 360) % 360;
}

function hslToRgb(hDeg, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hDeg / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0,
    g1 = 0,
    b1 = 0;
  if (hDeg < 60) [r1, g1, b1] = [c, x, 0];
  else if (hDeg < 120) [r1, g1, b1] = [x, c, 0];
  else if (hDeg < 180) [r1, g1, b1] = [0, c, x];
  else if (hDeg < 240) [r1, g1, b1] = [0, x, c];
  else if (hDeg < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.round(Math.max(0, Math.min(255, (r1 + m) * 255))),
    Math.round(Math.max(0, Math.min(255, (g1 + m) * 255))),
    Math.round(Math.max(0, Math.min(255, (b1 + m) * 255))),
  ];
}

function oklchToRgb(L, C, hDeg) {
  const hRad = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lr = +4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
  const lg = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
  const lb = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_;
  const gamma = (x) => {
    const v = Math.max(0, Math.min(1, x));
    const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(255, srgb * 255)));
  };
  return [gamma(lr), gamma(lg), gamma(lb)];
}

export function parseColorChannels(raw) {
  if (!raw || raw === "transparent" || raw === "none") return null;
  const trimmed = raw.trim();
  const hex = /^#([0-9a-f]{3,8})$/i.exec(trimmed);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) {
      const r = parseInt(h[0] + h[0], 16),
        g = parseInt(h[1] + h[1], 16),
        b = parseInt(h[2] + h[2], 16),
        a = h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1;
      return [r, g, b, a];
    }
    if (h.length === 6 || h.length === 8) {
      const r = parseInt(h.slice(0, 2), 16),
        g = parseInt(h.slice(2, 4), 16),
        b = parseInt(h.slice(4, 6), 16),
        a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return [r, g, b, a];
    }
  }
  const rgb =
    /^rgba?\(\s*([0-9.]+%?)[\s,]+([0-9.]+%?)[\s,]+([0-9.]+%?)(?:[\s,/]+([0-9.]+%?))?\s*\)/i.exec(
      trimmed,
    );
  if (rgb) {
    const ch = (v) =>
      v.endsWith("%") ? Math.round((parseFloat(v) * 255) / 100) : Number(v);
    return [ch(rgb[1]), ch(rgb[2]), ch(rgb[3]), parseAlpha(rgb[4])];
  }
  const hsl =
    /^hsla?\(\s*(-?[0-9.]+(?:deg|turn|rad|grad)?)[\s,]+([0-9.]+)%[\s,]+([0-9.]+)%(?:[\s,/]+([0-9.]+%?))?\s*\)/i.exec(
      trimmed,
    );
  if (hsl) {
    const hDeg = parseHueDeg(hsl[1]);
    const s = Math.max(0, Math.min(1, parseFloat(hsl[2]) / 100));
    const l = Math.max(0, Math.min(1, parseFloat(hsl[3]) / 100));
    const [r, g, b] = hslToRgb(hDeg, s, l);
    return [r, g, b, parseAlpha(hsl[4])];
  }
  const oklch =
    /^oklch\(\s*([0-9.]+%?)[\s,]+([0-9.]+%?)[\s,]+(-?[0-9.]+(?:deg|turn|rad|grad)?)(?:[\s,/]+([0-9.]+%?))?\s*\)/i.exec(
      trimmed,
    );
  if (oklch) {
    const lRaw = oklch[1];
    const L = Math.max(
      0,
      Math.min(1, lRaw.endsWith("%") ? parseFloat(lRaw) / 100 : parseFloat(lRaw)),
    );
    const cRaw = oklch[2];
    const C = Math.max(
      0,
      cRaw.endsWith("%") ? (parseFloat(cRaw) / 100) * 0.4 : parseFloat(cRaw),
    );
    const hDeg = parseHueDeg(oklch[3]);
    const [r, g, b] = oklchToRgb(L, C, hDeg);
    return [r, g, b, parseAlpha(oklch[4])];
  }
  return null;
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h =
    max === rn
      ? (gn - bn) / d + (gn < bn ? 6 : 0)
      : max === gn
        ? (bn - rn) / d + 2
        : (rn - gn) / d + 4;
  return [Math.round(h * 60), s, l];
}

const COLOR_TOKEN_RE =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(?:rgba?|hsla?|oklch)\([^)]+\)/gi;

export function extractColors(text = "") {
  const list = [];
  for (const m of text.matchAll(COLOR_TOKEN_RE)) {
    const c = parseColorChannels(m[0]);
    if (c && c[3] > 0.08) list.push(c);
  }
  return list;
}

export function isPurpleNeonColor(raw) {
  const ch = Array.isArray(raw) ? raw : parseColorChannels(raw);
  if (!ch || ch[3] < 0.15) return false;
  const [h, s, l] = rgbToHsl(ch[0], ch[1], ch[2]);
  return s >= 0.48 && l >= 0.18 && l <= 0.84 && h >= 245 && h <= 342;
}

export function isPurpleNeonGradient(text = "") {
  if (!/gradient\(/i.test(text)) return false;
  const stops = extractColors(text);
  let purplePink = 0,
    neonBlueCyan = 0;
  for (const [r, g, b] of stops) {
    const [h, s, l] = rgbToHsl(r, g, b);
    if (s >= 0.42 && l >= 0.16 && l <= 0.86) {
      if (h >= 242 && h <= 345) purplePink++;
      else if (h >= 180 && h < 242) neonBlueCyan++;
    }
  }
  return purplePink >= 1 && (purplePink >= 2 || neonBlueCyan >= 1 || stops.length >= 2);
}

export function isNeonGlowShadow(shadow = "") {
  if (!shadow || shadow === "none") return false;
  const parts = shadow.split(/,(?![^(]*\))/);
  for (const part of parts) {
    const colors = extractColors(part);
    const nums = (
      part
        .replace(/(?:rgba?|hsla?|oklch)\([^)]+\)|#[0-9a-f]{3,8}/gi, "")
        .match(/-?[0-9.]+px/g) || []
    ).map((v) => parseFloat(v));
    const blur = nums.length >= 3 ? nums[2] : 0;
    for (const [r, g, b, a] of colors) {
      const [h, s, l] = rgbToHsl(r, g, b);
      if (blur >= 14 && a >= 0.2 && s >= 0.45 && l >= 0.2 && l <= 0.85 && h >= 175 && h <= 350)
        return true;
    }
  }
  return false;
}

function cssPath(el, doc) {
  const parts = [];
  for (let n = el; n && n !== doc.body && parts.length < 4; n = n.parentElement) {
    let seg = n.localName;
    if (n.id && !/^r[0-9a-f-]{6,}/.test(n.id)) {
      parts.unshift(seg + "#" + n.id);
      break;
    }
    const cls =
      typeof n.className === "string"
        ? n.className
            .trim()
            .split(/\s+/)
            .filter((c) => c && !/^rui-/.test(c))
            .slice(0, 2)
        : [];
    if (cls.length) seg += "." + cls.join(".");
    parts.unshift(seg);
  }
  return parts.join(" > ") || el.localName;
}

function locationRecord(el, doc, originOf, detail) {
  const origin = originOf?.get(el);
  return {
    tag: el.localName,
    selector: cssPath(el, doc),
    file: origin?.file || null,
    line: origin?.line || null,
    column: origin?.column || null,
    detail,
  };
}

function directText(el) {
  let out = "";
  for (const n of el.childNodes) if (n.nodeType === 3) out += n.data;
  return out;
}

function isOffGridPx(px) {
  if (!Number.isFinite(px) || px <= 2 || px >= 96) return false;
  const r = Math.round(px);
  if (Math.abs(px - r) > 0.25) return false;
  // Standard 4px grid plus deliberate 2px/6px/10px micro tokens are clean;
  // arbitrary odd values (13, 15, 17, 19, 21, 23, 25, 27, 29, 31, etc.) indicate token sprawl.
  return r % 4 !== 0 && ![2, 6, 10].includes(r);
}

export function auditDOM(doc, { originOf } = {}) {
  const view = doc?.defaultView;
  if (!doc?.body || !view) {
    const grade = gradeForScore(0);
    return { score: 0, grade, findings: [] };
  }
  const all = [doc.body, ...doc.body.querySelectorAll("*")].filter(
    (el) =>
      el.namespaceURI === doc.body.namespaceURI &&
      !el.matches("script,style,link,meta,br,template,svg,svg *") &&
      (el === doc.body || (el.offsetWidth > 0 && el.offsetHeight > 0)),
  );
  const styles = new Map();
  const cs = (el) => {
    if (!styles.has(el)) styles.set(el, view.getComputedStyle(el));
    return styles.get(el);
  };

  // 1. purple-neon-gradient
  const gradientEls = [],
    gradientLocs = [];
  for (const el of all) {
    const st = cs(el);
    const cls = typeof el.className === "string" ? el.className : "";
    const bgImg = st.backgroundImage || "";
    const clipText =
      (st.webkitBackgroundClip === "text" ||
        st.backgroundClip === "text" ||
        GRADIENT_TEXT_CLASS_RE.test(cls)) &&
      bgImg.includes("gradient(");
    const neonGrad =
      isPurpleNeonGradient(bgImg) ||
      (!el.hasAttribute("style") && PURPLE_GRADIENT_CLASS_RE.test(cls) && bgImg.includes("gradient("));
    const neonGlow =
      isNeonGlowShadow(st.boxShadow) || isNeonGlowShadow(st.textShadow);
    if (neonGrad || clipText || neonGlow) {
      gradientEls.push(el);
      const detail = clipText
        ? "background-clip: text (" + bgImg.slice(0, 48) + "…)"
        : neonGrad
          ? bgImg.slice(0, 56) + (bgImg.length > 56 ? "…" : "")
          : "glow shadow " + (st.boxShadow !== "none" ? st.boxShadow : st.textShadow).slice(0, 48);
      gradientLocs.push(locationRecord(el, doc, originOf, detail));
    }
  }

  // 2. emoji-chrome
  const chromeSelector =
    "h1,h2,h3,h4,h5,h6,[role=heading],button,[role=button],.btn,.button,nav a,nav strong,nav span,strong,b,.badge,.tag,.chip,.pill,[class*=icon],th,label";
  const emojiEls = [],
    emojiLocs = [];
  let emojiCount = 0;
  for (const el of all) {
    const isIconBadge =
      el.childElementCount === 0 &&
      el.textContent.trim().length <= 4 &&
      el.parentElement?.matches("article,.card,.feature,.tile,.box,div,section");
    if (!el.matches(chromeSelector) && !isIconBadge) continue;
    const text = directText(el);
    if (!text) continue;
    const hits = text.match(SLOP_EMOJI_RE);
    if (hits?.length) {
      emojiCount += hits.length;
      emojiEls.push(el);
      emojiLocs.push(
        locationRecord(
          el,
          doc,
          originOf,
          hits.slice(0, 4).join(" ") + ' in "' + text.trim().slice(0, 26) + '"',
        ),
      );
    }
  }

  // 3. hero-three-card-cliche
  const clicheEls = [],
    clicheLocs = [];
  const heroes = all.filter((el) => {
    if (!el.matches("h1")) return false;
    const r = el.getBoundingClientRect();
    if (r.top > 760) return false;
    const align = cs(el).textAlign;
    const pAlign = el.parentElement ? cs(el.parentElement).textAlign : "";
    return align === "center" || pAlign === "center";
  });
  if (heroes.length) {
    for (const container of all) {
      if (container === doc.body || container.matches("nav,header,tr,thead,tbody,form")) continue;
      const kids = [...container.children].filter(
        (c) =>
          c.offsetWidth > 60 &&
          c.offsetHeight > 50 &&
          !["absolute", "fixed"].includes(cs(c).position),
      );
      if (kids.length !== 3) continue;
      const rects = kids.map((k) => k.getBoundingClientRect());
      const sameRow =
        Math.abs(rects[0].top - rects[1].top) < 12 &&
        Math.abs(rects[1].top - rects[2].top) < 12;
      const equalWidth =
        Math.abs(rects[0].width - rects[1].width) <= 10 &&
        Math.abs(rects[1].width - rects[2].width) <= 10;
      const radii = kids.map((k) => parseFloat(cs(k).borderRadius) || 0);
      const rounded = radii.every((r) => r >= 16);
      const hasCardHeading = kids.every((k) =>
        k.querySelector("h2,h3,h4,strong"),
      );
      const heroRect = heroes[0].getBoundingClientRect();
      if (
        (sameRow || view.innerWidth < 720) &&
        equalWidth &&
        rounded &&
        hasCardHeading &&
        rects[0].top >= heroRect.top - 20 &&
        rects[0].top - heroRect.bottom < 480
      ) {
        clicheEls.push(heroes[0], container);
        clicheLocs.push(
          locationRecord(
            heroes[0],
            doc,
            originOf,
            "text-align: center hero + 3×" +
              Math.round(rects[0].width) +
              "px cards (radius " +
              Math.round(radii[0]) +
              "px)",
          ),
          locationRecord(
            container,
            doc,
            originOf,
            "3 symmetric cards · radius " + radii.map((n) => Math.round(n) + "px").join("/"),
          ),
        );
        break;
      }
    }
  }

  // 4. card-in-card-soup
  const isCardSurface = (el) => {
    if (
      el === doc.body ||
      el === doc.documentElement ||
      el.matches(
        "button,a,input,select,textarea,label,span,small,nav,header,footer,table,tr,td,th,.badge,.tag,.chip,.pill",
      )
    )
      return false;
    if (el.offsetWidth < 90 || el.offsetHeight < 44) return false;
    const st = cs(el);
    const radius = parseFloat(st.borderRadius) || 0;
    const pad =
      (parseFloat(st.paddingTop) || 0) + (parseFloat(st.paddingLeft) || 0);
    if (radius < 8 || pad < 12) return false;
    const bg = parseColorChannels(st.backgroundColor);
    const hasBg = !!(bg && bg[3] > 0.06) || st.backgroundImage.includes("gradient(");
    const hasBorder = (parseFloat(st.borderTopWidth) || 0) >= 1 && st.borderTopStyle !== "none";
    const hasShadow = st.boxShadow && st.boxShadow !== "none";
    return (hasBg && (hasBorder || hasShadow || radius >= 12)) || (hasBorder && hasShadow);
  };
  const cardSurfaceSet = new Set(all.filter(isCardSurface));
  const soupEls = [],
    soupLocs = [];
  let blurCount = 0;
  for (const el of all) {
    const st = cs(el);
    const bf =
      (st.backdropFilter && st.backdropFilter !== "none" ? st.backdropFilter : "") ||
      (st.webkitBackdropFilter && st.webkitBackdropFilter !== "none"
        ? st.webkitBackdropFilter
        : "");
    if (/blur\(/i.test(bf)) {
      blurCount++;
      soupEls.push(el);
      soupLocs.push(locationRecord(el, doc, originOf, "backdrop-filter: " + bf));
    }
    if (!cardSurfaceSet.has(el)) continue;
    let depth = 0;
    for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) {
      if (cardSurfaceSet.has(p)) depth++;
    }
    if (depth >= 1) {
      if (!soupEls.includes(el)) {
        soupEls.push(el);
        soupLocs.push(
          locationRecord(
            el,
            doc,
            originOf,
            "nested card depth " +
              (depth + 1) +
              " · radius " +
              st.borderRadius +
              (st.boxShadow !== "none" ? " · shadow" : ""),
          ),
        );
      }
    }
  }

  // 5. token-sprawl
  const chromaticHex = new Set(),
    hueBins = new Set(),
    offGridEls = [],
    offGridLocs = [];
  for (const el of all) {
    const st = cs(el);
    for (const raw of [st.color, st.backgroundColor, st.borderTopColor]) {
      const ch = parseColorChannels(raw);
      if (!ch || ch[3] < 0.15) continue;
      const [h, s, l] = rgbToHsl(ch[0], ch[1], ch[2]);
      if (s >= 0.24 && l > 0.08 && l < 0.92) {
        const hex =
          "#" +
          ch
            .slice(0, 3)
            .map((n) => Math.round(n).toString(16).padStart(2, "0"))
            .join("");
        chromaticHex.add(hex);
        hueBins.add(Math.floor(h / 20));
      }
    }
    if (el.hasAttribute("data-rui") || el.hasAttribute("data-rui-part")) continue;
    const pt = parseFloat(st.paddingTop),
      pl = parseFloat(st.paddingLeft),
      gap = parseFloat(st.gap),
      rad = parseFloat(st.borderRadius);
    const bad = [
      isOffGridPx(pt) && "padding-top:" + Math.round(pt) + "px",
      isOffGridPx(pl) && "padding-left:" + Math.round(pl) + "px",
      isOffGridPx(gap) && "gap:" + Math.round(gap) + "px",
      isOffGridPx(rad) && "border-radius:" + Math.round(rad) + "px",
    ].filter(Boolean);
    if (bad.length) {
      offGridEls.push(el);
      offGridLocs.push(locationRecord(el, doc, originOf, bad.join(", ")));
    }
  }

  // 6. flat-typography
  const flatEls = [],
    flatLocs = [];
  const bodyStyle = cs(doc.body);
  const bodyFont = (bodyStyle.fontFamily || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
  const h1 = doc.body.querySelector("h1,h2");
  let sameDefaultFont = false,
    looseHeading = false,
    missingTabular = false;
  if (h1) {
    const hs = cs(h1);
    const hFont = (hs.fontFamily || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
    const fs = parseFloat(hs.fontSize) || 16;
    const ls = hs.letterSpacing === "normal" ? 0 : parseFloat(hs.letterSpacing) || 0;
    const lh = hs.lineHeight === "normal" ? fs * 1.25 : parseFloat(hs.lineHeight) || fs * 1.25;
    sameDefaultFont =
      hFont === bodyFont &&
      /^(system-ui|sans-serif|arial|helvetica|-apple-system|segoe ui|ui-sans-serif)$/.test(
        bodyFont,
      );
    looseHeading = fs >= 26 && Math.abs(ls) < 0.3 && lh / fs > 1.24;
    if (sameDefaultFont && looseHeading) {
      flatEls.push(h1);
      flatLocs.push(
        locationRecord(
          h1,
          doc,
          originOf,
          hFont +
            " · letter-spacing " +
            hs.letterSpacing +
            " · line-height " +
            (lh / fs).toFixed(2),
        ),
      );
    }
  }
  const numericNodes = all.filter(
    (el) =>
      el.matches("td,.stat,[class*=metric],[class*=kpi],[class*=price]") &&
      /\d{2,}/.test(directText(el)),
  );
  const untabular = numericNodes.filter(
    (el) => !/tabular-nums/.test(cs(el).fontVariantNumeric || ""),
  );
  if (untabular.length >= 2) {
    missingTabular = true;
    for (const el of untabular.slice(0, 3)) {
      flatEls.push(el);
      flatLocs.push(
        locationRecord(
          el,
          doc,
          originOf,
          "font-variant-numeric: " + (cs(el).fontVariantNumeric || "normal"),
        ),
      );
    }
  }

  // 7. ai-buzzword-copy
  const buzzEls = [],
    buzzLocs = [];
  let buzzCount = 0;
  for (const el of all) {
    if (
      !el.matches(
        "h1,h2,h3,h4,p,button,[role=button],.btn,.button,.cta,.badge,.tag,.chip,.pill,span,strong,li",
      )
    )
      continue;
    const text = directText(el).trim();
    if (text.length < 4) continue;
    const hits = detectBuzzwords(text);
    if (hits.length) {
      buzzCount += hits.length;
      buzzEls.push(el);
      buzzLocs.push(
        locationRecord(
          el,
          doc,
          originOf,
          hits.slice(0, 3).join(", ") + ' in "' + text.slice(0, 34) + '"',
        ),
      );
    }
  }

  const findings = [];
  const pushFinding = (rule, points, count, elements, locations, zhEvidence, enEvidence) => {
    if (points <= 0 || !elements.length) return;
    const meta = SLOP_RULES[rule];
    findings.push({
      rule,
      points: Math.min(meta.maxPoints, Math.round(points)),
      count,
      titleZh: meta.zh,
      titleEn: meta.en,
      fixZh: meta.fixZh,
      fixEn: meta.fixEn,
      evidenceZh: zhEvidence,
      evidenceEn: enEvidence,
      elements: [...new Set(elements)].slice(0, 12),
      locations: locations.slice(0, 8),
    });
  };

  if (gradientEls.length) {
    pushFinding(
      "purple-neon-gradient",
      14 + Math.min(12, gradientEls.length * 4),
      gradientEls.length,
      gradientEls,
      gradientLocs,
      gradientEls.length + " 处高饱和蓝紫/紫粉渐变或发光阴影",
      gradientEls.length + " neon blue-purple/pink gradients or glow shadows",
    );
  }
  if (emojiEls.length) {
    pushFinding(
      "emoji-chrome",
      8 + Math.min(12, emojiCount * 3),
      emojiCount,
      emojiEls,
      emojiLocs,
      emojiEls.length + " 个标题/控件含 " + emojiCount + " 枚装饰性 Emoji",
      emojiCount + " decorative emojis across " + emojiEls.length + " UI headings/controls",
    );
  }
  if (clicheEls.length) {
    pushFinding(
      "hero-three-card-cliche",
      20,
      1,
      clicheEls,
      clicheLocs,
      "首屏居中标题 + 3 张等宽大圆角（≥16px）卡片套路",
      "Centered hero headline + 3 equal ≥16px rounded icon cards",
    );
  }
  const nestedCount = soupLocs.filter((l) => l.detail.startsWith("nested")).length;
  if (nestedCount >= 1 || blurCount >= 2) {
    pushFinding(
      "card-in-card-soup",
      (nestedCount ? 10 + Math.min(6, nestedCount * 2) : 0) +
        (blurCount >= 2 ? Math.min(8, blurCount * 3) : 0),
      soupEls.length,
      soupEls,
      soupLocs,
      (nestedCount ? nestedCount + " 处多层圆角卡片套娃" : "") +
        (nestedCount && blurCount ? " · " : "") +
        (blurCount ? blurCount + " 处毛玻璃模糊层" : ""),
      (nestedCount ? nestedCount + " nested card-in-card containers" : "") +
        (nestedCount && blurCount ? " · " : "") +
        (blurCount ? blurCount + " backdrop-blur layers" : ""),
    );
  }
  const sprawlTriggered =
    chromaticHex.size > 5 || hueBins.size >= 4 || offGridEls.length >= 3;
  if (sprawlTriggered) {
    const els = offGridEls.length ? offGridEls : [doc.body];
    const pts =
      (chromaticHex.size > 5 ? Math.min(7, chromaticHex.size - 4) : 0) +
      (offGridEls.length >= 3 ? Math.min(7, Math.ceil(offGridEls.length / 2)) : 0);
    if (pts > 0) {
      pushFinding(
        "token-sprawl",
        pts,
        chromaticHex.size + offGridEls.length,
        els,
        offGridLocs.length
          ? offGridLocs
          : [locationRecord(doc.body, doc, originOf, [...chromaticHex].slice(0, 6).join(", "))],
        chromaticHex.size +
          " 种非中性杂色 · " +
          offGridEls.length +
          " 处偏离 4px 栅格的野生间距/圆角",
        chromaticHex.size +
          " chromatic colors · " +
          offGridEls.length +
          " off-grid spacing/radius values",
      );
    }
  }
  if ((sameDefaultFont && looseHeading) || missingTabular) {
    const pts = (sameDefaultFont && looseHeading ? 7 : 0) + (missingTabular ? 5 : 0);
    pushFinding(
      "flat-typography",
      pts,
      flatEls.length,
      flatEls,
      flatLocs,
      [
        sameDefaultFont && looseHeading ? "单一默认无衬线且标题字距松散" : "",
        missingTabular ? untabular.length + " 处数字列缺少 tabular-nums" : "",
      ]
        .filter(Boolean)
        .join(" · "),
      [
        sameDefaultFont && looseHeading ? "Single default sans-serif with loose heading tracking" : "",
        missingTabular ? untabular.length + " numeric cells missing tabular-nums" : "",
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
  if (buzzEls.length) {
    pushFinding(
      "ai-buzzword-copy",
      4 + Math.min(6, buzzCount * 3),
      buzzCount,
      buzzEls,
      buzzLocs,
      buzzEls.length + " 处 AI 营销口癖或破折号套话",
      buzzCount + " AI marketing buzzwords across " + buzzEls.length + " elements",
    );
  }

  findings.sort((a, b) => b.points - a.points);
  const score = Math.min(
    100,
    findings.reduce((sum, item) => sum + item.points, 0),
  );
  return {
    score,
    grade: gradeForScore(score),
    findings,
  };
}

// Highlight a diagnostic finding's target element(s) on RollUI's canvas overlay layer
// without mutating the sandboxed document's own styles.
export function highlightSlopElements(doc, layer, elements, labelText = "") {
  if (!doc || !layer || !elements?.length) return 0;
  const valid = elements.filter((el) => el?.isConnected);
  if (!valid.length) return 0;
  valid[0].scrollIntoView({ block: "center", inline: "nearest" });
  layer.replaceChildren();
  const win = doc.defaultView;
  const h = win.innerHeight,
    w = win.innerWidth;
  let drawn = 0;
  valid.slice(0, 6).forEach((el, idx) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > h) return;
    const box = layer.ownerDocument.createElement("div");
    box.className = "slopHighlight";
    box.dataset.slopTarget = String(idx);
    box.style.cssText =
      `position:absolute;left:${Math.max(0, r.left)}px;top:${Math.max(0, r.top)}px;` +
      `width:${Math.min(w, r.width)}px;height:${Math.min(h, r.height)}px;` +
      "outline:2.5px solid #dc2626;outline-offset:-1px;border-radius:6px;background:rgba(220,38,38,0.09);pointer-events:none";
    layer.append(box);
    if (idx === 0 && labelText) {
      const tag = layer.ownerDocument.createElement("span");
      tag.className = "slopHighlightTag";
      tag.style.cssText =
        `position:absolute;left:${Math.max(4, Math.min(w - 220, r.left))}px;` +
        `top:${Math.max(4, r.top > 28 ? r.top - 26 : r.top + 4)}px;` +
        "background:#dc2626;color:#fff;border-radius:5px;font:600 12px/1.3 system-ui;padding:3px 8px;max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      tag.textContent = labelText;
      layer.append(tag);
    }
    drawn++;
  });
  return drawn;
}

function lineAtOffset(starts, offset) {
  let low = 0,
    high = starts.length;
  while (low + 1 < high) {
    const mid = (low + high) >> 1;
    if (starts[mid] <= offset) low = mid;
    else high = mid;
  }
  return { line: low + 1, column: offset - starts[low] + 1 };
}

function maskPreserveLines(str, regex) {
  return str.replace(regex, (m) => m.replace(/[^\n]/g, " "));
}

function maskSourceComments(source) {
  let out = maskPreserveLines(source, /<!--[\s\S]*?-->/g);
  out = maskPreserveLines(out, /\/\*[\s\S]*?\*\//g);
  // Mask // line comments not preceded by `:` or `\` (protects http:// and escaped slashes)
  out = out.replace(/(^|[^:\\"'`])(\/\/[^\n]*)/gm, (_, prefix, comment) =>
    prefix + " ".repeat(comment.length),
  );
  return out;
}

function maskSvgAndUrls(noComments) {
  let out = maskPreserveLines(noComments, /<svg\b[\s\S]*?<\/svg>/gi);
  out = maskPreserveLines(
    out,
    /data:image\/[^"'\s)<>]+|https?:\/\/[^\s"'`)<>]+|(?:href|to)\s*=\s*["'][^"']*#[^"']*["']/gi,
  );
  return out;
}

// Pure string/AST-free static source scanner shared with `rollui-cli lint`
export function auditSource(source, file = "page.html", contract = null) {
  const starts = [0];
  for (let i = 0; i < source.length; i++)
    if (source[i] === "\n") starts.push(i + 1);
  const noComments = maskSourceComments(source);
  const noSvg = maskSvgAndUrls(noComments);
  const violations = [];
  const allowedHex = new Set(
    (contract?.colors || []).map((c) => c.toLowerCase()),
  );
  const push = (rule, offset, snippet, detail, fix) => {
    const { line, column } = lineAtOffset(starts, offset);
    violations.push({
      file,
      line,
      column,
      rule,
      title: SLOP_RULES[rule]?.en || rule,
      titleZh: SLOP_RULES[rule]?.zh || rule,
      snippet: snippet.trim().slice(0, 90),
      detail,
      fix: fix || SLOP_RULES[rule]?.fixEn || "",
      fixZh: SLOP_RULES[rule]?.fixZh || "",
    });
  };

  // 1. Purple/pink neon gradients (Tailwind v3 & v4, hex, rgb, hsl, oklch) & bg-clip-text
  const gradOffsets = new Set();
  for (const m of noComments.matchAll(
    /\b(?:from|via|to)-(?:indigo|purple|violet|fuchsia|pink)-(?:[3-9]00|950)(?:\/\d{1,3})?\b|\b(?:-?bg-linear-(?:to-[a-z]{1,2}|\d{1,3})|bg-gradient-to-[a-z]{1,2}|bg-radial)\b[^"'`<>]{0,120}\b(?:indigo|purple|violet|fuchsia|pink)-(?:[3-9]00|950)|\b(?:linear|radial|conic)-gradient\((?:[^;{}<>()]|\([^)]*\))+\)/gi,
  )) {
    const tok = m[0];
    if (tok.includes("gradient(") && !isPurpleNeonGradient(tok)) continue;
    gradOffsets.add(m.index);
    push(
      "purple-neon-gradient",
      m.index,
      tok,
      "High-saturation indigo/purple/pink gradient utility or CSS function",
    );
  }
  // Detect high-saturation purple/neon hsl() / oklch() tokens or bare shadcn HSL variables in CSS
  for (const m of noSvg.matchAll(/(?:hsla?|oklch)\([^)]+\)/gi)) {
    if ([...gradOffsets].some((off) => Math.abs(m.index - off) < 120)) continue;
    if (isPurpleNeonColor(m[0])) {
      push(
        "purple-neon-gradient",
        m.index,
        m[0],
        "High-saturation neon purple/magenta hsl()/oklch() color token",
      );
    }
  }
  for (const m of noComments.matchAll(/\bbg-clip-text\b[^"'`<>]{0,80}\btext-transparent\b|\btext-transparent\b[^"'`<>]{0,80}\bbg-clip-text\b/gi)) {
    push(
      "purple-neon-gradient",
      m.index,
      m[0],
      "Gradient-clipped transparent headline text",
    );
  }
  for (const m of noComments.matchAll(/box-shadow\s*:\s*([^;{}<>"]+)/gi)) {
    if (isNeonGlowShadow(m[1])) {
      push(
        "purple-neon-gradient",
        m.index,
        m[0],
        "Neon colored glow box-shadow",
      );
    }
  }

  // 2. Decorative emojis inside UI tags AND JS/TS data arrays / JSX props
  const emojiRanges = [];
  for (const m of noSvg.matchAll(
    /<(h[1-6]|button|nav|label|th|span|strong|b|a|[A-Z]\w*(?:Button|Badge|Tag|Chip|Title|Header|Heading|Nav|Tab|Card))\b[^>]*>([\s\S]{1,240}?)<\/\1>/gi,
  )) {
    const inner = m[2].replace(/<[^>]+>/g, " ");
    const hits = inner.match(SLOP_EMOJI_RE);
    if (hits?.length) {
      emojiRanges.push([m.index, m.index + m[0].length]);
      push(
        "emoji-chrome",
        m.index,
        m[0].replace(/\s+/g, " "),
        "Decorative emoji " + hits.slice(0, 4).join(" ") + " inside <" + m[1] + ">",
      );
    }
  }
  const inEmojiRange = (idx) =>
    emojiRanges.some(([s, e]) => idx >= s && idx <= e);
  for (const m of noSvg.matchAll(
    /\b(icon|badge|title|label|heading|cta|button|tag|pill|subtitle|name)\s*(?::|=)\s*(?:\{\s*)?(["'`])((?:\\.|(?!\2)[^\\\r\n]){1,160})\2/gi,
  )) {
    if (inEmojiRange(m.index)) continue;
    const hits = m[3].match(SLOP_EMOJI_RE);
    if (hits?.length) {
      emojiRanges.push([m.index, m.index + m[0].length]);
      push(
        "emoji-chrome",
        m.index,
        m[0].replace(/\s+/g, " "),
        `Decorative emoji ${hits.slice(0, 4).join(" ")} in UI data/prop "${m[1]}"`,
      );
    }
  }

  // 3. Centered hero + 3-col rounded-2xl/3xl card cliché
  const heroCenter = /<(?:section|header|div)\b[^>]*\btext-center\b[^>]*>[\s\S]{0,600}?<h1\b/i.exec(
    noSvg,
  );
  const threeCols = /\bgrid-cols-3\b|\brepeat\(\s*3\s*,/i.exec(noSvg);
  const bigRound = /\brounded-(?:2xl|3xl)\b|border-radius\s*:\s*(?:1[6-9]|[2-4]\d)px/i.exec(
    noSvg,
  );
  if (heroCenter && threeCols && bigRound) {
    push(
      "hero-three-card-cliche",
      threeCols.index,
      threeCols[0] + " + " + bigRound[0],
      "Centered hero paired with symmetric 3-column >=16px rounded card grid",
    );
  }

  // 4. Card-in-card soup & backdrop-blur overuse / mega rounded glow
  const blurHits = [...noSvg.matchAll(/\bbackdrop-blur(?:-(?!none\b)[a-z0-9]+)?\b|backdrop-filter\s*:\s*blur\([^)]+\)/gi)];
  if (blurHits.length >= 2) {
    for (const m of blurHits.slice(0, 4))
      push(
        "card-in-card-soup",
        m.index,
        m[0],
        "Repeated glassmorphism backdrop blur (" + blurHits.length + " occurrences)",
      );
  }
  for (const m of noSvg.matchAll(
    /\brounded-(?:3xl|\[(?:2[4-9]|[3-9]\d)px\])\b|\bshadow-2xl\b(?=[^"'`<>]{0,80}\bshadow-)/gi,
  )) {
    push(
      "card-in-card-soup",
      m.index,
      m[0],
      "Oversized plastic corner radius (>=24px) or heavy stacked shadow",
    );
  }
  // Detect nested card markup (`class="...card..."` or `rounded-2xl shadow` inside another `card` / `rounded-2xl`)
  for (const m of noSvg.matchAll(
    /<(?:div|article|section)\b[^>]*class(?:Name)?=["'][^"']*(?:\bcard\b|rounded-(?:xl|2xl|3xl)[^"']*shadow)[^"']*["'][^>]*>[\s\S]{1,800}?<(?:div|article)\b[^>]*class(?:Name)?=["'][^"']*(?:\bcard\b|rounded-(?:xl|2xl|3xl)[^"']*(?:shadow|border|bg-))[^"']*["']/gi,
  )) {
    const innerIdx = m.index + m[0].lastIndexOf("<");
    push(
      "card-in-card-soup",
      innerIdx,
      m[0].slice(m[0].lastIndexOf("<")),
      "Nested bordered/shadowed card inside an outer card container",
    );
  }

  // 5. Arbitrary off-grid spacing & hardcoded hex outside design contract (SVG & comments stripped!)
  for (const m of noSvg.matchAll(ARBITRARY_SPACING_CLASS_RE)) {
    const px = Number(m[1]);
    if (isOffGridPx(px)) {
      push(
        "token-sprawl",
        m.index,
        m[0],
        "Off-grid arbitrary spacing/radius magic value (" + px + "px)",
      );
    }
  }
  for (const m of noSvg.matchAll(
    /(?:padding(?:-(?:top|bottom|left|right|inline|block))?|gap|border-radius)\s*:\s*(\d+)px\b/gi,
  )) {
    const px = Number(m[1]);
    if (isOffGridPx(px)) {
      push(
        "token-sprawl",
        m.index,
        m[0],
        "Off-grid CSS spacing/radius value (" + px + "px)",
      );
    }
  }
  const wildHexes = [];
  for (const m of noSvg.matchAll(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    // Skip hex inside CSS variable declarations (`--rui-*: #...`) when scanning token sheets
    const before = noSvg.slice(Math.max(0, m.index - 28), m.index);
    if (/--[\w-]+\s*:\s*$/.test(before)) continue;
    const raw = m[0].toLowerCase();
    const norm =
      raw.length === 4
        ? "#" + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3]
        : raw;
    if (allowedHex.size) {
      if (!allowedHex.has(norm)) {
        push(
          "token-sprawl",
          m.index,
          m[0],
          "Hardcoded color " + norm + " outside design token contract",
        );
      }
    } else {
      const ch = parseColorChannels(norm);
      if (ch) {
        const [, s, l] = rgbToHsl(ch[0], ch[1], ch[2]);
        if (s >= 0.24 && l > 0.08 && l < 0.92) wildHexes.push([norm, m.index]);
      }
    }
  }
  if (!allowedHex.size) {
    const distinct = new Map();
    for (const [hex, idx] of wildHexes)
      if (!distinct.has(hex)) distinct.set(hex, idx);
    if (distinct.size > 5) {
      const [firstHex, firstIdx] = [...distinct.entries()][5];
      push(
        "token-sprawl",
        firstIdx,
        firstHex,
        distinct.size + " distinct hardcoded chromatic hex colors without semantic tokens",
      );
    }
  }
  if (contract?.maxRadius != null) {
    for (const m of noSvg.matchAll(
      /\brounded-(2xl|3xl|full|\[(\d+)px\])\b|border-radius\s*:\s*(\d+)px/gi,
    )) {
      const px =
        m[1] === "2xl"
          ? 16
          : m[1] === "3xl"
            ? 24
            : m[1] === "full"
              ? 9999
              : Number(m[2] || m[3]);
      if (px > contract.maxRadius && px < 9000) {
        push(
          "token-sprawl",
          m.index,
          m[0],
          "Corner radius " + px + "px exceeds contract max radius (" + contract.maxRadius + "px)",
        );
      }
    }
  }

  // 7. AI marketing buzzword copy in markup headings/paragraphs/buttons
  for (const m of noSvg.matchAll(
    /<(h[1-6]|p|button|span|a|strong)\b[^>]*>([^<>]{4,220})<\/\1>/gi,
  )) {
    const hits = detectBuzzwords(m[2]);
    if (hits.length) {
      push(
        "ai-buzzword-copy",
        m.index,
        m[2].trim(),
        "AI marketing cliché (" + hits.slice(0, 3).join(", ") + ")",
      );
    }
  }

  // Aggregate score by rule using same caps as auditDOM
  const byRule = new Map();
  for (const v of violations) {
    byRule.set(v.rule, (byRule.get(v.rule) || 0) + 1);
  }
  let score = 0;
  const findings = [];
  for (const [rule, count] of byRule) {
    const meta = SLOP_RULES[rule];
    if (!meta) continue;
    const pts = Math.min(
      meta.maxPoints,
      rule === "hero-three-card-cliche" ? 20 : 8 + count * 4,
    );
    score += pts;
    findings.push({ rule, count, points: pts, title: meta.en, titleZh: meta.zh });
  }
  score = Math.min(100, score);
  return {
    file,
    score,
    grade: gradeForScore(score),
    findings,
    violations,
  };
}
