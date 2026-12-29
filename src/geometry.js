// Keep node identity across wraps. Existing collisions are tolerated only at
// their original severity, so several small changes cannot compound unnoticed.
export function guard(doc, scope, legacy = false) {
  const root = scope || doc.documentElement;
  const ids = new WeakMap();
  let count = 0;
  function id(el) {
    if (!ids.has(el)) ids.set(el, ++count);
    return ids.get(el);
  }
  function measure() {
    const boxes = new Map(),
      defects = new Map(),
      families = new Map();
    const excess = root.scrollWidth - root.clientWidth;
    if (excess > (legacy ? 4 : 0)) defects.set("page", excess);
    const nodes = scope
      ? [scope, ...scope.shadowRoot.querySelectorAll("*")]
      : [doc.body, ...doc.body.querySelectorAll("*")];
    for (const el of nodes) {
      if (!legacy && el.shadowRoot && el.hasAttribute("data-roll-source")) {
        const shell = el.shadowRoot.lastElementChild;
        if (shell?.clientWidth && shell.scrollWidth > shell.clientWidth + 1)
          defects.set(
            "shadow:" + id(el),
            shell.scrollWidth - shell.clientWidth,
          );
      }
      if (el.namespaceURI !== doc.body.namespaceURI) continue;
      const r = el.getBoundingClientRect();
      if (
        !r.width ||
        !r.height ||
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      const s = doc.defaultView.getComputedStyle(el);
      const control = el.matches(
        "button,input,select,textarea,a,[role=button]",
      );
      const text = [...el.childNodes].some(
        (n) => n.nodeType === 3 && n.data.trim(),
      );
      const block =
        !s.display.startsWith("inline") ||
        control ||
        s.display === "inline-block";
      const box = {
        r,
        leaf: text && !el.childElementCount,
        critical: block || control || text || el.matches("img"),
        block,
        scrollX: /auto|scroll/.test(s.overflowX),
        scrollY: /auto|scroll/.test(s.overflowY),
      };
      boxes.set(el, box);
      if (
        block &&
        el.clientWidth &&
        !box.scrollX &&
        el.scrollWidth > el.clientWidth + 4
      )
        defects.set("content:" + id(el), el.scrollWidth - el.clientWidth);
      const parent = el.parentElement,
        p = boxes.get(parent);
      if (
        !p?.block ||
        !block ||
        s.position === "fixed" ||
        (s.position === "absolute" &&
          !control &&
          !el.querySelector("input,select,textarea,button,a"))
      )
        continue;
      const dx = p.scrollX
        ? 0
        : Math.max(p.r.left - r.left, r.right - p.r.right);
      const dy = p.scrollY
        ? 0
        : Math.max(p.r.top - r.top, r.bottom - p.r.bottom);
      if (Math.max(dx, dy) > 3)
        defects.set("outside:" + id(el), Math.max(dx, dy));
      if (!families.has(parent)) families.set(parent, []);
      families.get(parent).push({ r, i: id(el) });
    }
    for (const family of families.values()) {
      family.sort((a, b) => a.r.top - b.r.top);
      for (let j = 0; j < family.length; j++) {
        const { r, i } = family[j];
        for (let k = j + 1; k < family.length; k++) {
          const { r: b, i: h } = family[k];
          if (b.top >= r.bottom - 1) break;
          const depth = Math.min(
            Math.min(r.right, b.right) - Math.max(r.left, b.left),
            Math.min(r.bottom, b.bottom) - b.top,
          );
          if (depth > 1)
            defects.set(
              "overlap:" + Math.min(i, h) + ":" + Math.max(i, h),
              depth,
            );
        }
      }
    }
    return { boxes, defects };
  }
  const original = measure();
  let previous = original;
  return () => {
    const next = measure();
    for (const base of previous === original
      ? [original]
      : [original, previous]) {
      for (const [key, value] of next.defects)
        if (!base.defects.has(key) || value > base.defects.get(key) + 0.5)
          return key;
      for (const [el, b] of base.boxes) {
        const r = next.boxes.get(el)?.r;
        if (!r) {
          if (b.critical) return "hidden";
          continue;
        }
        if (b.r.width > 220 && r.width < 130 && el.textContent.trim())
          return "narrow";
        if (b.leaf && r.height > b.r.height * 2.4) return "height";
      }
    }
    previous = next;
    return null;
  };
}
