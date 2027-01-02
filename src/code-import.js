import { parseFragment, serialize, serializeOuter } from "parse5";
import { renderLucideIcon } from "./lucide-icons.js";

const invalid = () => {
  throw Error("未找到可预览的组件模板");
};
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

// Skip strings and comments without executing any expression.
function skip(s, i) {
  if (s.startsWith("//", i)) {
    const end = s.indexOf("\n", i + 2);
    return end < 0 ? s.length : end + 1;
  }
  if (s.startsWith("/*", i)) {
    const end = s.indexOf("*/", i + 2);
    return end < 0 ? s.length : end + 2;
  }
  const quote = s[i];
  if (quote === "'" || quote === '"' || quote === "`") {
    for (let n = i + 1; n < s.length; n++) {
      if (s[n] === "\\") n++;
      else if (quote === "`" && s.startsWith("${", n)) {
        n = balanced(s, n + 1, "{", "}") - 1;
      } else if (s[n] === quote) return n + 1;
    }
    return s.length;
  }
  return i;
}
function balanced(s, i, open, close) {
  let level = 1;
  for (i++; i < s.length; ) {
    const next = skip(s, i);
    if (next !== i) {
      i = next;
      continue;
    }
    const c = s[i++];
    if (c === open) level++;
    if (c === close && !--level) return i;
  }
  invalid();
}

function splitTopLevel(s, sep = ",") {
  const parts = [];
  let depth = 0,
    start = 0;
  for (let i = 0; i < s.length; ) {
    const next = skip(s, i);
    if (next !== i) {
      i = next;
      continue;
    }
    const ch = s[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") depth = Math.max(0, depth - 1);
    else if (!depth && s.startsWith(sep, i)) {
      parts.push(s.slice(start, i));
      i += sep.length;
      start = i;
      continue;
    }
    i++;
  }
  parts.push(s.slice(start));
  return parts;
}

function findTopLevelOp(s, op) {
  let depth = 0;
  for (let i = 0; i < s.length; ) {
    const next = skip(s, i);
    if (next !== i) {
      i = next;
      continue;
    }
    const ch = s[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") depth = Math.max(0, depth - 1);
    else if (!depth && s.startsWith(op, i)) {
      if (op === "?" && (s[i + 1] === "." || s[i + 1] === "?")) {
        i += 2;
        continue;
      }
      return i;
    }
    i++;
  }
  return -1;
}

function splitTopLevelTernary(s) {
  let depth = 0,
    qPos = -1,
    nestedQ = 0;
  for (let i = 0; i < s.length; ) {
    const next = skip(s, i);
    if (next !== i) {
      i = next;
      continue;
    }
    const ch = s[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") depth = Math.max(0, depth - 1);
    else if (!depth) {
      if (ch === "?" && s[i + 1] !== "." && s[i + 1] !== "?") {
        if (qPos < 0) qPos = i;
        else nestedQ++;
      } else if (ch === ":" && qPos >= 0) {
        if (nestedQ > 0) nestedQ--;
        else return [s.slice(0, qPos), s.slice(qPos + 1, i), s.slice(i + 1)];
      }
    }
    i++;
  }
  return null;
}

function unwrapParens(expr) {
  let s = expr.trim();
  while (s.startsWith("(") && s.endsWith(")")) {
    try {
      if (balanced(s, 0, "(", ")") === s.length) s = s.slice(1, -1).trim();
      else break;
    } catch {
      break;
    }
  }
  return s;
}

function literal(value) {
  const s = value.trim();
  const match = /^(["'`])([\s\S]*)\1$/.exec(s);
  if (match && !match[2].includes("${") && !match[2].includes(match[1]))
    return match[2];
}

function evalBoolHint(cond, ctx) {
  const c = unwrapParens(cond);
  if (c === "true") return true;
  if (c === "false" || c === "null" || c === "undefined") return false;
  if (c.startsWith("!")) {
    const inner = evalBoolHint(c.slice(1), ctx);
    return inner == null ? null : !inner;
  }
  if (ctx?.hidden?.has(c)) return false;
  const eq = /^(\w+)(?:\.value)?\s*(===?|!==?)\s*(["'`])([^"'`]*)\3$/.exec(c);
  if (eq && ctx?.scalars?.has(eq[1])) {
    const same = String(ctx.scalars.get(eq[1])) === eq[4];
    return eq[2].startsWith("!") ? !same : same;
  }
  return null;
}

export function staticClassNames(rawExpr, ctx) {
  if (rawExpr == null) return undefined;
  const expr = unwrapParens(String(rawExpr));
  if (!expr) return "";
  const lit = literal(expr);
  if (lit != null) return lit;

  // Pass-through caller className prop in child components
  if (expr === "className" || expr === "props.className") {
    if (ctx) ctx.classMerged = true;
    return ctx?.callerClass || "";
  }

  // Template literal: `px-3 ${active ? "bg-blue-600" : "bg-zinc-800"}`
  if (expr.startsWith("`") && expr.endsWith("`") && skip(expr, 0) === expr.length) {
    let out = "";
    const inner = expr.slice(1, -1);
    for (let i = 0; i < inner.length; ) {
      if (inner[i] === "\\") {
        out += inner[i + 1] || "";
        i += 2;
      } else if (inner.startsWith("${", i)) {
        const end = balanced(inner, i + 1, "{", "}");
        const sub = staticClassNames(inner.slice(i + 2, end - 1), ctx);
        if (sub) out += sub;
        i = end;
      } else {
        out += inner[i++];
      }
    }
    return out.replace(/\s+/g, " ").trim();
  }

  // Function wrapper: cn(...), clsx(...), classNames(...), twMerge(...), twJoin(...), or cva helper
  const fnMatch = /^([\w$]+)\s*\(([\s\S]*)\)$/.exec(expr);
  if (fnMatch) {
    const [, fnName, argsRaw] = fnMatch;
    if (/^(?:cn|clsx|classNames|classnames|twMerge|twJoin|cx)$/.test(fnName)) {
      return splitTopLevel(argsRaw, ",")
        .map((a) => staticClassNames(a, ctx))
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    }
    if (ctx?.cvaMap?.has(fnName)) {
      const baseCls = ctx.cvaMap.get(fnName);
      const extra = [];
      if (/\bclassName\b/.test(argsRaw) && ctx.callerClass) {
        ctx.classMerged = true;
        extra.push(ctx.callerClass);
      }
      return [baseCls, ...extra].filter(Boolean).join(" ").trim();
    }
  }

  // Array syntax: ['px-3 py-1', active && 'bg-blue-500']
  if (expr.startsWith("[") && expr.endsWith("]")) {
    return splitTopLevel(expr.slice(1, -1), ",")
      .map((a) => staticClassNames(a, ctx))
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Object syntax: { 'px-3 py-1': true, 'opacity-50': isDisabled }
  if (expr.startsWith("{") && expr.endsWith("}")) {
    const acc = [];
    for (const entry of splitTopLevel(expr.slice(1, -1), ",")) {
      const colon = findTopLevelOp(entry, ":");
      if (colon < 0) continue;
      const kRaw = entry.slice(0, colon).trim();
      const vRaw = entry.slice(colon + 1).trim();
      const k = literal(kRaw) ?? (/^[\w-]+$/.test(kRaw) ? kRaw : null);
      if (k && evalBoolHint(vRaw, ctx) === true) acc.push(k);
    }
    return acc.join(" ").trim();
  }

  // Ternary: cond ? branchA : branchB
  const tern = splitTopLevelTernary(expr);
  if (tern) {
    const [cond, a, b] = tern;
    const hint = evalBoolHint(cond, ctx);
    if (hint === true) return staticClassNames(a, ctx);
    if (hint === false) return staticClassNames(b, ctx);
    const va = staticClassNames(a, ctx) || "";
    const vb = staticClassNames(b, ctx) || "";
    if (/(?:loading|saving|submitting|disabled|error|hidden)/i.test(cond))
      return vb || va;
    return vb || va;
  }

  // Logical OR: a || b
  const orIdx = findTopLevelOp(expr, "||");
  if (orIdx >= 0) {
    return (
      staticClassNames(expr.slice(0, orIdx), ctx) ||
      staticClassNames(expr.slice(orIdx + 2), ctx) ||
      ""
    );
  }

  // Logical AND: cond && "bg-purple-500"
  const andIdx = findTopLevelOp(expr, "&&");
  if (andIdx >= 0) {
    const cond = expr.slice(0, andIdx);
    const right = expr.slice(andIdx + 2);
    const hint = evalBoolHint(cond, ctx);
    if (hint === true) return staticClassNames(right, ctx) || "";
    return "";
  }

  // String concatenation: "px-3 " + (cond ? "a" : "b")
  if (findTopLevelOp(expr, "+") >= 0) {
    const parts = splitTopLevel(expr, "+").map((p) => staticClassNames(p, ctx));
    if (parts.some(Boolean))
      return parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }

  return choice(expr);
}

function choice(expr) {
  const value = literal(expr);
  if (value != null) return value;
  if (!/\?|[|]{2}/.test(expr)) return;
  const options = [
    ...expr.matchAll(
      /(?:[?:]|\|\|)\s*\(*\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g,
    ),
  ]
    .map((m) => m[1] ?? m[2] ?? m[3])
    .reverse();
  return options.find(
    (s) => s && !/稍候|加载|提交中|loading|saving|…|\.\.\.|\$\{/i.test(s),
  );
}

function findArrayStartForKey(source, key) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`\\b(?:const|let|var)\\s+${esc}\\b`, "g"),
    new RegExp(`\\[\\s*${esc}\\s*(?:,\\s*\\w+)?\\s*\\]\\s*=`, "g"),
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(source))) {
      let i = m.index + m[0].length;
      if (!m[0].endsWith("=")) {
        // Skip optional TypeScript type annotation `: Type` before `=`
        while (i < source.length && /\s/.test(source[i])) i++;
        if (source[i] === ":") {
          i++;
          let angle = 0,
            paren = 0,
            brace = 0,
            brack = 0;
          while (i < source.length) {
            const nxt = skip(source, i);
            if (nxt !== i) {
              i = nxt;
              continue;
            }
            const ch = source[i];
            if (
              ch === "=" &&
              source[i + 1] !== ">" &&
              !angle &&
              !paren &&
              !brace &&
              !brack
            )
              break;
            if (ch === "<") angle++;
            else if (ch === ">" && angle > 0) angle--;
            else if (ch === "(") paren++;
            else if (ch === ")" && paren > 0) paren--;
            else if (ch === "{") brace++;
            else if (ch === "}" && brace > 0) brace--;
            else if (ch === "[") brack++;
            else if (ch === "]" && brack > 0) brack--;
            else if ((ch === ";" || ch === "\n") && !angle && !paren && !brace && !brack)
              break;
            i++;
          }
        }
        if (source[i] !== "=") continue;
        i++;
      }
      while (i < source.length && /\s/.test(source[i])) i++;
      // Optional reactive/memo wrapper: ref<T[]>(...), shallowRef(...), reactive<...>(...), useState<...>(...), useMemo(() => [...], []), computed(() => [...])
      const wrapMatch =
        /^(?:shallowRef|ref|shallowReactive|reactive|useState|useMemo|computed)\b/.exec(
          source.slice(i),
        );
      if (wrapMatch) {
        const isFactory = wrapMatch[0] === "useMemo" || wrapMatch[0] === "computed";
        i += wrapMatch[0].length;
        while (i < source.length && /\s/.test(source[i])) i++;
        if (source[i] === "<") {
          try {
            i = balanced(source, i, "<", ">");
          } catch {
            continue;
          }
        }
        while (i < source.length && /\s/.test(source[i])) i++;
        if (source[i] === "(") {
          i++;
          while (i < source.length && /\s/.test(source[i])) i++;
          if (isFactory) {
            const arrowPrefix =
              /^(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*(?:\{\s*return\s*)?\(*\s*/.exec(
                source.slice(i),
              );
            if (arrowPrefix) i += arrowPrefix[0].length;
          }
        }
      }
      if (source[i] === "[") return i;
    }
  }
  return -1;
}

function resolveComputedSourceKey(source, key) {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `\\b(?:const|let|var)\\s+${esc}\\s*(?::[^=;\\n]+)?=\\s*(?:computed|useMemo)\\b`,
  );
  const m = re.exec(source);
  if (m) {
    let i = m.index + m[0].length;
    while (i < source.length && /\s/.test(source[i])) i++;
    if (source[i] === "<") {
      try {
        i = balanced(source, i, "<", ">");
      } catch {}
    }
    while (i < source.length && /\s/.test(source[i])) i++;
    if (source[i] === "(") {
      try {
        const body = source.slice(i + 1, balanced(source, i, "(", ")") - 1);
        const chain =
          /(?:\[\.\.\.\s*)?\b([A-Za-z_$][\w$]*)(?:\.value)?\s*(?:\])?\s*\.\s*(?:filter|slice|sort|toSorted|map|flatMap|concat)\b/.exec(
            body,
          ) ||
          /\breturn\s+\(*\s*(?:\[\.\.\.\s*)?([A-Za-z_$][\w$]*)(?:\.value)?\b/.exec(body) ||
          /=>\s*\(*\s*(?:\[\.\.\.\s*)?\b([A-Za-z_$][\w$]*)(?:\.value)?\b/.exec(body);
        if (chain && chain[1] !== key) return chain[1];
      } catch {}
    }
  }
  const direct = new RegExp(
    `\\b(?:const|let|var)\\s+${esc}\\s*(?::[^=;\\n]+)?=\\s*([A-Za-z_$][\\w$]*)(?:\\.value)?\\s*\\.\\s*(?:filter|slice|sort|toSorted)\\b`,
  ).exec(source);
  if (direct && direct[1] !== key) return direct[1];
  return null;
}

function parseObjectFields(objBody) {
  const fields = new Map();
  for (const entry of splitTopLevel(objBody, ",")) {
    const colon = findTopLevelOp(entry, ":");
    if (colon < 0) continue;
    const rawK = entry.slice(0, colon).trim();
    const k = literal(rawK) ?? (/^[\w$]+$/.test(rawK) ? rawK : null);
    if (!k) continue;
    const rawV = entry.slice(colon + 1).trim();
    const strV = literal(rawV);
    if (strV != null) {
      fields.set(k, strV);
    } else if (/^-?\d+(?:\.\d+)?$/.test(rawV)) {
      fields.set(k, rawV);
    } else if (/^(?:true|false)$/.test(rawV)) {
      fields.set(k, rawV);
    }
  }
  return fields;
}

function rows(ctx, key, alias, seen = new Set()) {
  if (seen.has(key)) return Array.from({ length: 3 }, (_, i) => ({ alias, fields: undefined, i }));
  seen.add(key);
  let start = findArrayStartForKey(ctx.source, key);
  if (start < 0) {
    const upstream = resolveComputedSourceKey(ctx.source, key);
    if (upstream) return rows(ctx, upstream, alias, seen);
  }
  const data = [];
  if (start >= 0) {
    try {
      const list = ctx.source.slice(
        start + 1,
        balanced(ctx.source, start, "[", "]") - 1,
      );
      if (!list.trim()) return [null];
      for (const rawItem of splitTopLevel(list, ",")) {
        const trimmed = rawItem.trim().replace(/\s+as\s+[\w<>[\]]+$/, "").trim();
        if (!trimmed) continue;
        const fields = new Map();
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          for (const [k, v] of parseObjectFields(trimmed.slice(1, -1)))
            fields.set(k, v);
          data.push(fields);
        } else {
          const lit = literal(trimmed);
          if (lit != null) {
            fields.set("", lit);
            data.push(fields);
          }
        }
        if (data.length === 12) break;
      }
    } catch {}
  }
  return Array.from({ length: data.length || 3 }, (_, i) => ({
    alias,
    fields: data[i],
    i,
  }));
}

function label(expr, row, ctx) {
  expr = expr.trim();
  if (/^(?:props\.)?children$/.test(expr)) return "";
  const value = choice(expr);
  if (value == null && row) {
    const [, obj, key = ""] =
      expr.trim().match(/^(?:\w+\()?(\w+)(?:\.(\w+))?\)?$/) || [];
    if (obj === row.alias) {
      const { fields, i } = row;
      if (fields?.has(key)) return fields.get(key);
      if (/^(title|name)$/.test(key)) return "示例文档 " + (i + 1);
      if (key === "label") return ["全部", "精选", "归档"][i % 3];
      if (/^(updatedAt|time)$/.test(key))
        return ["刚刚", "昨天", "3天前"][i % 3];
      if (/^iconOf\(/.test(expr)) return "📄";
      if (/^permLabel\(/.test(expr)) return "可编辑";
      return String(i + 1);
    }
  }
  if (value == null && /^[\w$]+(?:\.value)?\.length$/.test(expr)) {
    const arrKey = expr.split(".")[0];
    const resolved = ctx ? rows(ctx, arrKey, "_") : null;
    if (resolved?.[0]?.fields) return String(resolved.length);
    return "3";
  }
  if (value != null) return value;
  if (ctx?.scalars?.has(expr)) return String(ctx.scalars.get(expr));
  const scalarKey = /^(?:props\.)?([A-Za-z_$][\w$]*)(?:\.value)?$/.exec(
    expr,
  )?.[1];
  if (scalarKey && ctx?.scalars?.has(scalarKey))
    return String(ctx.scalars.get(scalarKey));
  return (
    expr.trim().match(/(?:^|[.])([\p{L}_$][\p{L}\d_$]*|\d+)\s*$/u)?.[1] || "…"
  );
}

function finalizeChildHtml(html, ctx) {
  if (!html) return html;
  let out = html;
  const callerClass = ctx.callerAttrs?.get("class");
  const callerStyle = ctx.callerAttrs?.get("style");
  if ((callerClass && !ctx.classMerged) || callerStyle) {
    const frag = parseFragment(out);
    const rootEl = frag.childNodes.find((n) => n.tagName);
    if (rootEl) {
      if (callerClass && !ctx.classMerged) {
        const clsAttr = rootEl.attrs.find((a) => a.name === "class");
        if (clsAttr)
          clsAttr.value = (clsAttr.value + " " + callerClass).trim();
        else rootEl.attrs.push({ name: "class", value: callerClass });
      }
      if (callerStyle) {
        const stAttr = rootEl.attrs.find((a) => a.name === "style");
        if (stAttr)
          stAttr.value = stAttr.value.replace(/;?\s*$/, ";") + callerStyle;
        else rootEl.attrs.push({ name: "style", value: callerStyle });
      }
      out = serialize(frag);
    }
  }
  if (!ctx.slotUsed && ctx.slotHtml) {
    const frag = parseFragment(out);
    const rootEl = frag.childNodes.find((n) => n.tagName);
    if (rootEl && !voidTag.test(rootEl.tagName)) {
      const slotFrag = parseFragment(rootEl, ctx.slotHtml);
      rootEl.childNodes.push(...slotFrag.childNodes);
      out = serialize(frag);
    }
  }
  return out;
}

function replacement(ctx, name, attrs, innerHtml = "") {
  const lower = name.toLowerCase();
  const child = ctx.child?.(name, innerHtml, attrs);
  if (child) return child;
  // Intra-file named component resolution for JSX helper components in the same file
  if (
    ctx.sameFileComponent &&
    /^[A-Z][\w$]*$/.test(name) &&
    name !== ctx.activeComponentName
  ) {
    const localChild = ctx.sameFileComponent(name, innerHtml, attrs);
    if (localChild) return localChild;
  }
  if (!ctx.lucide.has(lower)) return;
  const origIconName = ctx.lucide.get(lower);
  return renderLucideIcon(origIconName, attrs);
}

const wrap = (body, styles = "") =>
  `<!doctype html><html><head>${styles}</head><body>${body}</body></html>`;

// Parse the SFC as inert markup. Only top-level style blocks and the first
// top-level template participate. Nested template branches are flattened.
function vue(source, ctx) {
  let extra = 0;
  const edits = [];
  const normalized = source.replace(
    /<([A-Z][\w.-]*|slot)(\s[^<>]*?)?\s*\/>/g,
    (match, name, attrs, start) => {
      const text = "<" + name + (attrs || "") + "></" + name + ">";
      extra += text.length - match.length;
      edits.push([start + match.length + extra, extra]);
      return text;
    },
  );
  // Evaluate only literal closed states. Never evaluate imported expressions.
  const closed = new Set(
    Array.from(
      source.matchAll(
        /\b(?:let|const)\s+(\w+)\s*=\s*(?:shallowRef|ref)\s*(?:<[^\n]*?>)?\s*\(\s*(?:false|null|undefined)\s*\)/g,
      ),
      (m) => m[1],
    ),
  );
  const fragment = parseFragment(normalized, {
    sourceCodeLocationInfo: !!ctx.origin,
  });
  const root = fragment.childNodes.find(
    (n) => n.tagName === "template",
  )?.content;
  if (!root) invalid();
  const styles = fragment.childNodes
    .filter((n) => n.tagName === "style")
    .map((n) => {
      if (ctx.style) {
        ctx.style(serialize(n));
        return "";
      }
      return "<style>" + serialize(n) + "</style>";
    })
    .join("");
  function visit(parent, depth, row) {
    if (depth > 120) invalid();
    let skipped = false;
    parent.childNodes = parent.childNodes.flatMap((n) => {
      if (n.nodeName === "#text") {
        n.value = n.value.replace(/{{([\s\S]*?)}}/g, (_, expr) =>
          label(expr, row, ctx),
        );
        return [n];
      }
      if (--ctx.limit < 0) invalid();
      if (!n.tagName || n.tagName === "script") return [];
      if (n.tagName === "slot") {
        ctx.slotUsed = true;
        if (ctx.slotHtml) {
          return parseFragment(parent.tagName ? parent : null, ctx.slotHtml)
            .childNodes;
        }
        visit(n, depth + 1, row);
        return n.childNodes;
      }
      const branch = n.attrs.find((a) => /^v-else(?:-if)?$/.test(a.name));
      if (branch && !skipped) return [];
      const condition = n.attrs
        .find(
          (a) =>
            /^(v-if|v-show|v-else-if)$/.test(a.name) ||
            (a.name === "v-model" &&
              /dialog|drawer|modal|popover/.test(n.tagName)),
        )
        ?.value.trim();
      const key = condition?.match(/^(\w+)(?:\s*&&|$)/)?.[1];
      skipped = key === "false" || closed.has(key);
      if (skipped) return [];
      const loop = n.attrs
        .find((a) => a.name === "v-for")
        ?.value.match(/^\(?\s*(\w+).*?\s+(?:in|of)\s+(\w+)$/);
      if (loop) {
        n.attrs = n.attrs.filter((a) => a.name !== "v-for");
        const text = serializeOuter(n);
        return rows(ctx, loop[2], loop[1]).flatMap((item) => {
          const copy = parseFragment(parent.tagName ? parent : null, text);
          visit(copy, depth + 1, item);
          return copy.childNodes;
        });
      }
      if (n.tagName === "template") {
        visit(n.content, depth + 1, row);
        return n.content.childNodes;
      }
      if (/^(router|nuxt)-?link$/.test(n.tagName)) n.tagName = n.nodeName = "a";
      const attrs = new Map();
      for (let { name, value } of n.attrs) {
        if (/^(:|v-bind:)/.test(name)) {
          name = name.replace(/^(:|v-bind:)/, "");
          const boundRaw = value.trim();
          const boundKey = boundRaw.replace(/^props\./, "").replace(/\.value$/, "");
          value =
            name === "class"
              ? staticClassNames(value, ctx)
              : choice(value) ??
                (ctx.scalars?.has(boundRaw)
                  ? String(ctx.scalars.get(boundRaw))
                  : ctx.scalars?.has(boundKey)
                    ? String(ctx.scalars.get(boundKey))
                    : undefined);
          if (value == null) continue;
        }
        if (/^(@|v-|on|#)/.test(name)) continue;
        if (name === "class" && attrs.has(name))
          value = (attrs.get(name) + " " + value).trim();
        if (name === "to" && n.tagName === "a") name = "href";
        attrs.set(name, value);
      }
      visit(n, depth + 1, row);
      const innerHtml = n.childNodes?.length ? serialize(n) : "";
      const child = replacement(ctx, n.tagName, attrs, innerHtml);
      if (child)
        return parseFragment(parent.tagName ? parent : null, child).childNodes;
      if (n.tagName === "img" && attrs.has("src") && ctx.image)
        attrs.set("src", ctx.image(attrs.get("src")) || attrs.get("src"));
      n.attrs = Array.from(attrs, ([name, value]) => ({ name, value }));
      return [n];
    });
  }
  // Stamp before expanding v-for so clones keep their template location.
  if (ctx.origin) {
    let delta = 0,
      index = 0;
    function locate(parent, loop = false) {
      for (const node of parent.childNodes) {
        if (!node.tagName) continue;
        const pos = node.sourceCodeLocation?.startOffset;
        const repeat = loop || node.attrs.some((a) => a.name === "v-for");
        if (pos != null && node.tagName !== "slot") {
          while (index < edits.length && edits[index][0] <= pos)
            delta = edits[index++][1];
          node.attrs.push({
            name: ctx.origin.attr,
            value: ctx.mark(pos - delta, node.tagName, repeat),
          });
        }
        locate(node.content || node, repeat);
      }
    }
    locate(root);
  }
  visit(root, 0);
  const body = finalizeChildHtml(serialize(root), ctx);
  return { body, html: wrap(body, styles) };
}

function styleObject(text) {
  const unitless =
    /^(opacity|lineHeight|fontWeight|zIndex|order|flex|flexGrow|flexShrink|scale|zoom|gridRow|gridColumn|aspectRatio|strokeWidth|fillOpacity|columnCount)$/;
  const pairs = [];
  for (const m of text.matchAll(
    /(?:^|[,{])\s*['"]?([\w-]+)['"]?\s*:\s*(?:'([^']*)'|"([^"]*)"|(-?(?:\d+\.?\d*|\.\d+)))\s*(?=[,}])/g,
  )) {
    const [, key, a, b, num] = m;
    const value =
      a ??
      b ??
      num +
        (!Number(num) || unitless.test(key) || key.startsWith("--")
          ? ""
          : "px");
    if (!/[;{}]|url\s*\(|expression\s*\(/i.test(value))
      pairs.push(
        key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()) + ":" + value,
      );
  }
  return pairs.join(";");
}

const native = {
  Button: "button",
  Input: "input",
  Card: "article",
  Badge: "span",
  Header: "header",
  Sidebar: "aside",
  Label: "label",
  Link: "a",
  RouterLink: "a",
  NavLink: "a",
  Image: "img",
  Text: "p",
  Heading: "h2",
  Title: "h2",
  CardTitle: "h3",
  CardHeader: "header",
  CardContent: "div",
  CardFooter: "footer",
  CardDescription: "p",
  Textarea: "textarea",
  TextArea: "textarea",
  Select: "select",
  Option: "option",
  Form: "form",
  Table: "table",
  TableRow: "tr",
  TableCell: "td",
  TableHead: "th",
  TableBody: "tbody",
  TableHeader: "thead",
  Main: "main",
  Footer: "footer",
  Nav: "nav",
  Section: "section",
  Fragment: "div",
};
const voidTag =
  /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;

export function extractNamedDeclarationSlice(source, targetName) {
  if (!targetName) return null;
  const esc = targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fnRe = new RegExp(
    `(?:^|[;\\n}])\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s+${esc}\\b`,
    "g",
  );
  const varRe = new RegExp(
    `(?:^|[;\\n}])\\s*(?:export\\s+)?(?:const|let|var)\\s+${esc}\\b`,
    "g",
  );

  let m = fnRe.exec(source);
  if (m) {
    let i = m.index + m[0].length;
    while (i < source.length) {
      const nxt = skip(source, i);
      if (nxt !== i) {
        i = nxt;
        continue;
      }
      if (source[i] === "<") {
        try {
          i = balanced(source, i, "<", ">");
          continue;
        } catch {}
      }
      if (source[i] === "(") {
        i = balanced(source, i, "(", ")");
        break;
      }
      i++;
    }
    // Skip optional `: ReturnType` up to function body `{`
    while (i < source.length) {
      const nxt = skip(source, i);
      if (nxt !== i) {
        i = nxt;
        continue;
      }
      if (source[i] === "{") {
        const end = balanced(source, i, "{", "}");
        return { slice: source.slice(i, end), offset: i };
      }
      i++;
    }
  }

  m = varRe.exec(source);
  if (m) {
    let i = m.index + m[0].length;
    // Find `=` of this variable declaration
    let angle = 0;
    while (i < source.length) {
      const nxt = skip(source, i);
      if (nxt !== i) {
        i = nxt;
        continue;
      }
      if (source[i] === "<") angle++;
      else if (source[i] === ">" && angle > 0) angle--;
      else if (source[i] === "=" && source[i + 1] !== ">" && !angle) {
        i++;
        break;
      }
      i++;
    }
    const start = i;
    let depth = 0;
    while (i < source.length) {
      const nxt = skip(source, i);
      if (nxt !== i) {
        i = nxt;
        continue;
      }
      const ch = source[i];
      if (ch === "(" || ch === "{" || ch === "[") depth++;
      else if (ch === ")" || ch === "}" || ch === "]") {
        depth = Math.max(0, depth - 1);
      } else if (!depth && ch === ";") {
        i++;
        break;
      } else if (
        !depth &&
        ch === "\n" &&
        /^\s*(?:export\b|const\b|let\b|var\b|function\b|interface\b|type\b)/.test(
          source.slice(i + 1),
        )
      ) {
        break;
      }
      i++;
    }
    if (i > start) return { slice: source.slice(start, i), offset: start };
  }
  return null;
}

function jsx(source, ctx, depth = 0, row, base = 0) {
  if (depth > 120) invalid();
  if (!depth && ctx.exportName) {
    const found = extractNamedDeclarationSlice(source, ctx.exportName);
    if (!found) invalid();
    source = found.slice;
    base += found.offset;
  }
  let pos = 0;
  const space = () => {
    while (/\s/.test(source[pos] || "")) pos++;
  };
  function expression() {
    const start = pos;
    pos = balanced(source, pos, "{", "}");
    return source.slice(start + 1, pos - 1).trim();
  }
  function read(pattern) {
    pattern.lastIndex = pos;
    const value = pattern.exec(source)?.[0];
    if (value == null) invalid();
    pos += value.length;
    return value;
  }
  function element(level) {
    if (--ctx.limit < 0 || level > 120 || source[pos++] !== "<") invalid();
    const offset = base + pos - 1;
    const name = source[pos] === ">" ? "" : read(/[\w$.:-]+/y);
    const short = name.split(".").at(-1);
    const tag = !name
      ? "div"
      : /^[A-Z]/.test(name)
        ? /^(?:Password|Search|InputNumber|DatePicker|TimePicker|Switch|Checkbox|Radio|.*TextInput|.*CodeBoxes)$/.test(
            short,
          )
          ? "input"
          : /^(?:.*Select|TreeSelect)$/.test(short)
            ? "select"
            : /^(?:.*Button)$/.test(short)
              ? "button"
              : Object.hasOwn(native, short)
                ? native[short]
                : "div"
        : name;
    // JSX generic arguments, e.g. <Card<Item> ...>.
    if (source[pos] === "<") pos = balanced(source, pos, "<", ">");
    let inactive = false;
    const attrs = new Map();
    if (short === "Badge") attrs.set("class", "badge");
    for (;;) {
      space();
      if (source[pos] === ">" || source.startsWith("/>", pos)) break;
      if (source[pos] === "{") {
        expression();
        continue;
      }
      let key = read(/[\w$:-]+/y);
      space();
      let value = "";
      if (source[pos] === "=") {
        pos++;
        space();
        if (source[pos] === "{") {
          const expr = expression();
          if (
            /^(open|visible)$/.test(key) &&
            /(?:Modal|Drawer|Dialog|Popover)$/.test(name) &&
            (expr === "false" || ctx.hidden.has(expr.match(/^\w+/)?.[0]))
          )
            inactive = true;
          value =
            key === "style" && expr.startsWith("{")
              ? styleObject(expr)
              : key === "className" || key === "class"
                ? staticClassNames(expr, ctx)
                : choice(expr) ??
                  (ctx.scalars?.has(expr)
                    ? String(ctx.scalars.get(expr))
                    : undefined);
          if (value == null && /^(true|\d+)$/.test(expr)) value = expr;
        } else if (source[pos] === "'" || source[pos] === '"') {
          const end = skip(source, pos);
          value = source.slice(pos + 1, end - 1);
          pos = end;
        } else value = read(/[^\s>]+/y);
      }
      if (
        value == null ||
        /^(?:on|key$|ref$|dangerously|children$)/i.test(key)
      )
        continue;
      if (key === "className") key = "class";
      if (key === "htmlFor") key = "for";
      if (key === "class" && attrs.has(key))
        value = (attrs.get(key) + " " + value).trim();
      attrs.set(key, value);
    }
    if (
      tag === "input" &&
      (short === "Password" || attrs.get("autoComplete") === "current-password")
    )
      attrs.set("type", "password");
    if (tag === "input" && /^(?:Switch|Checkbox|Radio)$/.test(short))
      attrs.set("type", short === "Radio" ? "radio" : "checkbox");
    if (/^[A-Z]/.test(name)) {
      if (
        [
          "Button",
          "Form",
          "Form.Item",
          "Card",
          "Space",
          "Row",
          "Col",
          "Select",
          "Table",
          "Input",
          "Typography.Title",
          "Modal",
          "Drawer",
        ].includes(name)
      )
        attrs.set("data-ui-kind", name);
      if (attrs.get("htmlType")) attrs.set("type", attrs.get("htmlType"));
    }
    const single = source[pos] === "/";
    pos += single ? 2 : 1;

    let inner = "";
    if (!single) {
      for (;;) {
        if (pos >= source.length) invalid();
        if (source.startsWith("</", pos)) {
          pos += 2;
          if (name !== (source[pos] === ">" ? "" : read(/[\w$.:-]+/y)))
            invalid();
          space();
          if (source[pos++] !== ">") invalid();
          break;
        }
        if (source[pos] === "<") inner += element(level + 1);
        else if (source[pos] === "{") {
          const start = pos + 1;
          const expr = expression();
          const exprOffset = base + source.indexOf(expr, start);
          if (
            !expr ||
            expr.startsWith("/*") ||
            ctx.hidden.has(expr.match(/^\(?\s*(\w+)\s*&&/)?.[1]) ||
            /^(null|false|true|undefined)$/.test(expr)
          )
            continue;
          if (/^(?:props\.)?children$/.test(expr)) {
            ctx.slotUsed = true;
            inner += ctx.slotHtml || "";
            continue;
          }
          const resting = expr.match(
            /^(?:is)?(?:loading|saving|submitting|pending|busy)\s*\?[\s\S]*:\s*\(?\s*(["'`])([^"'`]+)\1\s*\)?$/i,
          );
          if (resting) {
            inner += escape(resting[2]);
            continue;
          }
          if (/(?:=>|&&|\?)\s*\(?\s*<[A-Za-z>]/.test(expr)) {
            try {
              const map = expr.match(/^(\w+)\.map\(\s*\(?\s*(\w+)/);
              if (map)
                inner += rows(ctx, map[1], map[2])
                  .map((item) => jsx(expr, ctx, level + 1, item, exprOffset))
                  .join("");
              else {
                const branch = expr.replace(
                  /^[^<>]*\?\s*<[^>]*\/>\s*:\s*(?=<)/,
                  "",
                );
                inner += jsx(
                  branch,
                  ctx,
                  level + 1,
                  row,
                  exprOffset + expr.length - branch.length,
                );
              }
              continue;
            } catch {}
          }
          inner += escape(label(expr, row, ctx));
        } else inner += read(/[^<{]+/y);
      }
    }
    if (inactive) return "";
    const child =
      /^[A-Z]/.test(name) && replacement(ctx, name, attrs, inner);
    if (child) return child;

    if (ctx.origin)
      attrs.set(ctx.origin.attr, ctx.mark(offset, name || "Fragment", !!row));
    if (tag === "img" && attrs.has("src") && ctx.image)
      attrs.set("src", ctx.image(attrs.get("src")) || attrs.get("src"));
    let out =
      "<" +
      tag +
      Array.from(attrs, ([k, v]) => " " + k + '="' + escape(v) + '"').join("") +
      ">";
    if (tag === "select" && single && attrs.get("placeholder"))
      out += "<option value=''>" + escape(attrs.get("placeholder")) + "</option>";
    if (name === "Form.Item" && attrs.get("label"))
      out += "<span>" + escape(attrs.get("label")) + "</span>";
    if (voidTag.test(tag) && single) return out;
    out += inner;
    if (tag === "button" && single && (attrs.get("title") || attrs.get("aria-label")))
      out += escape(attrs.get("title") || attrs.get("aria-label"));
    if (tag === "table" && single && attrs.get("title"))
      out += "<caption>" + escape(attrs.get("title")) + "</caption>";
    return out + "</" + tag + ">";
  }

  // Prefer a default export, then a return/arrow body over type arguments
  // or JSX stored in an earlier helper. Accept a bare pasted node as well.
  const candidates = [];
  const rank = new Map();
  const main =
    !depth &&
    !ctx.exportName &&
    source.match(
      /\bexport\s+default\s+(?:(?:observer|memo)\s*\(\s*)?([A-Z][\w$]*)\s*[;)]?\s*$/m,
    )?.[1];
  const declaration = main
    ? source.search(
        new RegExp(
          "\\b(?:const|let|function)\\s+" + main.replaceAll("$", "\\$") + "\\b",
        ),
      )
    : -1;
  let nesting = 0;
  let exported = -1;
  for (let i = 0; i < source.length; ) {
    const end = skip(source, i);
    if (end !== i) {
      i = end;
      continue;
    }
    if (source[i] === "<" && /[a-zA-Z>]/.test(source[i + 1] || "")) {
      const before = source.slice(Math.max(0, i - 120), i);
      if (/(?:\breturn|=>|&&|\?|\bdefault|^)\s*\(*\s*$/.test(before)) {
        candidates.push(i);
        rank.set(i, [nesting, /\breturn\s*\(*\s*$/.test(before)]);
      }
    }
    if (!ctx.exportName && source.startsWith("export default", i)) exported = i;
    if (source[i] === "{") nesting++;
    if (source[i] === "}") nesting--;
    i++;
  }
  if (exported >= 0 || (!depth && candidates.length > 1)) {
    const boundary = declaration >= 0 ? declaration : exported;
    candidates.sort((a, b) => {
      const [da, ra] = rank.get(a),
        [db, rb] = rank.get(b);
      return (
        Number(a < boundary) - Number(b < boundary) ||
        da - db ||
        Number(rb) - Number(ra) ||
        (ra ? b - a : a - b)
      );
    });
  }
  for (const start of candidates.slice(0, 64)) {
    pos = start;
    try {
      const rendered = element(depth + 1);
      return !depth ? finalizeChildHtml(rendered, ctx) : rendered;
    } catch {}
  }
  invalid();
}

export function detect(source) {
  if (
    /<template(?:\s|>)/i.test(source) &&
    !/^\s*(?:<!doctype|<html)/i.test(source)
  )
    return "vue";
  if (
    /\bclassName\s*=|\bhtmlFor\s*=|\breturn\s*\(?\s*<|=>\s*\(?\s*<|<>|<\/?[A-Z][a-z]+\b|\bstyle\s*=\s*{{/.test(
      source,
    ) &&
    !/^\s*(?:<!doctype|<html)/i.test(source)
  )
    return "tsx";
  return "html";
}

function collectScalars(source) {
  const scalars = new Map();
  for (const m of source.matchAll(
    /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*(?:shallowRef|ref)\s*(?:<[^\n=]*?>)?\s*\(\s*(?:"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`$\\\n]*)`|(-?\d+(?:\.\d+)?))\s*\)/g,
  )) {
    const val = m[2] ?? m[3] ?? m[4] ?? m[5];
    if (val !== undefined && val !== "") scalars.set(m[1], val);
  }
  for (const m of source.matchAll(
    /\[\s*([A-Za-z_$][\w$]*)\s*,\s*\w+\s*\]\s*=\s*useState\s*(?:<[^\n=]*?>)?\s*\(\s*(?:"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`$\\\n]*)`|(-?\d+(?:\.\d+)?))\s*\)/g,
  )) {
    const val = m[2] ?? m[3] ?? m[4] ?? m[5];
    if (val !== undefined && val !== "") scalars.set(m[1], val);
  }
  // Vue 3 withDefaults(defineProps<...>(), { title: "literal", ... })
  for (const m of source.matchAll(
    /(?:\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*)?\bwithDefaults\s*\(/g,
  )) {
    const propVar = m[1] || "props";
    const openIdx = m.index + m[0].length - 1;
    try {
      const endIdx = balanced(source, openIdx, "(", ")");
      const argsRaw = source.slice(openIdx + 1, endIdx - 1);
      const args = splitTopLevel(argsRaw, ",");
      const defArg = args[1]?.trim();
      if (defArg && defArg.startsWith("{") && defArg.endsWith("}")) {
        for (const [k, v] of parseObjectFields(defArg.slice(1, -1))) {
          if (v !== undefined && v !== "") {
            scalars.set(k, v);
            scalars.set("props." + k, v);
            if (propVar !== "props") scalars.set(propVar + "." + k, v);
          }
        }
      }
    } catch {}
  }
  return scalars;
}

function collectCvaHelpers(source) {
  const cvaMap = new Map();
  for (const m of source.matchAll(
    /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*cva\s*\(\s*(?:"([^"]*)"|'([^']*)'|`([^`\\$]*)`)/g,
  )) {
    cvaMap.set(m[1], (m[2] ?? m[3] ?? m[4] ?? "").trim());
  }
  return cvaMap;
}

export function convert(source, name, options) {
  const lucide = new Map();
  for (const [, list] of source.matchAll(
    /import\s*{([^}]+)}\s*from\s*["'](?:lucide-react|@lucide\/vue|lucide-vue-next)["']/g,
  )) {
    for (const rawItem of list.split(",")) {
      const clean = rawItem.trim().replace(/^type\s+/, "");
      if (!clean) continue;
      const segs = clean.split(/\s+as\s+/);
      const orig = segs[0].trim();
      const local = (segs[1] || orig).trim();
      if (local) lucide.set(local.toLowerCase(), orig);
    }
  }
  const hidden = new Set(["err", "error"]);
  for (const [, key] of source.matchAll(
    /\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*useState(?:<[^\n]*?>)?\(\s*(?:false|null|undefined)?\s*\)/g,
  ))
    hidden.add(key);
  const scalars = collectScalars(source);
  const cvaMap = collectCvaHelpers(source);
  const activeComponentName =
    options?.exportName ||
    (/\.[jt]sx$/i.test(name) &&
      (source.match(
        /export\s+default\s+(?:async\s+)?function\s+([A-Z][\w$]*)/,
      )?.[1] ||
        source.match(/\bexport\s+default\s+([A-Z][\w$]*)/)?.[1] ||
        source.match(/(?:function|const)\s+([A-Z][\w$]*)/)?.[1])) ||
    name.split("/").pop().split(".")[0];

  const sameFileStack = options?.sameFileStack || [];
  const ctx = {
    ...options,
    hidden,
    lucide,
    scalars,
    cvaMap,
    source,
    activeComponentName,
    callerClass: options?.callerAttrs?.get("class") || "",
    classMerged: false,
    slotUsed: false,
    limit: 10000,
    sameFileComponent(subName, innerHtml, attrs) {
      if (
        !/\.[jt]sx$/i.test(name) ||
        sameFileStack.length >= 4 ||
        sameFileStack.includes(subName) ||
        lucide.has(subName.toLowerCase()) ||
        !extractNamedDeclarationSlice(source, subName)
      )
        return null;
      try {
        return convert(source, name, {
          ...options,
          shared: true,
          exportName: subName,
          slotHtml: innerHtml,
          callerAttrs: attrs,
          sameFileStack: [...sameFileStack, subName],
        }).body;
      } catch {
        return null;
      }
    },
  };
  if (ctx.origin) {
    ctx.mark = (offset, tag, loop) =>
      ctx.origin.mark(
        name,
        source,
        offset,
        activeComponentName,
        tag,
        !!ctx.shared,
        loop,
      );
  }
  if (/\.vue$/i.test(name))
    return { ...vue(source, ctx), warning: "已从 Vue 静态提取预览" };
  if (/\.[jt]sx$/i.test(name)) {
    const body = jsx(source, ctx);
    // Low specificity, only for library markup which lost its JS styles.
    const base = body.includes("data-ui-kind=")
      ? `<style>
      :where(body){padding:clamp(12px,2vw,32px);color:#1f2937;background:#f6f8fb;font:14px/1.55 system-ui,sans-serif}
      :where([data-ui-kind="Form.Item"]){display:grid;gap:6px;margin-block:10px;min-width:0}
      :where([data-ui-kind=Form]){display:flex;flex-wrap:wrap;align-items:end;gap:12px}
      :where([data-ui-kind=Form] > [data-ui-kind="Form.Item"]){flex:1 1 200px}
      :where([data-ui-kind=Space],[data-ui-kind=Row]){display:flex;align-items:center;flex-wrap:wrap;gap:10px}
      :where([data-ui-kind=Col]){flex:1 1 180px}
      :where([data-ui-kind=Card],form){padding:16px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;margin-block:12px}
      :where(input:not([type=checkbox],[type=radio]),select,button,textarea){font:inherit;min-height:36px;padding:6px 12px;border-radius:7px;border:1px solid #c5cedd;background:white;color:inherit}
      :where(input:not([type=checkbox],[type=radio]),select,textarea){width:min(100%,340px)}
      :where(button){margin:4px 5px 4px 0}
      :where(button[type=primary],button[type=submit]){background:#215bb5;color:white}
      :where([data-ui-kind=Form] > div:has(> [data-ui-kind="Form.Item"] + button), [data-ui-kind=Form] [class$="__filters"]){display:flex;align-items:center;flex-wrap:wrap;gap:10px}
      :where([data-ui-kind=Form] > div:has(> [data-ui-kind="Form.Item"] + button)){flex:1 1 100%}
      :where([data-ui-kind=Form] > div:has(> [data-ui-kind="Form.Item"] + button) > [data-ui-kind="Form.Item"]){flex:1 1 230px}
      :where([data-ui-kind=Form] > div:has(> [data-ui-kind="Form.Item"] + button) input){width:100%}
      :where([data-ui-kind=Drawer],[data-ui-kind=Modal]){padding:14px;background:white;border-radius:10px;margin:12px 0}
    </style>`
      : "";
    return { body, html: wrap(body, base), warning: "已从 JSX 静态提取预览" };
  }
  return { html: source };
}
export const snippets = {
  html: '<main class="max-w-xl mx-auto p-6"><article class="rounded-xl border p-6"><h1>Studio notes</h1><p class="my-4">A weekly letter from our design team.</p><button class="bg-black text-white px-4 py-2 rounded-lg">Subscribe</button></article></main>',
  tsx: `export default function Workspace({ user }: Props) {
  return (
    <main className="max-w-4xl mx-auto p-8">
      <Header className="flex items-center justify-between mb-8">
        <h1 className="text-3xl">Workspace</h1>
        <Button className="bg-indigo-600 text-white px-4 py-2 rounded-lg">New project</Button>
      </Header>
      <section className="grid md:grid-cols-2 gap-6">
        <Card className="p-6 border rounded-xl">
          <h2>Project brief</h2><p className="mt-4">Design system for {user.name}</p>
        </Card>
        <Card className="p-6 border rounded-xl">
          <h2>Invite your team</h2>
          <form style={{ marginTop: 16 }}>
            <Input className="border p-2 w-full" placeholder="Email" />
            <Button className="mt-4 px-4 py-2 bg-black text-white">Send invite</Button>
          </form>
        </Card>
      </section>
    </main>
  )
}`,
  vue: `<template>
  <main class="max-w-xl mx-auto p-6">
    <h1>Reading list</h1>
    <article v-for="item in books" :key="item.id" class="p-6 my-4 border rounded-xl">
      <h2>{{ item.title }}</h2>
      <RouterLink to="/read">Open book</RouterLink>
    </article>
  </main>
</template>
<style scoped>
  article { background: #f2efe7 }
  a { color: #284f46 }
</style>`,
};
