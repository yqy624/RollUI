import { interact } from "./interaction.js";
import { crosses, outlines, fields, fieldHints } from "./blueprint-fields.js";
import {
  analyze,
  identity,
  nodes,
  rect,
  restoreTree,
} from "./blueprint-layout.js";
import { english } from "./i18n.js";
export const say = (zh, en) => (english() ? en : zh);
export const element = (tag, parent, text) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  parent?.append(el);
  return el;
};
const percent = (v, total) => (100 * v) / total + "%";
export function place(el, n, b) {
  Object.assign(el.style, {
    left: percent(b.x, n.w),
    top: percent(b.y, n.h),
    width: percent(b.w, n.w),
    height: percent(b.h, n.h),
  });
}
const maxBytes = 12 * 1024 * 1024;
function dimensions(w, h) {
  if (!w || !h || w > 16384 || h > 16384 || w * h > 16000000)
    throw Error("size");
}
export async function raster(file) {
  if (!file.size || file.size > maxBytes) throw Error("size");
  const header = new DataView(await file.slice(0, 32).arrayBuffer());
  const sig = header.getUint32(0);
  if (sig === 0x89504e47)
    dimensions(header.getUint32(16), header.getUint32(20));
  else if (
    sig >>> 8 !== 0xffd8ff &&
    !(sig === 0x52494646 && header.getUint32(8) === 0x57454250)
  )
    throw Error("format");
  const bitmap = await createImageBitmap(file);
  const canvas = element("canvas");
  try {
    dimensions(bitmap.width, bitmap.height);
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas
      .getContext("2d", { willReadFrequently: true })
      .drawImage(bitmap, 0, 0);
  } finally {
    bitmap.close();
  }
  return canvas;
}

export async function readDesign(file) {
  let project;
  if (/\.rollui-design\.json$/i.test(file.name)) {
    if (file.size > 24 * 1024 * 1024) throw Error("size");
    project = JSON.parse(await file.text());
    if (
      project?.version !== "rollui-design-1" ||
      typeof project.image !== "string"
    )
      throw Error("format");
    file = new Blob([
      Uint8Array.from(atob(project.image), (c) => c.charCodeAt(0)),
    ]);
  }
  const source = await raster(file);
  const { width: w, height: h } = source;
  const image = source.getContext("2d").getImageData(0, 0, w, h);
  const original = analyze(image);
  const pixels = new Uint32Array(image.data.buffer);
  const cache = new Map();
  const color = (x, y) =>
    "#" +
    Array.from(image.data.subarray((y * w + x) * 4, (y * w + x) * 4 + 3), (c) =>
      c.toString(16).padStart(2, "0"),
    ).join("");
  function asset(n) {
    const key = identity(n);
    if (cache.has(key)) return cache.get(key);
    const canvas = element("canvas");
    canvas.width = n.w;
    canvas.height = n.h;
    canvas
      .getContext("2d")
      .drawImage(source, n.x, n.y, n.w, n.h, 0, 0, n.w, n.h);
    const url = canvas.toDataURL();
    canvas.width = 0;
    if (url === "data:,") throw Error("size");
    cache.set(key, url);
    return url;
  }
  function prune(root) {
    const used = new Set(nodes(root).map(identity));
    for (const k of cache.keys()) if (!used.has(k)) cache.delete(k);
  }
  // Look for a filled rectangle surrounded by uniform padding. Keep complex
  // graphics in their own PNG. Plain rectangles can be drawn entirely in CSS.
  function inspect(n) {
    const bg = pixels[n.y * w + n.x];
    let l = n.w,
      r = -1,
      t = n.h,
      b = -1;
    for (let y = 0; y < n.h; y++)
      for (let x = 0; x < n.w; x++) {
        if (pixels[(n.y + y) * w + n.x + x] === bg) continue;
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = y;
      }
    if (r < 0) return { solid: true };
    const box = rect(l, t, r - l + 1, b - t + 1);
    const fill = pixels[(n.y + t) * w + n.x + Math.floor((l + r) / 2)];
    let flat = fill !== bg,
      coverage = 0;
    for (let y = t; y <= b; y++)
      for (let x = l; x <= r; x++) {
        if (pixels[(n.y + y) * w + n.x + x] === fill) coverage++;
        else flat = false;
      }
    const looksButton =
      fill !== bg &&
      box.h >= 26 &&
      box.h <= 78 &&
      box.w >= box.h * 1.65 &&
      box.w <= 460 &&
      coverage > box.w * box.h * 0.65;
    return { box, solid: flat, looksButton };
  }
  const features = new Map();
  function feature(n) {
    const key = identity(n);
    if (!features.has(key)) features.set(key, inspect(n));
    return features.get(key);
  }
  function action(n, type, box = rect(0, 0, n.w, n.h)) {
    const fill = color(n.x + box.x, n.y + box.y);
    const light =
      parseInt(fill.slice(1, 3), 16) * 0.3 +
        parseInt(fill.slice(3, 5), 16) * 0.6 +
        parseInt(fill.slice(5), 16) * 0.1 >
      140;
    return {
      type,
      box,
      label: "",
      detail: "",
      fill,
      color: light ? "#202020" : "#ffffff",
      size: Math.max(12, Math.min(36, Math.round(box.h * 0.45))),
    };
  }
  for (const n of nodes(original)) {
    if (n.children) continue;
    const { looksButton, box } = feature(n);
    if (looksButton) n.controls = [action(n, "toggle", box)];
    else {
      const detected = fields(image, n);
      if (detected.length)
        n.controls = detected.map(({ type, box }) => action(n, type, box));
    }
  }
  for (const n of nodes(original))
    for (const a of n.controls || []) a.detected = true;
  const tree = project
    ? restoreTree(project.tree, w, h)
    : structuredClone(original);
  async function save(tree) {
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.readAsDataURL(file);
    });
    return JSON.stringify({ version: "rollui-design-1", image, tree });
  }
  const paint = (x, y) =>
    "#" +
    [...image.data.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
  const measure = element("canvas").getContext("2d");
  function fitText(a, text) {
    const lines = text.split("\n");
    measure.font =
      (a.type === "heading" ? "700 " : "400 ") + a.size + "px system-ui";
    const width = Math.max(
      ...lines.map((line) => measure.measureText(line).width),
      1,
    );
    return Math.min(
      a.size,
      (a.size * a.box.w * 0.96) / width,
      a.box.h / (1.18 * lines.length),
    );
  }
  function render(root, edit = false, live = false) {
    const hints = fieldHints(nodes(root));
    const page = element("div");
    page.className = "bp-page";
    page.style.maxWidth = w + "px";
    page.style.aspectRatio = w + "/" + h;
    const parts = new Map();
    function draw(n, parent) {
      const form =
        live &&
        n.controls?.some((a) => ["input", "password"].includes(a.type)) &&
        n.controls.some(
          (a) =>
            ["hotspot", "button"].includes(a.type) ||
            (a.detected && a.type === "toggle"),
        );
      const tile = element(form ? "form" : "div", parent);
      if (form) {
        tile.autocomplete = "off";
        tile.noValidate = true;
      }
      tile.className = "bp-part";
      parts.set(tile, n);
      if (n.children) {
        const x = n.axis === "x";
        const tracks = [];
        const gaps = n.gaps;
        let spacerColor;
        if (gaps) {
          const first = [...n.children].sort(
            (a, b) => a[n.axis] - b[n.axis],
          )[1];
          const at = first[n.axis] - gaps[1][0];
          spacerColor = paint(x ? at : n.x, x ? n.y : at);
        }
        function spacer(size) {
          if (!size) return;
          tracks.push(size + "fr");
          const space = element("div", tile);
          space.style[x ? "gridColumn" : "gridRow"] = tracks.length;
          space.style.backgroundColor = spacerColor;
        }
        let gap = 0;
        n.children.forEach((child, i) => {
          if (gaps) gap += gaps[i][0];
          spacer(gap);
          tracks.push((x ? child.w : child.h) + "fr");
          const part = draw(child, tile);
          part.style[x ? "gridColumn" : "gridRow"] = tracks.length;
          gap = gaps?.[i][1] || 0;
        });
        spacer(gap);
        tile.style[x ? "gridTemplateColumns" : "gridTemplateRows"] =
          tracks.join(" ");
        return tile;
      }
      tile.dataset.tile = identity(n);
      const { solid, box } = feature(n);
      const fallback = say("组件 ", "Component ") + parts.size;
      if (solid) {
        tile.style.backgroundColor = paint(n.x, n.y);
        if (box) {
          const layer = element("div", tile);
          layer.style.position = "absolute";
          place(layer, n, box);
          layer.style.backgroundColor = paint(n.x + box.x, n.y + box.y);
        }
      } else if (
        !n.controls?.some(
          (a) =>
            ["heading", "text", "button"].includes(a.type) &&
            a.box.w === n.w &&
            a.box.h === n.h,
        )
      ) {
        const img = element("img", tile);
        img.alt = n.controls?.length ? "" : fallback;
        img.draggable = false;
        img.src = asset(n);
      }
      for (const [index, a] of (n.controls || []).entries()) {
        const hint = hints.get(a);
        const hintText = {
          login: say("登录", "Sign in"),
          submit: say("提交", "Submit"),
          account: say("账号", "Account"),
          password: say("密码", "Password"),
          detail: say("查看详情", "Details"),
        };
        const name =
          a.label || hintText[hint] || fallback + " · " + (index + 1);
        const guess = live && a.type === "toggle" && a.detected;
        const type = guess ? "hotspot" : a.type,
          label = a.label;
        const behavior = guess ? hint : a.behavior || "auto";
        const tag =
          {
            password: "input",
            select: "select",
            input: "input",
            heading: "h2",
            text: "p",
            toggle: "input",
          }[type] || "button";
        const control = element(edit ? "div" : tag, tile);
        control.className =
          "bp-control bp-" + type + (type === "password" ? " bp-input" : "");
        if (!edit) {
          if (type === "note") control.dataset.act = "detail";
          control.dataset.index = index;
          if (control.localName === "button")
            control.type = ["login", "submit", "search"].includes(behavior)
              ? "submit"
              : "button";
          if (behavior !== "auto") control.dataset.act = behavior;
          if (a.detail) control.dataset.detail = a.detail;
          if (type === "select") {
            (
              a.detail ||
              say("请选择|选项一|选项二", "Select|Option 1|Option 2")
            )
              .split("|")
              .forEach((item) => element("option", control, item));
          }
        }
        control.setAttribute("aria-label", name);
        place(control, n, a.box);
        control.style.fontSize = (100 * a.size) / w + "cqw";
        if (["heading", "text", "button"].includes(type)) {
          control.textContent = label || say("文字", "Text");
          control.style.fontSize =
            (100 * fitText(a, control.textContent)) / w + "cqw";
          control.style.background = a.fill;
          control.style.color = a.color;
        }
        if (edit) {
          control.dataset.index = index;
          continue;
        }
        if (type === "input" || type === "password") {
          if (type === "password" || (live && hint === "password"))
            control.type = "password";
          if (hint === "account" || hint === "password" || type === "password")
            control.required = true;
          if (control.type !== "password") control.type = "text";
          control.autocomplete =
            control.type === "password" ? "new-password" : "off";
          control.placeholder = " ";
        }
        if (type === "toggle") control.type = "checkbox";
        if (
          ["zoom", "note", "button", "hotspot"].includes(type) &&
          (!live ||
            type === "zoom" ||
            (root.variant === undefined &&
              (type === "note" ||
                (type === "button" && behavior === "auto" && a.detail))))
        ) {
          const pop = element("div", tile);
          pop.id = "detail-" + identity(n) + "-" + index;
          pop.setAttribute("popover", "auto");
          pop.className = "bp-detail";
          control.setAttribute("popovertarget", pop.id);
          const close = element("button", pop, say("关闭", "Close"));
          close.setAttribute("popovertarget", pop.id);
          if (type === "zoom") {
            const img = element("img", pop);
            img.src = asset(
              rect(n.x + a.box.x, n.y + a.box.y, a.box.w, a.box.h),
            );
            img.alt = name;
          }
          element("p", pop, (type === "button" && a.detail) || label || name);
        }
      }
      return tile;
    }
    draw(root, page);
    return { page, parts };
  }
  function html(root, live = false, demo = false) {
    const { page } = render(root, false, live);
    const code = demo
      ? "<script>(" +
        interact.toString() +
        ")(document,document.body," +
        (root.variant || 0) +
        ",{design:true})</script>"
      : "";

    return (
      '<!doctype html><html lang="' +
      (english() ? "en" : "zh-CN") +
      '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; ' +
      (demo ? "script-src 'unsafe-inline'; " : "") +
      "style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'\"><title>RollUI</title><style>body{margin:0;font-family:system-ui,sans-serif}" +
      pageStyle +
      "</style><main>" +
      page.outerHTML +
      "</main>" +
      code +
      "</html>"
    );
  }
  let boundaries, icons;
  function closeIcons(){return icons??=crosses(image);}
  function hints(){
    return boundaries??=outlines(image);
  }
  function crop(n, b) {
    const c = element("canvas");
    const scale = Math.min(1, 1536 / Math.max(b.w, b.h));
    c.width = Math.max(1, Math.round(b.w * scale));
    c.height = Math.max(1, Math.round(b.h * scale));
    c.getContext("2d").drawImage(
      source,
      n.x + b.x,
      n.y + b.y,
      b.w,
      b.h,
      0,
      0,
      c.width,
      c.height,
    );
    return c.toDataURL();
  }
  return {
    tree,
    original,
    source,
    render,
    html,
    save,
    action,
    prune,
    crop,hints,closeIcons,
    fitText,
  };
}

// The editor and downloaded HTML use the same, script-free layout.
export const pageStyle = `
.bp-page{container-type:inline-size;position:relative;margin:auto;width:100%;isolation:isolate}
.bp-page>.bp-part,.bp-part>img{position:absolute;inset:0;width:100%;height:100%}
.bp-part{margin:0;position:relative;display:grid;min-width:0;min-height:0;overflow:hidden;grid-template: minmax(0,1fr)/minmax(0,1fr)}
.bp-control{position:absolute;appearance:none;box-sizing:border-box;padding:0;border:0;margin:0;border-radius:0;background:transparent;cursor:pointer}
.bp-input{cursor:text}
.bp-select{color:#242424;background:white}
.bp-control.bp-hotspot{cursor:pointer}
input.bp-input:focus,input.bp-input:not(:placeholder-shown){background:white;color:#111;padding:0 .5em;clip-path:inset(2px 0 round 3px)}
.bp-heading,.bp-text,.bp-button{display:grid;place-items:center;white-space:pre-wrap;overflow:auto;overflow-wrap:anywhere;text-align:center;line-height:1.15;font-family:system-ui,sans-serif;font-weight:400}
.bp-heading,.bp-text{cursor:text}
.bp-heading{font-weight:700}
.bp-control:is(input,button):is(:hover,:focus-visible){outline:2px solid #255edd;outline-offset:-2px}
.bp-toggle:checked{box-shadow:inset 0 0 0 3px #2259da;background:#2259da22}
.bp-toggle:checked:after{content:"✓";position:absolute;right:2px;top:2px;color:white;background:#2259da;border-radius:50%;font: bold 14px/20px system-ui;width:20px;text-align:center}
.bp-detail{max-width:90vw;max-height:90vh;padding:16px;border:0;border-radius:14px;overflow:auto;overflow-wrap:anywhere;white-space:pre-wrap}
.bp-detail::backdrop{background:#1118}
.bp-detail img{display:block;max-width:100%;margin-top:8px}
.bp-detail button{border:0;border-radius:8px;padding:8px 16px;cursor:pointer}
`;
