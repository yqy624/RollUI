#!/usr/bin/env node
// Zero-dependency Node.js static Anti-AI-Slop linter & Guardrail installer
// for HTML, JSX, TSX, Vue, and CSS files.
const fs = require("node:fs"),
  path = require("node:path");
const { ignored } = require("./project.cjs");
const { auditSource } = require("../src/slop-audit.js");
const {
  parseDesignContract,
  extractGuardrailSpecFromDesignJSON,
  buildGuardrailFiles,
  normalizeGuardrailSpec,
} = require("../src/guardrails.js");

const LINT_FILE_RE = /\.(html?|[jt]sx|vue|css)$/i;
const SKIP_FILES = new Set(["tokens.css", "rollui-tokens.css"]);

function collectLintTargets(targetPath) {
  const full = fs.realpathSync(targetPath);
  const stat = fs.statSync(full);
  if (stat.isFile()) {
    if (!LINT_FILE_RE.test(full) || stat.size > 5242880)
      throw Error("Unsupported or oversized lint file: " + targetPath);
    return { root: path.dirname(full), files: [full] };
  }
  if (!stat.isDirectory()) throw Error("Invalid lint path: " + targetPath);
  const files = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!ignored.test(e.name) && e.name !== ".cursor")
          walk(path.join(dir, e.name));
      } else if (
        e.isFile() &&
        LINT_FILE_RE.test(e.name) &&
        !SKIP_FILES.has(e.name)
      ) {
        const p = path.join(dir, e.name);
        const sz = fs.statSync(p).size;
        if (sz > 0 && sz <= 5242880 && files.length < 500) files.push(p);
      }
    }
  }
  walk(full);
  files.sort();
  return { root: full, files };
}

function runLint(args) {
  let target = ".",
    targetSet = false,
    designFile = null,
    maxSlop = null,
    json = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--json") {
      json = true;
    } else if (a === "--design") {
      designFile = args[++i];
      if (!designFile) throw Error("Missing value for --design");
    } else if (a === "--max-slop") {
      const n = Number(args[++i]);
      if (!Number.isFinite(n) || n < 0 || n > 100)
        throw Error("--max-slop must be between 0 and 100");
      maxSlop = n;
    } else if (a.startsWith("-")) {
      throw Error("Unknown lint option: " + a);
    } else if (!targetSet) {
      target = a;
      targetSet = true;
    } else {
      throw Error("Unexpected argument: " + a);
    }
  }

  let contract = null;
  if (designFile) {
    const resolved = fs.realpathSync(designFile);
    const stat = fs.statSync(resolved);
    const fileToRead = stat.isDirectory()
      ? path.join(resolved, "design.json")
      : resolved;
    contract = parseDesignContract(
      fs.readFileSync(fileToRead, "utf8"),
      fileToRead,
    );
  }

  const { root, files } = collectLintTargets(target);
  const reports = [];
  let totalViolations = 0,
    maxScore = 0;
  for (const full of files) {
    const rel = path.relative(process.cwd(), full) || path.basename(full);
    let source;
    try {
      source = new TextDecoder("utf8", { fatal: true }).decode(
        fs.readFileSync(full),
      );
    } catch {
      continue;
    }
    const res = auditSource(source, rel, contract);
    totalViolations += res.violations.length;
    if (res.score > maxScore) maxScore = res.score;
    reports.push(res);
  }

  const ok =
    maxSlop != null ? maxScore <= maxSlop : totalViolations === 0;
  if (!ok) process.exitCode = 1;

  const payload = {
    ok,
    root,
    filesScanned: reports.length,
    totalViolations,
    maxScore,
    threshold: maxSlop != null ? maxSlop : 0,
    contractLoaded: !!contract,
    files: reports,
  };

  if (json) {
    console.log(JSON.stringify(payload, null, 2));
    return payload;
  }

  for (const r of reports) {
    for (const v of r.violations) {
      console.log(
        `${v.file}:${v.line}:${v.column}  [${v.rule}]  ${v.detail}  (${v.snippet})\n  ↳ Fix: ${v.fix}`,
      );
    }
  }
  if (ok) {
    console.log(
      `✓ RollUI Anti-Slop Lint PASS · ${reports.length} file(s) scanned · max slop ${maxScore}/100 · ${totalViolations} violation(s)`,
    );
  } else {
    console.error(
      `✗ RollUI Anti-Slop Lint FAIL · ${totalViolations} violation(s) across ${reports.filter((r) => r.violations.length).length}/${reports.length} file(s) · max slop ${maxScore}/100` +
        (maxSlop != null ? ` (max allowed ${maxSlop})` : ""),
    );
  }
  return payload;
}

function runGuard(args) {
  let folder = ".",
    folderSet = false,
    fromPath = null,
    force = false,
    json = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--from") {
      fromPath = args[++i];
      if (!fromPath) throw Error("Missing value for --from");
    } else if (a === "--force") {
      force = true;
    } else if (a === "--json") {
      json = true;
    } else if (a.startsWith("-")) {
      throw Error("Unknown guard option: " + a);
    } else if (!folderSet) {
      folder = a;
      folderSet = true;
    } else {
      throw Error("Unexpected argument: " + a);
    }
  }
  if (!fromPath)
    throw Error("Usage: rollui-cli guard [folder] --from <design.json> [--force]");

  const resolvedFrom = fs.realpathSync(fromPath);
  const fromStat = fs.statSync(resolvedFrom);
  const sourceFile = fromStat.isDirectory()
    ? path.join(resolvedFrom, "design.json")
    : resolvedFrom;
  const rawText = fs.readFileSync(sourceFile, "utf8");
  let spec;
  if (sourceFile.endsWith(".json") || rawText.trim().startsWith("{")) {
    spec = extractGuardrailSpecFromDesignJSON(JSON.parse(rawText), true);
  } else {
    const parsed = parseDesignContract(rawText, sourceFile);
    if (!parsed?.colors?.length)
      throw Error("Could not extract RollUI design tokens from " + fromPath);
    spec = normalizeGuardrailSpec({
      en: true,
      palette: parsed.colors,
      radiusPx: parsed.maxRadius ?? 6,
    });
  }

  fs.mkdirSync(folder, { recursive: true });
  const root = fs.realpathSync(folder);
  const version = require("../package.json").version;
  const generated = buildGuardrailFiles(spec, version);
  const conflicts = Object.keys(generated).filter((rel) =>
    fs.existsSync(path.join(root, rel)),
  );
  if (conflicts.length && !force) {
    const msg =
      "Refusing to overwrite existing file(s): " +
      conflicts.join(", ") +
      " (pass --force to overwrite)";
    if (json) console.log(JSON.stringify({ ok: false, conflicts, error: msg }));
    else console.error(msg);
    process.exitCode = 1;
    return;
  }

  const written = [];
  for (const [rel, content] of Object.entries(generated)) {
    const dest = path.join(root, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, "utf8");
    written.push(rel);
  }
  if (json) {
    console.log(JSON.stringify({ ok: true, root, written }, null, 2));
  } else {
    console.log(
      `✓ RollUI Anti-Slop Guardrails written to ${root}:\n  ` +
        written.join("\n  "),
    );
  }
}

module.exports = { runLint, runGuard };
