import { t } from "./i18n.js";
export const originOf = new WeakMap();

// Transfer only temporary numeric handles through the sanitizer. Paths and
// component names stay outside the document, including subsequent exports.
export function sourceMap() {
  const attr = "data-rui-" + crypto.randomUUID(),
    records = [],
    lines = new Map();
  function mark(
    file,
    source,
    offset,
    component,
    tag,
    shared = false,
    loop = false,
  ) {
    if (!lines.has(file)) {
      const starts = [0];
      for (let i = 0; i < source.length; i++)
        if (source[i] === "\n") starts.push(i + 1);
      lines.set(file, starts);
    }
    const starts = lines.get(file);
    let low = 0,
      high = starts.length;
    while (low + 1 < high) {
      const middle = (low + high) >> 1;
      if (starts[middle] <= offset) low = middle;
      else high = middle;
    }
    records.push({
      file,
      component,
      tag,
      line: low + 1,
      column: offset - starts[low] + 1,
      shared,
      loop,
    });
    return String(records.length - 1);
  }
  function bind(doc) {
    const counts = new Map();
    for (const el of doc.querySelectorAll("[" + attr + "]")) {
      const entry = records[+el.getAttribute(attr)];
      el.removeAttribute(attr);
      if (!entry) continue;
      const key = JSON.stringify([entry.file, entry.line, entry.column]);
      const list = counts.get(key) || [];
      counts.set(key, list);
      const point = {
        ...entry,
        instance: list.length + 1,
        pending:
          entry.shared ||
          entry.loop ||
          !!list.length ||
          /^[A-Z]/.test(entry.tag),
      };
      if (list.length) list[0].pending = true;
      list.push(point);
      originOf.set(el, point);
    }
  }
  return { attr, mark, bind };
}
export function locationLabel(el) {
  const s = originOf.get(el);
  if (!s) return t("待确认");
  return [
    s.file + ":" + s.line + ":" + s.column,
    s.component,
    s.tag + " #" + s.instance,
    s.pending ? t("待确认") : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
