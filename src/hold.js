import { Pin, createElement } from "lucide";
import { english } from "./i18n.js";

// The live frame is the session. Retaining it also preserves scroll, input,
// focus and simulated feedback without reading or serializing field values.
export function holdButton(bar, card, cards, paint) {
  const b = document.createElement("button");
  b.className = "holdCard";
  b.append(createElement(Pin, { width: 15, height: 15 }));
  bar.append(b);
  card.held = !!card.held;
  function update() {
    const name = card.held
      ? english()
        ? "Release this slot"
        : "取消留住"
      : english()
        ? "Keep this slot when rolling"
        : "换一批时留住这格";
    b.setAttribute("aria-label", name);
    b.title = name;
    b.setAttribute("aria-pressed", card.held);
    bar.parentElement.classList.toggle("heldCard", card.held);
  }
  b.onclick = () => {
    b.blur();
    const full = !card.held && cards().filter((c) => c.held).length >= 3;
    if (!full) card.held = !card.held;
    update();
    const kept = cards()
      .map((c, i) => (c.held ? "ABCD"[i] : ""))
      .filter(Boolean);
    paint(
      full
        ? english()
          ? "Release a slot first. Keep one free to roll."
          : "至少留一格继续抽，请先取消一格。"
        : kept.length
          ? (english() ? "Keeping " : "已留住 ") +
            kept.join(" / ") +
            (english() ? " · Space rolls the rest" : " · 空格只换剩余方案")
          : english()
            ? "Space rolls all four"
            : "空格换四套",
    );
  };
  update();
}
