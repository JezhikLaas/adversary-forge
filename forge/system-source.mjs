/** The sources of the Foundryborne system, cached in .cache/daggerheart/<version>. */
import { execFile } from "node:child_process";
import { access, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

const REPOSITORY = "https://github.com/Foundryborne/daggerheart";
/** Branch of the Foundry generation we target. Change it for Foundry v15. */
const MANIFEST = "https://raw.githubusercontent.com/Foundryborne/daggerheart/v14/system.json";

const run = promisify(execFile);

export class SystemSource {
  /** @returns {Promise<string>} version of the newest release. */
  static async latestVersion() {
    const response = await fetch(MANIFEST, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`${MANIFEST}: ${response.status}`);
    return (await response.json()).version;
  }

  /** Clones the release tag unless it is cached. @returns {Promise<string>} directory */
  static async ensure(root, version) {
    if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`invalid version "${version}"`);
    const directory = join(root, ".cache", "daggerheart", version);
    try {
      await access(join(directory, "system.json"));
      return directory;
    } catch {
      await rm(directory, { recursive: true, force: true });
      await mkdir(join(root, ".cache", "daggerheart"), { recursive: true });
      await run("git", ["clone", "--quiet", "--depth", "1", "--branch", version, REPOSITORY, directory]);
      return directory;
    }
  }
}
