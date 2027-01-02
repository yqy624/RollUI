// Offline + Optional-LLM AI Marketing Buzzword Detector & Copy De-Slop Engine.
// Zero top-level DOM globals so Node CLI (`rollui-cli lint`) can require() safely.

const EN_BUZZWORDS = [
  [/\btransform(?:ing)?\s+your\s+workflow\b/i, "Transform your workflow"],
  [/\brevolutionary\b/i, "Revolutionary"],
  [/\bsupercharge(?:d|s)?\b/i, "Supercharge"],
  [/\bdive\s+into\b/i, "Dive into"],
  [/\bseamless\s+synergy\b/i, "Seamless synergy"],
  [/\bgame-?changer\b/i, "Game-changer"],
  [/\bunleash(?:ing)?\s+the\s+power\b/i, "Unleash the power"],
  [/\bnext-?gen(?:eration)?\s+magic\b/i, "Next-gen magic"],
  [/\bunlock(?:ing)?\s+limitless\b/i, "Unlock limitless"],
  [/\bparadigm\s+shift\b/i, "Paradigm shift"],
  [/\b10x\s+your\b/i, "10x your"],
  [/\beffortlessly\s+(?:scale|transform|automate|unleash|orchestrate|supercharge)\b/i, "Effortlessly ..."],
  [/\belevate\s+your\s+(?:workflow|productivity|experience)\b/i, "Elevate your workflow"],
];

const ZH_BUZZWORDS = [
  [/引爆十倍/, "引爆十倍"],
  [/赋能全景/, "赋能全景"],
  [/全链路赋能/, "全链路赋能"],
  [/颠覆[式性]/, "颠覆式"],
  [/(?:免费|立即)?开启(?:智能)?魔法/, "开启智能魔法"],
  [/一站式重塑/, "一站式重塑"],
  [/无缝协同生态/, "无缝协同生态"],
  [/重塑你的超级/, "重塑你的超级"],
  [/开启智能新纪元/, "开启智能新纪元"],
  [/指数级跃迁/, "指数级跃迁"],
  [/释放无限潜能/, "释放无限潜能"],
];

const MULTI_EM_DASH_RE = /[^—\n]{3,80}\s*—\s*[^—\n]{3,80}\s*—\s*[^—\n]{3,80}/;

export function detectBuzzwords(text = "") {
  if (!text || text.length < 4) return [];
  const hits = [];
  for (const [re, label] of EN_BUZZWORDS) {
    if (re.test(text)) hits.push(label);
  }
  for (const [re, label] of ZH_BUZZWORDS) {
    if (re.test(text)) hits.push(label);
  }
  if (MULTI_EM_DASH_RE.test(text)) hits.push("Multi-em-dash slogan (— … —)");
  return [...new Set(hits)];
}

export function cleanCopyOffline(raw = "") {
  if (!raw || typeof raw !== "string") return raw;
  let s = raw;
  const replacements = [
    [/(?:免费|立即)开启(?:智能)?魔法/g, "立即开始使用"],
    [/开启(?:智能)?魔法/g, "启用自动化"],
    [/用全自动智能体引爆十倍团队生产力/g, "自动化处理团队日常工单与数据流水线"],
    [/引爆十倍/g, "提升"],
    [/重塑你的超级生产力工作流/g, "统一管理团队自动化工作流"],
    [/重塑你的超级/g, "优化"],
    [/下一代颠覆[式性]智能引擎/g, "自动化数据处理引擎"],
    [/下一代全自动增长引擎/g, "多渠道线索转化工作台"],
    [/赋能全景/g, "覆盖全流程"],
    [/全链路赋能/g, "端到端支持"],
    [/颠覆[式性]的?/g, ""],
    [/一站式重塑/g, "统一管理"],
    [/无缝协同生态/g, "多角色协同"],
    [/开启智能新纪元/g, "升级业务流水线"],
    [/指数级跃迁/g, "持续增长"],
    [/释放无限潜能/g, "提升处理吞吐"],
    [/全新\s*AI\s*驱动\s*(\d+(?:\.\d+)?)\s*现已发布/gi, "v$1 现已发布"],
    [/\btransform(?:ing)?\s+your\s+workflow\b/gi, "Streamline workflows"],
    [/\bunleash(?:ing)?\s+the\s+power\s+of\b/gi, "Build with"],
    [/\bunleash(?:ing)?\s+the\s+power\b/gi, "Deploy faster"],
    [/\bsupercharge\s+your\b/gi, "Accelerate your"],
    [/\bsupercharge(?:d|s)?\b/gi, "Accelerate"],
    [/\bnext-?gen(?:eration)?\s+magic\b/gi, "automated pipelines"],
    [/\bseamless\s+synergy\b/gi, "unified integration"],
    [/\bdive\s+into\b/gi, "Explore"],
    [/\bgame-?changer\b/gi, "core tool"],
    [/\bunlock(?:ing)?\s+limitless\b/gi, "Scale"],
    [/\bparadigm\s+shift\b/gi, "upgrade"],
    [/\b10x\s+your\b/gi, "Improve your"],
    [/\b(?:revolutionary|effortlessly)\b\s*/gi, ""],
  ];
  for (const [re, rep] of replacements) s = s.replace(re, rep);
  // Strip exclamation mark bombardment & em-dash hype chains
  s = s
    .replace(/\s*—+\s*/g, " · ")
    .replace(/[!！]{1,}/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  if (/^[a-z]/.test(s) && /^[A-Z]/.test(raw.trim())) {
    s = s[0].toUpperCase() + s.slice(1);
  }
  return s || raw.trim();
}

const docCopyState = new WeakMap();

const COPY_SELECTOR =
  "h1,h2,h3,h4,[role=heading],button,[role=button],.btn,.button,.cta,.pill,.badge,.tag,.hero p,section > p,article p";

function primaryTextNode(el) {
  let best = null;
  for (const n of el.childNodes) {
    if (n.nodeType === 3 && n.data.trim()) {
      if (!best || n.data.trim().length > best.data.trim().length) best = n;
    }
  }
  if (best) return best;
  const labelSpan = el.querySelector?.('[data-rui-part="label"]');
  if (labelSpan) {
    for (const n of labelSpan.childNodes) {
      if (n.nodeType === 3 && n.data.trim()) return n;
    }
  }
  return null;
}

export function extractCopyTargets(doc) {
  if (!doc?.body) return [];
  const seen = new Set();
  const items = [];
  for (const el of doc.body.querySelectorAll(COPY_SELECTOR)) {
    if (
      seen.has(el) ||
      el.matches("script,style,svg,svg *") ||
      (el.offsetWidth === 0 && el.offsetHeight === 0)
    )
      continue;
    const node = primaryTextNode(el);
    if (!node) continue;
    const text = node.data.trim();
    if (text.length < 2 || text.length > 220) continue;
    seen.add(el);
    items.push({
      i: items.length,
      role: el.localName,
      text,
      buzzwords: detectBuzzwords(text),
      el,
      node,
    });
    if (items.length >= 28) break;
  }
  return items;
}

function ensureStore(doc) {
  if (!docCopyState.has(doc)) {
    docCopyState.set(doc, {
      mode: "original",
      entries: [],
    });
  }
  return docCopyState.get(doc);
}

export function getCopyWashState(doc) {
  const s = doc ? docCopyState.get(doc) : null;
  return {
    hasWashed: !!(s && s.entries.length),
    mode: s?.mode || "original",
    changedCount: s ? s.entries.length : 0,
  };
}

export function applyOfflineCopyWash(doc) {
  if (!doc?.body) return 0;
  const store = ensureStore(doc);
  if (store.mode === "washed" && store.entries.length) {
    // Restore original before re-computing fresh offline wash
    for (const item of store.entries) {
      if (item.node?.isConnected) item.node.data = item.originalRaw;
    }
  }
  const targets = extractCopyTargets(doc);
  const entries = [];
  for (const t of targets) {
    const originalRaw = t.node.data;
    const lead = originalRaw.match(/^\s*/)?.[0] || "";
    const tail = originalRaw.match(/\s*$/)?.[0] || "";
    const cleaned = cleanCopyOffline(t.text);
    if (cleaned && cleaned !== t.text) {
      const washedRaw = lead + cleaned + tail;
      t.node.data = washedRaw;
      syncShadowLabel(t.el, originalRaw, washedRaw);
      entries.push({ node: t.node, el: t.el, originalRaw, washedRaw });
    }
  }
  store.entries = entries;
  store.mode = entries.length ? "washed" : "original";
  return entries.length;
}

export function applyModelCopyRewrites(doc, modelItems = []) {
  if (!doc?.body || !Array.isArray(modelItems)) return 0;
  const store = ensureStore(doc);
  if (store.mode === "washed" && store.entries.length) {
    for (const item of store.entries) {
      if (item.node?.isConnected) {
        item.node.data = item.originalRaw;
        syncShadowLabel(item.el, item.washedRaw, item.originalRaw);
      }
    }
  }
  const targets = extractCopyTargets(doc);
  const byIdx = new Map();
  for (const it of modelItems) {
    if (
      it &&
      Number.isInteger(it.i) &&
      typeof it.text === "string" &&
      it.text.trim() &&
      it.text.length <= 260
    ) {
      byIdx.set(it.i, it.text.trim());
    }
  }
  const entries = [];
  for (const t of targets) {
    const nextText = byIdx.get(t.i);
    if (!nextText || nextText === t.text) continue;
    const originalRaw = t.node.data;
    const lead = originalRaw.match(/^\s*/)?.[0] || "";
    const tail = originalRaw.match(/\s*$/)?.[0] || "";
    const washedRaw = lead + nextText + tail;
    t.node.data = washedRaw;
    syncShadowLabel(t.el, originalRaw, washedRaw);
    entries.push({ node: t.node, el: t.el, originalRaw, washedRaw });
  }
  store.entries = entries;
  store.mode = entries.length ? "washed" : "original";
  return entries.length;
}

function syncShadowLabel(el, fromStr, toStr) {
  if (!el?.shadowRoot) return;
  const f = fromStr.trim();
  const t = toStr.trim();
  if (!f || !t) return;
  const w = el.ownerDocument.createTreeWalker(el.shadowRoot, 4);
  while (w.nextNode()) {
    const n = w.currentNode;
    if (n.parentElement?.matches?.("style,script")) continue;
    if (n.data && n.data.trim() === f) {
      n.data = n.data.replace(f, t);
    }
  }
}

export function syncCopyWash(doc) {
  const store = doc ? docCopyState.get(doc) : null;
  if (!store || !store.entries.length) return;
  for (const item of store.entries) {
    if (!item.node?.isConnected) continue;
    const targetText =
      store.mode === "washed" ? item.washedRaw : item.originalRaw;
    const otherText =
      store.mode === "washed" ? item.originalRaw : item.washedRaw;
    item.node.data = targetText;
    syncShadowLabel(item.el, otherText, targetText);
  }
}

export function toggleCopyMode(doc) {
  const store = doc ? docCopyState.get(doc) : null;
  if (!store || !store.entries.length) return "original";
  store.mode = store.mode === "washed" ? "original" : "washed";
  syncCopyWash(doc);
  return store.mode;
}
