// Dual-mode Lossless Source-Level Patch Engine (Stage 4):
// - Mode A (0 Tokens, 100% Offline): Line-by-line SOURCE_PATCH.md + tokens.css
// - Mode B (Optional LLM): 100% logic-preserving source rewrite + deterministic
//   Safety Verifier (Hooks / Reactivity / Events / Loops fingerprint) + Unified Diff
//   + 1-click download or local `.rollui.bak` write-back.
// Pure functions have zero top-level DOM dependencies so Node CLI can require() them.

import { buildTokensCSS, normalizeGuardrailSpec } from "./guardrails.js";

export const LARGE_PATCH_BYTE_THRESHOLD = 14336;

const REACT_HOOKS = [
  "useState",
  "useEffect",
  "useMemo",
  "useCallback",
  "useRef",
  "useContext",
  "useReducer",
];

const VUE_APIS = [
  "ref",
  "shallowRef",
  "reactive",
  "computed",
  "watch",
  "watchEffect",
  "defineProps",
  "defineEmits",
];

const EVENT_TOKENS = [
  ["onClick", /\bonClick\s*=/g],
  ["onSubmit", /\bonSubmit\s*=/g],
  ["onChange", /\bonChange\s*=/g],
  ["onInput", /\bonInput\s*=/g],
  ["onKeyDown", /\bonKeyDown\s*=/g],
  ["@click", /(?:@|v-on:)click(?:\.[\w-]+)*\s*=/g],
  ["@submit", /(?:@|v-on:)submit(?:\.[\w-]+)*\s*=/g],
  ["@change", /(?:@|v-on:)change(?:\.[\w-]+)*\s*=/g],
  ["@input", /(?:@|v-on:)input(?:\.[\w-]+)*\s*=/g],
  ["v-model", /\bv-model(?::[\w-]+)?(?:\.[\w-]+)*\s*=/g],
];

const LOOP_TOKENS = [
  [".map(", /\.map\s*\(/g],
  ["v-for", /\bv-for\s*=/g],
];

function stripCodeComments(src = "") {
  return String(src)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\"'`])\/\/[^\n]*/gm, "$1");
}

export function extractLogicFingerprint(source = "") {
  const clean = stripCodeComments(source);
  const counts = {};
  let hooksTotal = 0,
    eventsTotal = 0,
    loopsTotal = 0;

  for (const h of REACT_HOOKS) {
    const re = new RegExp(`\\b${h}\\s*(?:<[\\s\\S]*?>)?\\s*\\(`, "g");
    const n = [...clean.matchAll(re)].length;
    if (n) {
      counts[h] = n;
      hooksTotal += n;
    }
  }
  for (const api of VUE_APIS) {
    const re = new RegExp(`\\b${api}\\s*(?:<[\\s\\S]*?>)?\\s*\\(`, "g");
    const n = [...clean.matchAll(re)].length;
    if (n) {
      counts[api] = n;
      hooksTotal += n;
    }
  }
  for (const [name, re] of EVENT_TOKENS) {
    const n = [...clean.matchAll(re)].length;
    if (n) {
      counts[name] = n;
      eventsTotal += n;
    }
  }
  for (const [name, re] of LOOP_TOKENS) {
    const n = [...clean.matchAll(re)].length;
    if (n) {
      counts[name] = n;
      loopsTotal += n;
    }
  }
  return { counts, hooksTotal, eventsTotal, loopsTotal };
}

function checkBracketBalanceInCode(code = "") {
  const stack = [];
  const pairs = { "{": "}", "(": ")", "[": "]" };
  const closers = new Set(["}", ")", "]"]);
  const regexPrevRe =
    /(?:^|[[({:;,=!&|?~+\-*%^]|=>|\b(?:return|case|throw|in|of|typeof|void|delete|yield|await))$/;

  function scanRange(src, start, end, stopOnBrace = false) {
    let i = start;
    while (i < end) {
      const ch = src[i];
      // HTML comments
      if (src.startsWith("<!--", i)) {
        const close = src.indexOf("-->", i + 4);
        i = close < 0 ? end : Math.min(end, close + 3);
        continue;
      }
      // Block comments
      if (ch === "/" && src[i + 1] === "*") {
        const close = src.indexOf("*/", i + 2);
        if (close < 0) return { ok: false, error: "unclosed_block_comment" };
        i = Math.min(end, close + 2);
        continue;
      }
      // Line comments
      if (ch === "/" && src[i + 1] === "/") {
        const nl = src.indexOf("\n", i + 2);
        i = nl < 0 ? end : Math.min(end, nl + 1);
        continue;
      }
      // JSX / HTML closing `</` or self-closing `/>` must never start a regex literal
      if (ch === "/" && ((i > start && src[i - 1] === "<") || src[i + 1] === ">")) {
        i++;
        continue;
      }
      // Single-line strings (ignore stray apostrophes in JSX/HTML prose that don't close on the same line)
      if (ch === '"' || ch === "'") {
        let j = i + 1;
        let closed = false;
        while (j < end) {
          const c = src[j];
          if (c === "\\") {
            j += 2;
            continue;
          }
          if (c === "\n") break;
          if (c === ch) {
            closed = true;
            j++;
            break;
          }
          j++;
        }
        if (closed) {
          i = j;
          continue;
        }
        i++;
        continue;
      }
      // Template literals with nested ${...}
      if (ch === "`") {
        i++;
        let closed = false;
        while (i < end) {
          if (src[i] === "\\") {
            i += 2;
            continue;
          }
          if (src[i] === "$" && src[i + 1] === "{") {
            const sub = scanRange(src, i + 2, end, true);
            if (!sub.ok) return sub;
            i = sub.next;
            continue;
          }
          if (src[i] === "`") {
            closed = true;
            i++;
            break;
          }
          i++;
        }
        if (!closed) return { ok: false, error: "unclosed_template_literal" };
        continue;
      }
      // Regex literal on single line
      if (ch === "/" && src[i + 1] !== "/" && src[i + 1] !== "*") {
        const before = src.slice(Math.max(start, i - 24), i).trimEnd();
        if (regexPrevRe.test(before)) {
          let j = i + 1;
          let inClass = false;
          let closed = false;
          while (j < end) {
            const c = src[j];
            if (c === "\\") {
              j += 2;
              continue;
            }
            if (c === "\n") break;
            if (c === "[") inClass = true;
            else if (c === "]") inClass = false;
            else if (c === "/" && !inClass) {
              closed = true;
              j++;
              while (j < end && /[a-z]/i.test(src[j])) j++;
              break;
            }
            j++;
          }
          if (closed) {
            i = j;
            continue;
          }
        }
      }

      if (stopOnBrace && ch === "}" && stack.length === 0) {
        return { ok: true, next: i + 1 };
      }

      if (pairs[ch]) {
        stack.push(ch);
      } else if (closers.has(ch)) {
        if (!stack.length) {
          return { ok: false, error: `unexpected_${ch}` };
        }
        const top = stack.pop();
        if (pairs[top] !== ch) {
          return { ok: false, error: `mismatched_${top}_vs_${ch}` };
        }
      }
      i++;
    }
    if (stopOnBrace) return { ok: false, error: "unclosed_template_expr" };
    return { ok: true, next: i };
  }

  const res = scanRange(code, 0, code.length, false);
  if (!res.ok) return res;
  if (stack.length) {
    const counts = {};
    for (const c of stack) counts[c] = (counts[c] || 0) + 1;
    const detail = Object.entries(counts)
      .map(([k, v]) => `${k}:+${v}`)
      .join(",");
    return { ok: false, error: `unclosed_brackets(${detail})` };
  }
  return { ok: true };
}

const VOID_HTML_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

function checkMarkupTagBalance(markup = "", { strictUnclosed = true } = {}) {
  const cleaned = String(markup)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, " ")
    .replace(/<!doctype[^>]*>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/\{\{[\s\S]*?\}\}/g, " ");
  const stack = [];
  let i = 0;
  const n = cleaned.length;
  while (i < n) {
    if (cleaned[i] !== "<") {
      i++;
      continue;
    }
    if (cleaned[i + 1] === "/") {
      const m = /^<\/\s*([A-Za-z][\w:.-]*)\s*>/.exec(cleaned.slice(i));
      if (!m) return { ok: false, error: "malformed_closing_tag" };
      const rawName = m[1];
      const normName = rawName.toLowerCase();
      if (!VOID_HTML_TAGS.has(normName)) {
        if (!stack.length) {
          return { ok: false, error: `unexpected_closing_tag(</${rawName}>)` };
        }
        const top = stack.pop();
        if (top.norm !== normName) {
          return {
            ok: false,
            error: `mismatched_tag(expected_</${top.raw}>_got_</${rawName}>)`,
          };
        }
      }
      i += m[0].length;
      continue;
    }
    const openMatch = /^<([A-Za-z][\w:.-]*)(?=[\s/>])/.exec(cleaned.slice(i));
    if (!openMatch) {
      i++;
      continue;
    }
    const rawName = openMatch[1];
    const normName = rawName.toLowerCase();
    let j = i + openMatch[0].length;
    let quote = null;
    while (j < n) {
      const c = cleaned[j];
      if (quote) {
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === quote) quote = null;
        j++;
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        j++;
        continue;
      }
      if (c === ">") break;
      j++;
    }
    if (j >= n) return { ok: false, error: `unclosed_tag_head(<${rawName})` };
    const selfClosed = cleaned[j - 1] === "/" || VOID_HTML_TAGS.has(normName);
    if (!selfClosed) {
      stack.push({ raw: rawName, norm: normName });
    }
    i = j + 1;
  }
  if (strictUnclosed && stack.length) {
    const top = stack[stack.length - 1];
    return { ok: false, error: `unclosed_tag(<${top.raw}>)` };
  }
  return { ok: true, unclosed: stack.map((x) => x.norm) };
}

function checkJsxTagBalance(code = "") {
  const src = String(code);
  const n = src.length;
  const jsxPrefixRe =
    /(?:^|[([{:;,?=+\-!|&]|=>|\b(?:return|yield|throw|case|else|await|default))$/;
  const regexPrevRe =
    /(?:^|[[({:;,=!&|?~+\-*%^]|=>|\b(?:return|case|throw|in|of|typeof|void|delete|yield|await))$/;

  function skipString(i, quote) {
    let j = i + 1;
    while (j < n) {
      if (src[j] === "\\") {
        j += 2;
        continue;
      }
      if (src[j] === "\n") return -1;
      if (src[j] === quote) return j + 1;
      j++;
    }
    return -1;
  }

  function tryParseJsxOpenTag(pos, allowWithoutPrefix) {
    if (src[pos] !== "<") return null;
    if (src[pos + 1] === ">") {
      return { tag: "", selfClosing: false, end: pos + 2 };
    }
    const before = src.slice(Math.max(0, pos - 32), pos).trimEnd();
    if (!allowWithoutPrefix && !jsxPrefixRe.test(before)) return null;
    const m = /^<([A-Za-z_$][\w$.:-]*)(?=[\s/>])/.exec(src.slice(pos));
    if (!m) return null;
    const tag = m[1];
    let j = pos + m[0].length;
    while (j < n) {
      const c = src[j];
      if (c === '"' || c === "'") {
        const nxt = skipString(j, c);
        if (nxt < 0) return null;
        j = nxt;
        continue;
      }
      if (c === "{") {
        const sub = scanJsExpr(j + 1, true);
        if (!sub.ok) return { error: sub.error };
        j = sub.next;
        continue;
      }
      if (c === "/" && src[j + 1] === "*") {
        const cl = src.indexOf("*/", j + 2);
        if (cl < 0) return { error: "unclosed_block_comment" };
        j = cl + 2;
        continue;
      }
      if (c === "/" && src[j + 1] === "/") {
        const nl = src.indexOf("\n", j + 2);
        j = nl < 0 ? n : nl + 1;
        continue;
      }
      // Comma, `<`, `[` or `extends` outside `{...}`/quotes means TypeScript generic `<T,>` / `<T extends X>`
      if (c === "," || c === "<" || c === "[") return null;
      if (c === "e" && /^\bextends\b/.test(src.slice(j))) return null;
      if (c === "/" && src[j + 1] === ">") {
        return { tag, selfClosing: true, end: j + 2 };
      }
      if (c === ">") {
        // Guard `<T>(x: T) =>` un-comma'd generic arrow
        const after = src.slice(j + 1, j + 80).trimStart();
        if (/^\([^)]*\)\s*(?::[^=>]+)?=>/.test(after)) return null;
        return { tag, selfClosing: false, end: j + 1 };
      }
      j++;
    }
    return null;
  }

  function scanJsxChildren(startPos, expectedTag) {
    let i = startPos;
    while (i < n) {
      const ch = src[i];
      if (ch === "{") {
        const sub = scanJsExpr(i + 1, true);
        if (!sub.ok) return sub;
        i = sub.next;
        continue;
      }
      if (ch === "<") {
        if (src.startsWith("<!--", i)) {
          const cl = src.indexOf("-->", i + 4);
          i = cl < 0 ? n : cl + 3;
          continue;
        }
        if (src[i + 1] === "/") {
          const cm = /^<\/\s*([A-Za-z_$][\w$.:-]*)?\s*>/.exec(src.slice(i));
          if (!cm) return { ok: false, error: "malformed_jsx_closing_tag" };
          const closeTag = cm[1] || "";
          if (closeTag !== expectedTag) {
            return {
              ok: false,
              error: `mismatched_jsx_tag(expected_</${expectedTag}>_got_</${closeTag}>)`,
            };
          }
          return { ok: true, next: i + cm[0].length };
        }
        const child = tryParseJsxOpenTag(i, true);
        if (child?.error) return { ok: false, error: child.error };
        if (child) {
          if (child.selfClosing) {
            i = child.end;
          } else {
            const inner = scanJsxChildren(child.end, child.tag);
            if (!inner.ok) return inner;
            i = inner.next;
          }
          continue;
        }
      }
      i++;
    }
    return { ok: false, error: `unclosed_jsx_tag(<${expectedTag}>)` };
  }

  function scanJsExpr(startPos, stopOnBrace) {
    let i = startPos;
    let braceDepth = 0;
    while (i < n) {
      const ch = src[i];
      if (ch === "/" && src[i + 1] === "*") {
        const cl = src.indexOf("*/", i + 2);
        if (cl < 0) return { ok: false, error: "unclosed_block_comment" };
        i = cl + 2;
        continue;
      }
      if (ch === "/" && src[i + 1] === "/") {
        const nl = src.indexOf("\n", i + 2);
        i = nl < 0 ? n : nl + 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const nxt = skipString(i, ch);
        i = nxt > 0 ? nxt : i + 1;
        continue;
      }
      if (ch === "`") {
        i++;
        let closed = false;
        while (i < n) {
          if (src[i] === "\\") {
            i += 2;
            continue;
          }
          if (src[i] === "$" && src[i + 1] === "{") {
            const sub = scanJsExpr(i + 2, true);
            if (!sub.ok) return sub;
            i = sub.next;
            continue;
          }
          if (src[i] === "`") {
            closed = true;
            i++;
            break;
          }
          i++;
        }
        if (!closed) return { ok: false, error: "unclosed_template_literal" };
        continue;
      }
      if (ch === "<") {
        if (src[i + 1] === "/") {
          const cm = /^<\/\s*([A-Za-z_$][\w$.:-]*)?\s*>/.exec(src.slice(i));
          if (cm) {
            return { ok: false, error: `unexpected_jsx_closing_tag(</${cm[1] || ""}>)` };
          }
        }
        const open = tryParseJsxOpenTag(i, false);
        if (open?.error) return { ok: false, error: open.error };
        if (open) {
          if (open.selfClosing) {
            i = open.end;
          } else {
            const body = scanJsxChildren(open.end, open.tag);
            if (!body.ok) return body;
            i = body.next;
          }
          continue;
        }
      }
      if (ch === "/" && src[i + 1] !== "/" && src[i + 1] !== "*" && src[i + 1] !== ">") {
        const before = src.slice(Math.max(startPos, i - 28), i).trimEnd();
        if (regexPrevRe.test(before)) {
          let j = i + 1;
          let inClass = false;
          let closed = false;
          while (j < n) {
            const c = src[j];
            if (c === "\\") {
              j += 2;
              continue;
            }
            if (c === "\n") break;
            if (c === "[") inClass = true;
            else if (c === "]") inClass = false;
            else if (c === "/" && !inClass) {
              closed = true;
              j++;
              while (j < n && /[a-z]/i.test(src[j])) j++;
              break;
            }
            j++;
          }
          if (closed) {
            i = j;
            continue;
          }
        }
      }
      if (ch === "{") {
        braceDepth++;
        i++;
        continue;
      }
      if (ch === "}") {
        if (stopOnBrace && braceDepth === 0) {
          return { ok: true, next: i + 1 };
        }
        if (braceDepth > 0) braceDepth--;
        i++;
        continue;
      }
      i++;
    }
    if (stopOnBrace) return { ok: false, error: "unclosed_jsx_expr_brace" };
    return { ok: true, next: i };
  }

  return scanJsExpr(0, false);
}

export function checkSyntaxIntegrity(originalSource = "", patchedSource = "") {
  const issues = [];
  const orig = String(originalSource);
  const next = String(patchedSource);
  const isVue = /<template(?:\s|>)/i.test(orig) && !/^\s*(?:<!doctype|<html)/i.test(orig);
  const isHtml = /^\s*(?:<!doctype|<html)/i.test(orig);

  if (isVue) {
    const tmplOpen = [...next.matchAll(/<template\b(?![^>]*\/>)/gi)].length;
    const tmplClose = [...next.matchAll(/<\/template\s*>/gi)].length;
    if (tmplOpen === 0 || tmplClose === 0 || tmplOpen !== tmplClose) {
      issues.push(`unclosed_<template> (${tmplOpen}/${tmplClose})`);
    }
    if (/<script\b/i.test(orig)) {
      const scrOpen = [...next.matchAll(/<script\b(?![^>]*\/>)/gi)].length;
      const scrClose = [...next.matchAll(/<\/script\s*>/gi)].length;
      if (scrOpen === 0 || scrClose === 0 || scrOpen !== scrClose) {
        issues.push(`unclosed_<script> (${scrOpen}/${scrClose})`);
      }
    }
    const styOpen = [...next.matchAll(/<style\b(?![^>]*\/>)/gi)].length;
    const styClose = [...next.matchAll(/<\/style\s*>/gi)].length;
    if (styOpen !== styClose) {
      issues.push(`unclosed_<style> (${styOpen}/${styClose})`);
    }
    for (const m of next.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      const b = checkBracketBalanceInCode(m[1]);
      if (!b.ok) issues.push(`script_${b.error}`);
    }
    for (const m of next.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
      const b = checkBracketBalanceInCode(m[1]);
      if (!b.ok) issues.push(`style_${b.error}`);
    }
    const tmplMatch = /<template\b[^>]*>([\s\S]*)<\/template\s*>/i.exec(next);
    if (tmplMatch) {
      const tBody = tmplMatch[1];
      const mOpen = [...tBody.matchAll(/\{\{/g)].length;
      const mClose = [...tBody.matchAll(/\}\}/g)].length;
      if (mOpen !== mClose) issues.push(`unclosed_mustache (${mOpen}/${mClose})`);
      for (const expr of tBody.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
        const b = checkBracketBalanceInCode(expr[1]);
        if (!b.ok) issues.push(`template_${b.error}`);
      }
      const tagRes = checkMarkupTagBalance(tBody, { strictUnclosed: true });
      if (!tagRes.ok) issues.push(`template_${tagRes.error}`);
    }
  } else if (isHtml) {
    if (/<\/html\s*>/i.test(orig) && !/<\/html\s*>/i.test(next)) {
      issues.push("missing_</html>");
    }
    if (/<\/body\s*>/i.test(orig) && !/<\/body\s*>/i.test(next)) {
      issues.push("missing_</body>");
    }
    const styOpen = [...next.matchAll(/<style\b(?![^>]*\/>)/gi)].length;
    const styClose = [...next.matchAll(/<\/style\s*>/gi)].length;
    if (styOpen !== styClose) issues.push(`unclosed_<style> (${styOpen}/${styClose})`);
    for (const m of next.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
      const b = checkBracketBalanceInCode(m[1]);
      if (!b.ok) issues.push(`style_${b.error}`);
    }
    for (const m of next.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      const b = checkBracketBalanceInCode(m[1]);
      if (!b.ok) issues.push(`script_${b.error}`);
    }
    const origTags = checkMarkupTagBalance(orig, { strictUnclosed: true });
    const nextTags = checkMarkupTagBalance(next, { strictUnclosed: origTags.ok });
    if (!nextTags.ok) issues.push(`html_${nextTags.error}`);
  } else {
    const b = checkBracketBalanceInCode(next);
    if (!b.ok) issues.push(b.error);
    const jsxCheck = checkJsxTagBalance(next);
    if (!jsxCheck.ok) issues.push(jsxCheck.error);
  }

  return { ok: issues.length === 0, issues };
}

export function applyStructuredReplacements(originalSource = "", replacements = []) {
  if (typeof originalSource !== "string" || !Array.isArray(replacements)) {
    return { patchedSource: originalSource, appliedCount: 0, totalCount: 0, skipped: [] };
  }
  let patched = originalSource;
  let appliedCount = 0;
  const skipped = [];
  for (const item of replacements) {
    if (
      !item ||
      typeof item.find !== "string" ||
      !item.find.length ||
      typeof item.replace !== "string" ||
      item.find === item.replace
    ) {
      continue;
    }
    if (patched.includes(item.find)) {
      patched = patched.replaceAll(item.find, () => item.replace);
      appliedCount++;
    } else {
      skipped.push(item.find.slice(0, 60));
    }
  }
  return {
    patchedSource: patched,
    appliedCount,
    totalCount: replacements.length,
    skipped,
  };
}

export function verifySourceIntegrity(originalSource = "", patchedSource = "") {
  if (typeof patchedSource !== "string" || !patchedSource.trim()) {
    return {
      ok: false,
      syntaxOk: false,
      hooksTotal: 0,
      eventsTotal: 0,
      loopsTotal: 0,
      hooksKept: 0,
      eventsKept: 0,
      loopsKept: 0,
      missing: ["empty_output"],
    };
  }
  const orig = extractLogicFingerprint(originalSource);
  const next = extractLogicFingerprint(patchedSource);
  const missing = [];
  for (const [sym, requiredCount] of Object.entries(orig.counts)) {
    const actualCount = next.counts[sym] || 0;
    if (actualCount < requiredCount) {
      missing.push(`${sym} (${requiredCount} → ${actualCount})`);
    }
  }
  const syntax = checkSyntaxIntegrity(originalSource, patchedSource);
  if (!syntax.ok) {
    missing.push(...syntax.issues);
  }
  return {
    ok: missing.length === 0,
    syntaxOk: syntax.ok,
    hooksTotal: orig.hooksTotal,
    eventsTotal: orig.eventsTotal,
    loopsTotal: orig.loopsTotal,
    hooksKept: next.hooksTotal,
    eventsKept: next.eventsTotal,
    loopsKept: next.loopsTotal,
    missing,
    origCounts: orig.counts,
    nextCounts: next.counts,
  };
}

export function computeUnifiedDiff(
  oldSource = "",
  newSource = "",
  fileName = "Component.tsx",
) {
  const a = String(oldSource).split("\n");
  const b = String(newSource).split("\n");
  const m = a.length,
    n = b.length;

  // Bounded LCS table (fast for files <= 48 KB / ~1200 lines)
  if (m * n > 2500000) {
    const lines = [
      { kind: "meta", text: `--- a/${fileName}` },
      { kind: "meta", text: `+++ b/${fileName}` },
      ...a.map((t, i) => ({ kind: "del", oldLine: i + 1, text: "-" + t })),
      ...b.map((t, i) => ({ kind: "add", newLine: i + 1, text: "+" + t })),
    ];
    return { diffText: lines.map((l) => l.text).join("\n"), lines };
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const rawOps = [];
  let i = 0,
    j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rawOps.push({ kind: "ctx", oldLine: i + 1, newLine: j + 1, text: " " + a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ kind: "del", oldLine: i + 1, text: "-" + a[i] });
      i++;
    } else {
      rawOps.push({ kind: "add", newLine: j + 1, text: "+" + b[j] });
      j++;
    }
  }
  while (i < m) {
    rawOps.push({ kind: "del", oldLine: i + 1, text: "-" + a[i] });
    i++;
  }
  while (j < n) {
    rawOps.push({ kind: "add", newLine: j + 1, text: "+" + b[j] });
    j++;
  }

  // Keep changed lines plus 2 lines of context around changes
  const keep = new Uint8Array(rawOps.length);
  for (let k = 0; k < rawOps.length; k++) {
    if (rawOps[k].kind !== "ctx") {
      for (
        let c = Math.max(0, k - 2);
        c <= Math.min(rawOps.length - 1, k + 2);
        c++
      )
        keep[c] = 1;
    }
  }
  const lines = [
    { kind: "meta", text: `--- a/${fileName}` },
    { kind: "meta", text: `+++ b/${fileName}` },
  ];
  let skipping = false;
  for (let k = 0; k < rawOps.length; k++) {
    if (keep[k]) {
      lines.push(rawOps[k]);
      skipping = false;
    } else if (!skipping) {
      lines.push({ kind: "meta", text: "@@ ... @@" });
      skipping = true;
    }
  }
  if (lines.length === 2) {
    lines.push({ kind: "ctx", oldLine: 1, newLine: 1, text: " (No visual source differences)" });
  }
  return {
    diffText: lines.map((l) => l.text).join("\n"),
    lines,
  };
}

function roleTailwindAdvice(role, spec) {
  const rad = spec.radiusPx;
  const ctrlRad = Math.min(rad, 8);
  const pad =
    spec.density === "compact"
      ? "p-3.5"
      : spec.density === "airy"
        ? "p-6"
        : "p-4";
  const gap =
    spec.density === "compact"
      ? "gap-3"
      : spec.density === "airy"
        ? "gap-6"
        : "gap-4";
  const map = {
    工具栏: `bg-[var(--rui-white)] text-[var(--rui-ink)] border-b border-[var(--rui-edge)] px-6 py-3 backdrop-blur-none`,
    首屏: `bg-[var(--rui-paper)] text-[var(--rui-ink)] text-left py-8 px-6 ${gap}`,
    标题区: `text-left text-[var(--rui-ink)] ${gap}`,
    卡片布局: `grid md:grid-cols-12 ${gap} items-stretch`,
    卡片: `bg-[var(--rui-white)] text-[var(--rui-ink)] border border-[var(--rui-edge)] rounded-[${rad}px] ${pad} shadow-none backdrop-blur-none`,
    按钮: `bg-[var(--rui-accent)] text-white rounded-[${ctrlRad}px] px-4 py-2 font-medium shadow-none`,
    输入框: `bg-[var(--rui-white)] text-[var(--rui-ink)] border border-[var(--rui-edge)] rounded-[${ctrlRad}px] px-3 py-2 focus:outline-2 focus:outline-[var(--rui-accent)]`,
    表格: `w-full border-collapse tabular-nums text-left`,
    标题: `text-[var(--rui-ink)] tracking-tight leading-tight bg-none`,
    标签: `inline-flex items-center rounded-[${Math.min(ctrlRad, 6)}px] border border-[var(--rui-edge)] px-2.5 py-0.5 text-xs font-medium`,
  };
  return (
    map[role] ||
    `text-[var(--rui-ink)] border-[var(--rui-edge)] rounded-[${rad}px]`
  );
}

export function buildOfflineSourcePatch({
  rawSource = "",
  fileName = "page.tsx",
  rawSpec = {},
  groups = [],
  state = {},
  originOf = null,
}) {
  const spec = normalizeGuardrailSpec(rawSpec);
  const en = spec.en;
  const tokensCss = buildTokensCSS(spec);
  const srcLines = String(rawSource).split("\n");
  const fp = extractLogicFingerprint(rawSource);
  const lockedSet = new Set(state?.locks || []);

  const entries = [];
  const seenLoc = new Set();
  groups.forEach((g, gi) => {
    const isLocked = lockedSet.has(gi);
    for (const el of g.nodes.slice(0, 4)) {
      const loc = originOf?.get?.(el);
      const lineNum = loc?.line || null;
      const locFile = loc?.file || fileName;
      const key = `${locFile}:${lineNum || gi}:${g.role}`;
      if (seenLoc.has(key)) continue;
      seenLoc.add(key);
      const srcLine =
        lineNum && locFile === fileName && srcLines[lineNum - 1]
          ? srcLines[lineNum - 1].trim().slice(0, 110)
          : `<${loc?.tag || el.localName}>`;
      entries.push({
        file: locFile,
        line: lineNum,
        tag: loc?.tag || el.localName,
        role: g.role,
        locked: isLocked,
        srcLine,
        targetClasses: roleTailwindAdvice(g.role, spec),
      });
    }
  });
  entries.sort((a, b) => (a.line || 9999) - (b.line || 9999));

  const md = [
    `# RollUI 2.4.1 · ${en ? "Lossless Source-Level Upgrade Checklist" : "原源码逐行样式无损升级对照单"}`,
    "",
    `- **${en ? "Target Source File" : "目标源码文件"}**: \`${fileName}\``,
    `- **${en ? "Active Design Archetype" : "选定审美流派"}**: \`${spec.styleName}\` (\`${spec.archetype || spec.vibe}\`)`,
    `- **${en ? "5 Semantic Color Tokens" : "5 色语义契约"}**: Ink \`${spec.ink}\` · Paper \`${spec.paper}\` · Accent \`${spec.accent}\` · Surface \`${spec.surface}\` · Edge \`${spec.edge}\``,
    `- **${en ? "Corner Radius & Rhythm" : "圆角与 4px 栅格"}**: \`${spec.radiusPx}px\` · \`${spec.density}\` (\`${spec.spacePx}px\`)`,
    `- **${en ? "Preserved Business Logic" : "受保护原业务逻辑指纹"}**: ${fp.hooksTotal} Hooks/Reactivity · ${fp.eventsTotal} Events · ${fp.loopsTotal} Loops (**0 JS/TS logic lines modified**)`,
    "",
    en
      ? "## Step 1. Import `tokens.css` (or `rollui-tokens.css` when auto-written via `--handoff`) in Your Root Stylesheet"
      : "## 第一步：在全局样式入口引入 `tokens.css`（`--handoff` 自动写回时同目录生成 `rollui-tokens.css`）",
    "",
    "```css",
    tokensCss.trim(),
    "```",
    "",
    en
      ? "## Step 2. Line-by-Line Styling Upgrades (Keep All Hooks & Event Handlers Intact)"
      : "## 第二步：逐行替换视觉类名（完整保留所有 Hooks / 事件绑定 / 循环逻辑）",
    "",
    ...(entries.length
      ? entries.map((e) =>
          e.locked
            ? `- **${e.file}${e.line ? ":" + e.line : ""}** (\`<${e.tag}>\` · ${e.role}): 🔒 **${en ? "LOCKED — Keep original styling untouched" : "已锁定保护 — 保持原样式不变"}**`
            : [
                `- **${e.file}${e.line ? ":" + e.line : ""}** (\`<${e.tag}>\` · ${e.role})`,
                `  - ${en ? "Original" : "原代码行"}: \`${e.srcLine.replace(/`/g, "'")}\``,
                `  - ${en ? "Target 4px Grid Classes" : "建议替换类名"}: \`${e.targetClasses}\``,
              ].join("\n"),
        )
      : [
          en
            ? "- Apply the semantic CSS variables above to your page root, cards, buttons, and table cells."
            : "- 将上方 CSS 语义变量应用至页面背景、卡片、按钮与表格单元格。",
        ]),
    "",
    en
      ? "## Step 3. Verify Zero AI-Slop Regressions"
      : "## 第三步：运行本地零 Token 门禁校验",
    "",
    "```bash",
    "npx rollui-cli lint .",
    "```",
    "",
  ].join("\n");

  return {
    "SOURCE_PATCH.md": md,
    "tokens.css": tokensCss,
    fingerprint: fp,
  };
}
