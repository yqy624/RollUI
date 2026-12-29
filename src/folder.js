import rules from "../bin/project.cjs";
import { convert } from "./code-import.js";

export async function readFolder(files, entries = []) {
  const items = [];
  function add(f, path) {
    items.push({ path, size: f.size, read: () => f.arrayBuffer() });
  }
  async function visit(e, path) {
    if (e.isDirectory) {
      if (rules.ignored.test(e.name)) return;
      const reader = e.createReader();
      for (;;) {
        const batch = await new Promise((ok, fail) =>
          reader.readEntries(ok, fail),
        );
        if (!batch.length) return;
        for (const child of batch)
          await visit(
            child,
            path + child.name + (child.isDirectory ? "/" : ""),
          );
      }
    } else if (rules.priority(path) != null) {
      const f = await new Promise((ok) => e.file(ok, () => ok(null)));
      if (f) add(f, path);
    }
  }
  if (entries.some((e) => e.isDirectory)) {
    for (const e of entries)
      await visit(
        e,
        entries.length === 1 ? "" : e.name + (e.isDirectory ? "/" : ""),
      );
  } else
    for (const f of files)
      add(f, f.webkitRelativePath?.replace(/^[^/]+\//, "") || f.name);
  return rules.collect(items);
}
export function pages(files) {
  function rank(p) {
    if (/^(index\.html?|login\.html?)$/i.test(p)) return 0;
    if (/(^|\/)(app|login)\./i.test(p)) return 1;
    if (/(^|\/)(pages|views)\/|\.html?$/i.test(p)) return 2;
    return 3;
  }
  return files
    .filter(([p, s]) => {
      if (!rules.page.test(p)) return false;
      if (/\.html?$/i.test(p)) {
        const body = s
          .replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
          .split(/<body\b[^>]*>/i)
          .at(-1)
          .split(/<\/body>/i)[0];
        return !/^\s*<div\b[^>]*\bid\s*=\s*["']?(root|app)["']?[^>]*>\s*<\/div>\s*$/i.test(
          body,
        );
      }
      if (/\.vue$/i.test(p))
        return (
          /<template\b/i.test(s) &&
          !/<template>\s*<router-view\s*\/>\s*<\/template>/i.test(s)
        );
      try {
        convert(s, p);
        return true;
      } catch {
        return false;
      }
    })
    .map(([p]) => p)
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function assemble(files, name) {
  const paths = [...files.keys()],
    styles = new Set(),
    configs = [];
  let budget = 48 * 1048576;
  function charge(s) {
    if ((budget -= s.length) < 0) throw Error("页面过大");
    return s;
  }
  function resolve(base, url) {
    if (!url || /^(?:[a-z]+:|\/\/|#)/i.test(url)) return;
    let path = url.split(/[?#]/)[0];
    try {
      path = decodeURIComponent(path);
    } catch {}
    const parts = path.startsWith("/") ? [] : base.split("/").slice(0, -1);
    for (const part of path.split("/")) {
      if (part === "..") parts.pop();
      else if (part && part !== ".") parts.push(part);
    }
    const exact = parts.join("/");
    if (files.has(exact)) return exact;
    if (path.startsWith("/"))
      while (parts.length) {
        const tail = parts.join("/");
        const match = paths.find((p) => p === tail || p.endsWith("/" + tail));
        if (match) return match;
        parts.shift();
      }
  }
  function picture(base, url) {
    const path = resolve(base, url);
    if (path && rules.image.test(path)) return charge(files.get(path));
  }
  function css(base, text, stack = []) {
    if (stack.includes(base) || stack.length > 30) return "";
    charge(text);
    return text
      .replace(
        /@import\s+(?:url\(\s*)?["']?([^"'\s);]+)["']?\s*\)?([^;]*);|url\(\s*(['"]?)(.*?)\3\s*\)/gi,
        (all, ref, media, _, url) => {
          if (ref) {
            if (ref === "tailwindcss" && component) return "";
            const p = resolve(base, ref);
            if (!p || !/\.css$/i.test(p)) return all;
            const body = css(p, files.get(p), [...stack, base]);
            return media.trim() ? "@media " + media + "{" + body + "}" : body;
          }
          const data = picture(base, url);
          return data ? "url(" + data + ")" : all;
        },
      )
      .replace(/<\/style/gi, "<\\/style");
  }
  function imports(p) {
    for (const [, url] of files
      .get(p)
      .matchAll(
        /\bimport\s+(?:[^;"']*?\s+from\s*)?["']([^"']+\.css(?:[?#][^"']*)?)["']/gi,
      )) {
      const file = resolve(p, url);
      if (file) styles.add(css(file, files.get(file)));
    }
  }
  const component = !/\.html?$/i.test(name);
  for (const p of paths) {
    if (/tailwind\.config\.[cm]?[jt]s$/i.test(p)) configs.push(files.get(p));
    if (component && (rules.entry.test(p) || /(^|\/)App\.vue$/i.test(p))) {
      imports(p);
      if (p !== name && /\.vue$/i.test(p))
        for (const [, body] of files
          .get(p)
          .matchAll(/<style(?![^>]*\bscoped)[^>]*>([\s\S]*?)<\/style>/gi))
          styles.add(css(p, body));
    }
  }
  function render(path, parents) {
    const source = charge(files.get(path));
    if (component) imports(path);
    const children = new Map();
    if (component && parents.length < 2) {
      for (const [, names, url] of source.matchAll(
        /\bimport\s+([\w{},\s]+?)\s+from\s*["'](\.[^"']+)["']/g,
      )) {
        const child = [
          "",
          ".tsx",
          ".jsx",
          ".vue",
          "/index.tsx",
          "/index.jsx",
          "/index.vue",
        ]
          .map((ext) => resolve(path, url + ext))
          .find((p) => p && /\.(vue|[jt]sx)$/i.test(p));
        if (child && child !== path && !parents.includes(child))
          for (const part of names.replace(/[{}]/g, "").split(","))
            children.set(
              part
                .trim()
                .split(/\s+as\s+/)
                .at(-1)
                .toLowerCase(),
              child,
            );
      }
    }
    return convert(source, path, {
      child(tag) {
        const child = children.get(tag.toLowerCase());
        if (child)
          try {
            return render(child, [...parents, path]).body;
          } catch {}
      },
      image: (url) => picture(path, url),
      style: (s) => styles.add(css(path, s)),
    });
  }
  const result = render(name, []);
  return {
    ...result,
    configs,
    styles: [...styles],
    image: (url) => picture(name, url),
    css: (text) => css(name, text),
    link: (url) => {
      const p = resolve(name, url);
      if (p && /\.css$/i.test(p)) return css(p, files.get(p));
    },
  };
}
