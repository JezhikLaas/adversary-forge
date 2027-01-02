import { IMPORT_FOLDER } from "../constants.mjs";
import { DaggerheartAdapter } from "../integration/daggerheart-adapter.mjs";
import { ForgePackage } from "../logic/package.mjs";

/** Creates the actors of a package in the world. */
export class Importer {
  /**
   * @param {object} data Parsed package.
   * @returns {Promise<Actor[]>}
   * @throws {Error} if the package is invalid.
   */
  static async import(data) {
    const problems = ForgePackage.validate(data);
    if (problems.length) throw new Error(problems.join("; "));
    Importer.#warnVersion(data);
    const existing = data.actors.filter(source => game.actors.get(source._id));
    const replace = !existing.length || await foundry.applications.api.DialogV2.confirm({
      classes: ["domla"],
      window: { title: "ADVERSARY_FORGE.Import.replaceTitle" },
      content: `<p>${game.i18n.format("ADVERSARY_FORGE.Import.replace", { count: existing.length })}</p>`
    });
    const folder = game.folders.find(f => f.type === "Actor" && f.name === IMPORT_FOLDER)
      ?? await Folder.implementation.create({ name: IMPORT_FOLDER, type: "Actor" });
    const created = [];
    for (const source of data.actors) {
      const old = game.actors.get(source._id);
      if (old && !replace) continue;
      const target = old?.folder?.id ?? folder.id;
      const data = old ? DaggerheartAdapter.keepAppearance(source, old.toObject()) : source;
      await old?.delete();
      created.push(await Actor.implementation.create({ ...data, folder: target }, { keepId: true, keepEmbeddedIds: true }));
    }
    return created;
  }

  /** A package built for another system version may carry an outdated data format. */
  static #warnVersion(data) {
    const built = data.system?.version;
    if (built && built !== game.system.version) {
      ui.notifications.warn(game.i18n.format("ADVERSARY_FORGE.Import.version", { built, running: game.system.version }));
    }
  }
}
