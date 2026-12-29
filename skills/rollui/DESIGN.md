# RollUI Design System & Geometry Guard Rationale

RollUI is a single-file offline HTML layout and component remixer built around four deterministic design constraints:

1. **Five-Role Palette Architecture (`ink`, `surface`, `accent`, `white`, `edge`)**
   Every roll coordinates page backdrops, cards, typography, borders, and interactive controls from a cohesive five-color tuple so high-contrast legibility holds across editorial light, tinted split-panel, and deep dark themes.
2. **Macro Structural Variation Without Form Corruption**
   Two-column splits, hero blocks, navigation bars, and card grids can mirror left-to-right, stack vertically, or reflow into asymmetric Bento tracks, while form regions (`<form>`, field groups, and verification rows) preserve strict field order and full-width control alignment.
3. **Per-Group Geometry Guard & Lossless Degradation**
   Every group transform is measured immediately in the live layout frame for horizontal overflow, sibling bounding-box collisions, leaf-text vertical squeezing, and control clipping. Unsafe structural transforms automatically roll back and degrade to safe surface/radius restyling.
4. **Style Isolation via Declarative Shadow DOM**
   Transplanted open-source components from UIverse Galaxy, HyperUI, and Meraki UI are encapsulated so third-party selectors never leak into surrounding page markup.
