/**
 * The catalogue of automation blocks. The forge validates specs against it and the module runs exactly
 * these types, so a new block starts here.
 */
import { RANGES, TRAITS } from "../constants.mjs";
import { Dice } from "./dice.mjs";

const text = v => typeof v === "string" && v.trim() !== "";
const positive = v => Number.isInteger(v) && v > 0;
const integer = v => Number.isInteger(v) && v !== 0;
const oneOf = (...values) => v => values.includes(v);
const optional = check => v => v === undefined || check(v);

const UNTIL = oneOf("spotlight", "pcTurnEnd", "manual");

/** type -> {on: allowed triggers, params: name -> check, mode: how much happens without the GM} */
export const BLOCKS = Object.freeze({
  hold: { on: ["attack"], mode: "auto", params: { status: oneOf("restrained") } },
  pull: {
    on: ["spotlight"], mode: "button",
    params: { marker: text, note: optional(text), distance: oneOf(...RANGES), damage: v => Dice.parse(v) !== null, damageType: oneOf("physical", "magical") }
  },
  countdown: { on: ["use"], mode: "auto", params: { name: text, change: integer } },
  modifier: { on: ["use"], mode: "auto", params: { key: oneOf("difficulty"), value: Number.isInteger, until: UNTIL } },
  condition: { on: ["use"], mode: "auto", params: { status: oneOf("vulnerable", "restrained", "hidden"), until: UNTIL } },
  teleport: { on: ["use"], mode: "button", params: { range: oneOf(...RANGES) } },
  surcharge: { on: ["use"], mode: "auto", params: { resource: oneOf("fear"), value: positive, whenStatus: text } },
  near: { on: ["use"], mode: "auto", params: { marker: text, note: optional(text), range: oneOf(...RANGES) } },
  reaction: {
    on: ["use"], mode: "button",
    params: { trait: oneOf(...TRAITS), difficulty: positive, range: oneOf(...RANGES), stress: positive, once: optional(v => typeof v === "boolean") }
  },
  remind: { on: ["spotlight", "combatStart", "attack"], mode: "button", params: { text } }
});

export class Blocks {
  /**
   * @param {object} block `{type, on, action?, ...params}`
   * @returns {string[]} problems, empty if the block is valid.
   */
  static validate(block) {
    const definition = BLOCKS[block?.type];
    if (!definition) return [`unknown block type "${block?.type}"`];
    const problems = [];
    if (!definition.on.includes(block.on)) problems.push(`${block.type}: "on" must be one of ${definition.on.join(", ")}`);
    for (const [name, check] of Object.entries(definition.params)) {
      if (!check(block[name])) problems.push(`${block.type}: invalid "${name}"`);
    }
    for (const name of Object.keys(block)) {
      if (!["type", "on", "action"].includes(name) && !(name in definition.params)) {
        problems.push(`${block.type}: unknown parameter "${name}"`);
      }
    }
    return problems;
  }

  /** @returns {object[]} the blocks that run on the given trigger, for `use` limited to the action. */
  static select(blocks, on, actionId) {
    return (blocks ?? []).filter(b => b.on === on && (!b.action || b.action === actionId));
  }
}
