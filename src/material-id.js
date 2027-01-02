// Built-in library coordinates only. The first two segments are local checkout
// prefixes, independent of the published example name.
export function materialId({ type, path }) {
  return [type, ...path.split("/").slice(2)].join(":");
}
