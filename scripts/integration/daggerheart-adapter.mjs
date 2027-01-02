/** Everything that knows the Daggerheart system (checked against 2.12.9) lives here. */
const SYSTEM_ID = "daggerheart";

/** Content a GM may add in the world; an import without it does not clear it. */
const KEPT_IF_EMPTY = ["description", "notes", "motivesAndTactics", "impulses", "experiences", "potentialAdversaries"];

/** Blank text, HTML without any content, or a collection without entries. */
const isEmpty = value => typeof value === "string"
  ? value.replace(/<\/?(?:p|br)\b[^>]*>|&nbsp;/g, "").trim() === ""
  : Object.keys(value ?? {}).length === 0;

export class DaggerheartAdapter {
  static get #settings() {
    return CONFIG.DH.SETTINGS.gameSettings;
  }

  /** @returns {number} scene distance of a range band. */
  static rangeDistance(range) {
    return game.settings.get(SYSTEM_ID, DaggerheartAdapter.#settings.variantRules).rangeMeasurement[range];
  }

  static get fear() {
    return game.settings.get(SYSTEM_ID, DaggerheartAdapter.#settings.Resources.Fear);
  }

  static spendFear(actor, amount) {
    return actor.modifyResource([{ key: "fear", value: -amount }]);
  }

  static markStress(actor, amount) {
    return actor.modifyResource([{ key: "stress", value: amount }]);
  }

  /** Damage through the system, so thresholds, resistances and armor apply. */
  static damage(actor, total, type) {
    return actor.takeDamage({ total, damageTypes: [type] });
  }

  /**
   * Keep what a GM set up in the world when a rebuilt actor replaces the old one: image, token and size
   * always, content only where the new actor has none.
   * @param {object} source New actor data.
   * @param {object} old Source data of the actor it replaces.
   */
  static keepWorldData(source, old) {
    const prototypeToken = { ...old.prototypeToken };
    // A token name nobody changed follows a renamed creature.
    if (prototypeToken.name === old.name) prototypeToken.name = source.name;
    // The system takes the token size from the actor and resets it to medium if it is missing.
    const system = { ...source.system, ...(old.system.size ? { size: old.system.size } : {}) };
    for (const field of KEPT_IF_EMPTY) {
      if (isEmpty(system[field]) && !isEmpty(old.system[field])) system[field] = old.system[field];
    }
    return { ...source, img: old.img, prototypeToken, system };
  }

  static isPlayerCharacter(actor) {
    return actor?.type === "character";
  }

  static isStandardAttack(action) {
    return Boolean(action?.actor?.system?.attack) && action.id === action.actor.system.attack.id && !action.item;
  }

  /** Token uuid in the spotlight outside of combat, from the system's tracker setting. */
  static get trackerSpotlight() {
    const tracker = game.settings.get(SYSTEM_ID, DaggerheartAdapter.#settings.SpotlightTracker);
    return [...(tracker?.spotlightedTokens ?? [])][0] ?? null;
  }

  static get trackerSettingKey() {
    return `${SYSTEM_ID}.${DaggerheartAdapter.#settings.SpotlightTracker}`;
  }

  /** @returns {Promise<boolean>} false if no countdown has this name. */
  static async changeCountdown(name, change) {
    const setting = game.settings.get(SYSTEM_ID, DaggerheartAdapter.#settings.Countdowns);
    const wanted = name.toLocaleLowerCase();
    const found = Object.entries(setting.countdowns).find(([, c]) => c.name.toLocaleLowerCase().includes(wanted));
    if (!found) return false;
    const [id, countdown] = found;
    const current = Math.clamp(countdown.progress.current + change, 0, countdown.progress.start);
    setting.updateSource({ [`countdowns.${id}.progress.current`]: current });
    await game.system.api.applications.ui.DhCountdowns.gmSetSetting.call(setting, setting);
    return true;
  }

  /**
   * Let the owner roll a reaction roll.
   * @returns {Promise<{total: number, success: boolean}|null>}
   */
  static async reactionRoll(actor, trait, difficulty) {
    const result = await actor.diceRoll({
      actor,
      title: game.i18n.localize("DAGGERHEART.GENERAL.reactionRoll"),
      roll: { trait, difficulty, type: "trait" },
      actionType: "reaction",
      hasRoll: true
    });
    const evaluated = result?.evaluated ?? result?.roll;
    if (typeof evaluated?.total !== "number") return null;
    return { total: evaluated.total, success: Boolean(evaluated.isCritical) || evaluated.total >= difficulty };
  }
}
