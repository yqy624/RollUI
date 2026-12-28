import { colors } from "./engine.js";
import { buildStyle, sizes } from "./templates.js";
import { choices } from "./library.js";
import galaxy from "./galaxy.json";

export const modes = ["mix", "visual", "component", "layout"];
export function check(test, msg = "数据无效或版本不兼容") {
  if (!test) throw Error(msg);
}
function index(n, size) {
  check(Number.isInteger(n) && n >= 0 && n < size);
  return n;
}
export function pack(v) {
  if (!v) return null;
  if (v.local) return [v.source];
  return [
    modes.indexOf(v.mode),
    v.id,
    v.asset,
    colors.findIndex((p) => p[0] === v.pal[0]),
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
    pal: colors[index(p, colors.length)],
    prior: unpack(g, under, depth + 1),
  });
}
export function snapshot(s) {
  return {
    stage: s.stage ? colors.findIndex((p) => p[0] === s.stage[0]) : undefined,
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
  const values = t.values.map((v, i) => unpack(groups[i], v));
  return {
    stage: t.stage == null ? undefined : colors[index(t.stage, colors.length)],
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
