import { sourceAt, skin, tailwind, utilityShell } from "./library.js";
import purify from "dompurify";
const cache = new Map();
export function fullControl(el) {
  if (!el.matches("button,input,textarea,select,[role=button],.btn,.button"))
    return false;
  const parent = el.parentElement;
  if (!parent) return el.classList.contains("w-full");
  const style = el.ownerDocument.defaultView.getComputedStyle(parent);
  const width =
    parent.clientWidth -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight);
  return (
    el.classList.contains("w-full") ||
    (width > 0 && el.getBoundingClientRect().width >= width * 0.8)
  );
}
export function transplant(el, role, index, restore, full = fullControl(el)) {
  const doc = el.ownerDocument;
  const fallback = () => {
    const old = el.getAttribute("style");
    restore.push(() =>
      old === null
        ? el.removeAttribute("style")
        : el.setAttribute("style", old),
    );
    for (const [k, v] of Object.entries(skin(index)))
      el.style.setProperty(k, v, "important");
    if (full) {
      el.style.setProperty("width", "100%", "important");
      el.style.setProperty("box-sizing", "border-box", "important");
    }
    return false;
  };
  if (
    role === "输入框" &&
    el.parentElement?.querySelector(":scope > .absolute,:scope > svg")
  )
    return fallback();
  if (tailwind(index)) {
    const data = utilityShell(index);
    if (!data?.code || data.role !== role) return fallback();
    // Only transplant the presentation shell. The slot preserves real controls,
    // their surrounding labels, original table cells and all existing content.
    const block = role === "卡片" || role === "表格" || full;
    const host = doc.createElement("span");
    host.dataset.rollSource = index;
    host.style.cssText =
      "display:" +
      (block ? "block" : "inline-block") +
      ";min-width:0;max-width:100%;isolation:isolate;vertical-align:middle";
    if (full) host.style.width = "100%";
    const shadow = host.attachShadow({ mode: "open", serializable: true });
    const style = doc.createElement("style");
    style.dataset.rollUtilities = "";
    style.textContent =
      "@layer rolluiBase{:where(.rui-shell){color:" +
      (data.dark ? "#f9fafb" : "#111827") +
      "}}" +
      data.code +
      "\n:host{max-width:100%}.rui-shell{display:block;max-width:100%;overflow-wrap:anywhere}" +
      (role === "表格" ? ".rui-shell{overflow-x:auto}" : "");
    const root = doc.createElement("span");
    root.className = "rui-shell " + data.classes;
    root.append(doc.createElement("slot"));
    shadow.append(style, root);
    const old = el.getAttribute("style");
    el.before(host);
    host.append(el);
    const styles = {
      "box-sizing": "border-box",
      "max-width": "100%",
      margin: "0",
      color: "inherit",
      background: "transparent",
      border: "0",
      "box-shadow": "none",
      ...(role === "表格"
        ? { width: "100%" }
        : role === "卡片"
          ? {}
          : { font: "inherit", padding: role === "输入框" ? "4px" : "0" }),
      ...(full ? { width: "100%" } : {}),
    };
    for (const [k, v] of Object.entries(styles))
      el.style.setProperty(k, v, "important");
    const reset = () => {
      host.replaceWith(el);
      if (old === null) el.removeAttribute("style");
      else el.setAttribute("style", old);
    };
    const r = el.getBoundingClientRect(),
      h = host.getBoundingClientRect();
    if (
      !r.width ||
      !r.height ||
      r.right > h.right + 1 ||
      r.bottom > h.bottom + 1 ||
      r.left < h.left - 1 ||
      r.top < h.top - 1 ||
      (full && r.width < h.width * 0.8) ||
      root.scrollWidth > root.clientWidth + 1
    ) {
      reset();
      return false;
    }
    restore.push(reset);
    return true;
  }
  if (!cache.has(index)) {
    const safe = purify.sanitize("<div>" + sourceAt(index) + "</div>", {
      RETURN_DOM_FRAGMENT: true,
      FORBID_TAGS: [
        "script",
        "iframe",
        "form",
        "img",
        "object",
        "embed",
        "video",
        "audio",
        "link",
        "base",
        "meta",
        "foreignObject",
        "animate",
        "use",
        "template",
      ],
      FORBID_ATTR: [
        "href",
        "src",
        "srcset",
        "formaction",
        "autofocus",
        "tabindex",
        "contenteditable",
      ],
    });
    cache.set(index, safe.firstElementChild);
  }
  const tree = cache.get(index)?.cloneNode(true);
  if (!tree) return fallback();
  const styles = [...tree.querySelectorAll("style")];
  const code = styles.map((s) => s.textContent).join("\n");
  styles.forEach((s) => s.remove());
  if (
    !code ||
    /url\s*\(|@import|:host|::slotted|<\/style|position\s*:\s*fixed/i.test(code)
  )
    return fallback();
  const root = tree.firstElementChild;
  if (!root || tree.children.length !== 1) return fallback();
  const slot = doc.createElement("slot");
  if (role === "按钮") {
    const target = tree.querySelector("button,a") || root;
    if (
      tree.querySelectorAll("a,button,input").length > 1 ||
      el.matches("input") ||
      !el.textContent.trim()
    )
      return fallback();
    const walker = document.createTreeWalker(target, 4);
    const texts = [];
    while (walker.nextNode())
      if (
        !walker.currentNode.parentElement.closest("svg") &&
        walker.currentNode.data.trim()
      )
        texts.push(walker.currentNode);
    if (
      !texts.length ||
      texts.length > 2 ||
      /content\s*:\s*["'][^"']/.test(code)
    )
      return fallback();
    texts[0].replaceWith(slot);
    if (texts[1]) texts[1].data = el.textContent;
  } else if (role === "卡片") {
    if (
      !root.matches("div,article,section") ||
      root.querySelector("input,button,a") ||
      el.querySelector("table,form,article")
    )
      return fallback();
    root.replaceChildren(slot);
  } else if (role === "输入框") {
    const input = tree.querySelector("input");
    if (
      !input ||
      input === root ||
      tree.querySelectorAll("input").length !== 1 ||
      tree.textContent.trim()
    )
      return fallback();
    input.replaceWith(slot);
  } else return fallback();
  const host = doc.createElement("span");
  host.dataset.rollSource = index;
  host.style.cssText =
    "display:" +
    (role === "卡片" ? "block" : "inline-block") +
    ";max-width:100%;min-width:0;isolation:isolate;contain:layout style;vertical-align:middle";
  if (full) {
    host.style.display = "block";
    host.style.width = "100%";
  }
  const shadow = host.attachShadow({ mode: "open", serializable: true });
  const style = doc.createElement("style");
  style.textContent =
    code +
    "\n:host{max-width:100%}*{box-sizing:border-box}button,a{max-width:100%}" +
    (role === "卡片"
      ? ":host > :last-child{height:auto!important;max-width:100%!important;overflow:visible!important}"
      : "");
  if (full)
    style.textContent +=
      ":host > :last-child,button,a{width:100%!important;max-width:none!important;box-sizing:border-box!important}";
  shadow.append(style, root);
  const old = el.getAttribute("style");
  el.before(host);
  host.append(el);
  if (role === "输入框") {
    for (const [k, v] of Object.entries(skin(index)))
      el.style.setProperty(k, v, "important");
  } else {
    for (const [k, v] of Object.entries({
      background: "transparent",
      border: "none",
      color: "inherit",
      font: "inherit",
      padding: role === "卡片" ? "12px" : "0",
      margin: "0",
      "box-shadow": "none",
      display: role === "卡片" ? "block" : "inline",
      "white-space": "normal",
      height: "auto",
      width: "auto",
    }))
      el.style.setProperty(k, v, "important");
  }
  if (full) {
    el.style.setProperty("width", "100%", "important");
    el.style.setProperty("display", "block", "important");
    el.style.setProperty("box-sizing", "border-box", "important");
  }
  const reset = () => {
    host.replaceWith(el);
    old === null ? el.removeAttribute("style") : el.setAttribute("style", old);
  };
  const r = el.getBoundingClientRect(),
    h = host.getBoundingClientRect();
  const clipped =
    r.right > h.right + 3 ||
    r.left < h.left - 3 ||
    r.bottom > h.bottom + 3 ||
    r.top < h.top - 3;
  if (
    (full && r.width < h.width * 0.8) ||
    !host.offsetHeight ||
    !host.offsetWidth ||
    !el.getClientRects().length ||
    clipped ||
    !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  ) {
    reset();
    return fallback();
  }
  restore.push(reset);
  return true;
}
export function serialize(doc) {
  const copy = doc.documentElement.cloneNode(true);
  const hosts = copy.querySelectorAll("[data-roll-source]");
  doc.querySelectorAll("[data-roll-source]").forEach((host, i) => {
    if (!host.shadowRoot) return;
    const t = doc.createElement("template");
    t.setAttribute("shadowrootmode", "open");
    t.content.append(
      ...[...host.shadowRoot.childNodes].map((n) => n.cloneNode(true)),
    );
    hosts[i].prepend(t);
  });
  return copy.outerHTML;
}
