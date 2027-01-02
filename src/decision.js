import { selectionPayload, instructions } from "../bin/selection.cjs";
import { originOf } from "./origin.js";
import { digest } from "./codec.js";
import { createDesignIR, validateDesignIR } from "./design-ir.js";
import { measureElement, widths, previewHeight } from "./measure.js";
import { mount, degraded, unchanged } from "./templates.js";
import { ready, provider, sourceName, sourceId } from "./library.js";
import { designTokens } from "./recipe.js";

export function originalPage(doc, html, raw, name, folder) {
  const index = new Map(
    [...doc.body.querySelectorAll("*")].map((el, i) => [el, i]),
  );
  return { html, index, raw, name, folder };
}

function collect(page, groups, state) {
  const locks = new Set(state.locks.flatMap((i) => groups[i].nodes));
  const records = groups.map((g, i) => {
    const instances = g.nodes.map((el) => {
      const n = page.index.get(el),
        id = "n" + n;
      const origin = originOf.get(el) || { pending: true };
      let parent = el;
      while (parent && !locks.has(parent)) parent = parent.parentElement;
      const instance = { id, index: n, origin, locked: !!parent };
      return instance;
    });
    return {
      id: "g" + instances[0].index,
      role: g.role,
      dark: g.dark,
      instances,
      count: instances.length,
    };
  });
  return records;
}

async function measure(page, groups, state, records, frame, width, capture) {
  const f = frame();
  f.style.cssText =
    "position:fixed;left:-20000px;top:0;border:none;pointer-events:none;width:" +
    width +
    "px;height:" +
    previewHeight +
    "px";
  f.tabIndex = -1;
  f.setAttribute("aria-hidden", "true");
  try {
    await new Promise((resolve) => {
      f.onload = resolve;
      f.srcdoc = page.html;
      document.body.append(f);
    });
    const d = f.contentDocument,
      elements = d.body.querySelectorAll("*");
    const local = groups.map((g, i) => ({
      ...g,
      nodes: records[i].instances.map((o) => elements[o.index]),
    }));
    const before = {},
      target = {},
      fallback = {};
    const read = (out, painted) => {
      for (const group of records)
        for (const { id, index } of group.instances) {
          const el = elements[index];
          const host = el.parentElement?.shadowRoot;
          const visible =
            host?.querySelector("button,a,input") ||
            host?.lastElementChild ||
            el;
          out[id] = measureElement(visible);
          if (painted && (degraded.has(el) || unchanged.has(el)))
            fallback[id] = {
              reason: degraded.get(el) || "incompatible",
              action: unchanged.has(el) ? "unchanged" : "visual",
            };
        }
    };
    read(before, false);
    mount(local, state.values, state.stage, state);
    read(target, true);
    const overflow = Math.max(0, d.documentElement.scrollWidth - width);
    const css = designTokens({ doc: () => d, state: () => state })[0];
    if (capture) await capture(d, width);
    return { before, target, fallback, overflow, css };
  } finally {
    f.remove();
  }
}

export async function decision({ page, groups, state, frame }, capture) {
  await ready;
  const records = collect(page, groups, state);
  const sourceDigest = await digest(page.raw);
  const projectDigest = page.folder
    ? await digest(JSON.stringify([...page.folder.files]))
    : sourceDigest;
  const views = {},
    checks = [];
  let css;
  for (const width of widths) {
    const result = await measure(
      page,
      groups,
      state,
      records,
      frame,
      width,
      capture,
    );
    css = result.css;
    views[width] = { before: result.before, target: result.target };
    checks.push({
      width,
      overflow: result.overflow,
      fallback: result.fallback,
    });
  }
  const values = state.values.map((v) => {
    if (!v) return null;
    const shape = v.mode === "visual" ? v.prior : v;
    const material = shape?.source;
    return {
      mode: v.mode || "local",
      variant: v.id,
      baseVariant: shape?.id,
      materialId: material != null ? sourceId(material) : undefined,
      material:
        material != null
          ? provider(material) + "/" + sourceName(material)
          : undefined,
    };
  });
  const design = createDesignIR({
    page: { name: page.name, sourceDigest },
    groups: records,
    intent: state.intent,
    state: { ...state, values },
    checks,
    tokens: Object.fromEntries(
      [...css.matchAll(/--rui-([\w-]+): (.*);/g)].map((m) => [m[1], m[2]]),
    ),
  });
  if (!validateDesignIR(design)) throw Error("Invalid design");
  if (state.tintOnly) design.design.theme.tintOnly = true;
  design.page.projectDigest = projectDigest;
  design.groups.forEach((g, i) => (g.instances = records[i].instances));
  design.height = previewHeight;
  design.views = views;
  delete design.history;
  design.selectionId = await digest(selectionPayload(design));
  const { changes, constraints } = instructions(design);
  return { design, css, changes, constraints };
}
