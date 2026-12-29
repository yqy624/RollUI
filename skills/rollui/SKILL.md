---
name: rollui
description: Explore HTML/Tailwind/React/Vue layout and UI component variations offline at zero model tokens with RollUI v1.0, and apply RollUI CSS/Tailwind/DESIGN.md/AI-Prompt briefs or exported TSX/Vue components cleanly back into React, Next.js, Vue, Astro, or static HTML projects. Trigger whenever the user wants to explore multiple visual directions for a page or project folder, escape generic AI gradient aesthetics, remix a frontend folder/prototype, or apply a RollUI "AI Prompt", "DESIGN.md", or "ROLL4-" code to an existing codebase.
---

# RollUI v1.0 — Zero-Token Visual Remixer & Codebase Migration Skill

RollUI ([github.com/yqy624/RollUI](https://github.com/yqy624/RollUI)) separates **fast visual exploration** (0 LLM tokens, instant Spacebar rerolls across 8 style vibes, 36 palettes, macro layouts, `2×2` Quad Moodboard view, and 4,624 MIT components) from **production code integration** (exporting `.tsx` / `.vue` / `DESIGN.md` / `:root` CSS & Tailwind tokens or applying a measured AI migration brief cleanly to React, Next.js, Vue, Svelte, or HTML).

## Workflow A: Opening a Project Folder or Component in RollUI (0 Tokens)

When a user asks to explore multiple visual styles, mirror/stack layouts, test Dark Noir or Neo-Brutalism, or break out of repetitive AI UI patterns:

1. **Open the existing frontend folder or single component directly**:
   - **Local CLI (fastest for React / Vue / Vite / HTML repos)**:
     ```bash
     npx rollui-cli ./path/to/frontend-or-component.tsx
     ```
   - **Zero-install browser build**: Open `https://yqy624.github.io/RollUI/` (or `RollUI-v1.0.0-standalone.html` offline) and **drag the entire frontend folder** (or choose `.html`, `.jsx`, `.tsx`, `.vue`, or paste via `</>`). RollUI automatically skips `node_modules`/`dist`/empty Vite shells, stitches local `.css`, `.svg`/images, sibling components, and `tailwind.config` tokens in memory without `eval`, and lists all discovered pages in the top-left file switcher.
2. **Explore & Fine-Tune**:
   - Toggle **`4-Up` (`四宫格`)** to roll 4 distinct vibes & layouts side-by-side in one keypress, then click **`Pick`** to focus on the favorite.
   - Click any section/component to **Lock** it, lock the palette or set a custom brand hex, switch **`100% / 768 / 390`** responsive viewports, and open **`Tune` (`微调`)** to adjust Font stack, Corner Radius, and Density independently.
   - Export **`React (.rollui.tsx)`**, **`Vue 3 (.rollui.vue)`**, **`DESIGN.md`**, **`Poster (.rollui-card.png)`**, or **`Share & save -> AI Prompt / CSS / Tailwind`** and paste back here.

## Workflow B: Applying a RollUI `AI Prompt` or `DESIGN.md` Back to Production Code

When the user provides a RollUI `DESIGN.md` or `AI Prompt` brief:

1. **Preserve all production behavior unconditionally**:
   - Never strip event handlers (`onClick`, `onSubmit`, `v-model`), router links, data bindings, ARIA attributes, keyboard focus order, or form validation logic.
   - Never replace real product copy with placeholder text.
2. **Map the 5-token palette (`ink / surface / accent / white / edge`) into scoped CSS custom properties** (or the project's Tailwind theme tokens):
   ```css
   :root {
     --rui-ink: #193e36;
     --rui-surface: #e3f2e7;
     --rui-accent: #206352;
     --rui-white: #ffffff;
     --rui-edge: #99cbb4;
   }
   ```
3. **Respect `LOCKED` groups first**:
   - Any group marked `LOCKED` (or `已锁定`) represents user-approved UI. Leave its structure and styling untouched unless minor contrast adjustments are required by adjacent background shifts.
4. **Translate measured macro layouts into responsive CSS**:
   - Convert fixed pixel track measurements from the preview viewport into fluid responsive tracks (`minmax(0, 1fr)`, `1.3fr 1fr`, or Tailwind `lg:grid-cols-2`) and collapse multi-column splits cleanly below `860px`.
5. **Scope transplanted component CSS (UIverse Galaxy / HyperUI / Meraki UI)**:
   - Port raw component CSS into a CSS Module, scoped `<style scoped>`, or dedicated component class rather than leaking bare element selectors globally, and verify WCAG AA contrast (`>= 4.5:1` for body text).
