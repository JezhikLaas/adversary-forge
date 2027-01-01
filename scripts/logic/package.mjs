import { MODULE_ID, PACKAGE_FORMAT, PACKAGE_VERSION } from "../constants.mjs";
import { Blocks } from "./blocks.mjs";

/** The file the forge writes and the module imports. */
export class ForgePackage {
  /**
   * @param {object} data Parsed JSON.
   * @returns {string[]} problems, empty if the package can be imported.
   */
  static validate(data) {
    if (data?.format !== PACKAGE_FORMAT) return ["not an Adversary Forge package"];
    if (data.version !== PACKAGE_VERSION) return [`unsupported package version ${data.version}`];
    if (!Array.isArray(data.actors) || !data.actors.length) return ["the package has no actors"];
    const problems = [];
    for (const actor of data.actors) {
      if (!["adversary", "environment"].includes(actor.type) || !actor.name || !actor._id) {
        problems.push(`invalid actor "${actor.name ?? "?"}"`);
        continue;
      }
      for (const item of actor.items ?? []) {
        for (const block of item.flags?.[MODULE_ID]?.blocks ?? []) {
          problems.push(...Blocks.validate(block).map(p => `${actor.name} / ${item.name}: ${p}`));
        }
      }
    }
    return problems;
  }
}
