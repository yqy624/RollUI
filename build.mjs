import { build } from "esbuild";
import fs from "node:fs";
const get = (p) => fs.readFileSync("src/" + p, "utf8");
const bundle = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  metafile: true,
  write: false,
  minify: true,
  legalComments: "inline",
  target: "es2022",
});
fs.writeFileSync(
  "index.html",
  get("shell.html")
    .replace("/*CSS*/", () => get("style.css"))
    .replace("/*JS*/", () =>
      bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
    ),
);
const dependencies = ["dompurify", "parse5", "entities", "lucide"];
for (const path of Object.keys(bundle.metafile.inputs)) {
  const pkg = path.split("node_modules/").at(-1).split("/")[0];
  if (path.includes("node_modules/") && !dependencies.includes(pkg))
    throw Error("Missing notice for " + pkg);
}
const notices = dependencies
  .map(
    (name) =>
      name +
      "\n" +
      fs.readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n");
const all = [
  notices,
  get("assets.txt"),
  "Meraki UI",
  JSON.parse(get("library.json")).license,
].join("\n");
fs.writeFileSync("THIRD-PARTY.txt", all);
fs.appendFileSync(
  "index.html",
  "\n<!-- Third-party licenses\n" + all.replaceAll("--", "- -") + "\n-->",
);
