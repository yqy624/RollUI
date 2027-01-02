# RollUI 2.3.0

RollUI is a single-file, zero-token offline Anti-AI-Slop frontend scalpel and AI coding guardrails workbench. The editor starts with one full-width sandbox; tablet and mobile use 768px and 390px widths capped by available space. A 2×2 board scales four independent documents to fit. Picking commits one candidate; starring preserves it without changing the active design; thumbtack pinning holds up to three slots while Space rolls the remaining candidates.

## Anti-AI-Slop Audit & De-Slop 4-Up

Upon importing an HTML, JSX, TSX, or Vue page or project folder, the deterministic audit engine (`src/slop-audit.js`) scores AI-template clichés from `0` to `100` (`0–24` Clean & Restrained, `25–54` Mild Template Feel, `55–100` Heavy AI-Slop) across six measured categories:
1. `purple-neon-gradient` — high-saturation indigo/purple/pink marketing gradients, neon glow shadows, and gradient-clipped headlines;
2. `emoji-chrome` — decorative emojis (`🚀✨💡⚡🔥🎯🌟💎`) inside headings, buttons, nav links, and badges (leaving prose `<p>` text intact);
3. `hero-three-card-cliche` — centered slogan hero immediately followed by three equal-width large-radius (`>= 16px`) symmetric cards;
4. `card-in-card-soup` — nested bordered/shadowed inner cards (`depth >= 2`) or stacked heavy `backdrop-filter: blur()` glass;
5. `token-sprawl` — proliferation of distinct non-neutral hues and off-grid spacing/radius magic values outside a `4px / 8px` rhythm;
6. `flat-typography` — uniform default sans-serif without heading tracking/hierarchy or `font-variant-numeric: tabular-nums` on numeric tables.

All 4,624 bundled MIT components retain their exact 1.0 array indices (`ROLL4-` codes remain 100% compatible) while a runtime restraint classifier separates `1,931` production-clean components from `2,693` creative-FX components so De-Slop and production vibes never draw neon glow buttons unless explicitly enabled.

In **De-Slop 4-Up**, the 2×2 board arranges four deterministic human design archetypes:
- **A · Precision SaaS** (`6px` radius, `1px` crisp low-contrast borders, `0` glow shadow, compact `4/8pt` rhythm, forced `tabular-nums`);
- **B · Editorial Craft** (`4px` radius, warm paper + high-contrast ink, serif display headings with sans body, left-aligned asymmetric/Bento hierarchy);
- **C · Swiss Grid** (`0px` hairline wireframe, unboxed card soup replaced by continuous `1px` grid dividers and strong weight contrast);
- **D · Calm Workspace** (`8px` radius, low-glare neutral surfaces, accessible input focus rings, tighter Chrome for B2B tables and forms).

## Three Aesthetic Knobs & Four-Up Exploration

Under **Tune**, three live segmented knobs update the active single view or unpinned 4-Up slots in one undoable step:
- **Information Density**: `Airy (24px)` ↔ `Balanced (16px)` ↔ `Compact (8px)`;
- **Edge & Craft**: `0px Swiss Wire` ↔ `6px Industrial` ↔ `12px Soft Craft` (plus legacy `0 / 2 / 4 / 6 / 8 / 12 / 16 / 24px` fine overrides and 6 local font stacks);
- **Layout Variance**: `Style Only` ↔ `Balanced Split` ↔ `Editorial Bento` (all guarded by bounding-box overflow and collision rollback, collapsing safely to a single column on narrow viewports).

In 4-Up, each card groups directed rerolls and feedback under Remix. Only explicit votes affect preference weights. Project archives and exact `ROLL4-` codes retain backward compatibility.

## Goals, Scoped Editing & Before/After Comparison

- **Edit area** (`2.1`) isolates one component instance across all widths or phones (`<= 640px`), checking static geometry at 390, 768, and 1440px while blocking edits that conflict with locked ancestors or descendants.
- **Design goals** (`2.0`) parses plain-language constraints or optional user-confirmed model requests while keeping all subsequent rolls 100% local.
- **Compare & Before/After** (`2.0 / 2.2`) pairs target and candidate renders at 390, 768, and 1440px, reporting overflow, clipping, sampled center occlusion, and lock drift. Missing runtime data stays explicitly marked unverified. See the [goal format](skills/rollui/INTENT.md).

## Design Tokens, Guardrails & CLI Lint Gate

The palette assigns five semantic tokens (`ink`, `paper`, `accent`, `white`/surface, `edge`) tested at `4.5:1` WCAG AA contrast for normal text. Under **Export → Anti-Slop Guardrails**, RollUI generates a zero-token guardrail bundle from measured values:
- `.cursor/rules/rollui-anti-slop.mdc` — Cursor rule with YAML frontmatter (`globs` across `.tsx/.jsx/.vue/.html/.css`) and hard anti-slop prohibitions;
- `CLAUDE.md` — Claude Code / Codex agent contract with mandatory pre-commit verification commands;
- `DESIGN.md` — machine-readable `rollui_contract: v1` YAML header + WCAG contrast table + measured grid tracks and locked regions;
- `tokens.css` & `tailwind.tokens.json`.

In the project repository, `npx rollui-cli guard . --from design.json` writes `.cursor/rules/rollui-anti-slop.mdc` and `DESIGN.md` safely (refusing to overwrite existing files without `--force`), and `npx rollui-cli lint [file|folder] --design DESIGN.md` scans HTML/JSX/TSX/Vue/CSS statically in pure Node.js with zero runtime dependencies, returning `file:line` diagnostics and a non-zero exit code when AI-slop clichés or rogue off-contract tokens reappear.

## Geometry and Handoff

Preview widths trigger geometry checks on layout changes. Check the target browser at each breakpoint after export. React and Vue exports are static visual components; bind application data and handlers in the host project. Review pairs target and live first-screen images with computed styles at 390, 768, and 1440px. See the [handoff guide](skills/rollui/HANDOFF.md) and [geometry rationale](skills/rollui/DESIGN.md).
