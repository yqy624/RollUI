import { densityOf, radiusOf } from "./preferences.js";
import { isNeonGlowShadow, isPurpleNeonGradient } from "./slop-audit.js";

// Ignore unrecognised units and complex fills. Unlabelled sources stay eligible.
function pixels(value) {
  const match = /^([0-9.]+)(px|rem|em|$)/.exec((value || "").trim());
  if (match) return Number(match[1]) * (match[2] === "rem" || match[2] === "em" ? 16 : 1);
}

export function materialTraits(style) {
  const tags = {};
  const radius = pixels(
    style["border-radius"] || style["border-top-left-radius"],
  );
  if (Number.isFinite(radius)) tags.radius = radiusOf(radius);
  const padding = pixels(
    style["padding-block"] || style["padding-top"] || style.padding,
  );
  if (Number.isFinite(padding)) tags.density = densityOf(padding);
  const bg = style["background-color"] || style.background || "";
  const rgb = /^rgb\(\s*(\d+)\D+(\d+)\D+(\d+)\s*\)$/.exec(bg);
  if (rgb)
    tags.tone =
      +rgb[1] * 0.2126 + rgb[2] * 0.7152 + rgb[3] * 0.0722 < 128
        ? "dark"
        : "light";
  const weight = Number(style["font-weight"]);
  if (weight || style["box-shadow"])
    tags.weight =
      weight >= 600 || (style["box-shadow"] && style["box-shadow"] !== "none")
        ? "bold"
        : "regular";
  return tags;
}

// Non-destructive restraint classifier ("clean" vs "fx") for the 4,624 bundled
// components and galaxy.json styles. Preserves library.json indices untouched.
export function isFxStyle(style = {}, role = "") {
  const ts = style["text-shadow"];
  if (ts && ts !== "none") return true;
  const bs = style["box-shadow"] || "";
  if (bs && bs !== "none") {
    const layers = bs.split(/,(?![^(]*\))/);
    if (layers.length >= 3 || isNeonGlowShadow(bs)) return true;
    if ((bs.match(/\binset\b/gi) || []).length >= 2) return true;
  }
  const bg = style.background || style["background-image"] || "";
  if (/conic-gradient/i.test(bg) || isPurpleNeonGradient(bg)) return true;
  const radRaw = style["border-radius"] || style["border-top-left-radius"] || "";
  const rad = pixels(radRaw.split(/\s+/)[0]);
  if (role !== "标签" && ((Number.isFinite(rad) && rad > 28) || /50%|999/.test(radRaw)))
    return true;
  return false;
}

export function restraintTier(source = "", style = {}, role = "") {
  if (isFxStyle(style, role)) return "fx";
  if (!source) return "clean";
  const cssBlock =
    source.match(/<style[^>]*>([\s\S]*?)<\/style>/i)?.[1] || "";
  if (cssBlock) {
    if (
      /@keyframes\b|\banimation(?:-name)?\s*:|\bconic-gradient\(|\bhue-rotate\(|\bperspective\(|\brotate[XYZ3]d?\(|\bskew[XY]?\(|\btext-shadow\s*:\s*(?!none)/i.test(
        cssBlock,
      )
    )
      return "fx";
    // Reject showy arbitrary rotations (allow simple 45/90/180deg icon chevrons)
    for (const m of cssBlock.matchAll(/\brotate\(\s*(-?[0-9.]+)deg\s*\)/gi)) {
      const deg = Math.abs(Number(m[1]));
      if (deg > 0 && ![45, 90, 135, 180].includes(deg)) return "fx";
    }
    if (/filter\s*:\s*(?:blur|drop-shadow)\(/i.test(cssBlock)) return "fx";
    for (const m of cssBlock.matchAll(/border-radius\s*:\s*([^;{}]+)/gi)) {
      const v = m[1].trim();
      const px = pixels(v.split(/\s+/)[0]);
      if (role !== "标签" && ((Number.isFinite(px) && px > 28) || /^\s*(?:50%|999\d*px|[2-9](?:\.\d+)?e?m|[2-9]rem)/i.test(v)))
        return "fx";
    }
    for (const m of cssBlock.matchAll(/box-shadow\s*:\s*([^;{}]+)/gi)) {
      const bs = m[1];
      if (bs.split(/,(?![^(]*\))/).length >= 3 || isNeonGlowShadow(bs))
        return "fx";
      if ((bs.match(/\binset\b/gi) || []).length >= 2) return "fx";
    }
  } else {
    // Tailwind / HyperUI / Meraki UI extracted class shells
    if (
      /\b(?:animate-(?:spin|ping|pulse|bounce)|bg-gradient-to-[a-z]+[^"'<>]*(?:indigo|purple|violet|fuchsia|pink)|backdrop-blur-(?:lg|xl|2xl|3xl)|skew-[xy]-|rotate-(?:3|6|12))\b/i.test(
        source,
      )
    )
      return "fx";
    if (role !== "标签" && /\brounded-full\b/.test(style.classes || "")) return "fx";
  }
  return "clean";
}
