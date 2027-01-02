import { add, windowFor } from "./handoff.js";
import { english } from "./i18n.js";
import { endpoint, requester } from "./model-provider.js";

const say = (zh, en) => (english() ? en : zh);
const PREFS_KEY = "rollui.modelPrefs.v1";

function loadSavedPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return {
      model: typeof parsed.model === "string" ? parsed.model.slice(0, 128) : "",
      vision: typeof parsed.vision === "boolean" ? parsed.vision : false,
      fast: typeof parsed.fast === "boolean" ? parsed.fast : false,
      json: typeof parsed.json === "boolean" ? parsed.json : true,
    };
  } catch {
    return {};
  }
}

function savePrefs({ model, vision, fast, json }) {
  try {
    // Strictly persist ONLY non-sensitive preferences — NEVER store API key.
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        model: typeof model === "string" ? model.slice(0, 128) : "",
        vision: !!vision,
        fast: !!fast,
        json: json !== false,
      }),
    );
  } catch {}
}

function clearSavedPrefs() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {}
}

export function isReasoningModelId(id = "") {
  return /(?:qwen|deepseek|r1|qwq|\bqw)/i.test(id);
}

export function lanRelayCommand(rawUrl = "") {
  try {
    const u = new URL(rawUrl.trim());
    const h = u.hostname.toLowerCase();
    if (
      u.protocol === "http:" &&
      (/^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d+\.\d+$/.test(
        h,
      ) ||
        h === "host.docker.internal" ||
        /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.local$/.test(h))
    ) {
      return `npx rollui-cli --model-url ${u.origin}/v1`;
    }
  } catch {}
  return null;
}

let relayUrl;
export function setRelay(url) {
  relayUrl = url;
  session = defaults();
}
const defaults = () => {
  const saved = loadSavedPrefs();
  const model = saved.model || "";
  return {
    url: relayUrl || "http://127.0.0.1:11434/v1/chat/completions",
    model,
    key: "",
    vision: !!saved.vision,
    fast: saved.fast ?? isReasoningModelId(model),
    json: saved.json ?? true,
  };
};
let session = defaults();
let listCounter = 0;

export function modelPanel(d, host, makePayload, receive, review = false) {
  const details = review ? add(host, "details", null, "modelPanel") : host;
  if (review)
    add(
      details,
      "summary",
      say("可选 · 请模型解释取舍", "Optional · explain trade-offs"),
    );
  add(
    details,
    "p",
    say(
      "本机可用 HTTP，云端需 HTTPS。仅支持兼容 Chat Completions 的完整地址。密钥仅保留在当前页面内存。",
      "Use a local HTTP or remote HTTPS Chat Completions URL. Keys stay in this page’s memory only.",
    ),
  );
  const form = add(details, "div", null, "modelConfig");
  function field(id, label, type = "text") {
    const l = add(form, "label", label);
    const el = add(l, "input", null, "model-" + id);
    el.type = type;
    el.autocomplete = "off";
    el.spellcheck = false;
    if (type === "checkbox") el.checked = !!session[id];
    else el.value = session[id] || "";
    return el;
  }
  const url = field("url", say("服务地址", "Endpoint"), "url");
  const model = field("model", say("模型名", "Model"));
  model.placeholder = "Model ID (e.g. qwen4-35b-a3b)";
  const datalistId = "rolluiModelList" + ++listCounter;
  const datalist = add(details, "datalist", null, datalistId);
  model.setAttribute("list", datalistId);

  const key = field("key", say("密钥（可空）", "Key (optional)"), "password");
  const json = field("json", say("支持 JSON 模式", "JSON mode"), "checkbox");
  const vision = field(
    "vision",
    say("支持图片", "Vision supported"),
    "checkbox",
  );
  const fast = field(
    "fast",
    say("推理模型 · 关闭思考", "Disable thinking (fast)"),
    "checkbox",
  );
  const attach = field(
    "attach",
    say("发送当前裁剪图", "Send current crop"),
    "checkbox",
  );
  const noImageMode =
    review || host.dataset?.noImage === "true";
  if (noImageMode) vision.parentNode.hidden = attach.parentNode.hidden = true;

  const notice = add(
    details,
    "p",
    say(
      "此服务使用本机明文 HTTP 转发。请只在可信局域网使用。",
      "This service uses local plain HTTP relay. Use only on a trusted LAN.",
    ),
  );
  const viaRelay = () =>
    !!(
      relayUrl &&
      url.value
        .trim()
        .replace(/\/v1\/?$/, "/v1/chat/completions") === relayUrl
    );
  const status = add(details, "p", null, "modelStatus");
  status.role = "status";

  const discoverBtn = add(
    details,
    "button",
    say("自动获取模型", "Fetch models"),
    "discoverModels",
  );
  discoverBtn.type = "button";
  const send = add(
    details,
    "button",
    review
      ? say("预览评审请求", "Preview review request")
      : say("预览解析请求", "Preview request"),
    "previewRequest",
  );
  const stop = add(
    details,
    "button",
    say("取消请求", "Cancel request"),
    "abortRequest",
  );
  const clear = add(
    details,
    "button",
    say("断开并清除密钥", "Disconnect & clear key"),
    "clearModel",
  );
  const client = requester();
  let pending = false,
    discovering = false,
    revision = 0;

  function renderLanHint(cmd) {
    status.replaceChildren();
    status.append(
      say(
        "浏览器拦截了局域网 HTTP 请求，请在终端运行本机转发：",
        "Browser blocked LAN HTTP. Start local relay: ",
      ),
    );
    const code = add(status, "code", cmd);
    code.className = "relayCmdCode";
    const copyBtn = add(
      status,
      "button",
      say("复制命令", "Copy command"),
    );
    copyBtn.type = "button";
    copyBtn.className = "copyRelayCmd";
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(cmd);
        copyBtn.textContent = say("已复制", "Copied");
      } catch {
        copyBtn.textContent = cmd;
      }
    };
  }

  function syncPrefs() {
    session = {
      ...session,
      url: url.value.trim() || session.url,
      model: model.value.trim(),
      key: key.value.trim(),
      json: json.checked,
      vision: vision.checked,
      fast: fast.checked,
    };
    savePrefs(session);
  }

  function ready() {
    notice.hidden = !viaRelay();
    attach.disabled = !vision.checked || noImageMode;
    if (attach.disabled) attach.checked = false;
    discoverBtn.disabled = pending || discovering || !url.value.trim();
    send.disabled = pending || !model.value.trim() || !url.value.trim();
    stop.hidden = !pending;
  }

  async function discoverModels(silent = false) {
    if (discovering || !url.value.trim()) return;
    let targetUrl = null;
    const headers = {};
    if (viaRelay()) {
      targetUrl = "/model/models";
      headers["X-RollUI-Model"] = "confirmed";
    } else {
      const lanCmd = lanRelayCommand(url.value);
      if (lanCmd) {
        if (!silent) renderLanHint(lanCmd);
        return;
      }
      try {
        const ep = endpoint(url.value);
        targetUrl = ep.replace(/\/chat\/completions\/?$/, "/models");
      } catch {
        if (!silent)
          status.textContent = say(
            "请先填写有效的本地或 HTTPS /v1 服务地址",
            "Enter a valid local or HTTPS /v1 endpoint first",
          );
        return;
      }
    }
    if (key.value.trim()) headers.Authorization = "Bearer " + key.value.trim();
    discovering = true;
    ready();
    if (!silent) status.textContent = say("正在获取模型列表…", "Fetching models…");
    try {
      const res = await fetch(targetUrl, {
        method: "GET",
        headers,
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
      });
      if (!res.ok) throw Error("HTTP " + res.status);
      const body = await res.json();
      const list = Array.isArray(body?.data)
        ? body.data
        : Array.isArray(body?.models)
          ? body.models
          : [];
      const ids = list
        .map((item) => (typeof item === "string" ? item : item?.id || item?.name))
        .filter((id) => typeof id === "string" && id.trim())
        .map((id) => id.trim());
      datalist.replaceChildren();
      for (const id of ids) {
        const opt = document.createElement("option");
        opt.value = id;
        datalist.append(opt);
      }
      if (ids.length) {
        if (!model.value.trim() && (ids.length === 1 || !silent)) {
          model.value = ids[0];
        }
        if (isReasoningModelId(model.value)) fast.checked = true;
        syncPrefs();
        if (!silent || ids.length >= 1) {
          status.textContent = say(
            `已发现 ${ids.length} 个模型：${ids.slice(0, 4).join(", ")}`,
            `Found ${ids.length} model(s): ${ids.slice(0, 4).join(", ")}`,
          );
        }
      } else if (!silent) {
        status.textContent = say("未返回可用模型 ID", "No model IDs returned");
      }
    } catch {
      if (!silent) {
        status.textContent = say(
          "无法获取模型列表，请手动填写模型名",
          "Could not fetch models. Enter model ID manually.",
        );
      }
    } finally {
      discovering = false;
      ready();
    }
  }

  discoverBtn.onclick = () => discoverModels(false);

  model.addEventListener("input", () => {
    if (isReasoningModelId(model.value)) fast.checked = true;
    syncPrefs();
    ready();
  });
  for (const box of [json, vision, fast]) {
    box.addEventListener("change", () => {
      syncPrefs();
      ready();
    });
  }

  function cancel() {
    revision++;
    client.cancel();
    if (pending) status.textContent = say("已取消", "Cancelled");
    pending = false;
    ready();
  }
  url.oninput = () => {
    key.value = "";
    const lanCmd = !viaRelay() && lanRelayCommand(url.value);
    if (lanCmd) renderLanHint(lanCmd);
    ready();
  };
  d.addEventListener("close", cancel);
  d.addEventListener("input", (e) => {
    if (!details.contains(e.target)) cancel();
  });
  d.addEventListener("change", (e) => {
    if (!details.contains(e.target)) cancel();
  });
  d.addEventListener("drop", cancel);
  d.addEventListener("click", (e) => {
    if (e.target.closest("button") && !details.contains(e.target)) cancel();
  });
  stop.onclick = cancel;
  clear.onclick = () => {
    cancel();
    clearSavedPrefs();
    session = defaults();
    key.value = model.value = "";
    url.value = session.url;
    vision.checked = attach.checked = fast.checked = false;
    json.checked = true;
    status.textContent = say("已断开", "Disconnected");
    ready();
  };
  ready();

  // Automatically discover hosted model IDs when connected via local --model-url relay
  if (viaRelay() && !model.value.trim()) {
    queueMicrotask(() => {
      if (details.isConnected) discoverModels(true);
    });
  }
  if (details.tagName === "DETAILS") {
    details.addEventListener("toggle", () => {
      if (details.open && viaRelay() && !model.value.trim())
        discoverModels(true);
    });
  }

  send.onclick = () => {
    try {
      const lanCmd = !viaRelay() && lanRelayCommand(url.value);
      if (lanCmd) {
        renderLanHint(lanCmd);
        return;
      }
      const config = {
        url: viaRelay() ? relayUrl : endpoint(url.value),
        relay: !!viaRelay(),
        fast: fast.checked,
        model: model.value.trim(),
        key: key.value.trim(),
        json: json.checked,
        vision: vision.checked,
      };
      const payload = makePayload(attach.checked);
      if (attach.checked && !payload.image) {
        status.textContent = say(
          "请先载入一张参考图",
          "Load a reference image first",
        );
        return;
      }
      const specialMode = ["review", "patch", "copy", "states", "partition"].includes(
        payload.mode,
      );
      if (!specialMode && !payload.data.text && !payload.image) {
        status.textContent = say(
          "请填写目标或选择图片",
          "Add text or a crop first",
        );
        return;
      }
      if (payload.mode === "partition" && !payload.image) {
        status.textContent = say(
          "请勾选「支持图片」与「发送整张设计图」",
          "Enable Vision supported and Send full design first",
        );
        return;
      }
      const preview = windowFor(
        "sendPreview",
        say("确认发送内容", "Confirm request"),
      );
      add(
        preview,
        "p",
        config.model +
          " · " +
          config.url +
          (config.relay
            ? say(" · 本机转发，明文 HTTP", " · local relay, plain HTTP")
            : ""),
      );
      add(preview, "pre", JSON.stringify(payload.data, null, 2));
      if (payload.image) {
        const img = add(preview, "img");
        img.src = payload.image;
        img.alt = say("将发送的图像区域", "Image to send");
      }
      add(
        preview,
        "p",
        (payload.image
          ? say("附上方图片。", "Includes the image above. ")
          : say("不附图片。", "No image. ")) +
          (payload.mode === "patch"
            ? say(
                "此模式将发送上方所选单文件源码与 RollUI 设计契约用于无损样式回写，不含密钥与其他未选文件。",
                "Sends the selected file’s source and RollUI Design Contract for lossless styling rewrite. No keys or other files.",
              )
            : payload.mode === "copy" || payload.mode === "states"
              ? say(
                  "仅发送上方展示的界面短句用于文案改写，不含脚本与存档。",
                  "Sends only the short UI strings shown above. No scripts or archives.",
                )
              : say(
                  "另附格式说明，不含项目源码、页面正文或存档。",
                  "Format instructions included. No project source, page copy or archive.",
                )),
      );
      const foot = add(preview, "footer");
      add(foot, "button", say("返回", "Back")).onclick = () => preview.close();
      const yes = add(
        foot,
        "button",
        say("仅发送一次", "Send once"),
        "sendOnce",
      );
      yes.className = "primary";
      yes.onclick = async () => {
        const run = ++revision;
        preview.close();
        pending = true;
        session = config;
        savePrefs(config);
        ready();
        status.textContent = say("正在请求…", "Requesting…");
        try {
          const result = await client.run(config, payload);
          if (!result || !d.open || run !== revision) return;
          receive(result, payload);
          status.textContent = say(
            "建议已返回，请核对后确认。",
            "Suggestions ready for review.",
          );
        } catch (e) {
          status.textContent =
            e.message === "length"
              ? say(
                  "输出已截断。若服务支持，可勾选关闭思考后再试。",
                  "Output truncated. Try disabling thinking if supported.",
                )
              : e.message === "timeout"
                ? say(
                    "请求超时，原方案已保留",
                    "Timeout. Your designs are unchanged.",
                  )
                : say(
                    "请求或格式无效。请检查服务、跨域与能力，或导入助手文件。",
                    "Request or format error. Check CORS and capabilities or import a file.",
                  );
          if (location.protocol === "file:" && e.message === "Failed to fetch")
            status.textContent += say(
              " 若服务拒绝本地文件，请在项目根目录运行 node bin/rollui.cjs，从本机地址打开。",
              " If the server blocks file URLs, run node bin/rollui.cjs in the project root and open the local URL.",
            );
        } finally {
          if (revision === run) {
            pending = false;
            ready();
          }
        }
      };
    } catch {
      const lanCmd = !viaRelay() && lanRelayCommand(url.value);
      if (lanCmd) renderLanHint(lanCmd);
      else
        status.textContent =
          /^http:\/\//i.test(url.value) && !viaRelay()
            ? say(
                "局域网 HTTP 请用 npx rollui-cli --model-url 服务地址 启动本机转发，地址以 /v1 结尾。",
                "For LAN HTTP, start npx rollui-cli --model-url URL with a /v1 URL.",
              )
            : say(
                "请核对完整地址和请求内容",
                "Check the endpoint and request.",
              );
    }
  };
}
