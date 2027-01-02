// Pure-JS Anti-AI-Slop Engineering Guardrail generator shared by the offline
// browser export modal and `npx rollui-cli guard [folder] --from <design.json>`.
// Zero DOM or third-party imports at module top-level so Node CJS can require() it.

const ARCHETYPE_NAMES = {
  precision: ["精密工业风", "Precision SaaS (Linear / Raycast style)"],
  editorial: ["纸感人文风", "Editorial Craft (Stripe Press / Read.cv style)"],
  swiss: ["瑞士网格风", "Swiss Grid (Vercel / Hairline wireframe style)"],
  calm: ["温润生产力风", "Calm Workspace (Notion / High-readability B2B style)"],
};

function channels(hex) {
  const h = hex.replace("#", "").trim();
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function luminance(hex) {
  return channels(hex).reduce((sum, n, i) => {
    const c = n / 255;
    return (
      sum +
      [0.2126, 0.7152, 0.0722][i] *
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    );
  }, 0.05);
}

export function contrastRatio(a, b) {
  if (!/^#[0-9a-f]{3,6}$/i.test(a) || !/^#[0-9a-f]{3,6}$/i.test(b)) return 0;
  const l1 = luminance(a),
    l2 = luminance(b);
  return Math.max(l1, l2) / Math.min(l1, l2);
}

function normHex(c, fallback) {
  if (typeof c !== "string") return fallback;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return fallback;
  const h = m[1].toLowerCase();
  return (
    "#" +
    (h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h)
  );
}

export function normalizeGuardrailSpec(raw = {}) {
  const pal = raw.palette || [];
  const ink = normHex(raw.ink || pal[0], "#18181b");
  const paper = normHex(raw.paper || pal[1], "#fafafa");
  const accent = normHex(raw.accent || pal[2], "#2563eb");
  const surface = normHex(raw.surface || raw.white || pal[3], "#ffffff");
  const edge = normHex(raw.edge || pal[4], "#e4e4e7");
  const radiusNum = Number.isFinite(Number(raw.radiusPx))
    ? Math.max(0, Math.min(24, Math.round(Number(raw.radiusPx))))
    : parseInt(raw.radius, 10) || 6;
  const density = ["compact", "balanced", "airy"].includes(raw.density)
    ? raw.density
    : "balanced";
  const spacePx =
    parseInt(raw.space, 10) || { compact: 8, balanced: 16, airy: 24 }[density];
  const archetype = ARCHETYPE_NAMES[raw.archetype] ? raw.archetype : null;
  const vibe = raw.vibe || "minimal";
  const styleName = archetype
    ? ARCHETYPE_NAMES[archetype][raw.en ? 1 : 0]
    : raw.styleName || vibe;
  return {
    en: !!raw.en,
    selectionId: raw.selectionId || null,
    archetype,
    vibe,
    styleName,
    ink,
    paper,
    accent,
    surface,
    edge,
    colors: [ink, paper, accent, surface, edge],
    radiusPx: radiusNum,
    maxRadiusPx: Math.max(radiusNum, 12),
    density,
    spacePx,
    shadow: raw.shadow && raw.shadow !== "none" ? raw.shadow : "none",
    fontBody:
      raw.fontBody || 'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
    fontHeading:
      raw.fontHeading ||
      raw.fontBody ||
      'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
    scale: Array.isArray(raw.scale) ? raw.scale : [],
    grids: Array.isArray(raw.grids) ? raw.grids : [],
    locked: Array.isArray(raw.locked) ? raw.locked : [],
    removedSlop: Array.isArray(raw.removedSlop) ? raw.removedSlop : [],
    measuredWidth: raw.measuredWidth || 1440,
  };
}

export function extractGuardrailSpecFromDesignJSON(design, en = false) {
  const th = design?.design?.theme || {};
  const tok = th.tokens || {};
  const pal = Array.isArray(th.palette) ? th.palette : [];
  const lockedSet = new Set(design?.design?.locks || []);
  const locked = (design?.groups || [])
    .filter((_, i) => lockedSet.has(i))
    .map((g, i) => `${g.role} (${g.id || "#" + (i + 1)})`);
  return normalizeGuardrailSpec({
    en,
    selectionId: design?.selectionId || null,
    archetype: th.archetype || null,
    vibe: th.vibe || "minimal",
    ink: tok.ink || pal[0],
    paper: tok.paper || pal[1],
    accent: tok.accent || pal[2],
    surface: tok.white || pal[3],
    edge: tok.edge || pal[4],
    radiusPx:
      th.radius != null
        ? th.radius
        : tok.radius
          ? parseInt(tok.radius, 10)
          : 6,
    density:
      th.density ||
      (["compact", "balanced", "airy"].includes(tok.density)
        ? tok.density
        : "balanced"),
    space: tok.space,
    shadow: tok.shadow || "none",
    fontBody: tok.font,
    fontHeading: tok["font-heading"] || tok.font,
    locked,
  });
}

export function parseDesignContract(text, filename = "") {
  if (!text || typeof text !== "string") return null;
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || filename.endsWith(".json")) {
    const obj = JSON.parse(trimmed);
    if (obj.colors && typeof obj.colors === "object" && !Array.isArray(obj.colors)) {
      const vals = Object.values(obj.colors).filter((v) => typeof v === "string");
      return {
        colors: vals.map((c) => normHex(c, "")).filter(Boolean),
        maxRadius: parseInt(obj.borderRadius?.DEFAULT, 10) || 12,
      };
    }
    const spec = extractGuardrailSpecFromDesignJSON(obj);
    return {
      colors: spec.colors,
      maxRadius: spec.maxRadiusPx,
      density: spec.density,
      archetype: spec.archetype,
    };
  }
  const colors = [];
  for (const m of text.matchAll(/--rui-(?:ink|paper|accent|white|surface|edge)\s*:\s*(#[0-9a-f]{3,6})/gi)) {
    const h = normHex(m[1], "");
    if (h && !colors.includes(h)) colors.push(h);
  }
  const yamlColors = /colors\s*:\s*\[([^\]]+)\]/i.exec(text);
  if (yamlColors) {
    for (const m of yamlColors[1].matchAll(/#[0-9a-f]{3,6}/gi)) {
      const h = normHex(m[0], "");
      if (h && !colors.includes(h)) colors.push(h);
    }
  }
  const maxRadMatch =
    /max_radius_px\s*:\s*(\d+)/i.exec(text) ||
    /--rui-radius\s*:\s*(\d+)px/i.exec(text);
  return {
    colors,
    maxRadius: maxRadMatch ? Number(maxRadMatch[1]) : null,
  };
}

export function buildTokensCSS(rawSpec) {
  const s = normalizeGuardrailSpec(rawSpec);
  return [
    "/* Generated offline by RollUI Anti-AI-Slop Guardrails (0 Tokens) */",
    ":root {",
    `  --rui-ink: ${s.ink};`,
    `  --rui-paper: ${s.paper};`,
    `  --rui-accent: ${s.accent};`,
    `  --rui-white: ${s.surface};`,
    `  --rui-surface: ${s.surface};`,
    `  --rui-edge: ${s.edge};`,
    `  --rui-density: ${s.density};`,
    `  --rui-space: ${s.spacePx}px;`,
    `  --rui-radius: ${s.radiusPx}px;`,
    `  --rui-shadow: ${s.shadow};`,
    `  --rui-font: ${s.fontBody};`,
    `  --rui-font-heading: ${s.fontHeading};`,
    "}",
    "",
    ".rui-tabular, table, td, th {",
    "  font-variant-numeric: tabular-nums;",
    "}",
    "",
  ].join("\n");
}

export function buildTailwindTokensJSON(rawSpec) {
  const s = normalizeGuardrailSpec(rawSpec);
  return (
    JSON.stringify(
      {
        $schema: "https://rollui.dev/schemas/tokens-v1.json",
        archetype: s.archetype || s.vibe,
        colors: {
          ink: s.ink,
          paper: s.paper,
          accent: s.accent,
          surface: s.surface,
          edge: s.edge,
        },
        borderRadius: {
          none: "0px",
          sm: Math.max(0, Math.min(4, s.radiusPx)) + "px",
          DEFAULT: s.radiusPx + "px",
          md: Math.min(s.maxRadiusPx, s.radiusPx + 2) + "px",
        },
        spacing: {
          unit: "4px",
          rhythm: s.spacePx + "px",
          density: s.density,
        },
        fontFamily: {
          sans: s.fontBody,
          heading: s.fontHeading,
        },
      },
      null,
      2,
    ) + "\n"
  );
}

export function buildDesignMarkdown(rawSpec, version = "2.4.1") {
  const s = normalizeGuardrailSpec(rawSpec);
  const en = s.en;
  const uses = en
    ? ["Text (ink)", "Background (paper)", "Accent", "Surface (white)", "Border (edge)"]
    : ["正文 (ink)", "背景 (paper)", "强调 (accent)", "表面 (white)", "边线 (edge)"];
  const contrastLines = s.colors.map((c, i) => {
    const bg = i === 0 ? s.paper : s.ink;
    const ratio = contrastRatio(bg, c);
    return `- ${uses[i]} · ${c} / ${bg} · ${ratio ? ratio.toFixed(2) + ":1 " + (ratio >= 4.5 ? "PASS" : "FAIL") : "N/A"}`;
  });
  return [
    "---",
    "rollui_contract: v1",
    `archetype: ${s.archetype || s.vibe}`,
    `colors: [${s.colors.map((c) => `"${c}"`).join(", ")}]`,
    `radius_px: ${s.radiusPx}`,
    `max_radius_px: ${s.maxRadiusPx}`,
    `density: ${s.density}`,
    "spacing_grid_px: 4",
    "---",
    "",
    `# RollUI ${version} · ${s.styleName}`,
    "",
    en
      ? "## Palette · WCAG AA (normal text)"
      : "## 色板 · WCAG AA（普通正文）",
    "",
    "```css",
    buildTokensCSS(s).trim(),
    "```",
    "",
    ...contrastLines,
    "",
    en
      ? "## Typography · size / line height / weight"
      : "## 字体与字阶 · 字号 / 行高 / 粗细",
    "",
    ...(s.scale.length
      ? s.scale.map((x) => "- " + x)
      : [`- body: ${s.fontBody}`, `- heading: ${s.fontHeading}`]),
    "",
    en ? "## Radius and shadow" : "## 圆角与阴影",
    "",
    `${s.radiusPx}px (max ${s.maxRadiusPx}px) · ${s.shadow}`,
    "",
    (en
      ? "## Grid tracks · columns / rows at "
      : "## 栅格轨道 · 列 / 行，测量宽度 ") +
      s.measuredWidth +
      "px",
    "",
    ...(s.grids.length ? s.grids.map((x) => "- " + x) : [en ? "No grid" : "无网格"]),
    "",
    en ? "## Locked groups" : "## 已锁定区块",
    "",
    s.locked.length ? s.locked.map((x) => "- " + x).join("\n") : en ? "None" : "无",
    "",
    en ? "## Anti-AI-Slop Guardrails" : "## 反 AI 味硬性护栏",
    "",
    en
      ? `- Only use the 5 semantic tokens above; run \`npx rollui-cli lint . --design DESIGN.md\` before committing.`
      : `- 仅允许使用上述 5 色语义变量与 ${s.radiusPx}px 圆角体系；提交前执行 \`npx rollui-cli lint . --design DESIGN.md\` 零违规门禁校验。`,
    "",
  ].join("\n");
}

export function buildCursorRuleMDC(rawSpec) {
  const s = normalizeGuardrailSpec(rawSpec);
  return [
    "---",
    "description: RollUI Anti-AI-Slop Design System & Token Guardrails — enforce approved semantic tokens, layout rhythm, and explicit anti-slop prohibitions across all frontend files.",
    'globs: ["**/*.tsx", "**/*.jsx", "**/*.vue", "**/*.html", "**/*.css"]',
    "alwaysApply: false",
    "---",
    "",
    `# RollUI Anti-AI-Slop Design Contract (${s.styleName})`,
    "",
    "All new or modified UI pages and components MUST reuse the project's approved RollUI semantic tokens (`tokens.css` / `tailwind.tokens.json`) so page 2 never drifts back into generic AI-template aesthetics.",
    "",
    "## 1. Approved Semantic Tokens (Single Source of Truth)",
    "",
    `- **Ink (Primary Text)**: \`var(--rui-ink)\` (\`${s.ink}\`)`,
    `- **Paper (Page Background)**: \`var(--rui-paper)\` (\`${s.paper}\`)`,
    `- **Accent (Primary Action)**: \`var(--rui-accent)\` (\`${s.accent}\`)`,
    `- **Surface (Card / Input Face)**: \`var(--rui-white)\` (\`${s.surface}\`)`,
    `- **Edge (1px Hairline Border)**: \`var(--rui-edge)\` (\`${s.edge}\`)`,
    `- **Corner Radius**: \`var(--rui-radius)\` (\`${s.radiusPx}px\`, hard ceiling \`${s.maxRadiusPx}px\`)`,
    `- **Spacing Rhythm**: \`4px / 8px\` grid (\`--rui-space: ${s.spacePx}px\`, density: \`${s.density}\`)`,
    `- **Typography**: Body \`${s.fontBody}\` · Heading \`${s.fontHeading}\``,
    ...(s.locked.length
      ? [`- **Protected / Locked Regions**: ${s.locked.join(", ")} (do not restyle without explicit request)`]
      : []),
    "",
    "## 2. Explicit Anti-Slop Prohibitions (HARD BAN)",
    "",
    "1. **NO Neon Marketing Gradients**: Strictly forbid `from-indigo-*`, `via-purple-*`, `to-pink-*`, `from-violet-*`, `to-fuchsia-*`, high-saturation purple/pink `linear-gradient(...)`, neon colored glow `box-shadow`, and `bg-clip-text text-transparent` headlines.",
    "2. **NO Decorative Emojis in UI Chrome**: Never place `🚀 ✨ 💡 ⚡ 🔥 🎯 🌟 💎 🤖` or decorative emojis inside `h1-h6`, `button`, `nav`, badges/tags, labels, or table headers. Use clean typography or linear SVG icons (`1.5px-1.75px` stroke).",
    `3. **NO Rogue Hex Colors or Magic Off-Grid Spacing**: Never invent unapproved hardcoded \`#hex\` colors outside \`[${s.colors.join(", ")}]\` or arbitrary off-grid Tailwind values like \`p-[13px]\`, \`gap-[19px]\`, \`rounded-[23px]\`, or \`rounded-3xl\`.`,
    "4. **NO Centered 3-Card Soup or Nested Card-in-Card**: Avoid reflexive centered slogan + 3 equal `rounded-2xl shadow-xl` icon cards, and never nest bordered/shadowed inner cards inside outer cards (`depth >= 2`) or stack `backdrop-blur-*` glass layers. Separate inner sections with `1px solid var(--rui-edge)` hairlines or clean whitespace.",
    "5. **Mandatory Tabular Numbers for Data**: Every `<table>`, KPI metric, price, and numeric column MUST set `font-variant-numeric: tabular-nums`.",
    ...(s.removedSlop.length
      ? ["", "## 3. Anti-Patterns Eliminated in This Project", "", ...s.removedSlop.map((r) => `- Eliminated \`${r}\``)]
      : []),
    "",
    "## Local Zero-Token Verification Gate",
    "",
    "After creating or editing any frontend file, run:",
    "```bash",
    "npx rollui-cli lint . --design DESIGN.md",
    "```",
    "Fix every reported `file:line` violation before finishing the task.",
    "",
  ].join("\n");
}

export function buildClaudeMD(rawSpec) {
  const s = normalizeGuardrailSpec(rawSpec);
  return [
    "# Frontend Design System & Anti-AI-Slop Contract (RollUI)",
    "",
    `Active visual archetype: **${s.styleName}** (\`${s.archetype || s.vibe}\`).`,
    "",
    "## Required Design Tokens",
    `- Import and consume \`tokens.css\` (\`--rui-ink: ${s.ink}\`, \`--rui-paper: ${s.paper}\`, \`--rui-accent: ${s.accent}\`, \`--rui-white: ${s.surface}\`, \`--rui-edge: ${s.edge}\`, \`--rui-radius: ${s.radiusPx}px\`, \`--rui-space: ${s.spacePx}px\`).`,
    `- Body font: \`${s.fontBody}\`; Heading font: \`${s.fontHeading}\`.`,
    `- Enable \`font-variant-numeric: tabular-nums\` on all tables, counters, and financial/operational figures.`,
    ...(s.locked.length
      ? [`- Preserve locked regions untouched: ${s.locked.join(", ")}.`]
      : []),
    "",
    "## Hard Prohibitions (Anti-Slop)",
    "- Never introduce `indigo / purple / violet / fuchsia / pink` gradients, neon glow shadows, or `bg-clip-text text-transparent` titles.",
    "- Never insert decorative emojis (`🚀 ✨ 💡 ⚡ 🔥 🎯 🌟 💎`) in headings, buttons, nav links, badges, or table headers.",
    `- Never hardcode rogue \`#hex\` values outside \`DESIGN.md\` or off-grid magic values (\`p-[13px]\`, \`rounded-3xl\`, radius > \`${s.maxRadiusPx}px\`).`,
    "- Never build nested card-in-card shadow boxes or heavy `backdrop-blur` glass soup; use `1px solid var(--rui-edge)` hairline dividers.",
    "",
    "## Mandatory Verification",
    "Before completing any UI task, run:",
    "```bash",
    "npx rollui-cli lint . --design DESIGN.md --json",
    "```",
    "All violations must reach `0` (exit code `0`).",
    "",
  ].join("\n");
}

export function buildGuardrailFiles(rawSpec, version = "2.4.1") {
  const s = normalizeGuardrailSpec(rawSpec);
  return {
    ".cursor/rules/rollui-anti-slop.mdc": buildCursorRuleMDC(s),
    "CLAUDE.md": buildClaudeMD(s),
    "DESIGN.md": buildDesignMarkdown(s, version),
    "tokens.css": buildTokensCSS(s),
    "tailwind.tokens.json": buildTailwindTokensJSON(s),
  };
}
