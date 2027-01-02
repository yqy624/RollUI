// Generate only whitelisted utilities, never interpolate arbitrary CSS.
// Keep the original HTML utility set stable. Additional component rules
// must not change the groups or signatures used by older exact codes.
const componentRules = {
  "inline-grid": "display:inline-grid",
  "size-auto": "width:auto;height:auto",
  "whitespace-nowrap": "white-space:nowrap",
  "justify-start": "justify-content:flex-start",
  "items-stretch": "align-items:stretch",
  "font-black": "font-weight:900",
  "font-light": "font-weight:300",
  "font-normal": "font-weight:400",
  "font-mono": "font-family:ui-monospace,monospace",
  "text-black": "color:black",
  "text-transparent": "color:transparent",
  "bg-transparent": "background:transparent",
  "bg-clip-text": "-webkit-background-clip:text;background-clip:text",
  "border-2": "border-width:2px",
  "border-0": "border-width:0",
  "rounded-none": "border-radius:0",
  "shadow-xs": "box-shadow:0 1px 2px #0001",
  "shadow-none": "box-shadow:none",
  "backdrop-blur-none": "backdrop-filter:none",
};
const fixed = {
  ...Object.fromEntries(
    ["static", "relative", "absolute", "fixed", "sticky"].map((p) => [
      p,
      "position:" + p,
    ]),
  ),
  "flex-grow": "flex-grow:1",
  "overflow-hidden": "overflow:hidden",
  "border-b-2": "border-bottom-width:2px",
  uppercase: "text-transform:uppercase",
  italic: "font-style:italic",
  "tracking-tight": "letter-spacing:-.025em",
  "tracking-wider": "letter-spacing:.05em",
  "tracking-widest": "letter-spacing:.1em",
  flex: "display:flex",
  grid: "display:grid",
  block: "display:block",
  hidden: "display:none",
  "inline-flex": "display:inline-flex",
  "inline-block": "display:inline-block",
  "flex-col": "flex-direction:column",
  "flex-row": "flex-direction:row",
  "flex-wrap": "flex-wrap:wrap",
  "flex-1": "flex:1 1 0%",
  "flex-auto": "flex:auto",
  grow: "flex-grow:1",
  "shrink-0": "flex-shrink:0",
  "flex-none": "flex:none",
  "items-center": "align-items:center",
  "items-start": "align-items:flex-start",
  "items-end": "align-items:flex-end",
  "place-items-center": "place-items:center",
  "justify-between": "justify-content:space-between",
  "justify-center": "justify-content:center",
  "justify-end": "justify-content:flex-end",
  "justify-around": "justify-content:space-around",
  "mx-auto": "margin-inline:auto",
  "ml-auto": "margin-left:auto",
  "w-screen": "width:100vw",
  "min-h-screen": "min-height:100vh",
  "h-screen": "height:100vh",
  "text-center": "text-align:center",
  "text-right": "text-align:right",
  "text-left": "text-align:left",
  "font-medium": "font-weight:500",
  "font-semibold": "font-weight:600",
  "font-bold": "font-weight:700",
  "font-extrabold": "font-weight:800",
  "leading-tight": "line-height:1.25",
  "leading-relaxed": "line-height:1.625",
  "overflow-x-auto": "overflow-x:auto",
  "overflow-auto": "overflow:auto",
  "break-words": "overflow-wrap:break-word",
  "object-cover": "object-fit:cover",
  border: "border-width:1px",
  "border-b": "border-bottom-width:1px",
  "border-t": "border-top-width:1px",
  rounded: "border-radius:.25rem",
  "rounded-full": "border-radius:9999px",
  "text-white": "color:white",
  "bg-white": "background:white",
  "bg-black": "background:black",
};
for (const [i, key] of [
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "7xl",
].entries()) {
  fixed["text-" + key] =
    "font-size:" +
    [0.75, 0.875, 1, 1.125, 1.25, 1.5, 1.875, 2.25, 3, 3.75, 4.5][i] +
    "rem";
  fixed["max-w-" + key] =
    "max-width:" + [20, 24, 28, 32, 36, 42, 48, 56, 64, 72, 80][i] + "rem";
}
for (const [key, n] of Object.entries({
  sm: 2,
  md: 6,
  lg: 8,
  xl: 12,
  "2xl": 16,
  "3xl": 24,
}))
  fixed["rounded-" + key] = "border-radius:" + n + "px";
for (const [i, size] of ["sm", "", "md", "lg", "xl", "2xl", "3xl"].entries()) {
  const suffix = size ? "-" + size : "";
  const y = [1, 2, 4, 8, 12, 20, 28][i];
  fixed["shadow" + suffix] =
    "box-shadow:0 " +
    y +
    "px " +
    (y * 2 + 2) +
    "px rgb(0 0 0 / " +
    (i >= 5 ? ".2" : ".1") +
    ")";
  fixed["backdrop-blur" + suffix] =
    "backdrop-filter:blur(" + [4, 8, 12, 16, 24, 40, 64][i] + "px)";
}

export function readColors(source, colors) {
  for (const block of source.matchAll(
    /(?:["']?colors["']?)\s*:\s*\{([^{}]*)\}/g,
  )) {
    for (const [, key, hex] of block[1].matchAll(
      /(?:^|,)\s*["']?([\w-]{1,80})["']?\s*:\s*["'](#[a-f\d]{3}(?:[a-f\d]{3})?)["']\s*(?=,|$)/gi,
    ))
      colors.set(key, hex);
  }
}
function dimension(key) {
  return key.slice(0, -1) + (key.endsWith("w") ? "width" : "height");
}
// Static swatches for the utility classes in bundled and imported templates.
const swatches = new Map();
for (const [name, stops] of Object.entries({
  slate:
    "f8fafc f1f5f9 e2e8f0 cbd5e1 94a3b8 64748b 475569 334155 1e293b 0f172a 020617",
  gray: "f9fafb f3f4f6 e5e7eb d1d5db 9ca3af 6b7280 4b5563 374151 1f2937 111827 030712",
  zinc: "fafafa f4f4f5 e4e4e7 d4d4d8 a1a1aa 71717a 52525b 3f3f46 27272a 18181b 09090b",
  blue: "eff6ff dbeafe bfdbfe 93c5fd 60a5fa 3b82f6 2563eb 1d4ed8 1e40af 1e3a8a 172554",
  indigo:
    "eef2ff e0e7ff c7d2fe a5b4fc 818cf8 6366f1 4f46e5 4338ca 3730a3 312e81 1e1b4b",
  purple:
    "faf5ff f3e8ff e9d5ff d8b4fe c084fc a855f7 9333ea 7e22ce 6b21a8 581c87 3b0764",
  green:
    "f0fdf4 dcfce7 bbf7d0 86efac 4ade80 22c55e 16a34a 15803d 166534 14532d 052e16",
  emerald:
    "ecfdf5 d1fae5 a7f3d0 6ee7b7 34d399 10b981 059669 047857 065f46 064e3b 022c22",
  teal: "f0fdfa ccfbf1 99f6e4 5eead4 2dd4bf 14b8a6 0d9488 0f766e 115e59 134e4a 042f2e",
  red: "fef2f2 fee2e2 fecaca fca5a5 f87171 ef4444 dc2626 b91c1c 991b1b 7f1d1d 450a0a",
  amber:
    "fffbeb fef3c7 fde68a fcd34d fbbf24 f59e0b d97706 b45309 92400e 78350f 451a03",
  rose: "fff1f2 ffe4e6 fecdd3 fda4af fb7185 f43f5e e11d48 be123c 9f1239 881337 4c0519",
  violet:
    "f5f3ff ede9fe ddd6fe c4b5fd a78bfa 8b5cf6 7c3aed 6d28d9 5b21b6 4c1d95 2e1065",
  fuchsia:
    "fdf4ff fae8ff f5d0fe f0abfc e879f9 d946ef c026d3 a21caf 86198f 701a75 4a044e",
  pink:
    "fdf2f8 fce7f3 fbcfe8 f9a8d4 f472b6 ec4899 db2777 be185d 9d174d 831843 500724",
  cyan:
    "ecfeff cffafe a5f3fc 67e8f9 22d3ee 06b6d4 0891b2 0e7490 155e75 164e63 083344",
  sky: "f0f9ff e0f2fe bae6fd 7dd3fc 38bdf8 0ea5e9 0284c7 0369a1 075985 0c4a6e 082f49",
  orange:
    "fff7ed ffedd5 fed7aa fdba74 fb923c f97316 ea580c c2410c 9a3412 7c2d12 431407",
  yellow:
    "fefce8 fef9c3 fef08a fde047 facc15 eab308 ca8a04 a16207 854d0e 713f12 422006",
  neutral:
    "fafafa f5f5f5 e5e5e5 d4d4d4 a3a3a3 737373 525252 404040 262626 171717 0a0a0a",
  stone:
    "fafaf9 f5f5f4 e7e5e4 d6d3d1 a8a29e 78716c 57534e 44403c 292524 1c1917 0c0a09",
}))
  stops
    .split(" ")
    .forEach((v, i) =>
      swatches.set(
        name + "-" + [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950][i],
        "#" + v,
      ),
    );
const GRAD_DIRS = {
  t: "to top",
  tr: "to top right",
  r: "to right",
  br: "to bottom right",
  b: "to bottom",
  bl: "to bottom left",
  l: "to left",
  tl: "to top left",
};
const GRAD_STOPS_EXPR =
  "var(--tw-gradient-stops,var(--tw-gradient-from,transparent),var(--tw-gradient-to,transparent))";
function resolveColorToken(token, alpha, colors, extended) {
  let hex = token.startsWith("[")
    ? token.slice(1, -1)
    : (colors.get(token) ??
      (extended ? swatches.get(token) : undefined) ??
      (token === "black"
        ? "#000"
        : token === "white"
          ? "#fff"
          : token === "transparent"
            ? "#00000000"
            : null));
  if (!hex) return null;
  if (hex.length === 4)
    hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
  if (alpha && hex.length === 7) {
    hex += Math.round((Number(alpha) * 255) / 100)
      .toString(16)
      .padStart(2, "0");
  }
  return hex;
}
function utility(name, colors, extended) {
  let match =
    /^(bg|border|text)-([\w-]+|\[#[a-fA-F0-9]{3}(?:[a-fA-F0-9]{3})?\])(?:\/(100|\d{1,2}))?$/.exec(
      name,
    );
  if (match) {
    const [, kind, token, alpha] = match;
    const hex = resolveColorToken(token, alpha, colors, extended);
    if (hex) {
      return (
        { bg: "background-color", text: "color", border: "border-color" }[
          kind
        ] +
        ":" +
        hex
      );
    }
  }
  match = /^bg-linear-to-(t|tr|r|br|b|bl|l|tl)$/.exec(name);
  if (match)
    return (
      "background-image:linear-gradient(" +
      GRAD_DIRS[match[1]] +
      "," +
      GRAD_STOPS_EXPR +
      ")"
    );
  if (extended) {
    match = /^bg-gradient-to-(t|tr|r|br|b|bl|l|tl)$/.exec(name);
    if (match)
      return (
        "background-image:linear-gradient(" +
        GRAD_DIRS[match[1]] +
        "," +
        GRAD_STOPS_EXPR +
        ")"
      );
  }
  match = /^(-?)bg-linear-(\d{1,3})$/.exec(name);
  if (match)
    return (
      "background-image:linear-gradient(" +
      match[1] +
      match[2] +
      "deg," +
      GRAD_STOPS_EXPR +
      ")"
    );
  if (name === "bg-radial")
    return "background-image:radial-gradient(circle," + GRAD_STOPS_EXPR + ")";
  match =
    /^(from|via|to)-([\w-]+|\[#[a-fA-F0-9]{3}(?:[a-fA-F0-9]{3})?\])(?:\/(100|\d{1,2}))?$/.exec(
      name,
    );
  if (match) {
    const [, stop, token, alpha] = match;
    const hex = resolveColorToken(token, alpha, colors, true);
    if (hex) {
      if (stop === "from") return "--tw-gradient-from:" + hex;
      if (stop === "to") return "--tw-gradient-to:" + hex;
      return (
        "--tw-gradient-via:" +
        hex +
        ";--tw-gradient-stops:var(--tw-gradient-from,transparent),var(--tw-gradient-via),var(--tw-gradient-to,transparent)"
      );
    }
  }
  match =
    /^((?:min-|max-)?[wh]|tracking|text)-\[(-?(?:\d{1,5}(?:\.\d{1,4})?|\.\d{1,4})(?:px|rem|em|vh|vw|%|dvh))\]$/.exec(
      name,
    );
  if (match)
    return (
      (match[1] === "text"
        ? "font-size"
        : match[1] === "tracking"
          ? "letter-spacing"
          : dimension(match[1])) +
      ":" +
      match[2]
    );
  if (extended && Object.hasOwn(componentRules, name))
    return componentRules[name];
  if (extended && /^size-\d{1,3}$/.test(name)) {
    const size = Number(name.slice(5)) / 4 + "rem";
    return "width:" + size + ";height:" + size;
  }
  if (/^z-\d{1,3}$/.test(name)) return "z-index:" + name.slice(2);
  match = /^(-?)translate-([xy])-1\/2$/.exec(name);
  if (match)
    return (
      "--roll-t" +
      match[2] +
      ":" +
      match[1] +
      "50%;transform:translate(var(--roll-tx,0),var(--roll-ty,0))"
    );
  if (Object.hasOwn(fixed, name)) return fixed[name];
  let m = /^grid-cols-([1-9]|1[012])$/.exec(name);
  if (m) return "grid-template-columns:repeat(" + m[1] + ",minmax(0,1fr))";
  m = /^col-span-(\d{1,2})$/.exec(name);
  if (m) return "grid-column:span " + m[1];
  m =
    /^(p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|(?:min-|max-)?[wh])-(full|\d{1,3}(?:\.5)?|\d\/\d)$/.exec(
      name,
    );
  if (!m) return "";
  const [, key, n] = m;
  const prop =
    {
      "space-x": "margin-left",
      "space-y": "margin-top",
      inset: "inset",
      "inset-x": "inset-inline",
      "inset-y": "inset-block",
      top: "top",
      bottom: "bottom",
      left: "left",
      right: "right",
      "gap-x": "column-gap",
      "gap-y": "row-gap",
      gap: "gap",
    }[key] ||
    (/^(min-|max-)?[wh]$/.test(key)
      ? dimension(key)
      : (key[0] === "p" ? "padding" : "margin") +
        ({
          x: "-inline",
          y: "-block",
          t: "-top",
          r: "-right",
          b: "-bottom",
          l: "-left",
        }[key[1]] || ""));
  return (
    prop +
    ":" +
    (n === "full"
      ? "100%"
      : n.includes("/")
        ? (100 * n[0]) / n[2] + "%"
        : Number(n) / 4 + "rem")
  );
}
export function utilities(
  classes,
  cdn,
  missing,
  colors = new Map(),
  { shadow = false, extended = true } = {},
) {
  const widths = { "": 0, sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 };
  const rules = [];
  for (const token of classes) {
    const match = /^(?:(sm|md|lg|xl|2xl):)?([\w./#\[\]%-]+)$/.exec(token);
    if (!match) continue;
    const css = utility(match[2], colors, extended);
    if (css)
      rules.push([
        widths[match[1] || ""],
        "." +
          CSS.escape(token) +
          (match[2].startsWith("space-")
            ? " > :not([hidden]) ~ :not([hidden])"
            : "") +
          "{" +
          css +
          "}",
      ]);
  }
  if (!rules.length || (!cdn && (!missing || rules.length < 4))) return "";
  return (
    (shadow ? "" : "<style data-roll-utilities>") +
    "@layer rolluiBase{*,::before,::after{box-sizing:border-box;border:0 solid #ddd}body,h1,h2,h3,h4,p,ul,figure{margin:0}body{line-height:1.5;font-family:system-ui,sans-serif}img,svg{max-width:100%;height:auto}button,input,textarea,select{font:inherit;max-width:100%}button,input{padding:0}body.overflow-hidden:has(main form){overflow-y:auto}main > div:has(form){min-height:fit-content}h1,h2,h3{line-height:1.2}" +
    rules
      .sort(([a], [b]) => a - b)
      .map(([w, r]) => (w ? "@media(min-width:" + w + "px){" + r + "}" : r))
      .join("") +
    (shadow ? "}" : "}</style>")
  );
}
