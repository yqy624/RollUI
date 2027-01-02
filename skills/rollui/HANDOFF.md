# RollUI 1.5 · 设计交接与复核

## 选稿

双击离线版 `index.html`，拖入项目。四宫格选定一稿后，点预览组件可锁定并查看定位。进入「导出 → 设计交接」，展开组件查看三档视口的原值和目标值。点击「下载设计包」即可离线交付。

- 默认 ZIP 含 `design.json`、`changes.json`、`constraints.json`、`tokens.css`、`DESIGN.md`。不含源码、项目存档、偏好历史、文件名或截图。设计包仍包含源内容摘要、样式、结构和位置线索，交给他人前请检查。
- 允许提供相对路径和组件名时勾选第一项。第二项会生成 `preview/{390,768,1440}.png`，可能含业务正文。首屏图基于清理后的静态 DOM，复杂效果、外部字体、动态数据可能与运行中的页面不同。
- React 和 Vue 的静态预览不执行业务代码。循环、共享组件或不确定的对应关系标为「待确认」。先检查其他使用方，再明确本次影响范围。

## 在项目中等待用户确认

用本地安装的 CLI。开发版在本仓库用 `node bin/rollui.cjs` 代替 `rollui-cli`，把示例路径替换为项目路径。断网时无需执行 npx。

```sh
rollui-cli . --handoff --wait
# 用户完成交接后，将返回的 directory 填入 DIR
DIR=".rollui/handoffs/<session>"
rollui-cli verify "$DIR/design.json" .
# 在原工程完成实施与测试，并写入 review.json 后
rollui-cli review "$DIR/review.json"
```

普通预览只读。协作模式绑定 127.0.0.1，首行输出本地地址，随后每行一个 JSON 对象。可加 `--no-open` 仅打印地址，或用 `--timeout 600` 指定等待秒数，默认 1800。浏览器关闭依赖 pagehide 通知，异常退出收不到时由超时结束。

| status | 后续处理 |
| --- | --- |
| waiting | 保存 session，等待用户选稿。下载 ZIP 不会确认会话 |
| confirmed | 校验 session，读取 directory 和 selectionId。加 --wait 时进程以 0 退出，不加时浏览器服务保留到手动停止 |
| cancelled / closed / timeout / stale | 退出码 2，停止本次操作。源文件有变化时重新打开项目选稿 |
| current | verify 返回 0，已核对导入内容、选稿、锁和变更清单。输入错误返回 1 |

每次确认只写一个新目录。建议把 `.rollui/` 加到项目忽略列表。修改代码前，使用与选稿时相同的文件或目录执行 verify。它只比较 RollUI 实际导入的文件，无法发现被忽略文件的变化。ZIP 解压后也可验证，文件身份或导入顺序不一致时请先核对原稿。

## 实施和采集

交接格式为 v1。先读 DESIGN.md 和 constraints.json。design.json 中的 groups 与 design.values 按组对应，instances 的 id 对应 changes.json 和 views 的键。materialId 标识内置素材，variant 和 baseVariant 记录当前变体与结构变体。checks 记录回退和溢出。diff 中每个属性的两个值依次为原值和目标值。

在原组件中按确认范围调整样式。锁定项要保持定稿外观，发现冲突先列出。保留表单、事件、路由、动态数据和可访问性。不要把静态导出覆盖到业务代码。运行项目测试后，在真实页面确认各 id 的唯一选择器。下例使用宿主已有的 Playwright page 和本地安装的 RollUI 包。采集前等待应用数据就绪。

```js
const fs = require("node:fs");
const path = require("node:path");
const {captureReview, readReview} = require("rollui-cli/bin/review.cjs");

async function collect(page, directory, selectors, tests, issues, screenshots = false) {
  const file = path.resolve(directory, "review.json");
  const design = JSON.parse(fs.readFileSync(path.join(directory, "design.json"), "utf8"));
  const report = await captureReview(page, design, selectors, {tests, issues, screenshots});
  fs.writeFileSync(file, JSON.stringify(report));
  // 经用户同意，可将已有目标图与实测图一并嵌入，方便离线拖入。
  if (screenshots) fs.writeFileSync(file, JSON.stringify(readReview(file)));
}
```

selectors 形如 `{n1: "main h1", n9: "form button"}`，按实际映射填写。没有唯一匹配时采集器会记录问题。tests 传入形如 `[{name:"表单提交",passed:true}]` 的实测结果。issues 为未解决事项字符串列表。默认不采集实测截图。

也可以按下列格式手工返回部分数据。将示例标识替换为 design.json 中的值。CSS 值使用浏览器 getComputedStyle 的字符串。每个视口高 900px，缺测、属性不全或高度不符的组件显示「未验证」。实测脚本见仓库中的 tests/live-review.cjs。

```json
{
  "kind": "rollui.review",
  "version": 1,
  "selectionId": "<selectionId>",
  "views": {"390": {"height": 900, "values": {"n1": {"border-radius": "16px"}}}},
  "tests": [],
  "issues": ["尚未采集其余视口"]
}
```

## 复核

CLI 会读取同目录的 design.json 和可选的 preview、actual 子目录中的三档 PNG。纯离线可拖入内嵌 design 的 review.json，或同时拖入 review.json 和 design.json。图片可放在 images 对象中，键为 preview/390.png 或 actual/390.png 等，值为 PNG data URL。已打开选稿时还会核对当前选稿标识。

切换三个宽度，展开组件查看 CSS 差异和锁定项。截图供人工对照，测量值精确比较，无障碍和业务行为以项目测试为准。选择「下载差异反馈」或「接受结果」会下载含 selectionId 的 JSON，供下一轮协作使用。交接过程不会自动上传、修改业务代码或向模型发送材料。2.0 的设计目标与可选模型请求见[目标指南](INTENT.md)。
