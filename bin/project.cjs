const ignored =
  /^(node_modules|\.rollui|\.git|dist|build|\.next|\.nuxt|\.output|\.venv|venv|target|coverage|__pycache__|\.cache|\.vite)$/i;
const image = /\.(svg|png|jpe?g|webp|gif)$/i;
const page = /\.(html?|[jt]sx|vue)$/i;
const entry = /(^|\/)(main|index|app|_app|layout)\.[jt]sx?$/i;
function priority(path) {
  if (page.test(path)) return 0;
  if (entry.test(path) || /(^|\/)tailwind\.config\.[cm]?[jt]s$/i.test(path))
    return 1;
  if (/\.css$/i.test(path)) return 2;
  if (image.test(path)) return 3;
  if (
    /\.[jt]s$/i.test(path) &&
    !/\.(?:d\.ts|spec\.[jt]s|test\.[jt]s)$/i.test(path)
  )
    return 4;
}
async function collect(items) {
  const files = [];
  let total = 0;
  for (const { path, size, read } of items
    .filter(
      (i) =>
        priority(i.path) != null &&
        !i.path.split("/").some((p) => ignored.test(p)),
    )
    .sort(
      (a, b) =>
        priority(a.path) - priority(b.path) || a.path.localeCompare(b.path),
    )) {
    if (files.length >= 300) break;
    if (!size || size > 2097152 || total + size > 15 * 1048576) continue;
    try {
      const bytes = new Uint8Array(await read());
      if (bytes.length !== size) continue;
      let raw;
      if (image.test(path)) {
        const mime = path
          .split(".")
          .pop()
          .toLowerCase()
          .replace(/^jpg$/, "jpeg")
          .replace(/^svg$/, "svg+xml");
        let binary = "";
        for (let i = 0; i < size; i += 32768)
          binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
        raw = "data:image/" + mime + ";base64," + btoa(binary);
      } else raw = new TextDecoder("utf8", { fatal: true }).decode(bytes);
      files.push([path, raw]);
      total += size;
    } catch {} // Ignore unreadable or non-UTF8 files.
  }
  return files;
}
module.exports = { ignored, image, page, entry, priority, collect };
