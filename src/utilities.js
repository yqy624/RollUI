// Generate only whitelisted utilities, never interpolate arbitrary CSS.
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
function utility(name, colors) {
  let match =
    /^(bg|border|text)-([\w-]+|\[#[a-fA-F0-9]{3}(?:[a-fA-F0-9]{3})?\])(?:\/(100|\d{1,2}))?$/.exec(
      name,
    );
  if (match) {
    const [, kind, token, alpha] = match;
    let hex = token.startsWith("[")
      ? token.slice(1, -1)
      : (colors.get(token) ??
        (token === "black" ? "#000" : token === "white" ? "#fff" : null));
    if (hex) {
      if (hex.length === 4)
        hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
      return (
        { bg: "background-color", text: "color", border: "border-color" }[
          kind
        ] +
        ":" +
        hex +
        (alpha
          ? Math.round((Number(alpha) * 255) / 100)
              .toString(16)
              .padStart(2, "0")
          : "")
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
export function utilities(classes, cdn, missing, colors = new Map()) {
  const widths = { "": 0, sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 };
  const rules = [];
  for (const token of classes) {
    const match = /^(?:(sm|md|lg|xl|2xl):)?([\w./#\[\]%-]+)$/.exec(token);
    if (!match) continue;
    const css = utility(match[2], colors);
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
    "<style data-roll-utilities>@layer rolluiBase{*,::before,::after{box-sizing:border-box;border:0 solid #ddd}body,h1,h2,h3,h4,p,ul,figure{margin:0}body{line-height:1.5;font-family:system-ui,sans-serif}img,svg{max-width:100%;height:auto}button,input,textarea,select{font:inherit;max-width:100%}button,input{padding:0}body.overflow-hidden:has(main form){overflow-y:auto}main > div:has(form){min-height:fit-content}h1,h2,h3{line-height:1.2}" +
    rules
      .sort(([a], [b]) => a - b)
      .map(([w, r]) => (w ? "@media(min-width:" + w + "px){" + r + "}" : r))
      .join("") +
    "}</style>"
  );
}
