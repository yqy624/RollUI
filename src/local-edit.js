// Targets are positions in the sanitized, unpainted document. Never reuse
// them across different pages. Only these bounded values can reach CSS.
export const limit = 48;
export const fields = ["padding", "gap", "radius", "flow"];
export function readEdits(list) {
  if (list === undefined) return;
  if (!Array.isArray(list) || list.length > limit) throw Error("Invalid edits");
  const seen = new Set();
  return list.map((row) => {
    const { index, tag, phone } = row;
    const key = index + "/" + phone;
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index > 1000000 ||
      typeof tag !== "string" ||
      !/^[a-z][a-z0-9-]{0,62}$/.test(tag) ||
      typeof phone !== "boolean" ||
      seen.has(key) ||
      !fields.some((f) => Object.hasOwn(row, f)) ||
      Object.keys(row).some(
        (f) => !["index", "tag", "phone", ...fields].includes(f),
      )
    )
      throw Error("Invalid edit target");
    seen.add(key);
    for (const f of fields)
      if (Object.hasOwn(row, f)) {
        const v = row[f];
        if (
          f === "flow"
            ? !["wrap", "stack"].includes(v)
            : !(Number.isInteger(v) && v >= 0 && v <= 64)
        )
          throw Error("Invalid edit value");
      }
    return { ...row };
  });
}
export function edited(list = [], patch) {
  const next = list.filter(
    (r) => r.index !== patch.index || r.phone !== patch.phone,
  );
  if (fields.some((f) => Object.hasOwn(patch, f))) next.push(patch);
  return readEdits(next);
}
export function declarations(row) {
  const out = {};
  if (row.flow)
    Object.assign(out, {
      display: "flex",
      "flex-direction": row.flow === "stack" ? "column" : "row",
      "flex-wrap": row.flow === "stack" ? "nowrap" : "wrap",
    });
  if (row.gap != null) out.gap = row.gap + "px";
  if (row.padding != null) out.padding = row.padding + "px";
  if (row.radius != null) out["border-radius"] = row.radius + "px";
  return out;
}
export function applyEdits(doc, nodes, list) {
  const restore = [];
  if (!list?.length) return () => {};
  const sheet = doc.createElement("style");
  const marker = "data-local-" + crypto.randomUUID().slice(0, 8);
  const rules = [];
  const targets = new Map();
  for (const row of list) {
    const el = nodes[row.index];
    if (!el || el.localName !== row.tag || !el.isConnected || !el.style)
      continue;
    if (!targets.has(el)) targets.set(el, {});
    targets.get(el)[row.phone ? "phone" : "all"] = declarations(row);
  }
  for (const [el, { phone = {}, all = {} }] of targets) {
    const old = el.getAttribute("style");
    const id = restore.length;
    const selector = "[" + marker + '="' + id + '"]';
    const rule = [];
    for (const [key, value] of Object.entries(all))
      el.style.setProperty(key, value, "important");
    for (const [key, value] of Object.entries(phone)) {
      // Keep existing inline declarations (including important) outside the
      // breakpoint. Never interpolate user-provided CSS into the stylesheet.
      const base = el.style.getPropertyValue(key);
      if (base && el.style.getPropertyPriority(key) === "important") {
        const variable = "--" + marker + "-" + id + "-" + key;
        el.style.setProperty(
          key,
          "var(" + variable + "," + base + ")",
          "important",
        );
        rule.push(variable + ":" + value + "!important");
      } else rule.push(key + ":" + value + "!important");
    }
    if (rule.length) {
      el.setAttribute(marker, id);
      rules.push(selector.repeat(4) + "{" + rule.join(";") + "}");
    }
    restore.push(() => {
      el.removeAttribute(marker);
      if (old === null) el.removeAttribute("style");
      else el.setAttribute("style", old);
    });
  }
  if (rules.length) {
    sheet.textContent = "@media(max-width:640px){" + rules.join("\n") + "}";
    doc.head.append(sheet);
  }
  return () => {
    sheet.remove();
    for (const reset of restore) reset();
  };
}
