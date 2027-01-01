/** Reads the repository content and compiles it. */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SpecCompiler } from "./spec-compiler.mjs";

/** Part of every document id: never change it, or rebuilt actors no longer replace imported ones. */
const NAMESPACE = "library";

const json = async file => JSON.parse(await readFile(file, "utf8"));

async function folder(directory) {
  const files = (await readdir(directory)).filter(f => f.endsWith(".json")).sort();
  return Promise.all(files.map(async f => {
    const entry = await json(join(directory, f));
    if (`${entry.key}.json` !== f) throw new Error(`${f}: file name and "key" must match`);
    return entry;
  }));
}

export class Library {
  /**
   * @param {string} root Repository root.
   * @returns {Promise<{package: object, report: object[]}>}
   */
  static async compile(root) {
    return new SpecCompiler({
      package: NAMESPACE,
      markers: await json(join(root, "markers.json")),
      adversaries: await folder(join(root, "adversaries")),
      environments: await folder(join(root, "environments"))
    }).compile();
  }

  /**
   * One package per actor (an environment brings its potential adversaries) and one with everything.
   * @returns {Map<string, object>} file name -> package
   */
  static split(pack, version) {
    const wrap = actors => ({ ...pack, system: { id: "daggerheart", version }, actors });
    const files = new Map([["all.json", wrap(pack.actors)]]);
    for (const actor of pack.actors) {
      const linked = Object.values(actor.system.potentialAdversaries ?? {})
        .flatMap(group => group.adversaries.map(uuid => uuid.split(".")[1]));
      const actors = [actor, ...pack.actors.filter(a => linked.includes(a._id))];
      files.set(`${actor.flags["adversary-forge"].key}.json`, wrap(actors));
    }
    return files;
  }
}
