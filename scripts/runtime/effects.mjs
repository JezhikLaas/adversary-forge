import { MODULE_ID } from "../constants.mjs";

/** The temporary effects the blocks put on actors. Their flag says who caused them and when they end. */
export class Effects {
  static create(actor, { name, img = "icons/svg/aura.svg", statuses = [], changes = [], until = "manual", source, kind }) {
    return ActiveEffect.implementation.create({
      name, img, statuses,
      system: { changes, duration: { type: "temporary" } },
      flags: { [MODULE_ID]: { until, source, kind } }
    }, { parent: actor });
  }

  static find(actor, filter) {
    return actor.effects.filter(e => e.flags?.[MODULE_ID] && filter(e.flags[MODULE_ID]));
  }

  static async remove(actor, filter) {
    const ids = Effects.find(actor, filter).map(e => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  }

  /** @returns {TokenDocument[]} tokens of the scene held by the given token. */
  static heldBy(sourceUuid) {
    return canvas.scene.tokens.filter(t =>
      t.actor && Effects.find(t.actor, f => f.kind === "hold" && f.source === sourceUuid).length);
  }
}
