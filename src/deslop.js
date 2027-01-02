import { brandPalette } from "./theme.js";
import { createPlan, layoutRole } from "./templates.js";

// Four deterministic, production-grade human design archetypes crafted to
// replace generic AI-template slop across marketing, SaaS, and B2B admin UIs.
export const ARCHETYPES = [
  {
    id: "precision",
    zh: "精密工业风",
    en: "Precision SaaS",
    noteZh: "洗净霓虹渐变 · 1px 锐利边线与等宽数据",
    noteEn: "No neon glow · 1px hairline & tabular data",
    vibe: "dark",
    radius: 6,
    density: "compact",
    variance: "split",
    layoutVariant: 0,
    palettes: [
      ["#f4f4f5", "#09090b", "#60a5fa", "#141417", "#27272a"],
      ["#eef2f6", "#0b0f17", "#38bdf8", "#131a26", "#263143"],
      ["#18181b", "#f8fafc", "#2563eb", "#ffffff", "#e2e8f0"],
      ["#f3f4f6", "#111315", "#34d399", "#1a1d21", "#2e333b"],
    ],
  },
  {
    id: "editorial",
    zh: "纸感人文风",
    en: "Editorial Craft",
    noteZh: "暖纸衬线叙事 · 打破死板居中对称",
    noteEn: "Warm paper & serif · Left-aligned asymmetric flow",
    vibe: "editorial",
    radius: 4,
    density: "airy",
    variance: "editorial",
    layoutVariant: 1,
    palettes: [
      ["#1c1917", "#faf6ee", "#9a3412", "#fffdf9", "#e2d9c8"],
      ["#1f2922", "#f4f1e6", "#166534", "#fcfbf5", "#d4d0be"],
      ["#271f1d", "#f7efe6", "#881337", "#fffaf5", "#dfd0c3"],
      ["#1e232a", "#f5f3ee", "#1d4ed8", "#ffffff", "#dad6cc"],
    ],
  },
  {
    id: "swiss",
    zh: "瑞士网格风",
    en: "Swiss Grid",
    noteZh: "0px 直角瑞士线框 · 1px 分割线取代卡片汤",
    noteEn: "0px Swiss grid · 1px hairlines replace card soup",
    vibe: "minimal",
    radius: 0,
    density: "balanced",
    variance: "split",
    layoutVariant: 2,
    palettes: [
      ["#111111", "#ffffff", "#0044dd", "#f7f7f7", "#d4d4d4"],
      ["#101112", "#f6f6f6", "#c81e1e", "#ffffff", "#cccccc"],
      ["#171717", "#fafafa", "#0f766e", "#ffffff", "#d4d4d8"],
      ["#09090b", "#f4f4f5", "#18181b", "#ffffff", "#d4d4d8"],
    ],
  },
  {
    id: "calm",
    zh: "温润生产力风",
    en: "Calm Workspace",
    noteZh: "低饱和护眼工作区 · 收紧留白呈现更多业务行",
    noteEn: "Low-glare workspace · Tightens chrome for more rows",
    vibe: "glass",
    radius: 8,
    density: "compact",
    variance: "split",
    layoutVariant: 0,
    palettes: [
      ["#1f2328", "#f7f7f5", "#1f6feb", "#ffffff", "#e1e0db"],
      ["#1e2923", "#f3f6f4", "#15803d", "#ffffff", "#d5dfd9"],
      ["#24262b", "#f5f6f8", "#3b5bdb", "#ffffff", "#dcdfe6"],
      ["#292524", "#f6f5f2", "#0f766e", "#ffffff", "#e2dfd9"],
    ],
  },
];

export const ARCHETYPE_BY_ID = Object.fromEntries(
  ARCHETYPES.map((a) => [a.id, a]),
);

export const SLOP_SHOWCASE_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>AI SuperFlow</title><style>
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;background:linear-gradient(135deg,#2e1065 0%,#6d28d9 48%,#db2777 100%);color:#f8fafc}
nav{display:flex;justify-content:space-between;align-items:center;padding:17px 29px;background:rgba(255,255,255,0.09);backdrop-filter:blur(16px);border-bottom:1px solid rgba(244,114,182,0.35)}
nav strong{font-size:21px}
.nav-links{display:flex;gap:19px;font-size:14px}
.cta{padding:13px 23px;border-radius:25px;border:0;background:linear-gradient(90deg,#6366f1,#a855f7,#ec4899);color:#fff;font-weight:700;box-shadow:0 0 26px rgba(192,132,252,0.72)}
.hero{text-align:center;max-width:980px;margin:0 auto;padding:49px 23px 27px}
.pill{display:inline-block;padding:7px 15px;border-radius:21px;background:rgba(99,102,241,0.38);border:1px solid #c084fc;color:#fdf4ff;font-size:13px}
.hero h1{font-size:44px;line-height:1.34;letter-spacing:0px;margin:15px 0;background:linear-gradient(90deg,#a5b4fc,#e879f9,#f472b6);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero p{max-width:640px;margin:0 auto 21px;color:#e2e8f0;line-height:1.65}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:21px;max-width:1120px;margin:0 auto;padding:17px 23px}
.card{background:rgba(255,255,255,0.11);backdrop-filter:blur(20px);border:1px solid rgba(216,180,254,0.42);border-radius:24px;padding:23px;box-shadow:0 18px 42px rgba(46,16,101,0.5)}
.icon-box{display:inline-block;padding:7px 11px;border-radius:15px;background:rgba(236,72,153,0.28);margin-bottom:9px}
.inner{background:rgba(15,23,42,0.55);border:1px solid #ec4899;border-radius:17px;padding:13px;margin-top:13px;box-shadow:0 8px 20px rgba(0,0,0,0.35)}
.c1{color:#22d3ee}.c2{color:#fbbf24}.c3{color:#34d399}.c4{color:#fb7185}
.panel{max-width:1074px;margin:19px auto 42px;background:rgba(255,255,255,0.1);backdrop-filter:blur(16px);border-radius:24px;padding:21px;border:1px solid rgba(165,180,252,0.35)}
table{width:100%;border-collapse:collapse}
th,td{padding:13px 15px;text-align:left;border-bottom:1px solid rgba(255,255,255,0.14)}
@media(max-width:760px){.cards{grid-template-columns:1fr}.nav-links{display:none}.hero h1{font-size:30px}}
</style></head><body>
<nav><strong>🚀 SuperFlow AI ✨</strong><span class="nav-links"><span>🔥 核心能力</span><span>💡 客户案例</span><span>💎 价格方案</span></span><button class="cta">⚡ 免费开启魔法</button></nav>
<section class="hero">
  <span class="pill">🌟 全新 AI 驱动 3.0 现已发布</span>
  <h1>✨ 用全自动智能体引爆十倍团队生产力 🚀</h1>
  <p>统一接入工单、知识库与业务报表，在本地流水线中自动完成数据清洗与异常告警。</p>
  <button class="cta">💎 立即创建智能工作区</button>
</section>
<section class="cards">
  <article class="card"><div class="icon-box">🚀</div><h3>⚡ 毫秒级语义检索</h3><p class="c1">跨库检索企业归档文档与会议纪要。</p><div class="inner"><strong class="c2">💡 智能子卡片 · 向量加速</strong><p>延迟低于 18ms</p></div></article>
  <article class="card"><div class="icon-box">🎯</div><h3>🔥 自动工单分流</h3><p class="c3">按优先级与负责人自动派发工单。</p><div class="inner"><strong class="c4">🌟 智能子卡片 · 准确率</strong><p>SLA 达标率 99.4%</p></div></article>
  <article class="card"><div class="icon-box">💎</div><h3>🤖 实时经营洞察</h3><p>追踪每日营收、留存与席位消耗。</p><div class="inner"><strong>✨ 智能子卡片 · 异常预警</strong><p>支持多渠道推送</p></div></article>
</section>
<section class="panel">
  <h3>📈 本周席位与流水监控</h3>
  <table>
    <thead><tr><th>工作区</th><th>活跃成员</th><th>自动化次数</th><th>本月账单</th></tr></thead>
    <tbody>
      <tr><td>华东研发中心</td><td>142</td><td>48,920</td><td>¥ 28,400</td></tr>
      <tr><td>跨境供应链组</td><td>86</td><td>31,450</td><td>¥ 19,200</td></tr>
      <tr><td>企业财务共享台</td><td>64</td><td>22,180</td><td>¥ 14,850</td></tr>
    </tbody>
  </table>
</section>
</body></html>`;

export function archetypeMeta(id) {
  return ARCHETYPE_BY_ID[id] || null;
}

export function buildArchetypeCandidate(
  base,
  groups,
  pool,
  count,
  keep,
  spec,
  variantIndex = 0,
) {
  const lockedColors = !!(base.paletteLocked || keep.colors);
  const variance = keep.layout ? "style" : base.variance || spec.variance;
  const mode =
    variance === "style" || keep.layout
      ? "visual"
      : base.mode === "component"
        ? "component"
        : "mix";
  const rawPal = spec.palettes[variantIndex % spec.palettes.length];
  const pal = lockedColors
    ? base.stage || rawPal
    : base.brand
      ? brandPalette(base.brand, spec.vibe)
      : rawPal;
  // Leave explicit user knob overrides (base.radius / base.density / base.font)
  // untouched when unset, so paintTheme applies archetype defaults while
  // strictly honoring locked subtrees.
  const next = {
    ...base,
    deslop: true,
    washCopy: !!base.washCopy,
    stripEmoji: base.stripEmoji !== false,
    unboxCards: base.unboxCards !== false,
    allowFx: !!base.allowFx,
    archetype: spec.id,
    vibe: lockedColors && base.vibe && base.vibe !== "all" ? base.vibe : spec.vibe,
    stage: pal,
    variance,
    values: base.values.slice(),
    plan: null,
  };
  const effectivePool =
    keep.similar && mode === "mix"
      ? (() => {
          const details = pool.filter((i) => !layoutRole(groups[i].role));
          return details.length ? details : pool;
        })()
      : pool;
  if (!effectivePool.length || !count) return next;
  const plan = createPlan(groups, effectivePool, {
    ...next,
    mode,
    paletteLocked: true,
    deslopVariant: (spec.layoutVariant + variantIndex) % 3,
  });
  const limit = keep.similar
    ? Math.min(count, Math.max(2, Math.ceil(count * 0.6)))
    : count;
  const items = plan.slice(0, limit);
  next.plan = { base: base.values, stage: base.stage, items };
  for (const [i, style] of items) next.values[i] = style;
  return next;
}

export function generateDeslopRound(
  base,
  groups,
  pool,
  count,
  keep,
  previous,
  seq = 0,
) {
  const goalSpec = archetypeMeta(base.intent?.archetype);
  const heldSpecs = (previous || [])
    .filter((c) => c?.held && c.next?.archetype)
    .map((c) => archetypeMeta(c.next.archetype))
    .filter(Boolean);
  const pinnedSpecs = heldSpecs.length
    ? heldSpecs
    : goalSpec
      ? [goalSpec]
      : [];
  const cards = [];
  let unpinnedIdx = 0;
  for (let i = 0; i < 4; i++) {
    if (previous?.[i]?.held) {
      cards.push({
        ...previous[i],
        next: { ...previous[i].next },
      });
      continue;
    }
    const spec = pinnedSpecs.length
      ? pinnedSpecs[unpinnedIdx % pinnedSpecs.length]
      : ARCHETYPES[i];
    const variantIndex = heldSpecs.length
      ? seq + unpinnedIdx + 1
      : goalSpec
        ? seq + unpinnedIdx
        : seq;
    unpinnedIdx++;
    const next = buildArchetypeCandidate(
      base,
      groups,
      pool,
      count,
      keep,
      spec,
      variantIndex,
    );
    cards.push({
      next,
      archetype: spec.id,
      note: heldSpecs.length ? spec.zh + " · 派生变体" : spec.noteZh,
      noteEn: heldSpecs.length ? spec.en + " · Variant" : spec.noteEn,
    });
  }
  return {
    base: { ...base, deslop: true },
    keep: { ...keep, deslop: true },
    cards,
    count,
    deslop: true,
    seq,
  };
}
