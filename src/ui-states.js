import { windowFor } from "./handoff.js";
import { modelPanel } from "./model-panel.js";
import { extractDesignContract } from "./delivery.js";
import { english, t } from "./i18n.js";
import { contrast } from "./theme.js";

function isHexColor(v) {
  return typeof v === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());
}

function expandHex(hex) {
  const h = hex.trim().slice(1);
  return h.length === 3
    ? "#" + h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
    : "#" + h.toLowerCase();
}

function pickOnAccent(accent, paper) {
  if (!isHexColor(accent)) return paper || "#ffffff";
  const acc = expandHex(accent);
  const candidates = [paper, "#09090b", "#ffffff"]
    .filter(isHexColor)
    .map(expandHex);
  if (candidates.length && contrast(candidates[0], acc) >= 4.5) {
    return candidates[0];
  }
  let best = "#ffffff";
  let bestRatio = 0;
  for (const c of candidates) {
    const r = contrast(c, acc);
    if (r > bestRatio) {
      bestRatio = r;
      best = c;
    }
  }
  return best;
}

function mixHexColor(a, b, amount) {
  if (!isHexColor(a) || !isHexColor(b)) return a || "#71717a";
  const ha = expandHex(a).slice(1);
  const hb = expandHex(b).slice(1);
  const parts = [0, 2, 4].map((i) => {
    const ca = parseInt(ha.slice(i, i + 2), 16);
    const cb = parseInt(hb.slice(i, i + 2), 16);
    return Math.round(ca + (cb - ca) * amount)
      .toString(16)
      .padStart(2, "0");
  });
  return "#" + parts.join("");
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escJsStr(s) {
  return JSON.stringify(String(s ?? ""));
}

export function detectDataContext(doc) {
  const en = english();
  if (!doc?.body) {
    return {
      kind: "cards",
      noun: en ? "records" : "数据记录",
      headings: [],
      columns: en
        ? ["Name", "Status", "Updated", "Owner"]
        : ["名称", "状态", "更新时间", "负责人"],
      cardCount: 3,
    };
  }
  const cleanText = (el) =>
    (el?.textContent || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "")
      .replace(/\s+/g, " ")
      .trim();

  const headings = [...doc.querySelectorAll("h1, h2, h3")]
    .map(cleanText)
    .filter((s) => s.length >= 2 && s.length <= 60)
    .slice(0, 6);

  const table = doc.querySelector("table");
  const ths = table
    ? [...table.querySelectorAll("thead th, tr:first-child th, tr:first-child td")]
        .map(cleanText)
        .filter((s) => s.length >= 1 && s.length <= 32)
        .slice(0, 6)
    : [];

  const cards = [
    ...doc.querySelectorAll(
      "article, .card, [class*='card'], [data-rui-layout] > div, main section > div > div",
    ),
  ].filter((el) => el.children?.length >= 2 && cleanText(el).length >= 6);

  const form = doc.querySelector("form");
  const kind =
    table && ths.length >= 2
      ? "table"
      : cards.length >= 2
        ? "cards"
        : form
          ? "form"
          : "list";

  // Extract a concise domain noun from headings or nav active items
  let noun = "";
  const candidateSource = [
    ...headings,
    ...[...doc.querySelectorAll("nav a, [aria-current], caption")].map(cleanText),
  ].filter(Boolean);

  for (const h of candidateSource) {
    const zhMatch = h.match(
      /([\u4e00-\u9fa5]{2,6}(?:看板|账单|工单|订单|项目|节点|模型|工作区|流水|报表|任务|日志|客户|成员|文档|列表|实例|集群))/,
    );
    if (zhMatch) {
      noun = zhMatch[1];
      break;
    }
    const enMatch = h.match(
      /\b([A-Z][a-z]+(?:\s+[A-Z]?[a-z]+)?\s+(?:Projects|Invoices|Tickets|Orders|Nodes|Deployments|Logs|Metrics|Workspaces|Pipelines|Records|Tasks|Clusters|Events))\b/i,
    );
    if (enMatch) {
      noun = enMatch[1];
      break;
    }
  }
  if (!noun) {
    noun = headings[0]
      ? headings[0].slice(0, en ? 28 : 10)
      : en
        ? "Workspace records"
        : "业务记录";
  }

  const columns =
    ths.length >= 2
      ? ths
      : cards.length >= 2
        ? cards
            .slice(0, 3)
            .map((c) => cleanText(c.querySelector("h2,h3,h4,strong")) || "")
            .filter(Boolean)
        : [];

  return {
    kind,
    noun,
    headings,
    columns:
      columns.length >= 2
        ? columns
        : en
          ? ["Resource", "State", "Latency", "Updated"]
          : ["资源项", "运行状态", "耗时指标", "最近更新"],
    cardCount: Math.min(4, Math.max(2, cards.length || 3)),
  };
}

export function defaultStateCopy(ctx, en = english()) {
  const noun = ctx?.noun || (en ? "records" : "数据记录");
  if (en) {
    return {
      noun,
      emptyTitle: `No ${noun.toLowerCase()} found`,
      emptyBody: `There are no matching items in this view yet. Create a new entry or clear active filters.`,
      emptyCta: `Create ${noun.split(/\s+/).slice(-1)[0] || "entry"}`,
      loadingLabel: `Syncing ${noun.toLowerCase()}…`,
      errorCode: "ERR_UPSTREAM_503",
      errorTitle: `Unable to load ${noun.toLowerCase()}`,
      errorBody: ` Upstream gateway timed out after 8,000ms. Cached state is preserved and no changes were lost.`,
      retryCta: "Retry request",
    };
  }
  return {
    noun,
    emptyTitle: `暂无${noun}`,
    emptyBody: `当前筛选条件下还没有可展示的${noun}。你可以新建一条记录，或重置筛选条件。`,
    emptyCta: `新建${noun.slice(-2)}`,
    loadingLabel: `正在同步${noun}…`,
    errorCode: "ERR_UPSTREAM_503",
    errorTitle: `${noun}加载失败`,
    errorBody: `上游数据接口响应超时（8,000ms），本地筛选状态已保留，未产生脏写。`,
    retryCta: "重新加载",
  };
}

function buildSkeletonInnerHtml(ctx) {
  if (ctx.kind === "table") {
    const cols = ctx.columns.slice(0, 4);
    const headCells = cols
      .map(
        (c) =>
          `<th style="text-align:left;padding:10px 12px;border-bottom:1px solid var(--rui-edge);font-weight:600;font-size:12px;opacity:.72">${escHtml(c)}</th>`,
      )
      .join("");
    const rows = [0, 1, 2, 3]
      .map(
        (r) =>
          `<tr>${cols
            .map(
              (_, i) =>
                `<td style="padding:11px 12px;border-bottom:1px solid var(--rui-edge)"><span class="rui-skel" style="width:${[68, 46, 54, 76][(r + i) % 4]}%"></span></td>`,
            )
            .join("")}</tr>`,
      )
      .join("");
    return `<table style="width:100%;border-collapse:collapse;table-layout:fixed"><thead><tr>${headCells}</tr></thead><tbody>${rows}</tbody></table>`;
  }
  const cols = Math.min(3, Math.max(2, ctx.cardCount || 3));
  const cards = Array.from({ length: cols }, (_, i) => {
    const w1 = [62, 74, 56][i % 3];
    const w2 = [88, 78, 84][i % 3];
    return `<div style="padding:14px;border:1px solid var(--rui-edge);border-radius:var(--rui-radius);background:var(--rui-paper);display:grid;gap:10px">
      <span class="rui-skel" style="width:36%;height:10px"></span>
      <span class="rui-skel" style="width:${w1}%;height:16px"></span>
      <span class="rui-skel" style="width:${w2}%;height:11px"></span>
    </div>`;
  }).join("");
  return `<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:12px">${cards}</div>`;
}

export function buildUIStatesArtifacts(contract, ctx, copy) {
  const tokens = contract?.tokens || {
    ink: "#18181b",
    paper: "#ffffff",
    accent: "#18181b",
    surface: "#f4f4f5",
    edge: "#e4e4e7",
  };
  const rawRadius = Number.isFinite(contract?.radiusPx) ? contract.radiusPx : 6;
  const radiusPx = Math.min(12, Math.max(0, Math.round(rawRadius)));
  const fontBody =
    contract?.fontBody ||
    'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", system-ui, sans-serif';
  const fontMono =
    contract?.fontMono ||
    '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const onAccent = pickOnAccent(tokens.accent, tokens.paper);
  const skelBg = mixHexColor(tokens.edge, tokens.ink, 0.16);
  const skelHtml = buildSkeletonInnerHtml(ctx);

  const cssVars = `:host, :root {
  --rui-ink: ${tokens.ink};
  --rui-paper: ${tokens.paper};
  --rui-accent: ${tokens.accent};
  --rui-on-accent: ${onAccent};
  --rui-surface: ${tokens.surface};
  --rui-edge: ${tokens.edge};
  --rui-skel: ${skelBg};
  --rui-radius: ${radiusPx}px;
  --rui-font-sans: ${fontBody};
  --rui-font-mono: ${fontMono};
}`;

  const sharedCss = `${cssVars}
.rui-state-box {
  font-family: var(--rui-font-sans);
  color: var(--rui-ink);
  background: var(--rui-surface);
  border: 1px solid var(--rui-edge);
  border-radius: var(--rui-radius);
  padding: 24px;
}
.rui-state-empty, .rui-state-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}
.rui-state-icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid var(--rui-edge);
  border-radius: var(--rui-radius);
  background: var(--rui-paper);
  color: var(--rui-ink);
}
.rui-state-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.rui-state-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  opacity: 0.76;
  max-width: 52ch;
}
.rui-state-btn {
  margin-top: 4px;
  padding: 8px 14px;
  font: 500 13px/1.2 var(--rui-font-sans);
  border-radius: var(--rui-radius);
  border: 1px solid var(--rui-accent);
  background: var(--rui-accent);
  color: var(--rui-on-accent);
  cursor: pointer;
}
@supports (color: contrast-color(red)) {
  .rui-state-btn:not(.ghost) {
    color: contrast-color(var(--rui-accent));
  }
}
.rui-state-btn.ghost {
  background: var(--rui-paper);
  color: var(--rui-ink);
  border-color: var(--rui-edge);
}
.rui-state-code {
  font: 500 11.5px/1.4 var(--rui-font-mono);
  padding: 2px 7px;
  border: 1px solid var(--rui-edge);
  border-radius: var(--rui-radius);
  background: var(--rui-paper);
  opacity: 0.86;
}
.rui-skel {
  display: block;
  height: 12px;
  border-radius: ${Math.min(4, radiusPx)}px;
  background: var(--rui-skel);
  animation: rui-pulse 1.6s ease-in-out infinite;
}
@keyframes rui-pulse {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 0.9; }
}`;

  const emptyBlock = `<section class="rui-state-box rui-state-empty" data-ui-state="empty" role="status">
  <span class="rui-state-icon" aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M8 15h8"/></svg>
  </span>
  <h3 class="rui-state-title">${escHtml(copy.emptyTitle)}</h3>
  <p class="rui-state-desc">${escHtml(copy.emptyBody)}</p>
  <button type="button" class="rui-state-btn">${escHtml(copy.emptyCta)}</button>
</section>`;

  const loadingBlock = `<section class="rui-state-box rui-state-loading" data-ui-state="loading" aria-busy="true" aria-label="${escHtml(copy.loadingLabel)}">
  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:12px;opacity:.72">
    <span>${escHtml(copy.loadingLabel)}</span>
    <span style="font-family:var(--rui-font-mono)">4px GRID</span>
  </div>
  ${skelHtml}
</section>`;

  const errorBlock = `<section class="rui-state-box rui-state-error" data-ui-state="error" role="alert">
  <div style="display:flex;align-items:center;gap:8px">
    <span class="rui-state-icon" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4.5M12 16h.01"/></svg>
    </span>
    <code class="rui-state-code">${escHtml(copy.errorCode)}</code>
  </div>
  <h3 class="rui-state-title">${escHtml(copy.errorTitle)}</h3>
  <p class="rui-state-desc">${escHtml(copy.errorBody.trim())}</p>
  <button type="button" class="rui-state-btn ghost">${escHtml(copy.retryCta)}</button>
</section>`;

  const html = `<!-- RollUI 2.4.1 Business UI States (Empty / Loading / Error) -->
<style>
${sharedCss}
</style>

<!-- 1. Empty State -->
${emptyBlock}

<!-- 2. Loading Skeleton State -->
${loadingBlock}

<!-- 3. Error Retry State -->
${errorBlock}
`;

  const radiusClass =
    radiusPx === 0
      ? "rounded-none"
      : radiusPx <= 4
        ? "rounded"
        : radiusPx <= 6
          ? "rounded-md"
          : radiusPx <= 8
            ? "rounded-lg"
            : "rounded-xl";

  const colsJs = JSON.stringify(ctx.columns.slice(0, 4));
  const tsx = `// RollUI 2.4.1 Business UI States — Restrained ${radiusPx}px Radius Contract
import React from "react";

export type AsyncViewStatus = "empty" | "loading" | "error";

export interface BusinessStatesProps {
  status: AsyncViewStatus;
  onCreate?: () => void;
  onRetry?: () => void;
  errorCode?: string;
}

const TOKENS = {
  ink: ${escJsStr(tokens.ink)},
  paper: ${escJsStr(tokens.paper)},
  accent: ${escJsStr(tokens.accent)},
  onAccent: ${escJsStr(onAccent)},
  surface: ${escJsStr(tokens.surface)},
  edge: ${escJsStr(tokens.edge)},
  skel: ${escJsStr(skelBg)},
} as const;

const COLUMNS = ${colsJs};

export function BusinessDataStates({
  status,
  onCreate,
  onRetry,
  errorCode = ${escJsStr(copy.errorCode)},
}: BusinessStatesProps) {
  const boxStyle: React.CSSProperties = {
    background: TOKENS.surface,
    color: TOKENS.ink,
    borderColor: TOKENS.edge,
    borderRadius: "${radiusPx}px",
  };

  if (status === "loading") {
    return (
      <section
        aria-busy="true"
        aria-label=${escJsStr(copy.loadingLabel)}
        className="border p-6 ${radiusClass}"
        style={boxStyle}
      >
        <div className="mb-3 flex items-center justify-between text-xs opacity-70">
          <span>{${escJsStr(copy.loadingLabel)}}</span>
          <span className="font-mono">SYNC</span>
        </div>
        <div className="grid gap-3">
          {COLUMNS.map((col, idx) => (
            <div
              key={col}
              className="flex items-center justify-between border-b pb-2.5 text-xs"
              style={{ borderColor: TOKENS.edge }}
            >
              <span className="opacity-70">{col}</span>
              <span
                className="inline-block h-3 animate-pulse"
                style={{
                  width: \`\${[56, 40, 64, 48][idx % 4]}%\`,
                  background: TOKENS.skel,
                  borderRadius: "${Math.min(4, radiusPx)}px",
                }}
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section
        role="alert"
        className="flex flex-col items-start gap-2.5 border p-6 ${radiusClass}"
        style={boxStyle}
      >
        <div className="flex items-center gap-2">
          <code
            className="border px-2 py-0.5 font-mono text-xs ${radiusClass}"
            style={{ background: TOKENS.paper, borderColor: TOKENS.edge }}
          >
            {errorCode}
          </code>
        </div>
        <h3 className="text-sm font-semibold tracking-tight">{${escJsStr(copy.errorTitle)}}</h3>
        <p className="max-w-prose text-xs leading-relaxed opacity-75">{${escJsStr(copy.errorBody.trim())}}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 border px-3.5 py-2 text-xs font-medium ${radiusClass}"
          style={{ background: TOKENS.paper, color: TOKENS.ink, borderColor: TOKENS.edge }}
        >
          {${escJsStr(copy.retryCta)}}
        </button>
      </section>
    );
  }

  return (
    <section
      role="status"
      className="flex flex-col items-start gap-2.5 border p-6 ${radiusClass}"
      style={boxStyle}
    >
      <h3 className="text-sm font-semibold tracking-tight">{${escJsStr(copy.emptyTitle)}}</h3>
      <p className="max-w-prose text-xs leading-relaxed opacity-75">{${escJsStr(copy.emptyBody)}}</p>
      <button
        type="button"
        onClick={onCreate}
        className="mt-1 border px-3.5 py-2 text-xs font-medium ${radiusClass}"
        style={{ background: TOKENS.accent, color: TOKENS.onAccent, borderColor: TOKENS.accent }}
      >
        {${escJsStr(copy.emptyCta)}}
      </button>
    </section>
  );
}
`;

  const vue = `<!-- RollUI 2.4.1 Business UI States (Vue 3 <script setup lang="ts">) -->
<script setup lang="ts">
withDefaults(
  defineProps<{
    status: "empty" | "loading" | "error";
    errorCode?: string;
  }>(),
  {
    errorCode: ${escJsStr(copy.errorCode)},
  },
);

const emit = defineEmits<{
  create: [];
  retry: [];
}>();

const columns = ${colsJs};
</script>

<template>
  <section
    v-if="status === 'loading'"
    class="rui-state-box"
    data-ui-state="loading"
    aria-busy="true"
  >
    <div class="rui-loading-head">
      <span>${escHtml(copy.loadingLabel)}</span>
      <code>SYNC</code>
    </div>
    <div class="rui-skel-rows">
      <div v-for="(col, i) in columns" :key="col" class="rui-skel-row">
        <span>{{ col }}</span>
        <i class="rui-skel" :style="{ width: [58, 42, 66, 50][i % 4] + '%' }" />
      </div>
    </div>
  </section>

  <section
    v-else-if="status === 'error'"
    class="rui-state-box rui-state-error"
    data-ui-state="error"
    role="alert"
  >
    <code class="rui-state-code">{{ errorCode }}</code>
    <h3 class="rui-state-title">${escHtml(copy.errorTitle)}</h3>
    <p class="rui-state-desc">${escHtml(copy.errorBody.trim())}</p>
    <button type="button" class="rui-state-btn ghost" @click="emit('retry')">
      ${escHtml(copy.retryCta)}
    </button>
  </section>

  <section
    v-else
    class="rui-state-box rui-state-empty"
    data-ui-state="empty"
    role="status"
  >
    <h3 class="rui-state-title">${escHtml(copy.emptyTitle)}</h3>
    <p class="rui-state-desc">${escHtml(copy.emptyBody)}</p>
    <button type="button" class="rui-state-btn" @click="emit('create')">
      ${escHtml(copy.emptyCta)}
    </button>
  </section>
</template>

<style scoped>
${sharedCss}
.rui-loading-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  opacity: 0.72;
  margin-bottom: 12px;
}
.rui-skel-rows {
  display: grid;
  gap: 10px;
}
.rui-skel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--rui-edge);
  font-size: 12px;
}
</style>
`;

  return {
    sharedCss,
    emptyBlock,
    loadingBlock,
    errorBlock,
    codes: { html, tsx, vue },
  };
}

export function openUIStates({ doc, state, groups }) {
  if (!doc || !state) return;
  const en = english();
  const contract = extractDesignContract(doc, state, groups);
  const ctx = detectDataContext(doc);
  let copy = defaultStateCopy(ctx, en);

  const d = windowFor(
    "uiStatesDialog",
    en
      ? "Business UI States · Empty / Skeleton / Error"
      : "业务三态补齐 · Empty 空状态 / Loading 骨架屏 / Error 异常态",
  );

  const add = (parent, tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  };

  const lead = add(
    d,
    "p",
    en
      ? `0-Token instant synthesis matching your active ${contract.archetype.en} contract (${contract.radiusPx}px radius · 1px hairline · ${ctx.kind.toUpperCase()} region "${ctx.noun}").`
      : `0 Token 纯离线即时生成：严格复用当前「${contract.archetype.zh}」契约（${contract.radiusPx}px 圆角 · 1px 线框 · 自动识别页面「${ctx.noun}」${ctx.kind === "table" ? "表格列" : "卡片网格"}结构）。`,
    "statesLead",
  );
  lead.dataset.detectedKind = ctx.kind;

  // Live Shadow-DOM isolated preview so page tokens never leak into RollUI shell
  const previewHost = add(d, "div", "", "statesPreviewHost");
  previewHost.id = "statesPreviewGrid";
  const shadow = previewHost.attachShadow({ mode: "open" });

  // Format switcher & code output
  const bar = add(d, "div", "", "statesCodeBar");
  const fmtGroup = add(bar, "div", "", "statesFmtTabs");
  fmtGroup.id = "stateFormatTabs";
  let activeFmt = "tsx";
  const formats = [
    ["tsx", "React Tailwind (.tsx)"],
    ["vue", "Vue 3 SFC (.vue)"],
    ["html", "HTML + CSS (.html)"],
  ];

  const codeArea = add(d, "textarea", "", "statesCodeArea");
  codeArea.id = "stateCodePreview";
  codeArea.readOnly = true;
  codeArea.spellcheck = false;

  const statusLine = add(d, "div", "", "statesStatus");
  statusLine.id = "stateExportStatus";
  statusLine.setAttribute("role", "status");

  const actions = add(d, "div", "", "guardActions");
  const copyBtn = add(
    actions,
    "button",
    en ? "Copy 3-States Component" : "复制三态组件代码",
  );
  copyBtn.type = "button";
  copyBtn.id = "copyStateCode";

  const dlBtn = add(
    actions,
    "button",
    en ? "Download Component File" : "下载三态组件文件",
    "primary",
  );
  dlBtn.type = "button";
  dlBtn.id = "downloadStateCode";

  let currentArtifacts = buildUIStatesArtifacts(contract, ctx, copy);

  function renderAll() {
    currentArtifacts = buildUIStatesArtifacts(contract, ctx, copy);
    shadow.innerHTML = `<style>
      ${currentArtifacts.sharedCss}
      :host {
        display: block;
        background: var(--rui-paper);
        color: var(--rui-ink);
        border: 1px solid var(--rui-edge);
        border-radius: calc(var(--rui-radius) + 4px);
        padding: 14px;
        box-sizing: border-box;
      }
      .grid3 {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }
      .colWrap {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }
      .colTag {
        font: 600 11.5px/1.3 var(--rui-font-mono);
        color: var(--rui-ink);
        opacity: 0.72;
        letter-spacing: 0.02em;
      }
      .colWrap > section {
        flex: 1;
      }
      @media (max-width: 780px) {
        .grid3 { grid-template-columns: 1fr; }
      }
    </style>
    <div class="grid3">
      <div class="colWrap">
        <span class="colTag">01 · EMPTY STATE</span>
        ${currentArtifacts.emptyBlock}
      </div>
      <div class="colWrap">
        <span class="colTag">02 · LOADING SKELETON</span>
        ${currentArtifacts.loadingBlock}
      </div>
      <div class="colWrap">
        <span class="colTag">03 · ERROR &amp; RETRY</span>
        ${currentArtifacts.errorBlock}
      </div>
    </div>`;

    codeArea.value = currentArtifacts.codes[activeFmt];
    for (const b of fmtGroup.children) {
      b.classList.toggle("active", b.dataset.stateFmt === activeFmt);
    }
  }

  for (const [fmt, label] of formats) {
    const b = add(fmtGroup, "button", label);
    b.type = "button";
    b.dataset.stateFmt = fmt;
    b.onclick = () => {
      activeFmt = fmt;
      statusLine.textContent = "";
      renderAll();
    };
  }

  copyBtn.onclick = async () => {
    const text = currentArtifacts.codes[activeFmt];
    try {
      await navigator.clipboard.writeText(text);
      statusLine.textContent =
        t("已复制") + " · BusinessDataStates." + activeFmt;
    } catch {
      codeArea.focus();
      codeArea.select();
      statusLine.textContent = t("已选中，请按 Ctrl / Cmd + C 复制");
    }
  };

  dlBtn.onclick = () => {
    const ext = activeFmt;
    const filename =
      ext === "html"
        ? "ui-states.rollui.html"
        : ext === "vue"
          ? "BusinessDataStates.vue"
          : "BusinessDataStates.tsx";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([currentArtifacts.codes[ext]], { type: "text/plain;charset=utf-8" }),
    );
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    statusLine.textContent =
      (en ? "Downloaded " : "已下载 ") + filename;
  };

  // Optional LLM domain-tailored copy customization
  const modelDetails = add(d, "details", "", "statesModelBox");
  const sum = add(
    modelDetails,
    "summary",
    en
      ? "Customize domain copy with optional model (e.g. Tickets / Tenant Invoices / GPU Nodes)"
      : "使用可选模型按当前页面业务名词定制三态文案（如工单 / 租户账单 / 模型节点）",
  );
  sum.id = "statesModelToggle";
  const modelHost = add(modelDetails, "div");
  modelHost.id = "modelPanel";
  modelHost.dataset.noImage = "true";

  modelPanel(
    d,
    modelHost,
    () => ({
      mode: "states",
      locale: en ? "en" : "zh-CN",
      data: {
        kind: ctx.kind,
        noun: ctx.noun,
        headings: ctx.headings,
        columns: ctx.columns,
        archetype: contract.archetype.id,
      },
    }),
    (raw) => {
      if (!raw || typeof raw !== "object") throw Error("states");
      const pickStr = (keys, fallbackKey, max = 160) => {
        for (const k of keys) {
          if (typeof raw[k] === "string" && raw[k].trim())
            return raw[k].trim().slice(0, max);
        }
        return copy[fallbackKey];
      };
      copy = {
        noun: pickStr(["noun", "domain"], "noun", 40),
        emptyTitle: pickStr(["emptyTitle"], "emptyTitle", 80),
        emptyBody: pickStr(["emptyBody", "emptyDesc"], "emptyBody", 180),
        emptyCta: pickStr(["emptyCta", "emptyAction"], "emptyCta", 40),
        loadingLabel: pickStr(["loadingLabel"], "loadingLabel", 60),
        errorCode: pickStr(["errorCode"], "errorCode", 40),
        errorTitle: pickStr(["errorTitle"], "errorTitle", 80),
        errorBody: pickStr(["errorBody", "errorDesc"], "errorBody", 180),
        retryCta: pickStr(["retryCta", "retryAction"], "retryCta", 40),
      };
      renderAll();
      statusLine.textContent = en
        ? `Tailored 3-state copy for "${copy.noun}"`
        : `已按业务领域「${copy.noun}」定制三态文案`;
      previewHost.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    },
  );

  renderAll();
}
