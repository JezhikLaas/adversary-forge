/** Every field and fixed value we generate must also occur in the compendia of the system. */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const VALUE_KEYS = new Set(["type", "range", "actionType", "featureForm", "applyTo", "key", "dice", "multiplier", "damageMod", "trait"]);

/** Collects `path -> values`; generated ids in paths become `*`. */
function walk(node, path, out) {
  if (Array.isArray(node)) {
    for (const value of node) walk(value, `${path}[]`, out);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "flags") continue;
      walk(value, `${path}.${/^[A-Za-z0-9]{16}$/.test(key) ? "*" : key}`, out);
    }
  }
  if (!out.has(path)) out.set(path, new Set());
  if (node === null || typeof node !== "object") out.get(path).add(node);
}

export class Shape {
  /** @returns {Promise<string[]>} fields or values the system does not know. */
  static async verify(source, actors) {
    const known = new Map();
    for (const kind of ["adversaries", "environments"]) {
      const directory = join(source, "src", "packs", kind);
      for (const name of await readdir(directory)) {
        if (!name.endsWith(".json")) continue;
        const data = JSON.parse(await readFile(join(directory, name), "utf8"));
        walk(data, "actor", known);
      }
    }
    const mine = new Map();
    for (const actor of actors) walk(actor, "actor", mine);
    const problems = [];
    for (const [path, values] of mine) {
      if (!known.has(path)) {
        problems.push(`unknown field ${path}`);
        continue;
      }
      if (!VALUE_KEYS.has(path.split(".").at(-1))) continue;
      for (const value of values) {
        if (!known.get(path).has(value)) problems.push(`unknown value ${JSON.stringify(value)} for ${path}`);
      }
    }
    return problems;
  }
}
