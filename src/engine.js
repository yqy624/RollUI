import { replaceMaterial } from "./material.js";
import { parse, serialize } from "parse5";
import { utilities, readColors } from "./utilities.js";
import purify from "dompurify";
export const policy =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";
export function clean(html) {
  const parsed = parse(html),
    warnings = new Set();
  const classes = new Set(),
    theme = new Map();
  let cdn = false,
    authored = false;
  let count = 0;
  function walk(parent, depth) {
    if (depth > 120) throw Error("页面嵌套过深，请精简后重试");
    parent.childNodes = parent.childNodes.filter((el) => {
      if (!el.tagName) return el.nodeName === "#text";
      if (++count > 5000) throw Error("页面超过 5000 个元素，请先拆分文件");
      let tag = el.tagName;
      if (tag === "script") {
        const source = el.childNodes.map((n) => n.value).join("");
        if (
          el.attrs.some(
            (a) => a.name === "id" && a.value === "tailwind-config",
          ) ||
          /tailwind\.config\s*=/.test(source)
        ) {
          readColors(source, theme);
          cdn = true;
        }
      }
      if (tag === "style") authored = true;
      if (
        (tag === "script" || tag === "link") &&
        el.attrs.some(
          (a) =>
            /^(src|href)$/.test(a.name) &&
            /cdn\.tailwindcss\.com|@tailwindcss\/browser|tailwind(?:css)?(?:@|\.min\.css|\.css)/i.test(
              a.value,
            ),
        )
      )
        cdn = true;
      for (const a of el.attrs)
        if (a.name === "class")
          for (const token of a.value.split(/\s+/)) classes.add(token);
      if (
        [
          "script",
          "iframe",
          "embed",
          "object",
          "frame",
          "noscript",
          "template",
          "audio",
          "video",
          "canvas",
        ].includes(tag)
      ) {
        warnings.add("脚本或动态内容已停用");
        return false;
      }
      if (tag === "link") {
        if (
          el.attrs.some(
            (a) => a.name === "rel" && a.value.includes("stylesheet"),
          )
        )
          warnings.add("缺少外部样式");
        return false;
      }
      if (["meta", "base", "source", "foreignObject"].includes(tag))
        return false;
      el.attrs = el.attrs.filter((a) => {
        if (/^on/i.test(a.name)) {
          warnings.add("事件已停用");
          return false;
        }
        if (
          [
            "action",
            "formaction",
            "ping",
            "srcset",
            "target",
            "autofocus",
            "contenteditable",
            "poster",
            "nonce",
            "is",
            "popover",
            "download",
            "srcdoc",
          ].includes(a.name)
        )
          return false;
        if (
          tag === "input" &&
          ["value", "checked"].includes(a.name) &&
          !el.attrs.some(
            (x) =>
              x.name === "type" &&
              ["button", "submit", "reset"].includes(x.value),
          )
        )
          return false;
        if (a.name === "href") return a.value.startsWith("#");
        if (a.name === "src") {
          if (
            tag === "img" &&
            /^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(a.value)
          )
            return true;
          warnings.add("外部图片未载入");
          return false;
        }
        return true;
      });
      if (tag === "textarea") el.childNodes = [];
      if (tag === "form") warnings.add("表单仅展示");
      if (
        tag === "style" &&
        /@import|url\(\s*['"]?(?!data:|#)/i.test(
          el.childNodes.map((t) => t.value).join(""),
        )
      )
        warnings.add("外部资源可能缺失");
      walk(el, depth + 1);
      replaceMaterial(el);
      return true;
    });
  }
  walk(parsed, 0);
  const safe = purify.sanitize(serialize(parsed), {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: [
      "script",
      "base",
      "meta",
      "link",
      "iframe",
      "object",
      "embed",
      "foreignObject",
      "animate",
      "set",
      "animateTransform",
      "math",
      "template",
    ],
    FORBID_ATTR: [
      "srcset",
      "formaction",
      "action",
      "autofocus",
      "contenteditable",
      "tabindex",
    ],
  });
  if (!safe.includes("<head>")) throw Error("无法读取此文件，请选择静态 HTML");
  const fallback = utilities(
    classes,
    cdn,
    !authored || warnings.has("缺少外部样式"),
    theme,
  );
  if (fallback) warnings.add("已启用离线工具类");
  return {
    html:
      "<!doctype html>" +
      safe.replace(
        "<head>",
        () =>
          `<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1">${fallback}`,
      ),
    warnings: [...warnings],
  };
}
export const colors = [
  ["#20364b", "#e7f1fa", "#2363ae", "#fff", "#accbea"],
  ["#193e36", "#e3f2e7", "#206352", "#fff", "#99cbb4"],
  ["#32254f", "#f0ecff", "#6443c5", "#fff", "#bbacf0"],
  ["#532515", "#fff0db", "#b73c17", "#fff", "#f1b394"],
  ["#23242b", "#f2f2f0", "#252831", "#fff", "#bdbfca"],
  ["#582341", "#ffebf3", "#a92160", "#fff", "#edabc8"],
];
export const palette = () => colors[Math.floor(Math.random() * colors.length)];
const round = ["0", "6px", "14px", "26px", "4px", "18px 3px"];
export function variant(group, pal, num = Math.floor(Math.random() * 6)) {
  const [ink, paper, accent, white, edge] = pal;
  const role = group.role;
  const textInk = group.dark ? paper : ink,
    textAccent = group.dark ? edge : accent;
  const radius = round[num];
  if (role === "标题" || role === "正文")
    return {
      color:
        role === "正文" ? textInk : [textAccent, textInk, textAccent][num % 3],
      "font-family":
        num % 2 ? 'Georgia,"Noto Serif CJK SC",serif' : "system-ui,sans-serif",
      "letter-spacing": ["-.02em", ".025em", "0"][num % 3],
      "font-weight": role === "正文" ? "400" : num % 2 ? "600" : "800",
    };
  if (role === "工具栏")
    return {
      "background-color": paper,
      color: ink,
      "border-radius": radius,
      "box-shadow": "0 0 0 1px " + edge,
      "justify-content": ["center", "space-around", "space-between"][num % 3],
    };
  if (role === "链接")
    return {
      color: textAccent,
      "text-decoration": num % 2 ? "underline" : "none",
      "font-weight": "700",
      "text-underline-offset": "4px",
    };
  const control = ["按钮", "标签"].includes(role);
  if (!control && group.dark)
    return {
      background: ink,
      color: white,
      "border-radius": radius,
      "border-color": edge,
      "box-shadow": [
        "inset 0 -4px " + edge,
        "0 0 0 2px " + edge,
        "0 8px 20px " + ink + "38",
      ][num % 3],
    };
  const bg = control
    ? [accent, paper, ink, accent, white, paper][num]
    : [paper, white, paper, white, paper, white][num];
  const fg = bg === accent || bg === ink ? white : ink;
  const strokes = [
    "inset 0 -3px " + accent,
    "inset 0 0 0 2px " + accent,
    "0 6px 14px " + ink + "26",
    "0 0 0 1px " + edge + ",0 4px 10px " + ink + "18",
    "0 0 0 2px " + ink + ", 4px 4px " + ink,
    "inset 4px 0 " + accent,
  ];
  return {
    background: bg,
    color: fg,
    "border-radius": radius,
    "border-color": control ? accent : edge,
    "box-shadow": strokes[num],
    ...(control ? { "font-weight": "650" } : {}),
  };
}
const field = "input:not([type=hidden]),select,textarea";
const formRegion =
  "form,[role=form],fieldset,[class*=captcha],[class*=verification]";
export function slots(el) {
  const view = el.ownerDocument.defaultView;
  return [...el.children].filter(
    (n) =>
      !["absolute", "fixed"].includes(view.getComputedStyle(n).position) &&
      !n.matches("style,script,.absolute,.fixed") &&
      !(
        !n.children.length &&
        /©|copyright/i.test(n.textContent) &&
        n.textContent.trim().length < 150
      ),
  );
}
function panelGroup(el, kids) {
  if (kids.length < 2 || kids.length > 4 || el.closest(formRegion))
    return false;
  const forms = kids.filter(
    (n) => n.matches(formRegion) || n.querySelector(field),
  );
  if (forms.length > 1 || kids.some((n) => n.matches(field))) return false;
  return kids.every(
    (n) =>
      n.matches("aside,section,div,main,article,form,figure") &&
      n.children.length &&
      (n === forms[0] ||
        !forms.length ||
        n.querySelector("h1,h2,p,img,article,.feature,ul")),
  );
}
export function simpleLayout(el, role) {
  const view = el.ownerDocument.defaultView;
  if (role === "标题区" || role === "首屏") {
    if (
      el.querySelector("table,section,article,form,aside,nav,main") ||
      el.closest("article,aside,form,table") ||
      el.getBoundingClientRect().top + view.scrollY > view.innerHeight
    )
      return false;
    if (
      role === "标题区" &&
      (!el.querySelector(":scope > h1") ||
        !el.matches(
          "header,section,.hero,.banner,.intro,[class*=hero],main > div:first-child",
        ))
    )
      return false;
    let blocks = 0;
    for (const child of el.querySelectorAll("*")) {
      const display = view.getComputedStyle(child).display;
      if (display.includes("grid") && child.children.length > 1) return false;
      if (/^(block|grid|flex|list-item)$/.test(display) && ++blocks > 6)
        return false;
    }
  }
  if (role === "工具栏") {
    if (
      el.closest("aside,.sidebar,form") ||
      el.querySelector("input,form,textarea,select,[role=search],section") ||
      el.offsetHeight > 116 ||
      el.children.length > 9
    )
      return false;
    const items = [...el.querySelectorAll("a,button,li")].filter(
      (n) => n.offsetWidth,
    );
    const centers = items.map((n) => {
      const r = n.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    if (Math.max(...centers) - Math.min(...centers) > 16) return false;
  }
  if (
    role === "操作区" &&
    (el.children.length > 4 ||
      el.querySelector("input,textarea,select") ||
      [...el.children].some((n) => n.textContent.trim().length > 16))
  )
    return false;
  if (role === "分栏")
    return (
      !el.querySelector("table,.sidebar,aside nav") && panelGroup(el, slots(el))
    );
  if (
    ["卡片布局", "操作区", "首屏", "标题区", "工具栏"].includes(role) &&
    (el.closest(formRegion) || el.querySelector(field))
  )
    return false;
  return true;
}
function identify(el, cs) {
  if (
    el.matches("header,.navbar,.topbar") &&
    !el.querySelector("nav") &&
    el.querySelector("a,button") &&
    !el.querySelector("h1")
  )
    return "工具栏";
  if (
    el.matches("div,section,ul,main,aside,header,footer") &&
    el.children.length >= 2 &&
    !el.closest("nav,form,table,button,[role=navigation],.toolbar")
  ) {
    const kids = slots(el);
    if (kids.length < 2) return;
    const panels =
      ["grid", "flex"].includes(cs.display) && panelGroup(el, kids);
    if (panels && el.querySelector(field)) return "分栏";
    if (
      kids.length <= 10 &&
      kids.every((n) => n.matches("button,.btn,a,[role=button]"))
    )
      return "操作区";
    if (
      !el.parentElement.matches(
        "section:has(> .picture),section:has(> img),.hero:has(> img),.hero:has(> figure),.hero:has(> .hero-image)",
      ) &&
      el.matches("section,.hero,header,.banner,.intro,div") &&
      el.querySelector(":scope > h1") &&
      el.querySelector(":scope > p,:scope > button,:scope > .actions") &&
      !el.querySelector("nav,article,form,table") &&
      kids.length <= 8
    )
      return "标题区";
    const repeated = kids.every(
      (n) =>
        n.matches(
          'article,.card,.box,.stat,.tile,.panel,.widget,[class$="-card"],[class*="card "],.feature,.product,li',
        ) ||
        (n.tagName === "DIV" &&
          n.children.length > 0 &&
          n.className === kids[0].className &&
          n.textContent.trim()),
    );
    const parallel =
      kids.length >= 3 &&
      kids.length <= 6 &&
      kids.every(
        (n) =>
          n.children.length &&
          n.tagName === kids[0].tagName &&
          n.firstElementChild.tagName === kids[0].firstElementChild.tagName &&
          n.textContent.trim(),
      );
    if (
      (parallel || repeated) &&
      kids.length <= 36 &&
      !el.querySelector(":scope > div > h1")
    )
      return "卡片布局";
    if (
      kids.length === 2 &&
      el.querySelector("h1,h2") &&
      el.querySelector(
        "img,figure,.picture,video,svg:not([aria-hidden=true]),.hero-image,[class*=illustration]",
      ) &&
      !el.querySelector("nav")
    )
      return "首屏";
    if (panels) return "分栏";
  }
  if (
    el.matches(
      'button,[role=button],input:is([type=button],[type=submit],[type=reset]),.btn,.button,a[class*="btn-"]',
    )
  )
    return "按钮";
  if (
    el.matches(
      "input:not([type]),input:is([type=text],[type=search],[type=email],[type=password],[type=number],[type=tel],[type=url]),textarea,select",
    )
  )
    return "输入框";
  if (el.matches('.tag,.badge,.chip,.pill,[class*="badge-"],[class*="tag-"]'))
    return "标签";
  if (el.matches("a")) return "链接";
  if (el.matches("h1,h2,h3,h4,h5,h6,[role=heading]")) return "标题";
  if (el.matches("table")) return "表格";
  if (el.matches("nav,.toolbar,[role=navigation]")) return "工具栏";
  if (
    el.matches(
      'article,.panel,.card,.tile,.box,.widget,.stat,.product,.feature,[class$="-card"],[class^="card "]',
    )
  )
    return "卡片";
  if (
    el.matches("p,blockquote,li,label,summary,dt,dd,figcaption,small,strong") &&
    el.textContent.trim()
  )
    return "正文";
  if (
    el.matches("div,section,aside,header,footer,main,span") &&
    el.textContent.trim()
  ) {
    if (el.childElementCount === 0)
      return cs.borderRadius !== "0px" && el.offsetWidth < 150
        ? "标签"
        : "正文";
    if (
      cs.backgroundImage === "none" &&
      (cs.backgroundColor !== "rgba(0, 0, 0, 0)" ||
        cs.boxShadow !== "none" ||
        parseFloat(cs.borderTopWidth) > 0) &&
      el.offsetHeight > 48
    )
      return "卡片";
  }
}
export function scan(doc) {
  const map = new Map(),
    view = doc.defaultView;
  // Mark the closest shared field container, stopping before the outer panels.
  const fieldGroups = new Set();
  for (const input of doc.body.querySelectorAll(field)) {
    if (input.closest(formRegion)) continue;
    for (
      let p = input.parentElement;
      p && p !== doc.body;
      p = p.parentElement
    ) {
      if (p.querySelectorAll(field).length >= 2) {
        fieldGroups.add(p);
        break;
      }
    }
  }
  for (const el of doc.body.querySelectorAll("*")) {
    if (
      !el.style ||
      el.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
      !el.offsetWidth ||
      !el.offsetHeight ||
      el.closest(
        "svg,[hidden],button *,[role=button] *,.danger,[aria-hidden=true]",
      )
    )
      continue;
    const cs = view.getComputedStyle(el);
    if (
      cs.visibility !== "visible" ||
      cs.opacity === "0" ||
      (cs.position === "fixed" && el.offsetHeight >= view.innerHeight)
    )
      continue;
    let role = identify(el, cs);
    if (!["按钮", "输入框"].includes(role)) {
      let p = el;
      while (p && !fieldGroups.has(p)) p = p.parentElement;
      if (p && !(p === el && role === "卡片")) continue;
    }
    if (
      el.parentElement.matches("section,div") &&
      el.matches("div") &&
      el.childElementCount > 1 &&
      el.parentElement.children.length >= 2 &&
      el.parentElement.children.length <= 36 &&
      [...el.parentElement.children].every(
        (n) => n.tagName === "DIV" && n.className === el.className,
      ) &&
      !role &&
      el.querySelector("h2,h3,h4,p")
    )
      role = "卡片";
    if (
      el.closest("form") &&
      ["卡片布局", "首屏", "标题区", "分栏", "操作区"].includes(role)
    )
      role = null;
    if (
      role &&
      !["按钮", "输入框", "分栏"].includes(role) &&
      (el.closest(formRegion) ||
        el.querySelector(field) ||
        el.closest("label:has(input)"))
    ) {
      if (role !== "卡片" || el.closest(formRegion) || !el.querySelector(field))
        continue;
    }
    if (!role || !simpleLayout(el, role)) continue;
    let dark = false;
    for (let node = el; node; node = node.parentElement) {
      const rgba = view
        .getComputedStyle(node)
        .backgroundColor.match(/[.0-9]+/g)
        ?.map(Number);
      if (rgba && (rgba[3] ?? 1) > 0.6) {
        dark = rgba[0] * 0.299 + rgba[1] * 0.587 + rgba[2] * 0.114 < 130;
        break;
      }
    }
    const key = JSON.stringify([
      dark,
      role,
      el.tagName,
      el.className,
      el.getAttribute("type"),
      el.parentElement.tagName,
      el.parentElement.className,
      cs.fontSize,
      cs.backgroundColor,
      cs.color,
      cs.borderRadius,
    ]);
    if (!map.has(key)) map.set(key, { role, dark, nodes: [], original: [] });
    const g = map.get(key);
    g.nodes.push(el);
    g.original.push(el.getAttribute("style"));
  }
  return [...map.values()];
}
