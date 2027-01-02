# RollUI 2.0 · Design goals / 设计目标

## 从一句话开始

打开数据看板，切到「四宫格 → 设计目标」。输入「导航别动，首屏多放一行数据，整体克制一点」，点「本地解析」。检查导航保护、额外行数和样式建议，按需删改。确认前保留原来的四张卡，确认后可以撤销整轮。点「评审」查看当前预览和 390、768、1440 像素下的数据。页面没有表格或首屏已放下全部数据时，无法保证再多显示一行。

本地解析按中英文关键词工作，可识别「只把这组卡片改紧凑」「保留输入框」「保持 B 的布局，用 A 的色彩」等常见表达。复杂要求可手动指定区域，也可交给已有助手生成目标文件。先选定具体组再说「只改这组」。目标设得过窄时，多张稿可能相同。清空并确认即可结束本轮限制。

### 参考图

把不超过 12 MB 的 PNG、JPEG 或 WebP 拖到目标窗口。拖动放大、水平、垂直滑块，确认画面内的裁剪范围。浏览器对裁剪区取样，统计主要颜色和亮区占比。默认只借配色。A 使用设定的配色强度，单独参考配色时 B 至 D 逐步减弱。布局与组件强度单独设置，0 表示忽略。列数和圆角可手动调整。模型估计的网格、留白、层次与圆角也需核对。图片原件和模型密钥不写进目标文件。

### 外部助手

将下方格式交给已有助手，把返回的 JSON 保存为 intent.json，在目标窗口点「导入目标」或拖入文件。文件最大 64 KB。修改条件后可以下载新文件。助手仅需提供目标，不需要项目源码或密钥。确认选稿后仍可走 [1.5 交接和复核](HANDOFF.md)，design.json 的 design.intent 会携带确认后的条件。

### 可选的直连模型

点「本地解析」旁的「模型解析」展开设置。打开面板不会发出请求。填写完整 Chat Completions 地址、模型名和可选密钥。本机示例地址为 `http://127.0.0.1:11434/v1/chat/completions`，模型名以已安装的模型为准。支持 HTTP 的主机仅限 localhost、127.0.0.1 和 IPv6 回环地址。远程地址必须使用 HTTPS，不接受地址内嵌账号、密码、查询参数或片段。

选择服务实际支持的能力。关闭 JSON 模式会移除 response_format，回复仍需包含有效 JSON。只有同时勾选「支持图片」和「发送当前裁剪图」才会随本次解析发送图片。点「预览解析请求」，核对服务、文字、区域和裁剪图后点「仅发送一次」。普通解析附上输出格式说明。评审另行发送已确认目标及测量结果。两者都不自动读取页面正文、源文件、历史或截图。自己输入的文字和图片仍可能含隐私信息。连接第三方服务可能产生费用。

密钥仅保存在当前页面内存，换服务地址时清除。可点「断开并清除密钥」。请求 45 秒超时，无后台重试。浏览器可能先做跨域预检。服务拒绝 file:// 时，可在本仓库执行 `node bin/rollui.cjs`，从输出的回环地址打开页面。若服务仍不支持浏览器跨域，可直接导入助手文件。无需修改浏览器安全设置。

## Working with an existing assistant

Return a single UTF-8 JSON object, up to 64 KB. Use the following contract and omit unspecified properties. The user imports it via **4-Up → Design goals → Import goals**. The local parser also understands phrases such as “keep navigation, show one more row”, “only compact cards” and “layout from B, colors from A”. Review the proposed changes, protections and warnings before **Apply & roll**. Undo restores the previous four candidates.

```json
{
  "kind": "rollui.intent",
  "version": 1,
  "target": "all",
  "preserve": ["nav"],
  "avoid": [],
  "rows": 1,
  "muted": true,
  "shadow": "soft",
  "radius": 8
}
```

| Field | Accepted values |
| --- | --- |
| target | all or one region. Regions are nav, grid, cards, table, buttons, fields, heading, hero, split, copy, links, tags, actions, title. g1, g2, etc. refer to the current editor grouping |
| preserve | Array of regions to protect. Existing locks take precedence |
| avoid | Array containing colors, layout or components to exclude from random selection |
| density / shadow | compact, balanced, airy / none, soft |
| radius / muted | 0, 8, 16 or 24 px / true |
| vibe | minimal, editorial, nature, glass, retro, dark or brutal |
| rows | 1, 2 or 3 extra fully visible data rows relative to the original |
| layoutFrom / colorsFrom | A, B, C or D in the currently visible round. Recheck these references after rerolling |
| reference | Optional local image analysis. Keep the exported object intact. The image is excluded |

Unknown attributes and values are ignored with a warning. An unresolved target requires an explicit selection. Never provide selectors, code, API keys or project contents in the goal. Example files for the dashboard, login, portfolio and marketing pages are in `examples/intents/`.

### Images, models and review

Drop a PNG, JPEG or WebP up to 12 MB onto the goals dialog. Zoom and pan to select the crop. Sampling is local. By default only color is used. Set the layout and component strength independently from 0 to 100. Zero disables a dimension. You can choose columns and radius manually.

Choose **Use model** next to **Parse offline** to expand the settings. The optional connector accepts a full Chat Completions URL and a model ID. Use local loopback HTTP or remote HTTPS. Set the JSON and vision capabilities manually. Including a crop requires a separate opt-in. Review the exact destination and the user payload, then select **Send once**. An instruction for the output format is included. Keys live only in page memory. Disconnect clears the key. Requests time out after 45 seconds without retries. If the server denies file origins, run the local CLI or use a goal file. No requests are needed for rerolls, exports or handoff.

**Compare** measures the original and four candidates in the same viewport. Preserved elements are compared against the committed design. Visible data rows, mean gap, horizontal overflow, sampled solid-color text contrast and structural differences are diagnostic measurements. Unavailable metrics are unverified. Optional model suggestions use only the displayed goal and measurements. Open a suggested condition to edit and confirm it. Verify actual behavior in the running application.
