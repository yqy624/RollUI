// This function also runs in downloaded design demos. Keep it self-contained.
// All DOM from the imported page is untrusted. Never run handlers or navigate.
export function interact(root, host, slot = 0, options = {}) {
  const doc = root.ownerDocument || root;
  const en = options.en ?? doc.documentElement.lang.startsWith("en");
  const s = (zh, enText) => (en ? enText : zh);
  const names = [
    s("即时反馈", "Instant"),
    s("确认操作", "Confirm"),
    s("侧栏详情", "Details"),
    s("操作记录", "Activity"),
  ];
  const history = [];
  const marks = new Map();
  let timer,
    busy = false,
    layer;
  const alive = () =>
    host.isConnected &&
    root.isConnected &&
    (doc === document ||
      (doc.defaultView?.frameElement?.isConnected &&
        doc.defaultView.frameElement.contentDocument === doc));
  const make = (tag, parent, text) => {
    const el = host.ownerDocument.createElement(tag);
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  };
  const close = () => {
    layer?.remove();
    layer = null;
  };
  function show(
    text,
    { kind = "done", ok, again, image, commands = [], summary } = {},
  ) {
    if (!alive()) return;
    close();
    if (kind === "done" || kind === "error") {
      history.unshift(text);
      history.length = Math.min(4, history.length);
    }
    layer = make("div", host);
    layer.className = "rui-response";
    layer.dataset.variant = slot;
    const shadow = layer.attachShadow({ mode: "open" });
    layer.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });
    const rail = slot === 2 && kind !== "confirm";
    const center = kind === "confirm" || slot === 1;
    const bottom = slot === 3 && !center;
    layer.style.cssText =
      "position:" +
      (host === doc.body ? "fixed" : "absolute") +
      ";inset:0;z-index:35;pointer-events:none;display:grid;padding:8px;box-sizing:border-box;place-items:" +
      (center
        ? "center"
        : rail
          ? "stretch end"
          : bottom
            ? "end stretch"
            : "end center") +
      ";" +
      (center ? "background:#1b1c2444;pointer-events:auto;" : "");
    make(
      "style",
      shadow,
      `
      *{box-sizing:border-box}
      aside{pointer-events:auto;align-self:${rail ? "stretch" : "auto"};background:#fffefb;border:1px solid #ddd9d3;border-radius:13px;box-shadow:0 5px 30px #26201c26;color:#22201e;overflow:auto;max-height:100%;min-height:0;width:${rail ? "min(245px,82%)" : bottom ? "100%" : "min(345px,100%)"};padding:12px 14px;font:14px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
      div{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
      strong{font-weight:650;font-size:12px;color:#65605b;margin-right:auto}
      p{margin:5px 0;color:${kind === "error" ? "#a73320" : "#242422"}}
      button{cursor:pointer;background:#eeece8;color:#34312f;font:inherit;border:0;border-radius:7px;padding:6px 10px}
      button.close{font-size:20px;padding:0 8px}
      button.primary{background:#202421;color:white}
      small{display:block;color:#67635c;padding-top:6px}
      img{max-width:100%;max-height:32vh;display:block;margin:auto}
    `,
    );
    const box = make("aside", shadow);
    box.setAttribute(
      "role",
      ok ? "dialog" : kind === "error" ? "alert" : "status",
    );
    box.setAttribute("aria-label", names[slot]);
    const row = make("div", box);
    make("strong", row, s("本地演示 · ", "Local demo · ") + names[slot]);
    const addButton = (parent, label, fn, cls = "") => {
      const b = make("button", parent, label);
      b.type = "button";
      b.className = cls;
      b.onclick = fn;
      return b;
    };
    addButton(row, "×", close, "close").setAttribute(
      "aria-label",
      s("关闭", "Close"),
    );
    if (image?.startsWith("data:image/png;base64,")) {
      const img = make("img", box);
      img.src = image;
      img.alt = text;
    }
    make("p", box, text);
    if (summary) make("small", box, summary);
    if (commands.length) {
      const group = make("div", box);
      group.style.marginTop = "10px";
      for (const [label, action] of commands) addButton(group, label, action);
    }
    if (bottom)
      for (const prev of history.slice(kind === "waiting" ? 0 : 1, 4))
        make("small", box, prev);
    if (ok || again) {
      const actions = make("div", box);
      if (ok) addButton(actions, s("取消", "Cancel"), close);
      const primary = addButton(
        actions,
        ok ? s("确认", "Confirm") : s("重试", "Retry"),
        ok || again,
        "primary",
      );
      if (ok) primary.focus({ preventScroll: true });
    }
    if (
      slot === 0 &&
      !ok &&
      !again &&
      !image &&
      !commands.length &&
      kind === "done"
    ) {
      const current = layer;
      setTimeout(() => {
        if (layer === current) close();
      }, 2450);
    }
  }
  function inputList(el) {
    const parent = el.form || el.closest("form,[role=form]") || root;
    return Array.from(
      parent.querySelectorAll(
        "input:not([type=hidden]):not([type=submit]):not([type=button]),textarea,select",
      ),
    ).filter((n) => !n.disabled && n.getClientRects().length);
  }
  function intent(el, label) {
    if (el.type==="reset" || /重置|清除筛选|\breset\b/i.test(label))return "reset";
    if (/刷新|\brefresh\b/i.test(label))return "refresh";
    if (/检索|查询|搜索|\bsearch\b/i.test(label))return "search";
    if (options.design && el.dataset.act) return el.dataset.act;
    if (/^[✕×✖]$|^关闭$/i.test(label))return "close";
    if (el.matches("input[type=file]")) return "file";
    if (el.matches("[role=tab]")) return "tab";
    if (el.matches("[role=switch],[aria-pressed]")) return "toggle";
    if (/分享|共享|\bshare\b/i.test(label))return "share";
    if (/移动|\bmove\b/i.test(label))return "move";
    if (/新建|新增|创建|\bcreate\b/i.test(label))return "create";
    if (el.type==="submit" && el.form?.querySelector('input[type=password]') && !/注册|register/i.test(label))return "login";
    if (/登[录入]|log\s*in|sign\s*in/i.test(label)) return "login";
    if (/find/i.test(label)) return "search";
    if (/加入购物车|加购|add to (cart|bag)/i.test(label)) return "cart";
    if (/收藏|喜欢|关注|点赞|favorite|follow|like|bookmark/i.test(label))
      return "toggle";
    if (/删[除掉]|移除|remove|delete/i.test(label)) return "delete";
    if (/保存|^完成$|save/i.test(label)) return "save";
    if (
      /更多|菜单|menu|more|选项/i.test(label) ||
      el.hasAttribute("aria-expanded")
    )
      return "menu";
    if (
      /注册|提交|发送|订阅|申请|购买|结算|sign\s*up|register|buy|subscribe|send|submit|checkout/i.test(
        label,
      )
    )
      return "submit";
    if (
      el.matches("form,input[type=submit],button[type=submit]") ||
      (el.form && el.type === "submit")
    )
      return "submit";
    return "detail";
  }
  function run(el, confirm = false) {
    if (busy || !alive()) return;
    const label = (
      el.getAttribute("aria-label") ||
      el.getAttribute("title") ||
      (el.localName === "input"
        ? el.value
        : el.localName === "form"
          ? ""
          : el.textContent) ||
      s("操作", "Action")
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 80);
    const act = intent(el, label);
    let fields = inputList(el);
    if(act==="search"){
      const term=fields.find(f=>f.type==="search") || fields.find(f=>f.type==="text"||f.localName==="textarea");
      fields=term?[term]:[];
    }
    const detail = options.design ? el.dataset.detail : "";
    const isForm = ["login", "submit", "save", "search"].includes(act);
    if (isForm) {
      const invalid = fields.find(
        (f) =>
          !f.validity.valid ||
          ((act === "search" ||
            (act === "login" &&
              (!options.design || !fields.some((input) => input.required)))) &&
            f.matches(
              "input:not([type=checkbox],[type=radio],[type=button],[type=reset]),textarea",
            ) &&
            !f.value.trim()),
      );
      if (invalid) {
        invalid.focus();
        show(
          s("请检查并填写", "Check ") +
            (invalid.labels?.[0]?.textContent ||
              invalid.getAttribute("aria-label") ||
              invalid.placeholder?.trim() ||
              s("必填字段", "the required field")),
          { kind: "error" },
        );
        return;
      }
    }
    if (!confirm && (slot === 1 || act === "delete"))
      return show(
        s("确认执行「", "Continue with “") + label + s("」？", "”?"),
        { kind: "confirm", ok: () => run(el, true) },
      );
    if (act === "file")
      return show(
        s(
          "文件选择仅作演示，未读取文件。",
          "File picker simulation. No files read.",
        ),
      );
    const response = options.outcome?.() || "auto";
    const fail =
      response === "fail" ||
      (response === "auto" &&
        act === "login" &&
        fields.some((f) => f.type === "password" && f.value !== "demo123"));
    const finish = () => {
      busy = false;
      if (!alive()) return;
      if (isForm && (fail || response === "timeout")) {
        const error =
          response === "timeout"
            ? s("请求超时，请重试。", "Request timed out.")
            : act === "login"
              ? s(
                  "登录失败，请使用演示密码 demo123。",
                  "Sign-in failed. Use demo123.",
                )
              : s("操作失败，请重试。", "Failed. Try again.");
        return show(error, { kind: "error", again: () => run(el, true) });
      }
      const active = !marks.get(el);
      if (["toggle", "menu", "delete", "tab"].includes(act))
        marks.set(el, active);
      const text =
        {
          login: s("登录成功，欢迎回来。", "Signed in. Welcome back."),
          submit: s(
            "提交成功，已生成模拟回执。",
            "Submitted. Demo receipt ready.",
          ),
          save: s("保存成功。", "Saved."),
          delete: active
            ? s(
                "已模拟移除，再次点击可恢复。",
                "Removed in demo. Click again to restore.",
              )
            : s("已恢复。", "Restored."),
          toggle:
            (active ? s("已开启 · ", "On · ") : s("已关闭 · ", "Off · ")) +
            label,
          cart: s("购物车 · ", "Cart · ") + ((marks.get("cart") || 0) + 1),
          menu: active
            ? s("已展开 · ", "Opened · ") + label
            : s("已收起 · ", "Closed · ") + label,
          tab: s("已切换 · ", "Selected · ") + label,
          search: s("搜索完成", "Search complete"),
          reset: s("已重置筛选条件。","Filters reset."),
          refresh: s("已刷新当前预览。","Preview refreshed."),
          move: s("已模拟移动到其他文件夹。","Simulated move to another folder."),
          share: s("已模拟分享，未发送给他人。","Sharing simulated. Nothing was sent."),
          create: s("已模拟创建。","Creation simulated."),
          close: s("已模拟关闭。","Close simulated."),
          detail: label,
        }[act] || label;
      if (act === "cart") marks.set("cart", (marks.get("cart") || 0) + 1);
      if (act === "tab" || act === "menu") {
        const panel = doc.getElementById(
          el.getAttribute("aria-controls") || "",
        );
        if (panel) {
          if (act === "tab")
            for (const sibling of el.parentElement?.querySelectorAll(
              "[role=tab][aria-controls]",
            ) || []) {
              const pane = doc.getElementById(
                sibling.getAttribute("aria-controls"),
              );
              if (pane) pane.hidden = sibling !== el;
            }
          panel.hidden = act === "menu" && !active;
        }
      }
      if (act === "reset") {
        for(const field of fields){
          if(field.localName==="select")field.selectedIndex=0;
          else if(field.matches("[type=checkbox],[type=radio]"))field.checked=false;
          else if (!field.disabled && !field.readOnly && !field.matches("[type=file],[type=button]"))field.value="";
        }
        return show(text);
      }
      if (act === "search") {
        const term = (
          fields[0]?.value ||
          ""
        )
          .trim()
          .toLowerCase();
        const results = Array.from(
          root.querySelectorAll("article,tbody tr,[role=listitem]"),
        ).filter((n) => n.textContent.toLowerCase().includes(term));
        results[0]?.scrollIntoView({ block: "center" });
        return show((detail || text) + (options.design && !results.length ? "" : " · " + results.length + s(" 条匹配", " matches")));
      }
      const image =
        options.design && el.matches("[data-tile]")
          ? el.querySelector("img")?.src
          : null;
      const commands = [];
      if (act === "cart") {
        commands.push([
          s("移出一件", "Remove one"),
          () => {
            const count = Math.max(0, marks.get("cart") - 1);
            marks.set("cart", count);
            show(s("购物车 · ", "Cart · ") + count);
          },
        ]);
      }
      if (act === "login" || act === "submit") {
        commands.push([
          act === "login"
            ? s("退出登录", "Sign out")
            : s("再填一份", "Start again"),
          () => {
            for (const f of fields)
              if (f.matches("input[type=checkbox],input[type=radio]"))
                f.checked = false;
              else if (f.localName === "select") f.selectedIndex = 0;
              else f.value = "";
            close();
            fields[0]?.focus();
          },
        ]);
      }
      if (act === "menu" && active && !el.hasAttribute("aria-controls")) {
        const list = detail
          ? detail.split("|").slice(0, 6)
          : [s("查看详情", "Details"), s("收藏", "Save")];
        for (const item of list)
          commands.push([
            item,
            () => {
              marks.set(el, false);
              show(s("已选择 · ", "Selected · ") + item);
            },
          ]);
      }
      if (act === "delete" && active)
        commands.push([s("撤销", "Undo"), () => run(el, true)]);
      if (slot === 2) commands.push([s("返回页面", "Back to page"), close]);
      if (slot === 3)
        commands.push([
          s("清空记录", "Clear history"),
          () => {
            history.length = 0;
            close();
          },
        ]);
      const summary =
        slot === 2 ? s("当前操作 · ", "Current action · ") + label : undefined;
      show(act === "menu" ? text : detail || text, {
        image,
        commands,
        summary,
      });
    };
    if (!isForm) return finish();
    busy = true;
    show(s("处理中…", "Working…"), { kind: "waiting" });
    timer = setTimeout(finish, response === "timeout" ? 1400 : 450);
  }
  const path = (e, selector) =>
    e.composedPath().find((n) => n.matches?.(selector));
  root.addEventListener(
    "submit",
    (e) => {
      e.preventDefault();
      if (!options.disabled?.()) run(e.submitter || e.target);
    },
    true,
  );
  root.addEventListener("auxclick", (e) => e.preventDefault(), true);
  root.addEventListener(
    "contextmenu",
    (e) => {
      if (!options.lock) return;
      e.preventDefault();
      options.lock(e);
    },
    true,
  );
  root.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") close();
      if (
        e.key === "Enter" &&
        options.design &&
        e.target.matches("input:not([type=checkbox])")
      ) {
        const submit = (e.target.form || root).querySelector(
          "[data-act=login],[data-act=submit],[data-act=search]",
        );
        if (submit) {
          e.preventDefault();
          run(submit);
        }
      }
    },
    true,
  );
  root.addEventListener(
    "click",
    (e) => {
      if (e.button !== 0 || layer?.contains(e.target)) return;
      if (options.disabled?.()) {
        e.preventDefault();
        return;
      }
      if (options.tapLock?.()) {
        e.preventDefault();
        options.lock?.(e);
        return;
      }
      const target = path(
        e,
        "button,a,input,select,textarea,label,summary,[role=button],[role=tab],[role=switch],[role=link],[aria-controls],[onclick]",
      );
      if (!target) {
        if (options.design && !options.editor) {
          const tile = path(e, "[data-tile]");
          if (tile) run(tile);
        }
        return;
      }
      if (
        target.matches(
          "summary,select,textarea,label,input:not([type=submit],[type=button],[type=image],[type=file]),button[popovertarget]",
        )
      )
        return;
      e.preventDefault();
      if (target.localName === "a") {
        let id = target.getAttribute("href") || "";
        if (id.startsWith("#") && id.length > 1) {
          try {
            id = decodeURIComponent(id.slice(1));
          } catch {
            return;
          }
          const anchor = doc.getElementById(id);
          if (anchor) {
            anchor.scrollIntoView();
            return;
          }
        }
      }
      run(target);
    },
    true,
  );
  return {
    close,
    reset() {
      clearTimeout(timer);
      busy = false;
      marks.clear();
      history.length = 0;
      close();
    },
  };
}
