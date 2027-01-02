import { readEdits } from "./local-edit.js";
import { normalize } from "./intent.js";
import { colors, vibes } from "./engine.js";
import { buildStyle, sizes } from "./templates.js";
import { choices } from "./library.js";
import { contrast } from "./theme.js";
import galaxy from "./galaxy.json";

export const modes = ["mix", "visual", "component", "layout"];
export function check(test, msg = "数据无效或版本不兼容") {
  if (!test) throw Error(msg);
}
function index(n, size) {
  check(Number.isInteger(n) && n >= 0 && n < size);
  return n;
}
function packPalette(pal) {
  const id = colors.findIndex((p) => p.every((v, i) => v === pal[i]));
  return id < 0 ? pal.slice() : id;
}
function readPalette(p) {
  if (!Array.isArray(p)) return colors[index(p, colors.length)];
  check(
    p.length === 5 &&
      p.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)),
  );
  check(contrast(p[0], p[1]) >= 4.5 && contrast(p[0], p[3]) >= 4.5);
  return p.slice();
}
export const allowedRadii = [undefined, 0, 2, 4, 6, 8, 12, 16, 24];
export const archetypes = ["precision", "editorial", "swiss", "calm"];
export const variances = ["style", "split", "editorial"];
export function packTheme(s) {
  const out = {
    font: s.font,
    radius: s.radius,
    density: s.density,
    stage: s.stage && packPalette(s.stage),
    vibe: s.vibe,
    brand: s.brand || undefined,
    paletteLocked: s.paletteLocked || undefined,
  };
  if (s.deslop) out.deslop = true;
  if (s.washCopy) out.washCopy = true;
  if (s.stripEmoji === false) out.stripEmoji = false;
  if (s.unboxCards === false) out.unboxCards = false;
  if (s.allowFx) out.allowFx = true;
  if (s.archetype) out.archetype = s.archetype;
  if (s.variance) out.variance = s.variance;
  return out;
}
export function readTheme(t) {
  if (t.font !== undefined) index(t.font, 6);
  check(allowedRadii.includes(t.radius));
  check([undefined, "compact", "balanced", "airy"].includes(t.density));
  check(t.vibe === undefined || vibes.includes(t.vibe));
  check(t.paletteLocked === undefined || typeof t.paletteLocked === "boolean");
  check(t.deslop === undefined || typeof t.deslop === "boolean");
  check(t.washCopy === undefined || typeof t.washCopy === "boolean");
  check(t.stripEmoji === undefined || typeof t.stripEmoji === "boolean");
  check(t.unboxCards === undefined || typeof t.unboxCards === "boolean");
  check(t.allowFx === undefined || typeof t.allowFx === "boolean");
  check(t.archetype === undefined || archetypes.includes(t.archetype));
  check(t.variance === undefined || variances.includes(t.variance));
  const stage = t.stage == null ? undefined : readPalette(t.stage);
  check(
    t.brand === undefined ||
      (typeof t.brand === "string" &&
        /^#[0-9a-f]{6}$/i.test(t.brand) &&
        stage?.[2] === t.brand),
  );
  const out = {
    font: t.font,
    radius: t.radius,
    density: t.density,
    stage,
    vibe: t.vibe,
    brand: t.brand,
    paletteLocked: !!t.paletteLocked,
  };
  if (t.deslop) out.deslop = true;
  if (t.washCopy) out.washCopy = true;
  if (t.stripEmoji === false) out.stripEmoji = false;
  if (t.unboxCards === false) out.unboxCards = false;
  if (t.allowFx) out.allowFx = true;
  if (t.archetype) out.archetype = t.archetype;
  if (t.variance) out.variance = t.variance;
  return out;
}
export function pack(v) {
  if (!v) return null;
  if (v.local) return [v.source];
  return [
    modes.indexOf(v.mode),
    v.id,
    v.asset,
    packPalette(v.pal),
    v.num,
    v.source ?? null,
    pack(v.prior),
  ];
}
export function unpack(g, t, depth = 0) {
  if (t === null) return null;
  check(Array.isArray(t) && depth <= 1);
  const allowed = choices(g.role);
  if (t.length === 1) {
    check(allowed.includes(t[0]));
    return { local: true, source: t[0] };
  }
  check(t.length === 7);
  const [m, id, asset, p, num, source, under] = t;
  const mode = modes[index(m, 4)];
  index(id, Object.hasOwn(sizes, g.role) ? sizes[g.role] : 6);
  index(asset, galaxy.length);
  index(num, 6);
  check(source === null || allowed.includes(source));
  check(under === null || mode === "visual");
  return buildStyle(g, {
    mode,
    id,
    asset,
    num,
    source,
    pal: readPalette(p),
    prior: unpack(g, under, depth + 1),
  });
}
export function snapshot(s) {
  return {
    ...packTheme(s),
    intent: s.intent,
    edits: readEdits(s.edits),
    tintOnly: s.tintOnly || undefined,
    pins:
      s.vibe && s.locks.length
        ? s.locks.map((i) =>
            s.pins?.[i] ? [packPalette(s.pins[i].pal), s.pins[i].vibe] : null,
          )
        : undefined,
    single: s.single,
    mode: s.mode,
    pct: s.pct,
    locks: s.locks.slice(),
    values: s.values.map(pack),
  };
}
export function restore(t, groups) {
  check(
    typeof t.single === "boolean" &&
      modes.includes(t.mode) &&
      Array.isArray(t.locks) &&
      Array.isArray(t.values) &&
      t.values.length === groups.length &&
      t.locks.length <= groups.length,
  );
  check(
    t.pins === undefined ||
      (Array.isArray(t.pins) && t.pins.length === t.locks.length),
  );
  const intent = t.intent ? normalize(t.intent, groups) : null;
  check(!intent?.blocked && !intent?.ignored.length);
  const values = t.values.map((v, i) => unpack(groups[i], v));
  return {
    ...readTheme(t),
    intent: intent?.goal,
    edits: readEdits(t.edits),
    tintOnly: t.tintOnly === true || undefined,
    pins: Object.fromEntries(
      t.locks.map((i, n) => {
        const pin = t.pins?.[n];
        if (pin == null) return [i, null];
        check(Array.isArray(pin) && pin.length === 2 && vibes.includes(pin[1]));
        return [i, { pal: readPalette(pin[0]), vibe: pin[1] }];
      }),
    ),
    single: t.single,
    mode: t.mode,
    pct: index(t.pct, 101),
    locks: t.locks.map((i) => index(i, groups.length)),
    values,
    plan: null,
  };
}
export async function digest(s) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(s),
  );
  return Array.from(new Uint8Array(bytes).slice(0, 16), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function encode(data) {
  const stream = new Blob([JSON.stringify(data)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  check(bytes.length <= 750000, "搭配过大，请使用项目存档");
  let raw = "";
  for (let i = 0; i < bytes.length; i += 16384)
    raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return (
    "ROLL4-" +
    btoa(raw).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
  );
}
export async function decode(code) {
  check(
    /^ROLL4-[\w-]+$/.test(code) && code.length < 1100000,
    "请输入 ROLL4 搭配码",
  );
  const bytes = Uint8Array.from(
    atob(code.slice(6).replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 4000000) {
      await reader.cancel();
      throw Error("搭配码过大");
    }
    parts.push(value);
  }
  return JSON.parse(await new Blob(parts).text());
}
