import { intersects } from "./blueprint-fields.js";
// Source rectangles never change position. Only sibling order changes. This
// keeps every partition complete even when two siblings differ in size.
export const rect = (x, y, w, h) => ({ x, y, w, h });
export const identity = (n) => [n.x, n.y, n.w, n.h].join("-");
export const nodes = (n) => [n, ...(n.children?.flatMap(nodes) || [])];
export const frozen = (n) => n.locked || n.children?.some(frozen);
export const leafCount = (root) =>
  nodes(root).filter((n) => !n.children).length;
export function divide(n, axis, cuts) {
  const horizontal = axis === "x";
  const end = n[axis] + (horizontal ? n.w : n.h);
  let start = n[axis];
  delete n.gaps;
  n.axis = axis;
  n.children = [...cuts, end].map((stop) => {
    const child = horizontal
      ? rect(start, n.y, stop - start, n.h)
      : rect(n.x, start, n.w, stop - start);
    start = stop;
    return child;
  });
  for (const control of n.controls || []) {
    const { x, y, w, h } = control.box;
    const item = n.children.find(
      (child) =>
        n.x + x >= child.x &&
        n.y + y >= child.y &&
        n.x + x + w <= child.x + child.w &&
        n.y + y + h <= child.y + child.h,
    );
    if (item) {
      item.controls ??= [];
      item.controls.push({
        ...control,
        box: rect(n.x + x - item.x, n.y + y - item.y, w, h),
      });
    }
  }
  delete n.controls;
}

// Reserve uniform gutters as fixed grid tracks. They stay in place when
// a short last row or an outside card trades places with an interior one.
function inset(n, gaps) {
  const key = n.axis === "x" ? "w" : "h";
  n.gaps = gaps;
  n.children.forEach((child, i) => {
    const [before, after] = gaps[i];
    child[n.axis] += before;
    child[key] -= before + after;
  });
}

export function variants(root, max = 4) {
  const result = [],
    seen = new Set();
  const order = (node) => nodes(node).map(identity).join("/");
  seen.add(order(root));
  // Keep rows that belong to one form together. A self-contained form
  // may still move as a whole relative to its illustration.
  function linked(n) {
    if (!n.children) return false;
    let fields = 0,
      buttons = 0;
    for (const child of n.children) {
      const controls = nodes(child).flatMap((part) => part.controls || []);
      if (
        controls.some((a) => ["password", "input", "select"].includes(a.type))
      )
        fields++;
      else if (
        controls.some(
          (a) =>
            a.detected || ["submit", "login", "search"].includes(a.behavior),
        )
      )
        buttons++;
    }
    return fields > 1 || (fields === 1 && buttons > 0);
  }
  function shuffle(n) {
    if (!n.children || n.locked) return;
    const list = n.children;
    if (linked(n)) return list.forEach(shuffle);
    let start = 0;
    for (let i = 0; i < list.length; i++) {
      if (frozen(list[i])) start = i + 1;
      else {
        const other = start + Math.floor(Math.random() * (i - start + 1));
        [list[i], list[other]] = [list[other], list[i]];
      }
    }
    list.forEach(shuffle);
  }
  // Always offer a move when possible, including with a single pair.
  function firstPair(n) {
    if (n.locked || !n.children) return;
    if (
      !linked(n) &&
      n.children.some(
        (child, i) => i && !frozen(child) && !frozen(n.children[i - 1]),
      )
    )
      return n;
    for (const child of n.children) {
      const found = firstPair(child);
      if (found) return found;
    }
  }
  const pair = firstPair(root);
  if (!pair) return [];
  for (let i = 0; i < 32 && result.length < max; i++) {
    const copy = structuredClone(root);
    if (i === 31 && !result.length) {
      const list = nodes(copy).find(
        (n) => identity(n) === identity(pair),
      ).children;
      const j = list.findIndex(
        (c, k) => k && !frozen(c) && !frozen(list[k - 1]),
      );
      [list[j - 1], list[j]] = [list[j], list[j - 1]];
    } else shuffle(copy);
    const key = order(copy);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(copy);
    }
  }
  return result;
}

// Scan for uninterrupted gutters, so lines through text, pictures or a
// card's border are not candidates. Keep adjacent columns in a single row.
export function analyze({ width: w, height: h, data }) {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, w * h);
  const root = rect(0, 0, w, h);
  function cuts(n, axis) {
    const vertical = axis === "x",
      length = vertical ? n.w : n.h;
    const span = vertical ? n.h : n.w;
    const stride = vertical ? w : 1;
    const offset = n.y * w + n.x;
    const blank = new Uint8Array(length);
    const colors = new Map();
    let bg,
      best = 0;
    for (let i = 0; i < length; i++) {
      const at = offset + i * (vertical ? 1 : w),
        p = pixels[at];
      let j = 1;
      for (; j < span; j++) {
        const q = pixels[at + j * stride];
        if (
          p !== q &&
          Math.abs((p & 255) - (q & 255)) +
            Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) +
            Math.abs(((p >> 16) & 255) - ((q >> 16) & 255)) +
            Math.abs((p >>> 24) - (q >>> 24)) >
            18
        )
          break;
      }
      if (j !== span) continue;
      blank[i] = 1;
      const count = (colors.get(p) || 0) + 1;
      colors.set(p, count);
      if (count > best) {
        best = count;
        bg = p;
      }
    }
    // A full-bleed colored bar is a block, not an empty gutter.
    for (let i = 0; i < length; i++) {
      if (blank[i] && pixels[offset + i * (vertical ? 1 : w)] !== bg)
        blank[i] = 0;
    }
    const result = [];
    const minGap = Math.max(
      vertical ? 12 : 9,
      Math.min(28, Math.round(w / 95)),
    );
    const minSize = vertical ? 38 : 26;
    let prev = 0;
    for (let i = 0; i < length;) {
      if (!blank[i]) {
        i++;
        continue;
      }
      const start = i;
      while (blank[i]) i++;
      const mid = Math.floor((i + start) / 2);
      if (
        start &&
        i < length &&
        i - start >= minGap &&
        mid - prev >= minSize &&
        length - mid >= minSize
      ) {
        result.push(n[axis] + mid);
        prev = mid;
      }
    }
    // A gradient can cross a clear vertical gutter. Find the widest
    // uninterrupted low-contrast strip between two substantial columns.
    if (vertical && !result.length && length >= 440 && span >= 180) {
      let start = 0,
        widest = Math.max(20, length * 0.018),
        mid = 0;
      for (let x = 0; x < length; x++) {
        let jumps = 0;
        for (let y = 1; y < span; y++) {
          const at = (offset + x + y * w) * 4;
          const prev = at - w * 4;
          if (
            Math.abs(data[at] - data[prev]) +
              Math.abs(data[at + 1] - data[prev + 1]) +
              Math.abs(data[at + 2] - data[prev + 2]) >
              18 &&
            ++jumps > 2
          )
            break;
        }
        if (jumps <= 2) continue;
        const center = (x + start) >> 1;
        if (
          start > 0 &&
          x - start > widest &&
          center > length * 0.18 &&
          center < length * 0.82
        ) {
          widest = x - start;
          mid = center;
        }
        start = x + 1;
      }
      if (mid) result.push(n.x + mid);
    }
    return result.slice(0, vertical ? 9 : 23);
  }
  // Pass 2 fallback for dark / smooth-gradient SaaS screenshots (#0f172a -> #2e1065)
  // where flat single-color blank gutters do not exist. Only runs when Pass 1 found
  // zero flat-color row cuts on root, preserving 100% of flat-background layouts.
  function darkGradientCuts(n, axis) {
    const vertical = axis === "x",
      length = vertical ? n.w : n.h,
      span = vertical ? n.h : n.w;
    if (length < 140 || span < 120) return [];
    const offset = n.y * w + n.x;
    const step = vertical ? w * 4 : 4;
    // Check average corner/edge luminance or gradient spread so light single-card blocks stay intact
    let lumSum = 0,
      samples = 0;
    for (let s = 0; s < span; s += Math.max(1, Math.floor(span / 16))) {
      const p0 = (offset + (vertical ? s * w : s)) * 4;
      lumSum += 0.299 * data[p0] + 0.587 * data[p0 + 1] + 0.114 * data[p0 + 2];
      samples++;
    }
    const avgLum = samples ? lumSum / samples : 255;
    if (avgLum > 135) return [];

    const smooth = new Uint8Array(length);
    const divider = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      const base = (offset + i * (vertical ? 1 : w)) * 4;
      let jumps = 0;
      let lineContrast = 0;
      for (let j = 3; j < span; j++) {
        const at = base + j * step;
        const prev = at - 3 * step;
        const d =
          Math.abs(data[at] - data[prev]) +
          Math.abs(data[at + 1] - data[prev + 1]) +
          Math.abs(data[at + 2] - data[prev + 2]);
        if (d > 14 && ++jumps > 2) break;
        if (!vertical && i > 1 && i < length - 2) {
          const above = at - w * 4;
          if (
            Math.abs(data[at] - data[above]) +
              Math.abs(data[at + 1] - data[above + 1]) +
              Math.abs(data[at + 2] - data[above + 2]) >=
            15
          )
            lineContrast++;
        }
      }
      if (jumps <= 1) {
        smooth[i] = 1;
        if (!vertical && lineContrast > span * 0.72) divider[i] = 1;
      }
    }
    const result = [];
    const minGap = vertical ? 12 : 8;
    const minSize = vertical ? 56 : 36;
    let prev = 0;
    for (let i = 0; i < length; ) {
      if (!smooth[i]) {
        i++;
        continue;
      }
      const start = i;
      let hasDivider = false;
      while (i < length && smooth[i]) {
        if (divider[i]) hasDivider = true;
        i++;
      }
      const mid = Math.floor((i + start) / 2);
      if (
        start > 0 &&
        i < length &&
        (i - start >= minGap || hasDivider) &&
        mid - prev >= minSize &&
        length - mid >= minSize
      ) {
        result.push(n[axis] + mid);
        prev = mid;
      }
    }
    return result.slice(0, vertical ? 9 : 15);
  }
  function partition(n, axis, points) {
    divide(n, axis, points);
    const x = axis === "x";
    const bg = pixels[x ? n.y * w + points[0] : points[0] * w + n.x];
    function trim(child, reverse) {
      const length = x ? child.w : child.h;
      const span = x ? child.h : child.w;
      const base = child.y * w + child.x;
      for (let i = 0; i < length; i++) {
        const a = base + (reverse ? length - 1 - i : i) * (x ? 1 : w);
        for (let j = 0; j < span; j++) {
          if (pixels[a + j * (x ? w : 1)] !== bg) return Math.max(0, i - 2);
        }
      }
      return 0;
    }
    const gaps = n.children.map((c) => [trim(c, false), trim(c, true)]);
    if (gaps.some(([a, b]) => a || b)) inset(n, gaps);
  }
  let rows = cuts(root, "y");
  const usedDarkFallback = !rows.length;
  if (!rows.length) rows = darkGradientCuts(root, "y");
  if (rows.length) partition(root, "y", rows);
  let count = rows.length + 1;
  for (const row of root.children || [root]) {
    let cols = cuts(row, "x");
    if (usedDarkFallback && cols.length <= 1) {
      const darkCols = darkGradientCuts(row, "x");
      if (darkCols.length > cols.length) cols = darkCols;
    }
    if (cols.length && count + cols.length <= 96) {
      partition(row, "x", cols);
      count += cols.length;
    }
  }
  return root;
}

export const actions = [
  "zoom",
  "note",
  "toggle",
  "input",
  "heading",
  "text",
  "button",
  "password",
  "hotspot",
  "select",
];
export const behaviors = [
  "auto",
  "login",
  "submit",
  "save",
  "search",
  "toggle",
  "cart",
  "menu",
  "tab",
  "delete",
  "detail",
  "reset","refresh","move","share","create","close",
];
export function restoreTree(raw, w, h) {
  let count = 0;
  const check = (valid) => {
    if (!valid) throw Error("layout");
  };
  function read(source, box, depth) {
    check(
      ++count <= 255 &&
        depth <= 12 &&
        source &&
        identity(source) === identity(box),
    );
    if (source.locked) box.locked = true;
    if (!depth && [0, 1, 2, 3].includes(source.variant))
      box.variant = source.variant;
    if (source.children) {
      const { axis, children } = source;
      check(
        ["x", "y"].includes(axis) &&
          Array.isArray(children) &&
          children.length >= 2 &&
          children.length <= 128,
      );
      const sorted = [...children].sort((a, b) => a[axis] - b[axis]);
      const gaps = source.gaps;
      if (gaps)
        check(
          Array.isArray(gaps) &&
            gaps.length === children.length &&
            gaps.every(
              (pair) =>
                Array.isArray(pair) &&
                pair.length === 2 &&
                pair.every((x) => Number.isInteger(x) && x >= 0 && x <= 16384),
            ),
        );
      const cuts = sorted
        .slice(1)
        .map((n, i) => n[axis] - (gaps?.[i + 1][0] || 0));
      check(
        cuts.every(
          (v) => Number.isInteger(v) && v > 0 && v < (axis === "x" ? w : h),
        ),
      );
      divide(box, axis, cuts);
      if (gaps) inset(box, gaps);
      const parts = new Map(box.children.map((n) => [identity(n), n]));
      box.children = children.map((child) => {
        const part = parts.get(identity(child));
        check(part && part.w > 0 && part.h > 0);
        parts.delete(identity(child));
        return read(child, part, depth + 1);
      });
    } else if (source.controls) {
      check(Array.isArray(source.controls) && source.controls.length <= 20);
      box.controls = [];
      for (const {
        type,
        label,
        box: area,
        color,
        fill,
        size,
        detail = "",
        behavior,
        detected,
      } of source.controls) {
        check(behavior === undefined || behaviors.includes(behavior));
        check(typeof detail === "string" && detail.length <= 240);
        check(
          actions.includes(type) &&
            typeof label === "string" &&
            label.length <= 240,
        );
        check(
          [color, fill].every((v) => /^#[0-9a-f]{6}$/i.test(v)) &&
            Number.isInteger(size) &&
            size >= 8 &&
            size <= 200,
        );
        check(
          ["x", "y", "w", "h"].every((k) => Number.isInteger(area[k])) &&
            area.w > 0 &&
            area.h > 0 &&
            area.x >= 0 &&
            area.y >= 0 &&
            area.x + area.w <= box.w &&
            area.y + area.h <= box.h,
        );
        check(!box.controls.some((a) => intersects(a.box, area)));
        box.controls.push({
          type,
          ...(behavior ? { behavior } : {}),
          ...(detected === true ? { detected: true } : {}),
          label,
          detail,
          box: rect(area.x, area.y, area.w, area.h),
          color,
          fill,
          size,
        });
      }
    }
    return box;
  }
  const tree = read(raw, rect(0, 0, w, h), 0);
  check(leafCount(tree) <= 128);
  return tree;
}
