# RollUI 0.8.0

[简体中文](README_ZH.md) · [**Live Demo (GitHub Pages)**](https://yqy624.github.io/RollUI/) · [Mirror (Global)](https://yquiety.go.altare.global/rollui/) · [Mirror (CN)](https://yqy666.online/rollui/) · [Single-file download](https://github.com/yqy624/RollUI/releases/latest) · [MIT](LICENSE)

**Drop HTML. Lock what you love. Press Space to roll again.**

RollUI is an offline design playground for an existing page. Keep the nav, shuffle the cards, try a different hero, then take the design back to your codebase. The editor runs in one HTML file, uses **zero model tokens**, and needs no API key or account.

![RollUI live demo: rolling layouts, locking components, browsing visual history, and exporting an AI prompt](demo.gif)

![RollUI editor showing a redesigned product page and its visual history](cover.png)

## Layout safeguards

The 0.8.0 release candidate preserves wide form controls and positioned icons, reads literal hex colors from Tailwind configuration without executing scripts, and coordinates full-page backgrounds with the selected palette. Run `npm run test:real` with `ROLLUI_LOGIN_HTML` pointing to the external Botanical login fixture. That file is not redistributed.

RollUI can mirror panels, stack a sign-in card below an introduction, and rearrange feature grids while keeping form fields in order. It maps 100 Material icon names to offline Lucide SVGs. Unknown names use a circle.

RollUI checks each group for overflow, collisions, squeezed text, excessive growth and disappearing controls. It rolls back unsafe changes and tries a paint-only fallback. A local utility stylesheet covers common Tailwind classes when CDN or external styles are missing. Custom configurations, plugins and scripts are outside its scope.

`npm test` includes 1,120 rolls across [14 synthetic pages](tests/wild-html.cjs), two modes and two widths (1280px and 390px). The guard measures the current preview width. Check other breakpoints after export.

## Try it in a minute

1. Download the **raw** [index.html](index.html) and open it in a recent Chrome or Edge. GitHub's file viewer only shows source.
2. Pick a sample or drop a trusted, self-contained UTF-8 HTML file (up to 5 MB and 5,000 elements).
3. Click a component to lock it. Press **Space** to reroll unlocked groups. Drag Amount back to the same percentage for a fresh draw. Try Layout to explore structures or Style to keep the current layout.
4. Hover a button, card or field to change one item. Use History to compare, favorite and restore designs.
5. Export static HTML, download a private project, or copy a styling brief for your app.

Switch between English and Chinese from the header. The editor remembers the language locally where browser storage is available. Samples keep their original copy.

## Bring a look into React or Vue

Choose **Share & save → AI Prompt → Copy prompt**. Paste it into Cursor, Claude Code or v0 with your React, Next.js or Vue project open. RollUI builds the brief locally from your selected palettes, layout, measured CSS, component sources and locks. It leaves out the page markup and copy. External tools may charge for their own model usage.

The brief describes a design. Review the resulting code, responsive breakpoints, accessibility and interactions in your project. RollUI does not modify your source files.

## Keep or share

| Output | What travels |
| --- | --- |
| Static HTML | A standalone preview. Scripts, form submission and external resources are disabled. |
| Private `.rollui` project | Original HTML, current design, locks, history and favorites. Save before closing. Do not post this file publicly. |
| Exact code | Design choices and locks for the same source and matching groups. |
| Portable code | The first changed style per role. Unmatched or protected groups are skipped. |
| Component code | One selected design for a compatible target. |

Host **index.html** on a static HTTPS site, e.g. GitHub Pages. In Portable or Component, choose a sample and click **Copy link**. Open the link to apply the code automatically. The fragment format is `#sample=0&code=ROLL4-…`. Samples 0, 1 and 2 are Dashboard, Portfolio and Product page. Component links select the first matching group. Local files support copying codes. Links are available on HTTP(S) pages only.

## Inside the file

The bundled library contains **4,624 MIT-licensed HTML examples** from [UIverse Galaxy](https://github.com/uiverse-io/galaxy) (3,802), [HyperUI](https://github.com/markmead/hyperui) (594) and [Meraki UI](https://github.com/merakiui/merakiui) (228). Counts include theme variants. The picker uses compatible Galaxy templates for buttons, cards and inputs. Declarative Shadow DOM isolates template styles in exported HTML. Some examples support styling or preview only. External styles, JS-driven apps and complex layouts may render differently. Check text contrast and overflow before publishing.

## Develop

Use Node.js 22+ and npm. The compressed library is checked in. No research repositories are required.

```sh
npm ci
npm run build
npm test
```

Tests use Chromium. Set `CHROMIUM_PATH` to its executable if it is outside `/usr/bin/chromium`. The suite covers import, export, locks, layout variation, local replacement, project recovery, language switching, CSS prompts and shared links.

## License

RollUI code is [MIT](LICENSE). Bundled dependencies and component assets retain their own licenses. See [THIRD-PARTY.txt](THIRD-PARTY.txt) for credits and redistribution terms.
