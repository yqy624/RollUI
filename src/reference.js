import { contrast } from "./theme.js";
import { add } from "./handoff.js";
import { english } from "./i18n.js";
const say = (a, b) => (english() ? b : a);
const hex = (rgb) =>
  "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
const rgb = (c) =>
  c
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
const mix = (a, b, w) =>
  hex(rgb(a).map((v, i) => v + ((rgb(b)[i] - v) * w) / 100));
export function legible(p) {
  if (contrast(p[0], p[1]) < 4.5)
    p[0] =
      contrast("#000", p[1]) > contrast("#fff", p[1]) ? "#000000" : "#ffffff";
  if (contrast(p[0], p[3]) < 4.5) p[3] = p[1];
  return p;
}
export function blendPalette(original, r) {
  return legible(r.palette.map((c, i) => mix(original[i], c, r.colors)));
}
// Quantize a small opaque raster, then use actual cluster means for swatches.
function extract(canvas) {
  const small = document.createElement("canvas");
  small.width = 96;
  small.height = 64;
  const c = small.getContext("2d");
  c.drawImage(canvas, 0, 0, 96, 64);
  const data = c.getImageData(0, 0, 96, 64).data,
    bins = new Map();
  let light = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [a, b, c] = data.subarray(i, i + 3);
    if (a * 0.21 + b * 0.72 + c * 0.07 > 145) light++;
    const key = (a >> 5) * 64 + (b >> 5) * 8 + (c >> 5);
    const bin = bins.get(key) || [0, 0, 0, 0];
    bin[0] += a;
    bin[1] += b;
    bin[2] += c;
    bin[3]++;
    bins.set(key, bin);
  }
  const sorted = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 12);
  const colors = sorted.map((bin) =>
    hex(bin.slice(0, 3).map((n) => n / bin[3])),
  );
  const paper = colors[0],
    ink = colors.find((s) => contrast(s, paper) >= 4.5) || "#181818";
  const score = (s, i) =>
    (Math.max(...rgb(s)) - Math.min(...rgb(s))) * Math.sqrt(sorted[i][3]);
  const accent = colors.reduce((a, b, i) =>
    score(b, i) > score(a, colors.indexOf(a)) ? b : a,
  );
  return {
    light: Math.round(light / 61.44),
    palette: legible([
      ink,
      paper,
      accent,
      mix(paper, "#ffffff", 10),
      mix(paper, ink, 20),
    ]),
    colors: 100,
    layout: 0,
    components: 0,
    columns: 2,
    radius: 16,
  };
}
export function referencePanel(d, host, changed) {
  const box = add(host, "details", null, "goalReference");
  add(
    box,
    "summary",
    say("参考图 · 本地提色与裁剪", "Reference · crop & sample locally"),
  );
  const input = add(box, "input", null, "refFile");
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  const help = add(
    box,
    "p",
    say(
      "拖入 PNG、JPEG 或 WebP。只借配色时保留当前布局和组件。",
      "Drop a PNG, JPEG or WebP. Color alone keeps current layout and components.",
    ),
  );
  const body = add(box, "div");
  body.hidden = true;
  const canvas = add(body, "canvas", null, "refCrop");
  const crop = add(body, "div");
  crop.className = "refRanges";
  const palette = add(body, "div", null, "refSwatches");
  const strength = add(body, "div");
  strength.className = "refRanges";
  const tuning = add(body, "div", null, "refTuning");
  add(
    tuning,
    "p",
    say(
      "本地提取配色。列数和圆角可手动设置，或采用视觉模型估计。",
      "Colors are sampled locally. Set columns and radius manually or use a vision model estimate.",
    ),
  );
  const controls = {};
  for (const [key, title, options] of [
    ["columns", say("目标列数", "Columns"), [1, 2, 3, 4]],
    ["radius", say("目标圆角 px", "Radius px"), [0, 8, 16, 24]],
  ]) {
    const l = add(tuning, "label", title);
    const select = (controls[key] = add(l, "select", null, "ref-" + key));
    for (const v of options) select.add(new Option(String(v), v));
    select.onchange = () => {
      reference[key] = Number(select.value);
      changed();
    };
  }
  const reset = add(body, "button", say("移除参考", "Remove reference"));
  let reference,
    bitmap,
    revision = 0;
  const sliders = {};
  function range(parent, key, title, min, max, value) {
    const l = add(parent, "label", title),
      s = add(l, "input", null, "ref-" + key),
      out = add(l, "output");
    s.type = "range";
    s.min = min;
    s.max = max;
    s.value = value;
    sliders[key] = s;
    s.oninput = () => {
      out.value = s.value + "%";
      if (parent === crop) sample();
      else {
        reference[key] = Number(s.value);
        tuning.hidden = !reference.layout && !reference.components;
      }
      changed();
    };
    out.value = value + "%";
  }
  range(crop, "zoom", say("放大", "Zoom"), 100, 400, 100);
  range(crop, "x", say("水平", "Pan X"), 0, 100, 50);
  range(crop, "y", say("垂直", "Pan Y"), 0, 100, 50);
  for (const [k, label] of [
    ["colors", say("配色", "Colors")],
    ["layout", say("布局", "Layout")],
    ["components", say("组件", "Components")],
  ])
    range(strength, k, label, 0, 100, k === "colors" ? 100 : 0);
  function display() {
    body.hidden = !reference;
    if (!reference) return;
    box.open = true;
    crop.hidden = canvas.hidden = !bitmap;
    tuning.hidden = !reference.layout && !reference.components;
    for (const [key, select] of Object.entries(controls))
      select.value = reference[key];
    palette.replaceChildren();
    for (const color of reference.palette) {
      const swatch = add(palette, "span");
      swatch.style.background = color;
      swatch.title = color;
    }
    add(palette, "small", say("亮区 ", "Light ") + reference.light + "%");
    for (const key of ["colors", "layout", "components"]) {
      const s = sliders[key];
      s.value = reference[key];
      s.nextElementSibling.value = s.value + "%";
    }
  }
  function sample() {
    if (!bitmap) return;
    const { width: w, height: h } = bitmap;
    const scale = 100 / Number(sliders.zoom.value);
    const ratio = Math.min(1, 768 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      bitmap,
      (w * (1 - scale) * sliders.x.value) / 100,
      (h * (1 - scale) * sliders.y.value) / 100,
      w * scale,
      h * scale,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const r = extract(canvas);
    reference = { ...(reference || r), palette: r.palette, light: r.light };
    display();
  }
  async function open(file) {
    const token = ++revision;
    try {
      if (
        !file ||
        file.size > 12 * 1024 * 1024 ||
        !input.accept.split(",").includes(file.type)
      )
        throw Error();
      const b = await createImageBitmap(file);
      if (token !== revision || !d.open) {
        b.close();
        return;
      }
      bitmap?.close();
      bitmap = b;
      reference = null;
      for (const key of ["zoom", "x", "y"]) {
        const s = sliders[key];
        s.value = key === "zoom" ? 100 : 50;
        s.nextElementSibling.value = s.value + "%";
      }
      sample();
      changed();
    } catch {
      help.textContent = say(
        "请使用 12 MB 内的有效图片",
        "Choose a valid image up to 12 MB",
      );
    }
  }
  input.onchange = () => {
    open(input.files[0]);
    input.value = "";
  };
  d.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    open(e.dataTransfer.files[0]);
  };
  d.addEventListener("close", () => {
    revision++;
    bitmap?.close();
  });
  function set(r, keep = false) {
    if (!keep || !r) {
      revision++;
      bitmap?.close();
      bitmap = null;
    }
    reference = r ? { ...r } : null;
    display();
  }
  reset.onclick = () => {
    set(null);
    changed();
  };
  return {
    set,
    read: () => reference,
    image: () => (bitmap ? canvas.toDataURL("image/png") : null),
  };
}
