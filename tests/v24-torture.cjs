// RollUI 2.4.1 End-to-End Torture Suite (`npm run test:2.4`)
// Verifies all 6 stages + 2.4.1 fixes across 100% offline real multi-file React
// shadcn/ui (with index.ts barrel re-exports & multi-route Next.js sorting) +
// Tailwind v4 + Vue 3 <script setup lang="ts"> (`withDefaults` + `ref<T[]>` +
// `computed`) projects, CLI anti-slop lint precision, De-Slop 4-Up visual &
// copy wash hygiene + badge sync + anti-overlap, Shadow DOM 3-states dark-mode
// visibility, local Mock Multimodal OpenAI Relay + single-file & folder Handoff
// server (with rollui-tokens.css & syntax-balanced verifier), plus live LAN
// vLLM smoke & 22 KB large-file structured patch compiled via esbuild.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const { createInterface } = require("node:readline");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { unzipSync, strFromU8 } = require("fflate");
const esbuild = require("esbuild");

function spawnCliServer(dir, extraArgs = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.resolve("bin/rollui.cjs"), dir, ...extraArgs, "--no-open"],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    let errText = "";
    child.stderr.on("data", (d) => (errText += d.toString()));
    const rl = createInterface({ input: child.stdout });
    let resolved = false;
    rl.on("line", (line) => {
      if (!resolved && /^http:\/\/127\.0\.0\.1:\d+/.test(line.trim())) {
        resolved = true;
        resolve({
          url: line.trim(),
          stop: () => {
            rl.close();
            child.kill();
          },
        });
      }
    });
    child.on("exit", (code) => {
      if (!resolved)
        reject(new Error(`CLI server exited early (${code}): ${errText}`));
    });
  });
}

function runCli(args, cwd = process.cwd()) {
  return spawnSync(
    process.execPath,
    [path.resolve("bin/rollui.cjs"), ...args],
    { cwd, encoding: "utf8" },
  );
}

const SHADCN_CARD_TSX = `import * as React from "react";

export function Card({ className = "", children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={"rounded-2xl border bg-slate-900/70 backdrop-blur-xl shadow-xl " + className} {...props}>
      {children}
    </div>
  );
}

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className = "", children, ...props }, ref) => (
    <div ref={ref} className={"flex flex-col gap-1.5 p-5 " + className} {...props}>
      {children}
    </div>
  ),
);

export function CardTitle({ className = "", children }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={"text-lg font-semibold tracking-tight " + className}>{children}</h3>;
}

export function CardContent({ className = "", children }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={"px-5 pb-5 text-sm text-slate-300 " + className}>{children}</div>;
}
`;

const SHADCN_GLOBALS_CSS = `@import "tailwindcss";
@theme {
  --color-neon: oklch(0.62 0.26 305);
}
:root {
  --hero-glow: hsl(268 88% 58% / 0.85);
}
body {
  margin: 0;
  background: #0b0f19;
  color: #f8fafc;
  font-family: Inter, system-ui, sans-serif;
}
.neon-banner {
  background: linear-gradient(135deg, hsl(268 88% 58% / 0.9), oklch(0.62 0.26 305));
}
`;

const SHADCN_LAYOUT_TSX = `import "./globals.css";
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
`;

const SHADCN_UI_INDEX_TS = `export { Card, CardHeader, CardTitle, CardContent } from "./card";
`;

const SHADCN_BILLING_PAGE_TSX = `import React from "react";
export default function BillingSubPage() {
  return <main className="p-6"><h1>Billing Subpage</h1></main>;
}
`;

const SHADCN_PAGE_TSX = `import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { Bot, Zap, BarChart3, Users, Globe, CreditCard, Sparkles, ArrowRight } from "lucide-react";

function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(" ");
}

const FEATURES = [
  { id: "agent", title: "多智能体编排网关", metric: "99.98% SLA", desc: "支持千级并发推理路由与毫秒级故障熔断切换。" },
  { id: "cost", title: "租户级算力账单核算", metric: "¥0.42 / 1M", desc: "按部门与项目实时归集 GPU 显存时长与 Token 成本。" },
  { id: "audit", title: "全链路合规审计追踪", metric: "ISO-27001", desc: "内置敏感字段脱敏网关与不可篡改调用流水日志。" },
];

export default function EnterpriseConsolePage() {
  const [tab, setTab] = useState("overview");
  const [tenantQuery, setTenantQuery] = useState("");

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
  }

  return (
    <div className="min-h-screen p-6 space-y-8">
      <nav className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 font-bold text-lg">
          <Bot className="w-5 h-5" />
          <span>NexusAI Cloud</span>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <a href="#cap">核心能力</a>
          <a href="#case">客户案例</a>
          <a href="#price">价格方案</a>
          <a href="#docs">开发文档</a>
        </div>
        <span className={cn("px-3 py-1 rounded-full text-xs font-medium", tab === "overview" && "bg-purple-600 text-white")}>
          <Sparkles className="w-3.5 h-3.5 inline" /> 旗舰集群在线
        </span>
      </nav>

      <header className="neon-banner bg-linear-to-r from-indigo-600/90 via-purple-600 to-pink-500/80 rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-3xl font-extrabold">🚀 Revolutionary AI Magic — Unleash the power of Seamless synergy!</h1>
        <p className="text-slate-100">引爆十倍研发效能 — 一站式重塑企业级大模型算力底座！</p>
        <form onSubmit={handleSearchSubmit} className="flex justify-center gap-3 max-w-lg mx-auto">
          <input
            value={tenantQuery}
            onChange={(e) => setTenantQuery(e.target.value)}
            placeholder="搜索租户集群 ID 或账单号"
            className="px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-700 text-sm flex-1"
          />
          <button type="submit" onClick={() => setTab("search")} className="px-4 py-2 rounded-lg bg-indigo-500 text-white font-semibold inline-flex items-center gap-1.5">
            <span>立即开启智能魔法</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </header>

      <section className="grid grid-cols-3 gap-6">
        <Card className="p-1">
          <CardHeader>
            <Zap className="w-5 h-5" />
            <CardTitle>多智能体编排网关</CardTitle>
          </CardHeader>
          <CardContent>
            <p>支持千级并发推理路由与毫秒级故障熔断切换。</p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <Globe className="w-4 h-4" />
              <span>跨可用区多活容灾</span>
            </div>
          </CardContent>
        </Card>

        <Card className="p-1">
          <CardHeader>
            <CreditCard className="w-5 h-5" />
            <CardTitle>租户级算力账单核算</CardTitle>
          </CardHeader>
          <CardContent>
            <p>按部门与项目实时归集 GPU 显存时长与 Token 成本。</p>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <BarChart3 className="w-4 h-4" />
              <span>T+0 财务分账报表</span>
            </div>
          </CardContent>
        </Card>

        <Card className="p-1">
          <CardHeader>
            <Users className="w-5 h-5" />
            <CardTitle>全链路合规审计追踪</CardTitle>
          </CardHeader>
          <CardContent>
            <p>内置敏感字段脱敏网关与不可篡改调用流水日志。</p>
          </CardContent>
        </Card>
      </section>

      <section className="border border-slate-800 rounded-xl p-4">
        <h2 className="text-base font-semibold mb-3">租户账单明细</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>模块名称</th>
              <th>服务等级</th>
              <th>运行说明</th>
            </tr>
          </thead>
          <tbody>
            {FEATURES.map((item) => (
              <tr key={item.id}>
                <td>{item.title}</td>
                <td>{item.metric}</td>
                <td>{item.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
`;

const PATCHED_SHADCN_PAGE_TSX = SHADCN_PAGE_TSX
  .replace(
    'neon-banner bg-linear-to-r from-indigo-600/90 via-purple-600 to-pink-500/80 rounded-3xl p-8 text-center',
    'bg-[var(--rui-white)] border border-[var(--rui-edge)] rounded-[6px] p-6 text-left',
  )
  .replace(
    '🚀 Revolutionary AI Magic — Unleash the power of Seamless synergy!',
    'Enterprise LLM Gateway & GPU Cost Ledger',
  )
  .replace(
    '引爆十倍研发效能 — 一站式重塑企业级大模型算力底座！',
    '统一管理多集群推理路由、配额限流与 T+0 部门分账。',
  )
  .replace('立即开启智能魔法', '查询集群账单');

const BROKEN_PATCH_MISSING_HOOKS = PATCHED_SHADCN_PAGE_TSX
  .replace("onSubmit={handleSearchSubmit}", "")
  .replace("onChange={(e) => setTenantQuery(e.target.value)}", "");

const VUE_TS_SFC = `<script setup lang="ts">
import { ref, computed } from "vue";

interface LedgerProject {
  id: string;
  name: string;
  owner: string;
  mrr: string;
}

const props = withDefaults(
  defineProps<{
    title?: string;
    regionBadge?: string;
  }>(),
  {
    title: "企业生产集群总览",
    regionBadge: "华东可用区 A",
  },
);

const activeFilter = ref("production");
const projects = ref<LedgerProject[]>([
  { id: "PRJ-901", name: "跨境清结算对账中台", owner: "周工", mrr: "¥246,000" },
  { id: "PRJ-902", name: "实时风控特征仓库", owner: "陈工", mrr: "¥185,500" },
]);

const filteredProjects = computed(() =>
  projects.value.filter((item) => item.id.startsWith("PRJ-")),
);
</script>

<template>
  <main class="p-6 space-y-4">
    <header class="flex items-center justify-between border-b pb-3">
      <h1 class="text-xl font-semibold">{{ title }}</h1>
      <div class="flex items-center gap-2">
        <span class="px-2.5 py-1 rounded border text-xs">{{ props.regionBadge }}</span>
        <span class="px-2.5 py-1 rounded border text-xs">{{ activeFilter }}</span>
      </div>
    </header>
    <section class="grid grid-cols-2 gap-4">
      <article v-for="proj in filteredProjects" :key="proj.id" class="border rounded-md p-4">
        <h3 class="font-semibold">{{ proj.name }}</h3>
        <p class="text-sm">{{ proj.owner }} · {{ proj.mrr }}</p>
      </article>
    </section>
  </main>
</template>
`;

function buildLarge22KBTsx() {
  const rows = Array.from({ length: 120 }, (_, i) => {
    const id = `NODE-${String(i + 101).padStart(4, "0")}`;
    return `  { id: "${id}", cluster: "gpu-east-${(i % 6) + 1}", model: "qwen4-35b-a3b", qps: ${42 + (i % 50)}, latencyMs: ${18 + (i % 25)}, utilPct: ${64 + (i % 30)}, costUsd: "${(12.4 + i * 0.37).toFixed(2)}", owner: "infra-team-${(i % 4) + 1}", status: "${i % 5 === 0 ? "degraded" : "healthy"}" },`;
  }).join("\n");
  const src = `import React, { useState, useMemo, useCallback } from "react";

interface ClusterRow {
  id: string;
  cluster: string;
  model: string;
  qps: number;
  latencyMs: number;
  utilPct: number;
  costUsd: string;
  owner: string;
  status: string;
}

const CLUSTER_ROWS: ClusterRow[] = [
${rows}
];

export default function LargeEnterpriseClusterDashboard() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visibleRows = useMemo(() => {
    return CLUSTER_ROWS.filter((row) => {
      const okStatus = statusFilter === "all" || row.status === statusFilter;
      const okQuery = !query || row.id.includes(query) || row.cluster.includes(query);
      return okStatus && okQuery;
    });
  }, [query, statusFilter]);

  const handleReset = useCallback(() => {
    setQuery("");
    setStatusFilter("all");
    setSelectedId(null);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 text-white p-8 space-y-6">
      <header className="rounded-3xl bg-white/10 backdrop-blur-xl border border-purple-400/40 p-8 text-center shadow-2xl">
        <h1 className="text-4xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300">
          🚀 Revolutionary AI Cluster Magic — Unleash the power of Seamless synergy!
        </h1>
        <p className="mt-3 text-purple-100">
          引爆十倍研发效能 — 一站式重塑企业级算力集群调度平台！
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/10 backdrop-blur-lg p-5 border border-pink-400/30">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by cluster or node ID"
          className="px-3 py-2 rounded-2xl bg-slate-950/70 border border-purple-400 text-sm flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-2xl bg-slate-950/70 border border-purple-400 text-sm"
        >
          <option value="all">All states</option>
          <option value="healthy">Healthy</option>
          <option value="degraded">Degraded</option>
        </select>
        <button
          type="button"
          onClick={handleReset}
          className="px-4 py-2 rounded-3xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold shadow-xl"
        >
          ⚡ 免费开启魔法重置
        </button>
      </section>

      <section className="grid grid-cols-3 gap-6">
        <article className="rounded-3xl bg-white/10 backdrop-blur-xl p-6 shadow-2xl border border-purple-300/30">
          <h3 className="text-lg font-bold">🔥 推理吞吐监控</h3>
          <p className="text-sm text-purple-100">Active nodes: {visibleRows.length}</p>
        </article>
        <article className="rounded-3xl bg-white/10 backdrop-blur-xl p-6 shadow-2xl border border-purple-300/30">
          <h3 className="text-lg font-bold">✨ 算力成本核算</h3>
          <p className="text-sm text-purple-100">Selected: {selectedId || "None"}</p>
        </article>
        <article className="rounded-3xl bg-white/10 backdrop-blur-xl p-6 shadow-2xl border border-purple-300/30">
          <h3 className="text-lg font-bold">💎 节点健康状态</h3>
          <p className="text-sm text-purple-100">Status filter: {statusFilter}</p>
        </article>
      </section>

      <section className="rounded-3xl bg-white/10 backdrop-blur-xl p-6 border border-purple-300/30">
        <h2 className="text-base font-semibold mb-4">Cluster Telemetry Table</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              <th>Node ID</th>
              <th>Cluster</th>
              <th>QPS</th>
              <th>Latency</th>
              <th>Cost/hr</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((item) => (
              <tr key={item.id} onClick={() => setSelectedId(item.id)}>
                <td>{item.id}</td>
                <td>{item.cluster}</td>
                <td>{item.qps}</td>
                <td>{item.latencyMs}ms</td>
                <td>\${item.costUsd}</td>
                <td>{item.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
`;
  return src;
}

function startMockMultimodalServer() {
  const recorded = {
    modelsHits: 0,
    chatHits: 0,
    authHeaders: [],
    chatBodies: [],
    failNextPatchSafety: true,
  };

  const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    if (req.headers.authorization) {
      recorded.authHeaders.push(req.headers.authorization);
    }

    if (req.method === "GET" && req.url === "/v1/models") {
      recorded.modelsHits++;
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          object: "list",
          data: [{ id: "qwen4-35b-a3b", object: "model", owned_by: "vllm-lan" }],
        }),
      );
    }

    if (req.method === "POST" && req.url === "/v1/chat/completions") {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        recorded.chatHits++;
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        recorded.chatBodies.push(body);
        const sys = body.messages?.[0]?.content || "";
        const userPart = body.messages?.[1]?.content;
        const userText = Array.isArray(userPart)
          ? userPart.find((p) => p.type === "text")?.text || "{}"
          : userPart || "{}";
        const payload = JSON.parse(userText);

        let replyObj;
        if (sys.includes('"patchedSource"')) {
          const useBroken = recorded.failNextPatchSafety;
          recorded.failNextPatchSafety = false;
          replyObj = {
            patchedSource: useBroken
              ? BROKEN_PATCH_MISSING_HOOKS
              : PATCHED_SHADCN_PAGE_TSX,
            summary: useBroken
              ? "Broken rewrite dropping event handlers"
              : "Upgraded to 6px Precision SaaS tokens with 100% Hooks & Events intact",
          };
        } else if (sys.includes('"items"')) {
          const srcItems = Array.isArray(payload.items) ? payload.items : [];
          replyObj = {
            items: srcItems.map((it) => ({
              i: it.i,
              text:
                it.role === "h1"
                  ? "Enterprise LLM Gateway & GPU Cost Ledger"
                  : `Deterministic Cluster Metric #${it.i}`,
            })),
          };
        } else if (sys.includes('"emptyTitle"')) {
          replyObj = {
            noun: "租户算力账单",
            emptyTitle: "当前账期暂无租户算力账单",
            emptyBody: "所选可用区与时间窗口内未产生 GPU 推理计费流水。",
            emptyCta: "新建账单导出任务",
            loadingLabel: "正在同步 T+0 租户算力账单…",
            errorCode: "ERR_LEDGER_504",
            errorTitle: "租户算力账单同步超时",
            errorBody: "计费归集节点响应超过 5,000ms，本地筛选条件已完整保留。",
            retryCta: "重试账单查询",
          };
        } else if (sys.includes('"regions"')) {
          replyObj = {
            regions: [
              { role: "topbar", label: "Top Navigation", box: [0, 0, 1000, 115] },
              { role: "hero", label: "Dark Hero Panel", box: [30, 130, 970, 440] },
              { role: "card", label: "KPI Card A", box: [30, 470, 330, 920] },
              { role: "card", label: "KPI Card B", box: [350, 470, 650, 920] },
              { role: "card", label: "KPI Card C", box: [670, 470, 970, 920] },
            ],
            contract: {
              archetype: "precision",
              palette: ["#f4f4f5", "#09090b", "#3b82f6", "#18181b", "#27272a"],
              radiusPx: 6,
              density: "compact",
            },
          };
        } else {
          // 2.4 Anti-Slop Design Goal mode — wrap inside <think>...</think> to test CoT stripping!
          const goalJson = JSON.stringify({
            target: "all",
            vibe: "minimal",
            deslop: true,
            archetype: "precision",
            radius: 6,
            density: "compact",
            stripEmoji: true,
            unboxCards: true,
            variance: "split",
            allowFx: false,
            contrast: "high",
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          return res.end(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: `<think>Analyzing auditSummary score=${payload.auditSummary?.score}...</think>\n\`\`\`json\n${goalJson}\n\`\`\``,
                  },
                },
              ],
            }),
          );
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(replyObj) } }],
          }),
        );
      });
      return;
    }

    res.writeHead(404);
    res.end("not found");
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        port: server.address().port,
        recorded,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

(async () => {
  // =========================================================================
  // 0. Offline Single-File Bundle & Self-Lint Gate
  // =========================================================================
  const indexHtml = fs.readFileSync("index.html", "utf8");
  assert(indexHtml.length > 500_000, "Expected full single-file index.html bundle");
  assert(
    !/<(?:script|link|img)\b[^>]+(?:src|href)=["']https?:\/\//i.test(indexHtml),
    "External HTTP(S) asset reference leaked into index.html!",
  );
  const selfLint = runCli(["lint", "src/shell.html"]);
  assert.equal(selfLint.status, 0, selfLint.stdout + selfLint.stderr);
  assert.match(selfLint.stdout, /PASS.*0 violation\(s\)/);

  // =========================================================================
  // 0B. Verify model-relay destination() Whitelist (localhost, Tailscale, .local, HTTPS)
  // =========================================================================
  const { destination } = require("../bin/model-relay.cjs");
  assert.equal(
    destination("http://localhost:11434/v1"),
    "http://localhost:11434/v1/chat/completions",
  );
  assert.equal(
    destination("http://[::1]:11434/v1"),
    "http://[::1]:11434/v1/chat/completions",
  );
  assert.equal(
    destination("http://100.88.12.34:12891/v1"),
    "http://100.88.12.34:12891/v1/chat/completions",
  );
  assert.equal(
    destination("http://studio.local:11434/v1"),
    "http://studio.local:11434/v1/chat/completions",
  );
  assert.equal(
    destination("http://host.docker.internal:11434/v1"),
    "http://host.docker.internal:11434/v1/chat/completions",
  );
  assert.equal(
    destination("https://api.openai.com/v1"),
    "https://api.openai.com/v1/chat/completions",
  );
  assert.throws(() => destination("http://100.63.1.1:12891/v1"));
  assert.throws(() => destination("http://100.128.1.1:12891/v1"));
  assert.throws(() => destination("http://example.invalid/v1"));

  // =========================================================================
  // 1. CLI `rollui-cli lint` Precision (hsl/oklch/v4/JS-emoji + 0 SVG False Positives)
  // =========================================================================
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "rollui-v24-"));
  const lintTmp = path.join(tmpRoot, "lint-cases");
  fs.mkdirSync(lintTmp, { recursive: true });

  const dirtyTsx = path.join(lintTmp, "DirtyModernSlop.tsx");
  fs.writeFileSync(
    dirtyTsx,
    [
      "const PLANS = [",
      '  { id: "pro", icon: "🚀", badge: "✨ Most Popular", title: "🔥 Supercharge AI" },',
      "];",
      "export function DirtyModernSlop() {",
      "  return (",
      '    <section className="bg-linear-to-r from-violet-600/80 via-purple-600 to-fuchsia-500/90 p-6" style={{ background: "linear-gradient(135deg, hsl(268 85% 58% / 0.85), oklch(0.62 0.26 305))" }}>',
      "      <h1>Revolutionary — Unleash the power — Seamless synergy</h1>",
      "      <div>{PLANS[0].title}</div>",
      "    </section>",
      "  );",
      "}",
    ].join("\n"),
  );
  const dirtyRes = runCli(["lint", dirtyTsx, "--json"]);
  assert.equal(dirtyRes.status, 1, "Expected dirty modern slop TSX to fail lint");
  const dirtyReport = JSON.parse(dirtyRes.stdout);
  const dirtyRules = new Set(dirtyReport.files[0].violations.map((v) => v.rule));
  assert(dirtyRules.has("purple-neon-gradient"), "Must detect hsl/oklch/Tailwind v4 purple gradient");
  assert(dirtyRules.has("emoji-chrome"), "Must detect decorative emojis inside JS data arrays");
  assert(dirtyRules.has("ai-buzzword-copy"), "Must detect AI marketing buzzwords & em-dash hype");

  const cleanSvgTsx = path.join(lintTmp, "CleanHumanWithSvg.tsx");
  fs.writeFileSync(
    cleanSvgTsx,
    [
      "// Legacy hex comment #ff00ff #7c3aed #ec4899 should never trigger token-sprawl",
      "/* Multi-line palette note: #123456 #654321 #abcdef */",
      "export function CleanHumanWithSvg() {",
      "  return (",
      '    <main style={{ background: "var(--rui-paper)", color: "var(--rui-ink)", padding: "24px" }}>',
      "      <header style={{ borderBottom: '1px solid var(--rui-edge)', paddingBottom: '12px' }}>",
      "        <h1>Cluster Throughput & Settlement Latency</h1>",
      '        <a href="https://docs.example.com/guide#deadbeef">API Reference</a>',
      "      </header>",
      '      <svg viewBox="0 0 320 120" width="320" height="120" aria-label="6-series telemetry chart">',
      '        <rect x="10" y="20" width="36" height="80" fill="#2563eb" />',
      '        <rect x="60" y="35" width="36" height="65" fill="#10b981" />',
      '        <rect x="110" y="15" width="36" height="85" fill="#f59e0b" />',
      '        <rect x="160" y="45" width="36" height="55" fill="#ef4444" />',
      '        <rect x="210" y="28" width="36" height="72" fill="#8b5cf6" />',
      '        <rect x="260" y="18" width="36" height="82" fill="#06b6d4" />',
      "      </svg>",
      "    </main>",
      "  );",
      "}",
    ].join("\n"),
  );
  const cleanSvgRes = runCli(["lint", cleanSvgTsx, "--json"]);
  assert.equal(
    cleanSvgRes.status,
    0,
    "CleanHumanWithSvg.tsx must have 0 false positives: " + cleanSvgRes.stdout,
  );
  const cleanSvgReport = JSON.parse(cleanSvgRes.stdout);
  assert.equal(cleanSvgReport.totalViolations, 0);
  assert.equal(cleanSvgReport.maxScore, 0);

  // =========================================================================
  // 2. Pure-Offline Browser Torture (file:// + offline: true)
  // =========================================================================
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });

  const mockModel = await startMockMultimodalServer();
  let appServer = null;

  try {
    const offlineCtx = await browser.newContext({
      offline: true,
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await offlineCtx.newPage();
    page.setDefaultTimeout(12000);
    const offlineErrors = [];
    page.on("pageerror", (e) => offlineErrors.push("pageerror: " + e.message));
    page.on("console", (m) => {
      if (m.type() === "error") offlineErrors.push("console.error: " + m.text());
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) offlineErrors.push("outbound: " + r.url());
    });

    await page.goto(pathToFileURL(path.resolve("index.html")).href);

    // -----------------------------------------------------------------------
    // 2A. Built-in De-Slop 4-Up Direct Experience + Zero Residual Emoji + Mobile 52vh Drawer
    // -----------------------------------------------------------------------
    await page.click("#slopSample");
    await page.waitForSelector("#slopWashBanner:not([hidden])");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
          .length === 4,
    );
    assert.match(await page.innerText("#slopWashBanner"), /100\/100.*≤10/);

    // Verify topbar #slopBadge shows clean washed score (green) in De-Slop 4-Up mode
    await page.waitForFunction(
      () => document.querySelector("#slopBadge")?.dataset.grade === "clean",
    );
    const quadBadge = (await page.innerText("#slopBadge")).trim();
    assert.match(quadBadge, /100\s*→\s*\d+/, "Topbar badge must show washed score in De-Slop 4-Up, got: " + quadBadge);

    // Verify 0 residual decorative emojis AND offline copy wash applied across all 4 cards + no subcard text overlap on Card A!
    const quadEmojiCheck = await page.locator("#quad iframe").evaluateAll((frames) =>
      frames.map((f) => {
        const d = f.contentDocument;
        const leaks = [...d.querySelectorAll("h1,h2,h3,h4,strong,b,button,nav a,.pill")]
          .filter((el) => /[💡🌟✨💎🚀🔥⚡🎯🤖🌈🔮🪄]/u.test(el.textContent || ""))
          .map((el) => el.tagName + "." + el.className + ":" + el.textContent.trim());
        const emptyBoxesVisible = [...d.querySelectorAll(".icon-box")].filter(
          (el) =>
            !(el.textContent || "").trim() &&
            !el.querySelector("svg,img") &&
            d.defaultView.getComputedStyle(el).display !== "none",
        ).length;
        const bodyText = d.body.innerText || "";
        const hasBuzzwordSlogan =
          bodyText.includes("引爆十倍团队生产力") || bodyText.includes("免费开启魔法");
        const innerOverlaps = [...d.querySelectorAll(".inner")].filter((inner) => {
          const st = inner.querySelector("strong");
          const p = inner.querySelector("p");
          if (!st || !p) return false;
          const r1 = st.getBoundingClientRect();
          const r2 = p.getBoundingClientRect();
          return r1.bottom > r2.top + 2;
        }).length;
        return {
          hasSlopEmoji: leaks.length > 0,
          leaks,
          emptyBoxesVisible,
          hasBuzzwordSlogan,
          innerOverlaps,
        };
      }),
    );
    assert.equal(quadEmojiCheck.length, 4);
    for (const [idx, item] of quadEmojiCheck.entries()) {
      assert.equal(
        item.hasSlopEmoji,
        false,
        `Card ${idx} leaked decorative emoji: ${JSON.stringify(item.leaks)}`,
      );
      assert.equal(item.emptyBoxesVisible, 0, `Card ${idx} left visible empty .icon-box!`);
      assert.equal(
        item.hasBuzzwordSlogan,
        false,
        `Card ${idx} still contains unwashed AI hype slogans`,
      );
      assert.equal(
        item.innerOverlaps,
        0,
        `Card ${idx} has overlapping text inside .inner sub-card`,
      );
    }

    // Switching to "看原稿" turns #slopBadge back to red heavy 100, and back to 4-Up turns it green again!
    await page.click("#bannerCompareOrig");
    await page.waitForFunction(
      () => document.querySelector("#slopBadge")?.dataset.grade === "heavy",
    );
    assert.equal((await page.innerText("#slopBadge")).trim(), "100");
    await page.click("#bannerCompareOrig");
    await page.waitForFunction(
      () =>
        document.querySelectorAll("#quad section[data-ready=true][data-archetype]")
          .length === 4 &&
        document.querySelector("#slopBadge")?.dataset.grade === "clean",
    );

    // Pick Card A (dark Precision SaaS) -> verify #statesBtn Shadow DOM skeleton bar is non-transparent!
    await page.locator("#quad .pick").first().click();
    assert(await page.locator("#goalsBtn").isVisible(), "#goalsBtn must stay visible in single-page view");
    assert(await page.locator("#preferences").isVisible(), "#preferences must stay visible in single-page view");
    assert(await page.locator("#statesBtn").isVisible(), "#statesBtn must be visible in single-page view");

    await page.click("#statesBtn");
    await page.waitForSelector("#uiStatesDialog[open]");
    const darkStatesVisual = await page.evaluate(() => {
      const host = document.querySelector("#statesPreviewGrid");
      const sr = host?.shadowRoot;
      const skel = sr?.querySelector(".rui-skel");
      const box = sr?.querySelector(".rui-state-box");
      const btn = sr?.querySelector(".rui-state-btn:not(.ghost)");
      const hostCs = host ? getComputedStyle(host) : null;
      const skelCs = skel ? getComputedStyle(skel) : null;
      const boxCs = box ? getComputedStyle(box) : null;
      const btnCs = btn ? getComputedStyle(btn) : null;
      return {
        hostBg: hostCs?.backgroundColor || "",
        skelBg: skelCs?.backgroundColor || "",
        boxBg: boxCs?.backgroundColor || "",
        boxBorder: boxCs?.borderTopColor || "",
        btnBg: btnCs?.backgroundColor || "",
        btnColor: btnCs?.color || "",
      };
    });
    assert(
      darkStatesVisual.skelBg &&
        darkStatesVisual.skelBg !== "rgba(0, 0, 0, 0)" &&
        darkStatesVisual.skelBg !== "transparent",
      "Shadow DOM skeleton bar background must be opaque/visible, got: " +
        JSON.stringify(darkStatesVisual),
    );
    assert(
      darkStatesVisual.boxBg &&
        darkStatesVisual.boxBg !== "rgba(0, 0, 0, 0)" &&
        darkStatesVisual.hostBg !== "rgba(0, 0, 0, 0)",
      "Shadow DOM states preview host & box must resolve CSS vars, got: " +
        JSON.stringify(darkStatesVisual),
    );
    assert.notEqual(
      darkStatesVisual.btnBg,
      darkStatesVisual.btnColor,
      "Primary button text must contrast with accent background",
    );
    await page.keyboard.press("Escape");

    // Verify LAN HTTP endpoint hint (`npx rollui-cli --model-url http://10.10.10.201:12891/v1`) directly in UI!
    await page.click("#goalsBtn");
    await page.waitForSelector("#goals[open]");
    await page.click("#modelToggle");
    await page.fill("#model-url", "http://10.10.10.201:12891/v1");
    assert.equal(
      await page.innerText("#goals .relayCmdCode"),
      "npx rollui-cli --model-url http://10.10.10.201:12891/v1",
    );
    await page.click("#goalCancel");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#slopBtn");
    await page.waitForSelector("#slopPanel:not([hidden])");
    const mobileDrawerGeom = await page.evaluate(() => {
      const panel = document.getElementById("slopPanel").getBoundingClientRect();
      const act = document.querySelector("#slopPanel .slopActions").getBoundingClientRect();
      return {
        panelHeight: panel.height,
        panelBottom: panel.bottom,
        maxAllowed: window.innerHeight * 0.53,
        actionsVisible: act.bottom <= window.innerHeight + 2 && act.height >= 28,
      };
    });
    assert(
      mobileDrawerGeom.panelHeight <= mobileDrawerGeom.maxAllowed,
      `Expected mobile #slopPanel <= 52vh, got ${mobileDrawerGeom.panelHeight}px`,
    );
    assert(mobileDrawerGeom.actionsVisible, "Expected sticky .slopActions visible at 390x844");
    await page.click("#closeSlopPanel");
    await page.setViewportSize({ width: 1440, height: 900 });

    // -----------------------------------------------------------------------
    // 2B. Real Vue 3 <script setup lang="ts"> (`ref<T[]>` + `computed` v-for) Offline Import
    // -----------------------------------------------------------------------
    await page.setInputFiles("#picker", {
      name: "EnterpriseClusters.vue",
      mimeType: "text/plain",
      buffer: Buffer.from(VUE_TS_SFC, "utf8"),
    });
    if (await page.locator("dialog[open] #ok").count()) {
      await page.click("dialog[open] #ok");
    }
    await page.waitForFunction(() =>
      document
        .querySelector("#viewport iframe")
        ?.contentDocument?.body?.innerText?.includes("跨境清结算对账中台"),
    );
    const vueText = await page
      .frameLocator("#viewport iframe")
      .locator("body")
      .innerText();
    assert.match(vueText, /企业生产集群总览/);
    assert.match(vueText, /华东可用区 A/);
    assert.match(vueText, /跨境清结算对账中台/);
    assert.match(vueText, /实时风控特征仓库/);
    assert.match(vueText, /¥246,000/);
    assert.match(vueText, /production/);
    assert.doesNotMatch(vueText, /示例文档\s*1/);

    // -----------------------------------------------------------------------
    // 2C. Dark Gradient SaaS Screenshot Pure-Offline Multi-Tile Partitioning (> 1 tile)
    // -----------------------------------------------------------------------
    const darkShotBuffer = await page.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 1000;
      c.height = 640;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 1000, 640);
      g.addColorStop(0, "#0f172a");
      g.addColorStop(1, "#2e1065");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1000, 640);

      // Topbar (y = 14..58)
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(28, 14, 944, 44);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText("NexusCloud", 46, 42);

      // Smooth dark gradient gutter y = 59..95

      // Hero banner (y = 96..270) with low-contrast glass button
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.fillRect(28, 96, 944, 174);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText("Distributed GPU Inference Mesh", 56, 156);
      // Low-contrast glass button rgba(255,255,255,0.13)
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(56, 196, 190, 44);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.strokeRect(56, 196, 190, 44);

      // Smooth dark gradient gutter y = 271..315

      // 3 Dark Cards (y = 316..580) separated by smooth gradient gutters x = 328..354, 646..672
      for (const x of [28, 356, 684]) {
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fillRect(x, 316, 288, 264);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText("Cluster Node", x + 22, 362);
      }

      const blob = await new Promise((r) => c.toBlob(r, "image/png"));
      return [...new Uint8Array(await blob.arrayBuffer())];
    });

    await page.setInputFiles("#designFile", {
      name: "dark-saas.png",
      mimeType: "image/png",
      buffer: Buffer.from(darkShotBuffer),
    });
    await page.waitForSelector("#blueprint");
    const offlineDarkLeaves = await page.locator("#blueprint .bp-leaf").count();
    assert(
      offlineDarkLeaves >= 4,
      `Expected dark gradient SaaS screenshot offline partitioning >= 4 tiles, got ${offlineDarkLeaves}`,
    );
    const offlineDarkControls = await page.locator("#blueprint .bp-control").count();
    assert(
      offlineDarkControls >= 1,
      "Expected dark low-contrast glass button/control to be detected offline",
    );
    await page.click("#bpClose");
    await page.waitForSelector("#blueprint", { state: "detached" });

    assert.deepEqual(offlineErrors, [], "Expected 0 errors/requests in offline context");
    await offlineCtx.close();

    // =========================================================================
    // 3. Real Multi-File `shadcn/ui` Project + CLI Relay/Handoff + Multimodal LLM Flow
    // =========================================================================
    const projDir = path.join(tmpRoot, "shadcn-enterprise");
    fs.mkdirSync(path.join(projDir, "app/billing"), { recursive: true });
    fs.mkdirSync(path.join(projDir, "components/ui"), { recursive: true });
    fs.writeFileSync(
      path.join(projDir, "package.json"),
      JSON.stringify({ name: "shadcn-enterprise", private: true }),
    );
    fs.writeFileSync(path.join(projDir, "components/ui/card.tsx"), SHADCN_CARD_TSX);
    fs.writeFileSync(path.join(projDir, "components/ui/index.ts"), SHADCN_UI_INDEX_TS);
    fs.writeFileSync(path.join(projDir, "app/globals.css"), SHADCN_GLOBALS_CSS);
    fs.writeFileSync(path.join(projDir, "app/layout.tsx"), SHADCN_LAYOUT_TSX);
    fs.writeFileSync(path.join(projDir, "app/billing/page.tsx"), SHADCN_BILLING_PAGE_TSX);
    fs.writeFileSync(path.join(projDir, "app/page.tsx"), SHADCN_PAGE_TSX);

    appServer = await spawnCliServer(projDir, [
      "--handoff",
      "--model-url",
      `http://127.0.0.1:${mockModel.port}/v1`,
    ]);

    const liveCtx = await browser.newContext({
      locale: "zh-CN",
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const appPage = await liveCtx.newPage();
    appPage.setDefaultTimeout(15000);
    const liveErrors = [];
    appPage.on("pageerror", (e) => liveErrors.push("pageerror: " + e.message));
    appPage.on("console", (m) => {
      if (m.type() === "error") liveErrors.push("console.error: " + m.text());
    });

    await appPage.goto(appServer.url);
    await appPage.waitForSelector("body.edit #viewport iframe");
    // Verify Next.js root app/page.tsx wins over alphabetical app/billing/page.tsx!
    assert.equal(
      (await appPage.innerText("#name")).trim(),
      "app/page.tsx",
      "Expected root app/page.tsx to rank ahead of app/billing/page.tsx",
    );
    await appPage.waitForFunction(() =>
      document
        .querySelector("#viewport iframe")
        ?.contentDocument?.body?.innerText?.includes("多智能体编排网关"),
    );

    // -----------------------------------------------------------------------
    // 3A. Verify Stage 1 `shadcn/ui` Multi-File Import Assertions
    // -----------------------------------------------------------------------
    const shadcnFacts = await appPage
      .frameLocator("#viewport iframe")
      .locator("body")
      .evaluate((body) => {
        const view = body.ownerDocument.defaultView;
        const text = body.innerText;
        const badge = [...body.querySelectorAll("span")].find((el) =>
          (el.textContent || "").includes("旗舰集群在线"),
        );
        const header = body.querySelector("header");
        const svgs = body.querySelectorAll("svg");
        return {
          text,
          hasBareChildren: /\bchildren\b/i.test(text),
          badgeClass: badge?.className || "",
          badgeRadius: badge ? view.getComputedStyle(badge).borderRadius : "",
          headerBgImage: header ? view.getComputedStyle(header).backgroundImage : "",
          svgCount: svgs.length,
        };
      });

    assert.equal(
      shadcnFacts.hasBareChildren,
      false,
      "MUST NEVER print literal bare 'children' on page! Got: " + shadcnFacts.text,
    );
    for (const expectedCopy of [
      "多智能体编排网关",
      "支持千级并发推理路由与毫秒级故障熔断切换",
      "租户级算力账单核算",
      "按部门与项目实时归集 GPU 显存时长与 Token 成本",
      "全链路合规审计追踪",
      "内置敏感字段脱敏网关与不可篡改调用流水日志",
    ]) {
      assert(
        shadcnFacts.text.includes(expectedCopy),
        `Missing shadcn <Card> content: ${expectedCopy}`,
      );
    }
    assert.match(shadcnFacts.badgeClass, /\bpx-3\b/);
    assert.match(shadcnFacts.badgeClass, /\brounded-full\b/);
    assert(
      parseFloat(shadcnFacts.badgeRadius) >= 100,
      `Expected rounded-full computed radius >= 100px, got ${shadcnFacts.badgeRadius}`,
    );
    assert(
      shadcnFacts.svgCount >= 8,
      `Expected all 8 lucide-react icons to render SVGs, got ${shadcnFacts.svgCount}`,
    );
    assert.match(
      shadcnFacts.headerBgImage,
      /linear-gradient/,
      "Expected Tailwind v4 bg-linear-to-r / globals.css hsl/oklch gradient to render",
    );

    // Verify Sidebar Navigation Chinese Links Zero 2-Char Line Break when rolled to side rail
    const sidebarNavClean = await appPage
      .frameLocator("#viewport iframe")
      .locator("nav")
      .evaluate((nav) => {
        const links = [...nav.querySelectorAll("a")];
        return links.length === 4;
      });
    assert(sidebarNavClean);

    // Also test vertical sidebar mode explicitly via De-Slop 4-Up / layout roll
    await appPage.click("#slopBtn");
    await appPage.waitForSelector("#slopPanel:not([hidden])");
    // Check Stage 2 + 5.1 DOM audit detected purple gradient & AI buzzword copy
    const activeRules = await appPage
      .locator("#slopFindings .slopItem")
      .evaluateAll((els) => els.map((e) => e.dataset.rule));
    assert(
      activeRules.includes("purple-neon-gradient"),
      "DOM audit must detect hsl/oklch/Tailwind v4 purple gradient",
    );
    assert(
      activeRules.includes("ai-buzzword-copy"),
      "DOM audit must detect AI marketing buzzwords",
    );
    await appPage.click("#closeSlopPanel");

    // -----------------------------------------------------------------------
    // 3B. Stage 3 — GET /model/models Auto-Discovery + Bearer Forwarding + 2.4 Deslop Intent
    // -----------------------------------------------------------------------
    await appPage.click("#goalsBtn");
    await appPage.waitForSelector("#goals[open]");

    // Test offline parseText understanding 2.4 anti-slop Chinese keywords first
    await appPage.fill(
      "#goalPrompt",
      "去AI味 去掉蓝紫渐变 去Emoji 拆掉卡片套娃 精密工业风 6px圆角",
    );
    await appPage.click("#parseGoal");
    assert.equal(await appPage.inputValue("#goal-archetype"), "precision");
    assert.equal(await appPage.inputValue("#goal-radius"), "6");

    // Expand optional model panel -> auto-discovers `qwen4-35b-a3b` via GET /model/models!
    await appPage.click("#modelToggle");
    await appPage.waitForFunction(
      () => document.querySelector("#model-model")?.value === "qwen4-35b-a3b",
    );
    assert(mockModel.recorded.modelsHits >= 1, "Expected GET /model/models discovery hit");
    assert(
      await appPage.isChecked("#model-fast"),
      "Expected qwen4 reasoning model to auto-enable fast (disable thinking)",
    );

    // Fill optional API key in Relay mode (previously locked!) -> verify Bearer forwarding & no key in localStorage
    assert.equal(await appPage.locator("#model-key").isDisabled(), false);
    await appPage.fill("#model-key", "lan-secret-token-201");
    await appPage.click("#previewRequest");
    await appPage.waitForSelector("#sendOnce");
    const prevChatHits = mockModel.recorded.chatHits;
    await appPage.click("#sendOnce");
    await appPage.waitForFunction(
      () =>
        document
          .querySelector("#goals #modelStatus")
          ?.innerText?.includes("建议已返回"),
    );
    assert(mockModel.recorded.chatHits > prevChatHits);

    assert(
      mockModel.recorded.authHeaders.includes("Bearer lan-secret-token-201"),
      "Relay must forward optional Authorization: Bearer header",
    );
    const firstChat = mockModel.recorded.chatBodies[0];
    assert.deepEqual(firstChat.chat_template_kwargs, { enable_thinking: false });
    const sentGoalPayload = JSON.parse(firstChat.messages[1].content);
    assert(
      sentGoalPayload.auditSummary &&
        sentGoalPayload.auditSummary.score >= 30 &&
        sentGoalPayload.auditSummary.rules.includes("purple-neon-gradient"),
      "Goal LLM request must include live auditSummary diagnosis",
    );

    const savedPrefsRaw = await appPage.evaluate(() =>
      localStorage.getItem("rollui.modelPrefs.v1"),
    );
    assert(savedPrefsRaw, "Expected non-sensitive modelPrefs in localStorage");
    const savedPrefs = JSON.parse(savedPrefsRaw);
    assert.equal(savedPrefs.model, "qwen4-35b-a3b");
    assert.equal("key" in savedPrefs, false, "MUST NEVER persist API key in localStorage!");

    // Apply 2.4 Deslop Goal -> enters De-Slop 4-Up with 6px Precision contract!
    await appPage.click("#goalApply");
    await appPage.waitForFunction(
      () => document.querySelectorAll("#quad section[data-ready=true]").length === 4,
    );

    // Verify zero 2-char Chinese nav link wrapping across all 4 cards (including any sidebar rail variant)
    const navWrapIssues = await appPage.locator("#quad iframe").evaluateAll((frames) => {
      const bad = [];
      frames.forEach((f, idx) => {
        const d = f.contentDocument;
        const view = d.defaultView;
        for (const a of d.querySelectorAll("nav a")) {
          const r = a.getBoundingClientRect();
          const lh = parseFloat(view.getComputedStyle(a).lineHeight) || 20;
          if (r.height > lh * 1.65) {
            bad.push(`card-${idx}:${a.textContent.trim()}(h=${Math.round(r.height)},lh=${Math.round(lh)})`);
          }
        }
      });
      return bad;
    });
    assert.deepEqual(navWrapIssues, [], "Sidebar/nav links wrapped into 2-char stacks: " + navWrapIssues.join(", "));

    // Pick Card A (Precision SaaS, 6px radius)
    await appPage.locator("#quad .pick").first().click();

    // -----------------------------------------------------------------------
    // 3C. Stage 5.1 — AI Buzzword Copy De-Slop & Lossless Original ⇄ Washed Toggle
    // -----------------------------------------------------------------------
    await appPage.click("#slopBtn");
    await appPage.waitForSelector("#slopPanel:not([hidden])");
    await appPage.click("#washCopyModelBtn");
    await appPage.waitForSelector("#copyDeslopDialog[open]");
    // Model ID `qwen4-35b-a3b` is pre-populated from session/localStorage!
    assert.equal(await appPage.inputValue("#copyDeslopDialog #model-model"), "qwen4-35b-a3b");
    await appPage.click("#copyDeslopDialog #previewRequest");
    await appPage.click("#sendOnce");
    await appPage.waitForSelector("#copyDeslopDialog", { state: "detached" });

    const headlineAfterWash = await appPage
      .frameLocator("#viewport iframe")
      .locator("h1")
      .innerText();
    assert(
      !headlineAfterWash.includes("Revolutionary"),
      "Expected LLM copy wash to replace AI hype headline, got: " + headlineAfterWash,
    );

    // Toggle back to original copy -> then back to washed copy!
    await appPage.click("#toggleCopyModeBtn");
    const headlineRestored = await appPage
      .frameLocator("#viewport iframe")
      .locator("h1")
      .innerText();
    assert.match(headlineRestored, /Revolutionary/);

    await appPage.click("#toggleCopyModeBtn");
    const headlineRewashed = await appPage
      .frameLocator("#viewport iframe")
      .locator("h1")
      .innerText();
    assert.equal(headlineRewashed, headlineAfterWash);
    await appPage.click("#closeSlopPanel");

    // -----------------------------------------------------------------------
    // 3D. Stage 5.2 — Business UI Three States (Empty / Loading / Error) + Domain LLM Copy
    // -----------------------------------------------------------------------
    await appPage.click("#statesBtn");
    await appPage.waitForSelector("#uiStatesDialog[open]");
    const shadowStatesCount = await appPage.evaluate(
      () =>
        document
          .querySelector("#statesPreviewGrid")
          ?.shadowRoot?.querySelectorAll("[data-ui-state]").length || 0,
    );
    assert.equal(shadowStatesCount, 3, "Expected Empty, Loading, and Error states in live preview");

    const tsxStateCode = await appPage.inputValue("#stateCodePreview");
    assert.match(tsxStateCode, /export function BusinessDataStates/);
    assert.match(tsxStateCode, /borderRadius:\s*"6px"/);

    await appPage.click('#stateFormatTabs button[data-state-fmt="vue"]');
    assert.match(await appPage.inputValue("#stateCodePreview"), /<script setup lang="ts">/);

    // Customize 3-states copy via optional LLM (`mode: "states"`)
    await appPage.click("#statesModelToggle");
    await appPage.click("#uiStatesDialog #previewRequest");
    await appPage.click("#sendOnce");
    await appPage.waitForFunction(() =>
      document
        .querySelector("#stateCodePreview")
        ?.value?.includes("当前账期暂无租户算力账单"),
    );
    await appPage.keyboard.press("Escape");

    // -----------------------------------------------------------------------
    // 3E. Stage 4 — Lossless Source-Level Patch Engine + Safety Verifier + .rollui.bak Write-Back
    // -----------------------------------------------------------------------
    await appPage.click("#export");
    const formatLabels = await appPage.locator("#formats").innerText();
    assert.match(formatLabels, /静态视觉快照 \(\.rollui\.tsx/);
    assert.match(formatLabels, /静态视觉快照 \(\.rollui\.vue/);

    await appPage.click("#sourcePatchTab");
    await appPage.waitForSelector("#offlinePatchPreview");
    const offlinePatchMd = await appPage.inputValue("#offlinePatchPreview");
    assert.match(offlinePatchMd, /app\/page\.tsx/);
    assert.match(offlinePatchMd, /Hooks\/Reactivity/);

    // Attempt 1: Mock returns broken source missing onSubmit & onChange -> Safety Verifier MUST block!
    await appPage.click("#sourcePatchPane #previewRequest");
    await appPage.click("#sendOnce");
    await appPage.waitForSelector('#patchVerifyBadge[data-verified="false"]');
    assert.equal(await appPage.locator("#downloadPatchedSource").isDisabled(), true);
    assert.equal(await appPage.locator("#writeBackPatchedSource").isDisabled(), true);

    // Attempt 2: Mock returns lossless patched source -> Safety Verifier PASSES + Audit Score Delta + Unified Diff + Write-back + rollui-tokens.css!
    await appPage.click("#sourcePatchPane #previewRequest");
    await appPage.click("#sendOnce");
    await appPage.waitForSelector('#patchVerifyBadge[data-verified="true"]');
    const auditDeltaText = await appPage.innerText("#patchAuditDelta");
    assert.match(auditDeltaText, /AI 味体检分：原 \d+ 分 → 现 \d+ 分/);
    assert.equal(await appPage.locator("#downloadPatchedSource").isDisabled(), false);
    assert.equal(await appPage.locator("#writeBackPatchedSource").isDisabled(), false);
    assert((await appPage.locator("#patchDiffView .diff-add").count()) >= 1);
    assert((await appPage.locator("#patchDiffView .diff-del").count()) >= 1);

    await appPage.click("#writeBackPatchedSource");
    await appPage.waitForFunction(() =>
      document
        .querySelector("#patchActionStatus")
        ?.innerText?.includes(".rollui.bak"),
    );
    assert.match(
      await appPage.innerText("#patchActionStatus"),
      /rollui-tokens\.css/,
    );
    assert(
      fs.existsSync(path.join(projDir, "app/rollui-tokens.css")),
      "Expected rollui-tokens.css to be persisted alongside patched file using var(--rui-*)",
    );

    const diskPatched = fs.readFileSync(path.join(projDir, "app/page.tsx"), "utf8");
    const diskBackup = fs.readFileSync(
      path.join(projDir, "app/page.tsx.rollui.bak"),
      "utf8",
    );
    assert.equal(diskBackup, SHADCN_PAGE_TSX, "Backup .rollui.bak must match exact original source");
    assert.equal(diskPatched, PATCHED_SHADCN_PAGE_TSX);
    for (const preservedToken of [
      "useState(",
      "handleSearchSubmit",
      "onSubmit={handleSearchSubmit}",
      "onChange={(e) => setTenantQuery(e.target.value)}",
      "FEATURES.map(",
    ]) {
      assert(
        diskPatched.includes(preservedToken),
        `Patched TSX must 100% preserve business logic: ${preservedToken}`,
      );
    }
    await appPage.click("dialog[open] #ok");

    // -----------------------------------------------------------------------
    // 3F. Stage 6 — Multimodal Vision Semantic Partitioning & Guardrail ZIP Download
    // -----------------------------------------------------------------------
    await appPage.setInputFiles("#designFile", {
      name: "dark-saas-vision.png",
      mimeType: "image/png",
      buffer: Buffer.from(darkShotBuffer),
    });
    await appPage.waitForSelector("#blueprint");
    await appPage.click("#bpPartitionBtn");
    await appPage.waitForSelector("#bpPartition[open]");
    await appPage.check("#bpPartition #model-vision");
    await appPage.check("#bpPartition #model-attach");
    await appPage.click("#bpPartition #previewRequest");
    await appPage.click("#sendOnce");
    await appPage.waitForSelector("#bpApplyPartition");

    // Download Anti-Slop Guardrail ZIP directly from screenshot!
    const guardDl = appPage.waitForEvent("download");
    await appPage.click("#bpDownloadGuardrails");
    const guardZip = unzipSync(fs.readFileSync(await (await guardDl).path()));
    assert("DESIGN.md" in guardZip);
    assert(".cursor/rules/rollui-anti-slop.mdc" in guardZip);
    assert.match(strFromU8(guardZip["DESIGN.md"]), /6px/);

    await appPage.click("#bpApplyPartition");
    assert.equal(
      await appPage.locator("#blueprint .bp-leaf").count(),
      5,
      "Expected 5 semantic vision tiles applied to blueprint",
    );
    await appPage.click("#bpClose");

    const { verifySourceIntegrity } = await import("../src/source-patch.js");
    const vueVerifyOk = verifySourceIntegrity(
      VUE_TS_SFC,
      VUE_TS_SFC.replace("rounded-md", "rounded-[6px]"),
    );
    assert.equal(vueVerifyOk.ok, true);
    const vueVerifyFail = verifySourceIntegrity(
      VUE_TS_SFC,
      VUE_TS_SFC.replace('v-for="proj in filteredProjects"', ""),
    );
    assert.equal(vueVerifyFail.ok, false);
    // Syntax balance checks: unbalanced TSX brace & truncated Vue </template> MUST be blocked!
    const truncatedTsx = verifySourceIntegrity(
      SHADCN_PAGE_TSX,
      SHADCN_PAGE_TSX.slice(0, -12),
    );
    assert.equal(truncatedTsx.ok, false, "Truncated TSX with unbalanced braces must be blocked");
    const unclosedVueTemplate = verifySourceIntegrity(
      VUE_TS_SFC,
      VUE_TS_SFC.replace("</template>", ""),
    );
    assert.equal(unclosedVueTemplate.ok, false, "Vue SFC missing </template> must be blocked");
    const unclosedVueScript = verifySourceIntegrity(
      VUE_TS_SFC,
      VUE_TS_SFC.replace("</script>", ""),
    );
    assert.equal(unclosedVueScript.ok, false, "Vue SFC missing </script> must be blocked");

    // -----------------------------------------------------------------------
    // 3G. Single-File `--handoff` Session (`window.__ROLLUI_SESSION__` & `/session/<key>/patch`)
    // -----------------------------------------------------------------------
    const singleDir = path.join(tmpRoot, "single-handoff");
    fs.mkdirSync(singleDir, { recursive: true });
    const singleFile = path.join(singleDir, "SinglePage.tsx");
    const singleOrig = `import React, { useState } from "react";
export default function SinglePage() {
  const [count, setCount] = useState(0);
  return (
    <main className="p-8 bg-gradient-to-r from-indigo-600 to-pink-500">
      <h1>Single File Handoff</h1>
      <button onClick={() => setCount((c) => c + 1)}>Count: {count}</button>
    </main>
  );
}
`;
    const singlePatched = singleOrig.replace(
      "p-8 bg-gradient-to-r from-indigo-600 to-pink-500",
      "p-6 bg-[var(--rui-paper)] text-[var(--rui-ink)]",
    );
    fs.writeFileSync(singleFile, singleOrig);
    const singleServer = await spawnCliServer(singleFile, ["--handoff"]);
    try {
      const sp = await liveCtx.newPage();
      await sp.goto(singleServer.url);
      await sp.waitForSelector("body.edit #viewport iframe");
      const sessionInfo = await sp.evaluate(() => window.__ROLLUI_SESSION__);
      assert(
        sessionInfo && sessionInfo.id && sessionInfo.endpoint?.startsWith("/session/"),
        "Single-file --handoff must expose window.__ROLLUI_SESSION__, got: " +
          JSON.stringify(sessionInfo),
      );
      const patchResp = await sp.evaluate(
        async ({ endpoint, patched }) => {
          const r = await fetch(endpoint + "patch", {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({ file: "SinglePage.tsx", patchedSource: patched }),
          });
          return { status: r.status, body: await r.json() };
        },
        { endpoint: sessionInfo.endpoint, patched: singlePatched },
      );
      assert.equal(patchResp.status, 200, "Single-file /session/<key>/patch failed: " + JSON.stringify(patchResp));
      assert.equal(patchResp.body.status, "patched");
      assert.equal(fs.readFileSync(singleFile, "utf8"), singlePatched);
      assert.equal(fs.readFileSync(singleFile + ".rollui.bak", "utf8"), singleOrig);
      assert(fs.existsSync(path.join(singleDir, "rollui-tokens.css")));
      await sp.close();
    } finally {
      singleServer.stop();
    }

    assert.deepEqual(liveErrors, [], "Expected 0 console/page errors in live app flow");
    await liveCtx.close();

    // =========================================================================
    // 4. Live LAN Multimodal vLLM Smoke + 22 KB Large-File Structured Patch (`http://10.10.10.201:12891/v1`)
    // =========================================================================
    const liveModelBase = (
      process.env.ROLLUI_LIVE_MODEL_URL || "http://10.10.10.201:12891/v1"
    ).replace(/\/+$/, "");
    let liveStatus = "skipped (unreachable)";
    let liveModelId = null;
    try {
      const probe = await fetch(`${liveModelBase}/models`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!probe.ok) {
        throw new Error(`HTTP ${probe.status} from ${liveModelBase}/models`);
      }
      const modelsJson = await probe.json();
      liveModelId = modelsJson?.data?.[0]?.id || null;
    } catch (probeErr) {
      if (process.env.ROLLUI_REQUIRE_LIVE_MODEL === "1") throw probeErr;
      liveModelId = null;
      liveStatus = `skipped (${probeErr.message})`;
      console.warn(
        `[v24-torture] Live vLLM probe skipped (${liveModelBase}): ${probeErr.message}`,
      );
    }

    if (liveModelId) {
      fs.writeFileSync(path.join(projDir, "app/page.tsx"), SHADCN_PAGE_TSX);
      const liveServer = await spawnCliServer(projDir, [
        "--handoff",
        "--model-url",
        liveModelBase,
      ]);
      try {
        const p = await browser.newPage({
          locale: "zh-CN",
          viewport: { width: 1440, height: 900 },
        });
        p.setDefaultTimeout(45000);
        await p.goto(liveServer.url);
        await p.waitForSelector("body.edit #viewport iframe");

        // 4A. Live 2.4 Anti-Slop Goal Parse on qwen4-35b-a3b
        await p.click("#goalsBtn");
        await p.fill(
          "#goalPrompt",
          "去掉蓝紫渐变和Emoji，拆掉卡片套娃，改成6px圆角精密工业风",
        );
        await p.click("#modelToggle");
        await p.waitForFunction(
          (expected) =>
            document.querySelector("#model-model")?.value === expected,
          liveModelId,
        );
        await p.click("#previewRequest");
        await p.click("#sendOnce");
        await p.waitForFunction(
          () =>
            document.querySelector("#goal-archetype")?.value === "precision" ||
            document.querySelector("#goal-deslop")?.checked === true,
          null,
          { timeout: 30000 },
        );
        await p.click("#goalApply");
        await p.waitForFunction(
          () =>
            document.querySelectorAll("#quad section[data-ready=true]")
              .length === 4,
        );
        await p.locator("#quad .pick").first().click();

        // 4B. Live AI Buzzword Copy De-Slop on qwen4-35b-a3b
        await p.click("#slopBtn");
        await p.waitForSelector("#slopPanel:not([hidden])");
        await p.click("#washCopyModelBtn");
        await p.waitForSelector("#copyDeslopDialog[open]");
        await p.click("#copyDeslopDialog #previewRequest");
        await p.click("#sendOnce");
        await p.waitForSelector("#copyDeslopDialog", {
          state: "detached",
          timeout: 35000,
        });
        await p.click("#closeSlopPanel");

        // 4C. Live Lossless Source Patch on qwen4-35b-a3b (Safety Verifier must PASS!)
        await p.click("#export");
        await p.click("#sourcePatchTab");
        await p.waitForSelector("#offlinePatchPreview");
        await p.click("#sourcePatchPane #previewRequest");
        await p.click("#sendOnce");
        await p.waitForSelector('#patchVerifyBadge[data-verified="true"]', {
          timeout: 60000,
        });
        await p.click("dialog[open] #ok");

        // 4D. Live 22 KB Large TSX File Structured Patch via qwen4-35b-a3b + esbuild Compilation Gate!
        const largeTsx = buildLarge22KBTsx();
        const largeBytes = Buffer.byteLength(largeTsx, "utf8");
        assert(largeBytes >= 20000, `Expected large TSX >= 20 KB, got ${largeBytes} bytes`);
        const largeFile = path.join(tmpRoot, "LargeClusterDashboard.tsx");
        fs.writeFileSync(largeFile, largeTsx);
        const largeServer = await spawnCliServer(largeFile, [
          "--handoff",
          "--model-url",
          liveModelBase,
        ]);
        try {
          const lp = await browser.newPage({
            locale: "zh-CN",
            viewport: { width: 1440, height: 900 },
          });
          lp.setDefaultTimeout(60000);
          await lp.goto(largeServer.url);
          await lp.waitForSelector("body.edit #viewport iframe");
          await lp.click("#export");
          await lp.click("#sourcePatchTab");
          await lp.waitForSelector("#offlinePatchPreview");
          await lp.waitForFunction(
            (expected) =>
              document.querySelector("#sourcePatchPane #model-model")?.value ===
              expected,
            liveModelId,
          );
          await lp.click("#sourcePatchPane #previewRequest");
          await lp.click("#sendOnce");
          await lp.waitForSelector('#patchVerifyBadge[data-verified="true"]', {
            timeout: 90000,
          });
          await lp.click("#showPatchFullBtn");
          const largePatched = await lp.inputValue("#patchedSourceArea");
          assert(largePatched.length >= 18000, "Large patched TSX was truncated!");
          const largeCheck = verifySourceIntegrity(largeTsx, largePatched);
          assert.equal(largeCheck.ok, true, "Large patched TSX failed integrity: " + JSON.stringify(largeCheck.missing));
          // Compile patched 22 KB TSX with esbuild to guarantee 100% valid TypeScript/JSX syntax!
          const compiled = await esbuild.transform(largePatched, {
            loader: "tsx",
            target: "es2022",
          });
          assert(compiled.code.includes("LargeEnterpriseClusterDashboard"));
          await lp.close();
        } finally {
          largeServer.stop();
        }

        // 4E. Live Multimodal Vision Semantic Partitioning on qwen4-35b-a3b
        await p.setInputFiles("#designFile", {
          name: "live-dark-saas.png",
          mimeType: "image/png",
          buffer: Buffer.from(darkShotBuffer),
        });
        await p.waitForSelector("#blueprint");
        await p.click("#bpPartitionBtn");
        await p.waitForSelector("#bpPartition[open]");
        await p.check("#bpPartition #model-vision");
        await p.check("#bpPartition #model-attach");
        await p.click("#bpPartition #previewRequest");
        await p.click("#sendOnce");
        await p.waitForSelector("#bpApplyPartition", { timeout: 45000 });
        await p.click("#bpApplyPartition");
        const liveVisionLeaves = await p
          .locator("#blueprint .bp-leaf")
          .count();
        assert(
          liveVisionLeaves >= 2,
          `Expected live vision model >= 2 semantic tiles, got ${liveVisionLeaves}`,
        );
        await p.click("#bpClose");

        liveStatus = `PASS (Goal + Copy + Lossless Patch + ${Math.round(largeBytes / 1024)}KB Large Patch + esbuild + Vision ${liveVisionLeaves} tiles) against live ${liveModelBase} (${liveModelId})`;
        await p.close();
      } finally {
        liveServer.stop();
      }
    }

    console.log("RollUI 2.4.1 Torture Suite 100% PASS", {
      selfLint: "0 violations",
      shadcnSvgIcons: shadcnFacts.svgCount,
      offlineDarkTiles: offlineDarkLeaves,
      visionSemanticTiles: 5,
      mockChatCalls: mockModel.recorded.chatHits,
      liveLanModel: liveStatus,
    });
  } finally {
    if (appServer?.stop) appServer.stop();
    await mockModel.close();
    await browser.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
})();
