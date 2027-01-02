import { readColors } from "./utilities.js";
import rules from "../bin/project.cjs";
import { convert } from "./code-import.js";

export async function readFolder(files, entries = [], handles = []) {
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
  async function visitHandle(h,path) {
    if(h.kind==="directory"){
      if(rules.ignored.test(h.name))return;
      for await(const child of h.values())await visitHandle(child,path+child.name+(child.kind==="directory"?"/":""));
    } else if(rules.priority(path)!=null){
      const file=await h.getFile().catch(()=>null);
      if(file)add(file,path);
    }
  }
  if(handles.length && handles.every(Boolean) && handles.some(h=>h.kind==="directory")){
    try {
      for(const h of handles)await visitHandle(h,handles.length===1?"":h.name+(h.kind==="directory"?"/":""));
      if(items.length)return rules.collect(items);
    } catch { items.length=0; }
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
  const depth = (p) => p.split("/").length;
  function rank(p) {
    if (/^index\.html?$/i.test(p)) return 0;
    if (
      /^(?:src\/)?app\/page\.[jt]sx$/i.test(p) ||
      /^(?:src\/)?App\.(?:[jt]sx|vue)$/i.test(p) ||
      /^(?:src\/)?pages\/index\.(?:[jt]sx|vue)$/i.test(p) ||
      /^login\.html?$/i.test(p)
    )
      return 1;
    if (/(^|\/)login\./i.test(p)) return 2;
    if (
      /(^|\/)(components\/ui|layout\.|_app\.|_document\.|error\.|loading\.|not-found\.)/i.test(
        p,
      )
    )
      return 6;
    if (/(^|\/)(page|index|app)\./i.test(p)) return 3;
    if (/(^|\/)(pages|views|app)\/|\.html?$/i.test(p)) return 4;
    return 5;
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
    .sort((a, b) => rank(a) - rank(b) || depth(a) - depth(b) || a.localeCompare(b));
}

// A private archive needs the files used by this page, not the entire folder.
// Reassemble through the normal import and sanitization pipeline on restore.
export function archivedFolder({ dependencies, name, raw }) {
  if (dependencies === undefined) return;
  if (!Array.isArray(dependencies) || dependencies.length > 300) throw Error();
  const files = new Map();
  for (const pair of dependencies) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error();
    const [path, value] = pair;
    if (
      typeof path !== "string" ||
      rules.priority(path) == null ||
      path
        .split("/")
        .some((part) => !part || part === ".." || rules.ignored.test(part)) ||
      files.has(path) ||
      (path === name ? value !== null : typeof value !== "string") ||
      (rules.image.test(path) &&
        !/^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(
          value,
        ))
    )
      throw Error();
    files.set(path, path === name ? raw : value);
  }
  if (!files.has(name) || !rules.page.test(name)) throw Error();
  return { files, paths: [name] };
}
export function assemble(files, name, origin) {
  const used = new Map();
  function read(path) {
    const value = files.get(path);
    used.set(path, path === name ? null : value);
    return value;
  }
  function dependencies() {
    return paths.filter((p) => used.has(p)).map((p) => [p, used.get(p)]);
  }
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
    if (/^[@~]\//.test(path)) {
      const src = base.match(/^(.*?\bsrc\/)/)?.[1] || "";
      path="/"+src+path.slice(2);
    }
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
    if (path && rules.image.test(path)) return charge(read(path));
  }
  function css(base, text, stack = []) {
    if (stack.includes(base) || stack.length > 30) return "";
    charge(text);
    return text
      .replace(
        /@import\s+(?:url\(\s*)?["']?([^"'\s);]+)["']?\s*\)?([^;]*);|url\(\s*(['"]?)(.*?)\3\s*\)/gi,
        (all, ref, media, _, url) => {
          if (ref) {
            if (/^(?:tailwindcss|tw-animate-css)(?:\/.*)?$/i.test(ref))
              return "";
            const p = resolve(base, ref);
            if (!p || !/\.css$/i.test(p)) return all;
            const body = css(p, read(p), [...stack, base]);
            return media.trim() ? "@media " + media + "{" + body + "}" : body;
          }
          const data = picture(base, url);
          return data ? "url(" + data + ")" : all;
        },
      )
      .replace(/@(?:tailwind|custom-variant|plugin)\s+[^;{}]+;/gi, "")
      .replace(/@theme(?:\s+inline)?\s*\{([^{}]*)\}/gi, ":root{$1}")
      .replace(/<\/style/gi, "<\\/style");
  }
  function imports(p) {
    let declarations = "";
    for (const [, url] of files
      .get(p)
      .matchAll(
        /\bimport\s+(?:[^;"']*?\s+from\s*)?["']([^"']+\.css(?:[?#][^"']*)?)["']/gi,
      )) {
      const file = resolve(p, url);
      if (file) {
        styles.add(css(file, read(file)));
        declarations += 'import "' + url + '";';
      }
    }
    return declarations;
  }
  const component = !/\.html?$/i.test(name);
  for (const p of paths) {
    if (/tailwind\.config\.[cm]?[jt]s$/i.test(p)) {
      const colors = new Map();
      readColors(files.get(p), colors);
      if (colors.size) {
        const config = JSON.stringify({ colors: Object.fromEntries(colors) });
        configs.push(config);
        used.set(p, config);
      }
    }
    if (component && (rules.entry.test(p) || /(^|\/)App\.vue$/i.test(p))) {
      let globals = imports(p);
      if (p !== name && /\.vue$/i.test(p))
        for (const [, body] of files
          .get(p)
          .matchAll(/<style(?![^>]*\bscoped)[^>]*>([\s\S]*?)<\/style>/gi)) {
          styles.add(css(p, body));
          globals += "<style>" + body + "</style>";
        }
      if (globals) used.set(p, globals);
    }
  }
  function resolveModule(fromPath, url) {
    return [
      "",
      ".tsx",
      ".jsx",
      ".vue",
      ".ts",
      ".js",
      "/index.tsx",
      "/index.jsx",
      "/index.vue",
      "/index.ts",
      "/index.js",
    ]
      .map((ext) => resolve(fromPath, url + ext))
      .find((p) => p && /\.(?:vue|[jt]sx?)$/i.test(p));
  }
  function fileDeclaresExport(src, targetName) {
    if (!targetName) return /\bexport\s+default\b/.test(src);
    const esc = targetName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(
      `\\bexport\\s+(?:async\\s+)?(?:function|const|let|var|class)\\s+${esc}\\b|\\bexport\\s*\\{[^}]*\\b(?:\\w+\\s+as\\s+)?${esc}\\b`,
    ).test(src);
  }
  function resolveExport(fromPath, url, requestedExport, depth = 0) {
    if (depth > 5) return null;
    const mod = resolveModule(fromPath, url);
    if (!mod) return null;
    const isComponent = /\.(?:vue|[jt]sx)$/i.test(mod);
    const modSrc = files.get(mod) || "";
    if (
      isComponent &&
      (!requestedExport || fileDeclaresExport(modSrc, requestedExport))
    ) {
      return { file: mod, exportName: requestedExport };
    }
    const src = charge(read(mod));
    const localImports = new Map();
    for (const [, clause, impUrl] of src.matchAll(
      /\bimport\s+([\w*{},\s]+?)\s+from\s*["']((?:\.|[@~]\/)[^"']+)["']/g,
    )) {
      const trimmed = clause.trim();
      if (/^type\s+/.test(trimmed)) continue;
      const named = trimmed.match(/\{([^}]*)\}/);
      if (named) {
        for (const rawPart of named[1].split(",")) {
          const clean = rawPart.trim().replace(/^type\s+/, "");
          if (!clean) continue;
          const segs = clean.split(/\s+as\s+/);
          const orig = segs[0].trim();
          const local = (segs[1] || orig).trim();
          if (local)
            localImports.set(local, {
              url: impUrl,
              orig: orig === "default" ? null : orig,
            });
        }
      }
      const outside = trimmed.replace(/\{[^}]*\}/, "").replace(/,/g, "").trim();
      if (outside && !outside.startsWith("*")) {
        const defLocal = outside.split(/\s+as\s+/).at(-1).trim();
        if (defLocal) localImports.set(defLocal, { url: impUrl, orig: null });
      }
    }
    for (const [, list, targetUrl] of src.matchAll(
      /\bexport\s+(?!type\s)\{([^}]*)\}\s*from\s*["']((?:\.|[@~]\/)[^"']+)["']/g,
    )) {
      for (const rawPart of list.split(",")) {
        const clean = rawPart.trim().replace(/^type\s+/, "");
        if (!clean) continue;
        const segs = clean.split(/\s+as\s+/);
        const orig = segs[0].trim();
        const exported = (segs[1] || orig).trim();
        const want = requestedExport || "default";
        if (exported === want) {
          const hit = resolveExport(
            mod,
            targetUrl,
            orig === "default" ? null : orig,
            depth + 1,
          );
          if (hit) return hit;
        }
      }
    }
    for (const [, list] of src.matchAll(
      /\bexport\s+(?!type\s)\{([^}]*)\}(?!\s*from\b)/g,
    )) {
      for (const rawPart of list.split(",")) {
        const clean = rawPart.trim().replace(/^type\s+/, "");
        if (!clean) continue;
        const segs = clean.split(/\s+as\s+/);
        const orig = segs[0].trim();
        const exported = (segs[1] || orig).trim();
        const want = requestedExport || "default";
        if (exported === want && localImports.has(orig)) {
          const imp = localImports.get(orig);
          const hit = resolveExport(mod, imp.url, imp.orig, depth + 1);
          if (hit) return hit;
        }
      }
    }
    if (!requestedExport) {
      const defMatch = /\bexport\s+default\s+([A-Za-z_$][\w$]*)\b/.exec(src);
      if (defMatch && localImports.has(defMatch[1])) {
        const imp = localImports.get(defMatch[1]);
        const hit = resolveExport(mod, imp.url, imp.orig, depth + 1);
        if (hit) return hit;
      }
    }
    if (requestedExport) {
      for (const [, targetUrl] of src.matchAll(
        /\bexport\s*\*\s*from\s*["']((?:\.|[@~]\/)[^"']+)["']/g,
      )) {
        const hit = resolveExport(mod, targetUrl, requestedExport, depth + 1);
        if (hit) return hit;
      }
    }
    return isComponent ? { file: mod, exportName: requestedExport } : null;
  }
  function render(
    path,
    parents,
    exportName = null,
    slotHtml = undefined,
    callerAttrs = null,
  ) {
    const source = charge(read(path));
    if (component) imports(path);
    const children = new Map();
    if (component && parents.length < 6) {
      for (const [, rawClause, url] of source.matchAll(
        /\bimport\s+([\w*{},\s]+?)\s+from\s*["']((?:\.|[@~]\/)[^"']+)["']/g,
      )) {
        const clause = rawClause.trim();
        if (/^type\s+/.test(clause)) continue;
        const namedMatch = clause.match(/\{([^}]*)\}/);
        if (namedMatch) {
          for (const rawPart of namedMatch[1].split(",")) {
            const clean = rawPart.trim().replace(/^type\s+/, "");
            if (!clean) continue;
            const segs = clean.split(/\s+as\s+/);
            const orig = segs[0].trim();
            const local = (segs[1] || orig).trim();
            if (!local) continue;
            const targetExport = orig === "default" ? null : orig;
            const resolved = resolveExport(path, url, targetExport);
            if (!resolved) continue;
            const key = resolved.file + "#" + (resolved.exportName || "default");
            if (!parents.includes(key))
              children.set(local.toLowerCase(), resolved);
          }
        }
        const outside = clause.replace(/\{[^}]*\}/, "").replace(/,/g, "").trim();
        if (outside && !outside.startsWith("*")) {
          const defLocal = outside.split(/\s+as\s+/).at(-1).trim();
          const resolved = defLocal ? resolveExport(path, url, null) : null;
          if (resolved && resolved.file !== path) {
            const key = resolved.file + "#" + (resolved.exportName || "default");
            if (!parents.includes(key))
              children.set(defLocal.toLowerCase(), resolved);
          }
        }
      }
    }
    const selfKey = path + "#" + (exportName || "default");
    return convert(source, path, {
      origin,
      shared: parents.length > 0,
      exportName,
      slotHtml,
      callerAttrs,
      child(tag, innerHtml, attrs) {
        const entry = children.get(tag.toLowerCase());
        if (entry)
          try {
            return render(
              entry.file,
              [...parents, selfKey],
              entry.exportName,
              innerHtml,
              attrs,
            ).body;
          } catch {}
      },
      image: (url) => picture(path, url),
      style: (s) => styles.add(css(path, s)),
    });
  }
  const result = render(name, []);
  return {
    ...result,
    dependencies,
    configs,
    styles: [...styles],
    image: (url) => picture(name, url),
    css: (text) => css(name, text),
    link: (url) => {
      const p = resolve(name, url);
      if (p && /\.css$/i.test(p)) return css(p, read(p));
    },
  };
}
