/** Pure constants. No Foundry globals, so the logic modules and the forge can use them. */
export const MODULE_ID = "adversary-forge";
export const PACKAGE_FORMAT = "adversary-forge";
export const PACKAGE_VERSION = 1;

/** Scene flag: marker id -> {x, y}. */
export const MARKERS_FLAG = "markers";

export const REACTION_QUERY = `${MODULE_ID}.reactionRoll`;
export const IMPORT_FOLDER = "Adversary Forge";
export const TEMPLATE_ROOT = `modules/${MODULE_ID}/templates`;

export const RANGES = Object.freeze(["melee", "veryClose", "close", "far"]);
export const TRAITS = Object.freeze(["agility", "strength", "finesse", "instinct", "presence", "knowledge"]);
