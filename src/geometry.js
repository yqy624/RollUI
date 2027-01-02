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
      families.get(parent).push({ el, r, i: id(el) });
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
    return { boxes, defects, families };
  }
  const original = measure();
  const peers = [];
  for (const family of original.families.values()) {
    const host = family[0].el.parentElement;
    const actions = host !== doc.body && family.every(({el})=>el.matches("button,a,[role=button]"));
    if (!actions && !family.every(({el})=>el.matches("article,li,.card,[class*=-card],.tile,.stat") ||
      (el.localName==="div" && el.className === family[0].el.className && el.childElementCount))) continue;
    const hostStyle = host ? doc.defaultView.getComputedStyle(host) : null;
    const hostFlow = hostStyle ? hostStyle.flexWrap + "|" + hostStyle.flexDirection : "";
    for(let i=1;i<family.length;i++){
      const a=family[i-1], b=family[i];
      const sa = doc.defaultView.getComputedStyle(a.el), sb = doc.defaultView.getComputedStyle(b.el);
      const sameGroup = a.el.localName === b.el.localName && a.el.className === b.el.className &&
        sa.backgroundColor === sb.backgroundColor && sa.color === sb.color;
      const inBounds = b.r.right <= root.clientWidth + 1 && a.r.left >= -1;
      const aligned = inBounds && (actions || sameGroup) && Math.abs(a.r.top-b.r.top)<2 && a.r.right<=b.r.left+1;
      const equal = !actions && sameGroup && Math.abs(a.r.width-b.r.width)<2;
      if(aligned||equal)peers.push({a:a.el,b:b.el,host,hostFlow,aligned,equal,height:equal&&Math.abs(a.r.height-b.r.height)<2});
    }
  }
  let previous = original;
  return () => {
    const next = measure();
    for(const pair of peers){
      if (
        pair.host?.dataset?.ruiLayout ||
        pair.host?.dataset?.ruiPart?.endsWith("-features")
      )
        continue;
      const a=next.boxes.get(pair.a)?.r,b=next.boxes.get(pair.b)?.r;
      if (!a||!b) continue;
      const flowChanged = pair.host && (() => {
        const st = doc.defaultView.getComputedStyle(pair.host);
        return st.flexWrap + "|" + st.flexDirection !== pair.hostFlow;
      })();
      if ((!flowChanged && pair.aligned && (Math.abs(a.top-b.top)>2 || a.right>b.left+1)) ||
          (pair.equal && Math.abs(a.width-b.width)>2) ||
          (pair.height && Math.abs(a.height-b.height)>2)) return "peers";
    }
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
