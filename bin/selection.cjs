// Keep IDs identical with or without the optional source paths and screenshots.
// Include per-instance locks, since a parent lock can protect a nested group.
function selectionPayload(d) {
  const groups = d.groups.map(({ id, role, instances }) => [
    id,
    role,
    instances.map((n) => [n.id, n.index, n.locked, n.origin.pending]),
  ]);
  return JSON.stringify([
    d.page.projectDigest,
    d.page.sourceDigest,
    d.design,
    d.height,
    groups,
    d.views,
    d.checks,
  ]);
}
function instructions(design) {
  const nodes = design.groups.flatMap((g) => g.instances);
  const changes = [];
  for (const [key, result] of Object.entries(design.views)) {
    const width = Number(key);
    for (const { id, locked, origin } of nodes) {
      const before = result.before[id],
        after = result.target[id],
        diff = {};
      for (const key of Object.keys(after))
        if (before[key] !== after[key]) diff[key] = [before[key], after[key]];
      if (Object.keys(diff).length)
        changes.push({ id, width, locked, pending: origin.pending, diff });
    }
  }
  const constraints = {
    locked: nodes.filter((n) => n.locked).map((n) => n.id),
    pending: nodes.filter((n) => n.origin.pending).map((n) => n.id),
    preserve: ["data", "routes", "events", "forms", "keyboard", "aria"],
    editable:
      "Only properties listed in changes.json for unlocked, confirmed instances",
  };
  return { changes, constraints };
}
module.exports = { selectionPayload, instructions };
