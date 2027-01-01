/** Compile, verify against one system version, write dist/. Used by build and update. */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ForgePackage } from "../scripts/logic/package.mjs";
import { Contracts } from "./checks/contracts.mjs";
import { Shape } from "./checks/shape.mjs";
import { Library } from "./library.mjs";
import { SystemSource } from "./system-source.mjs";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LOCK = join(ROOT, "system.lock.json");

export class Pipeline {
  static async lockedVersion() {
    return JSON.parse(await readFile(LOCK, "utf8")).version;
  }

  /** @throws {Error} with all problems; nothing is written then. */
  static async build(version) {
    const source = await SystemSource.ensure(ROOT, version);
    const { package: pack, report } = await Library.compile(ROOT);
    const problems = [
      ...await Contracts.verify(source),
      ...await Shape.verify(source, pack.actors),
      ...ForgePackage.validate(pack)
    ];
    if (problems.length) throw new Error(`Daggerheart ${version}:\n- ${problems.join("\n- ")}`);
    const dist = join(ROOT, "dist");
    await rm(dist, { recursive: true, force: true });
    await mkdir(dist, { recursive: true });
    const files = Library.split(pack, version);
    for (const [name, data] of files) await writeFile(join(dist, name), `${JSON.stringify(data, null, 2)}\n`);
    Pipeline.#print(report);
    console.log(`\nDaggerheart ${version}: ${pack.actors.length} actor(s), ${files.size} file(s) in dist/`);
  }

  /** Records the version and makes the module manifest require it. */
  static async lock(version) {
    await writeFile(LOCK, `${JSON.stringify({ system: "daggerheart", version }, null, 2)}\n`);
    const manifest = join(ROOT, "module.json");
    const data = JSON.parse(await readFile(manifest, "utf8"));
    data.relationships.systems[0].compatibility = { minimum: version, verified: version };
    await writeFile(manifest, `${JSON.stringify(data, null, 2)}\n`);
    await Pipeline.#rewrite("hosting.json", /(?<=Daggerheart (?:ab )?)\d+\.\d+\.\d+/g, version);
    await Pipeline.#rewrite("README.md", /(?<=Foundryborne\/daggerheart\) )\d+\.\d+\.\d+/g, version);
  }

  /** Keeps the published version requirement in step with module.json. */
  static async #rewrite(file, pattern, version) {
    const path = join(ROOT, file);
    await writeFile(path, (await readFile(path, "utf8")).replace(pattern, version));
  }

  static #print(report) {
    for (const row of report) {
      console.log(`${row.actor} / ${row.feature}`);
      for (const key of ["native", "auto", "button", "manual"]) {
        if (row[key].length) console.log(`  ${key}: ${row[key].join(", ")}`);
      }
    }
  }
}
