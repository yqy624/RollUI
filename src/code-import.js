import { parseFragment, serialize, serializeOuter } from "parse5";
import {
  createElement,
  ArrowRight,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  Search,
  Plus,
  Check,
  X,
  Trash2,
  Share2,
  Folder,
  Settings,
  Bell,
  Menu,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Shield,
  FileText,
  Upload,
  Download,
} from "lucide";
const icons = new Map(
  Object.entries({
    ArrowRight,
    UserRound,
    LockKeyhole,
    Eye,
    EyeOff,
    Search,
    Plus,
    Check,
    X,
    Trash2,
    Share2,
    Folder,
    Settings,
    Bell,
    Menu,
    ChevronRight,
    ChevronDown,
    Sparkles,
    Shield,
    FileText,
    Upload,
    Download,
  }).map(([k, v]) => [k.toLowerCase(), v]),
);
function replacement(ctx, name, attrs) {
  const child = ctx.child?.(name);
  if (child) return child;
  if (!ctx.lucide.has(name.toLowerCase())) return;
  const icon = icons.get(name.toLowerCase());
  if (icon) {
    const svg = createElement(icon);
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    if (attrs.get("class")) svg.setAttribute("class", attrs.get("class"));
    return svg.outerHTML;
  }
}

const invalid = () => {
  throw Error("未找到可预览的组件模板");
};
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
function literal(value) {
  const match = /^(["'`])([\s\S]*)\1$/.exec(value.trim());
  if (match && !match[2].includes("${") && !match[2].includes(match[1]))
    return match[2];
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
function rows(ctx, key, alias) {
  const match = new RegExp(
    "\\b" +
      key.replaceAll("$", "\\$") +
      "\\s*(?::[^=;\\n]+)?=\\s*(?:ref\\s*\\(\\s*)?\\[",
  ).exec(ctx.source);
  let data = [];
  if (match) {
    const start = match.index + match[0].length - 1;
    try {
      const list = ctx.source.slice(
        start + 1,
        balanced(ctx.source, start, "[", "]") - 1,
      );
      if (!list.trim()) return [null];
      for (const item of list.matchAll(/\{([^{}]*)\}|"([^"]*)"|'([^']*)'/g)) {
        const fields = new Map();
        if (item[1] != null) {
          for (const [, k, a, b, c] of item[1].matchAll(
            /["']?(\w+)["']?\s*:\s*(?:"([^"]*)"|'([^']*)'|(\d+))/g,
          ))
            fields.set(k, a ?? b ?? c);
        } else fields.set("", item[2] ?? item[3]);
        data.push(fields);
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
function label(expr, row) {
  expr = expr.trim();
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
  if (value == null && /^\w+\.length$/.test(expr)) return "3";
  if (value != null) return value;
  return (
    expr.trim().match(/(?:^|[.])([\p{L}_$][\p{L}\d_$]*|\d+)\s*$/u)?.[1] || "…"
  );
}
const wrap = (body, styles = "") =>
  `<!doctype html><html><head>${styles}</head><body>${body}</body></html>`;

// Parse the SFC as inert markup. Only top-level style blocks and the first
// top-level template participate. Nested template branches are flattened.
function vue(source, ctx) {
  const fragment = parseFragment(
    source.replace(/<([A-Z][\w.-]*)(\s[^<>]*?)?\s*\/>/g, "<$1$2></$1>"),
  );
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
    parent.childNodes = parent.childNodes.flatMap((n) => {
      if (n.nodeName === "#text") {
        n.value = n.value.replace(/{{([\s\S]*?)}}/g, (_, expr) =>
          label(expr, row),
        );
        return [n];
      }
      if (--ctx.limit < 0) invalid();
      if (
        !n.tagName ||
        n.tagName === "script" ||
        n.attrs.some((a) => /^v-else(?:-if)?$/.test(a.name))
      )
        return [];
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
          value = choice(value);
          if (value == null) continue;
        }
        if (/^(@|v-|on|#)/.test(name)) continue;
        if (name === "class" && attrs.has(name))
          value = attrs.get(name) + " " + value;
        if (name === "to" && n.tagName === "a") name = "href";
        attrs.set(name, value);
      }
      const child = replacement(ctx, n.tagName, attrs);
      if (child) return parseFragment(child).childNodes;
      if (n.tagName === "img" && attrs.has("src") && ctx.image)
        attrs.set("src", ctx.image(attrs.get("src")) || attrs.get("src"));
      n.attrs = Array.from(attrs, ([name, value]) => ({ name, value }));
      visit(n, depth + 1, row);
      return [n];
    });
  }
  visit(root, 0);
  const body = serialize(root);
  return { body, html: wrap(body, styles) };
}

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
      else if (s[n] === quote) return n + 1;
    }
    return s.length;
  }
  return i;
}
function balanced(s, i, open, close) {
  let level = 1;
  for (i++; i < s.length;) {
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
function jsx(source, ctx, depth = 0, row) {
  if (depth > 120) invalid();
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
    const name = source[pos] === ">" ? "" : read(/[\w$.:-]+/y);
    const short = name.split(".").at(-1);
    const tag = !name
      ? "div"
      : /^[A-Z]/.test(name)
        ? Object.hasOwn(native, short)
          ? native[short]
          : "div"
        : name;
    // JSX generic arguments, e.g. <Card<Item> ...>.
    if (source[pos] === "<") pos = balanced(source, pos, "<", ">");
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
          value =
            key === "style" && expr.startsWith("{")
              ? styleObject(expr)
              : choice(expr);
          if (value == null && /^(true|\d+)$/.test(expr)) value = expr;
        } else if (source[pos] === "'" || source[pos] === '"') {
          const end = skip(source, pos);
          value = source.slice(pos + 1, end - 1);
          pos = end;
        } else value = read(/[^\s>]+/y);
      }
      if (value == null || /^(?:on|key$|ref$|dangerously|children$)/i.test(key))
        continue;
      if (key === "className") key = "class";
      if (key === "htmlFor") key = "for";
      if (key === "class" && attrs.has(key))
        value = attrs.get(key) + " " + value;
      attrs.set(key, value);
    }
    const single = source[pos] === "/";
    pos += single ? 2 : 1;
    const child = /^[A-Z]/.test(name) && replacement(ctx, name, attrs);
    if (tag === "img" && attrs.has("src") && ctx.image)
      attrs.set("src", ctx.image(attrs.get("src")) || attrs.get("src"));
    let out =
      "<" +
      tag +
      Array.from(attrs, ([k, v]) => " " + k + '="' + escape(v) + '"').join("") +
      ">";
    if (voidTag.test(tag)) return out;
    if (!single)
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
        if (source[pos] === "<") out += element(level + 1);
        else if (source[pos] === "{") {
          const expr = expression();
          if (
            !expr ||
            expr.startsWith("/*") ||
            ctx.hidden.has(expr.match(/^\(?\s*(\w+)\s*&&/)?.[1]) ||
            /^(null|false|true|undefined)$/.test(expr)
          )
            continue;
          if (/(?:=>|&&|\?)\s*\(?\s*<[A-Za-z>]/.test(expr)) {
            try {
              const map = expr.match(/^(\w+)\.map\(\s*\(?\s*(\w+)/);
              if (map)
                out += rows(ctx, map[1], map[2])
                  .map((item) => jsx(expr, ctx, level + 1, item))
                  .join("");
              else
                out += jsx(
                  expr.replace(/^[^<>]*\?\s*<[^>]*\/>\s*:\s*(?=<)/, ""),
                  ctx,
                  level + 1,
                  row,
                );
              continue;
            } catch {}
          }
          out += escape(label(expr, row));
        } else out += read(/[^<{]+/y);
      }
    return child || out + "</" + tag + ">";
  }
  // Prefer a default export, then a return/arrow body over type arguments
  // or JSX stored in an earlier helper. Accept a bare pasted node as well.
  const candidates = [];
  let exported = -1;
  for (let i = 0; i < source.length;) {
    const end = skip(source, i);
    if (end !== i) {
      i = end;
      continue;
    }
    if (source[i] === "<" && /[a-zA-Z>]/.test(source[i + 1] || "")) {
      const before = source.slice(Math.max(0, i - 120), i);
      if (/(?:\breturn|=>|&&|\?|\bdefault|^)\s*\(*\s*$/.test(before))
        candidates.push(i);
    }
    if (source.startsWith("export default", i)) exported = i;
    i++;
  }
  if (exported >= 0)
    candidates.sort((a, b) => Number(a < exported) - Number(b < exported));
  for (const start of candidates.slice(0, 64)) {
    pos = start;
    try {
      return element(depth + 1);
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
export function convert(source, name, options) {
  const lucide = new Set();
  for (const [, list] of source.matchAll(
    /import\s*{([^}]+)}\s*from\s*["'](?:lucide-react|@lucide\/vue|lucide-vue-next)["']/g,
  ))
    for (const icon of list.split(",")) lucide.add(icon.trim().toLowerCase());
  const hidden = new Set(["err", "error"]);
  for (const [, key] of source.matchAll(
    /\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*useState\(\s*false\s*\)/g,
  ))
    hidden.add(key);
  const ctx = { ...options, hidden, lucide, source, limit: 10000 };
  if (/\.vue$/i.test(name))
    return { ...vue(source, ctx), warning: "已从 Vue 静态提取预览" };
  if (/\.[jt]sx$/i.test(name)) {
    const body = jsx(source, ctx);
    return { body, html: wrap(body), warning: "已从 JSX 静态提取预览" };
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
