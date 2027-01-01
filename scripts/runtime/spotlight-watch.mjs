import { Logger } from "../logger.mjs";
import { DaggerheartAdapter } from "../integration/daggerheart-adapter.mjs";
import { BlockRunner } from "./block-runner.mjs";
import { Effects } from "./effects.mjs";

/** Follows the spotlight, in combat (combat turn) and outside of it (system tracker). Active GM only. */
export class SpotlightWatch {
  static #current = null;

  static register() {
    Hooks.on("updateCombat", (combat, changes) => {
      if (!("turn" in changes)) return;
      SpotlightWatch.#move(combat.turn === null ? null : combat.combatant?.token ?? null);
    });
    for (const hook of ["createSetting", "updateSetting"]) {
      Hooks.on(hook, async setting => {
        if (setting.key !== DaggerheartAdapter.trackerSettingKey) return;
        const uuid = DaggerheartAdapter.trackerSpotlight;
        SpotlightWatch.#move(uuid ? await fromUuid(uuid) : null);
      });
    }
    Hooks.on("combatStart", async combat => {
      if (!game.user.isActiveGM) return;
      for (const combatant of combat.combatants) {
        if (combatant.actor && combatant.token) await BlockRunner.trigger("combatStart", combatant.actor, combatant.token);
      }
    });
  }

  static async #move(token) {
    if (!game.user.isActiveGM || !canvas.ready) return;
    const previous = SpotlightWatch.#current;
    if (previous?.uuid === token?.uuid) return;
    SpotlightWatch.#current = token;
    try {
      if (DaggerheartAdapter.isPlayerCharacter(previous?.actor)) {
        for (const other of canvas.scene.tokens) {
          if (other.actor) await Effects.remove(other.actor, f => f.until === "pcTurnEnd");
        }
      }
      if (!token?.actor) return;
      await Effects.remove(token.actor, f => f.until === "spotlight");
      await BlockRunner.trigger("spotlight", token.actor, token);
    } catch (error) {
      Logger.error("Spotlight handling failed.", error);
    }
  }
}
