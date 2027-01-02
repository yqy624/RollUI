// Measurements belong to a static, sanitized view. Match across imports by
// unique semantic anchors only. DOM positions are safe within one source.
const controls =
  "button,input:not([type=hidden]),select,textarea,a[href],[role=button],summary";
function keys(el) {
  const kind = el.localName + "|" + (el.getAttribute("role") || "");
  const text =
    el.getAttribute("aria-label") ||
    el.getAttribute("placeholder") ||
    el.textContent.trim().replace(/\s+/g, " ").slice(0, 120);
  const area = el.parentElement?.closest("[id],article,section,form,nav");
  const group =
    area?.id ||
    area?.querySelector("h1,h2,h3,legend")?.textContent.trim().slice(0, 120);
  return [
    el.id && "id:" + el.id,
    el.getAttribute("name") && "name:" + el.getAttribute("name"),
    group && text && JSON.stringify([group, text]),
    text && "text:" + text,
  ]
    .filter(Boolean)
    .map((k) => kind + "|" + k);
}

function inspect(el) {
  const doc = el.ownerDocument,
    win = doc.defaultView;
  const r = el.getBoundingClientRect();
  const visible = !!(
    r.width &&
    r.height &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  );
  const pos = [r.x + win.scrollX, r.y + win.scrollY, r.width, r.height].map(
    Math.round,
  );
  if (!visible) return { visible, pos };
  const style = win.getComputedStyle(el);
  let clip = 0,
    scrolledOut = false;
  for (let p = el.parentElement; p && p !== doc.body; p = p.parentElement) {
    const c = win.getComputedStyle(p),
      b = p.getBoundingClientRect();
    if (
      (/auto|scroll/.test(c.overflowX) &&
        (r.x + r.width / 2 < b.left || r.x + r.width / 2 >= b.right)) ||
      (/auto|scroll/.test(c.overflowY) &&
        (r.y + r.height / 2 < b.top || r.y + r.height / 2 >= b.bottom))
    )
      scrolledOut = true;
    if (/hidden|clip/.test(c.overflowX))
      clip = Math.max(clip, b.left - r.left, r.right - b.right);
    if (/hidden|clip/.test(c.overflowY))
      clip = Math.max(clip, b.top - r.top, r.bottom - b.bottom);
  }
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  const top =
    !scrolledOut &&
    x >= 0 &&
    x < win.innerWidth &&
    y >= 0 &&
    y < win.innerHeight
      ? doc.elementFromPoint(x, y)
      : null;
  const covered =
    top &&
    !el.contains(top) &&
    // An ancestor can win hit-testing through a fixed ::before/::after.
    !(top.shadowRoot && top.contains(el)) &&
    style.pointerEvents !== "none";
  return {
    visible,
    pos,
    clip: clip > 2 ? Math.round(clip) : 0,
    covered: top ? !!covered : null,
    style: [
      style.color,
      style.backgroundColor,
      style.padding,
      style.gap,
      style.borderRadius,
      style.fontSize,
      style.display,
    ].join("|"),
  };
}
export function survey(
  doc,
  nodes,
  protectedIds = [],
  targets = [],
  extraTags = new Set(),
) {
  const records = [],
    byKey = new Map(),
    byIndex = new Map();
  const locked = new Set(protectedIds),
    focus = new Set(targets);
  for (const [i, el] of nodes.entries()) {
    if (
      !el.isConnected ||
      (!locked.has(i) &&
        !focus.has(i) &&
        !el.matches(controls) &&
        !extraTags.has(el.localName))
    )
      continue;
    const row = {
      el,
      index: i,
      tag: el.localName,
      keys: keys(el),
      locked: locked.has(i),
      focus: focus.has(i),
      ...inspect(el),
    };
    for (const key of row.keys) byKey.set(key, byKey.has(key) ? null : row);
    records.push(row);
    byIndex.set(i, row);
  }
  return {
    records,
    byKey,
    byIndex,
    overflow: Math.max(
      0,
      doc.documentElement.scrollWidth - doc.documentElement.clientWidth,
    ),
    doc,
  };
}
function match(a, left, right, same) {
  if (same) return right.byIndex.get(a.index);
  const matches = new Set();
  for (const key of a.keys)
    if (left.byKey.get(key) === a && right.byKey.get(key))
      matches.add(right.byKey.get(key));
  return matches.size === 1 ? [...matches][0] : null;
}
export function compareSurveys(left, right, same = false, manual = new Map()) {
  const results = [];
  const push = (kind, a, b, delta = "", status = "new") =>
    results.push({ kind, a, b, delta, status });
  const known = (x, y) => (y > x ? "new" : y === 0 ? "resolved" : "existing");
  if (left.overflow || right.overflow)
    push(
      "overflow",
      null,
      null,
      left.overflow + " → " + right.overflow + "px",
      known(left.overflow, right.overflow),
    );
  const used = new Set(),
    pairs = new Map(),
    counts = new Map();
  for (const a of left.records) {
    const b = manual.has(a.index)
      ? right.byIndex.get(manual.get(a.index))
      : match(a, left, right, same);
    if (!b) continue;
    pairs.set(a, b);
    counts.set(b, (counts.get(b) || 0) + 1);
  }
  for (const a of left.records) {
    const b = pairs.get(a);
    if (!b || counts.get(b) !== 1) {
      if (a.visible || a.locked || a.focus)
        push("uncertain", a, null, "", "unknown");
      continue;
    }
    used.add(b);
    if (a.visible !== b.visible)
      push("visibility", a, b, "", a.visible ? "new" : "unknown");
    if (!a.visible || !b.visible) continue;
    const offset = Math.max(...a.pos.map((v, i) => Math.abs(v - b.pos[i])));
    if ((a.locked || b.locked) && (offset > 2 || a.style !== b.style))
      push("lock", a, b, offset > 2 ? "Δ " + offset + "px" : "");
    if (a.clip || b.clip)
      push("clip", a, b, a.clip + " → " + b.clip + "px", known(a.clip, b.clip));
    if (a.covered || b.covered)
      push(
        "covered",
        a,
        b,
        "",
        a.covered == null || b.covered == null
          ? "unknown"
          : known(+a.covered, +b.covered),
      );
    if (a.focus || b.focus)
      push(
        "target",
        a,
        b,
        a.pos.slice(2).join("×") + " → " + b.pos.slice(2).join("×"),
        "review",
      );
  }
  for (const b of right.records)
    if (b.visible && !used.has(b)) {
      if (b.covered || b.clip)
        push(b.covered ? "covered" : "clip", null, b, "", "unknown");
      else if (b.focus || b.locked) push("uncertain", null, b, "", "unknown");
    }
  return results;
}
