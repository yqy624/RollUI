import { build, transform } from "esbuild";
import fs from "node:fs";
import zlib from "node:zlib";
import { deflateSync, strToU8 } from "fflate";
const get = (p) => fs.readFileSync("src/" + p, "utf8");
const packSyncJson = (obj) =>
  Buffer.from(deflateSync(strToU8(JSON.stringify(obj)), { level: 9 })).toString(
    "base64",
  );
const bundle = await build({
  entryPoints: ["src/app.js"],
  loader: { ".png": "binary" },
  // Preserve asset order (old ROLL4 codes use numeric indices). Compress
  // large static metadata tables synchronously via already-bundled fflate.
  plugins: [
    {
      name: "compact-library",
      setup(ctx) {
        ctx.onLoad({ filter: /[\\/]lucide-icons\.js$/ }, () => {
          const src = get("lucide-icons.js");
          const m = src.match(/const ICON_BODIES = (\{[\s\S]*?\});/);
          if (!m) return null;
          const b64 = packSyncJson(JSON.parse(m[1]));
          return {
            loader: "js",
            contents:
              `import{inflateSync,strFromU8}from"fflate";\n` +
              src.replace(
                m[0],
                `const ICON_BODIES = JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(${JSON.stringify(b64)}),c=>c.charCodeAt(0)))));`,
              ),
          };
        });
        ctx.onLoad({ filter: /[\\/]galaxy\.json$/ }, () => {
          const items = JSON.parse(get("galaxy.json"));
          const keys = [];
          const packed = items.map(({ css }) =>
            Object.entries(css).map(([k, v]) => {
              let i = keys.indexOf(k);
              if (i < 0) i = keys.push(k) - 1;
              return [i, v];
            }),
          );
          const b64 = packSyncJson([keys, packed]);
          return {
            loader: "js",
            contents: `import{inflateSync,strFromU8}from"fflate";const[k,p]=JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(${JSON.stringify(b64)}),c=>c.charCodeAt(0)))));export default p.map(r=>({css:Object.fromEntries(r.map(([i,v])=>[k[i],v]))}))`,
          };
        });
        ctx.onLoad({ filter: /[\\/]library\.json$/ }, () => {
          const { entries, archive, ...data } = JSON.parse(get("library.json"));
          const prefixes = [];
          const packed = entries.map(({ type, category, path }) => {
            const split = path.lastIndexOf("/") + 1;
            const prefix = [type, category, path.slice(0, split)];
            let i = prefixes.findIndex((row) =>
              row.every((x, j) => x === prefix[j]),
            );
            if (i < 0) i = prefixes.push(prefix) - 1;
            return [i, path.slice(split)];
          });
          const entriesB64 = packSyncJson([prefixes, packed]);
          const archiveLv9 = zlib
            .gzipSync(zlib.gunzipSync(Buffer.from(archive, "base64")), {
              level: 9,
            })
            .toString("base64");
          return {
            loader: "js",
            contents: `import{inflateSync,strFromU8}from"fflate";const[prefixes,packed]=JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(${JSON.stringify(entriesB64)}),c=>c.charCodeAt(0)))));const entries=packed.map(([i,file])=>{const[type,category,dir]=prefixes[i];return{type,category,path:dir+file};});export default{...${JSON.stringify({ ...data, archive: archiveLv9 })},entries}`,
          };
        });
      },
    },
  ],
  bundle: true,
  metafile: true,
  write: false,
  minify: true,
  charset: "utf8",
  legalComments: "inline",
  target: "es2022",
});
const css = (
  await transform(get("style.css"), {
    loader: "css",
    minify: true,
    target: "es2022",
  })
).code.trim();
fs.writeFileSync(
  "index.html",
  get("shell.html")
    .replace("/*CSS*/", () => css)
    .replace("/*JS*/", () =>
      bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
    ),
);
const dependencies = [
  "dompurify",
  "parse5",
  "entities",
  "lucide",
  "fflate",
  "html-to-image",
];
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
