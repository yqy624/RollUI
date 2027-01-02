// Keep this function self-contained. The Playwright handoff helper runs the
// same measurements inside the user's already-running application.
export function measureElement(el) {
  const css = el.ownerDocument.defaultView.getComputedStyle(el);
  const values = {};
  for (const key of [
    "display",
    "grid-template-columns",
    "flex-direction",
    "justify-content",
    "align-items",
    "order",
    "gap",
    "padding",
    "margin",
    "border-radius",
    "border-color",
    "border-width",
    "border-style",
    "font-family",
    "font-size",
    "font-weight",
    "line-height",
    "text-align",
    "color",
    "background-color",
    "box-shadow",
    "width",
    "height",
  ]) {
    const value = css.getPropertyValue(key);
    if (value.length <= 512 && !/[;{}<>]|url\(/i.test(value))
      values[key] = value;
  }
  return values;
}
export const widths = [390, 768, 1440];
export const previewHeight = 900;
