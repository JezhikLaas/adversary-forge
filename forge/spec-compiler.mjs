/** Turns a spec (docs/SPEC.md) into Daggerheart document sources. */
import { MODULE_ID, PACKAGE_FORMAT, PACKAGE_VERSION, RANGES, TRAITS } from "../scripts/constants.mjs";
import { BLOCKS, Blocks } from "../scripts/logic/blocks.mjs";
import { Dice } from "../scripts/logic/dice.mjs";
import { documentId } from "./ids.mjs";

const ADVERSARY_TYPES = ["bruiser", "horde", "leader", "minion", "ranged", "skulk", "social", "solo", "standard", "support"];
const ENVIRONMENT_TYPES = ["exploration", "social", "traversal", "event"];
const ACTION_TYPES = ["attack", "damage", "healing", "effect"];
const FORMS = ["passive", "action", "reaction"];
const DAMAGE_TYPES = ["physical", "magical"];
const ICON = "icons/svg/aura.svg";

export class SpecCompiler {
  #spec;
  #problems = [];
  #report = [];

  constructor(spec) {
    this.#spec = spec;
  }

  /**
   * @returns {{package: object, report: object[]}}
   * @throws {Error} listing every problem of the spec.
   */
  compile() {
    const spec = this.#spec;
    this.#check(/^[a-z0-9-]+$/.test(spec.package ?? ""), "package: a lowercase slug is required");
    for (const marker of spec.markers ?? []) {
      this.#check(marker.id && marker.label && marker.hint, `markers.json: "${marker.id ?? "?"}" needs id, label and hint`);
    }
    const adversaries = (spec.adversaries ?? []).map(a => this.#adversary(a));
    const environments = (spec.environments ?? []).map(e => this.#environment(e));
    this.#check(adversaries.length + environments.length > 0, "the spec has no adversaries or environments");
    const ids = [...adversaries, ...environments].map(a => a._id);
    this.#check(new Set(ids).size === ids.length, "actor keys must be unique");
    if (this.#problems.length) throw new Error(this.#problems.join("\n"));
    return {
      package: { format: PACKAGE_FORMAT, version: PACKAGE_VERSION, name: spec.package, actors: [...adversaries, ...environments] },
      report: this.#report
    };
  }

  #check(condition, message) {
    if (!condition) this.#problems.push(message);
    return condition;
  }

  #actorBase(source, type) {
    this.#check(source.key && source.name, `${type}: "key" and "name" are required`);
    const wanted = new Set((source.features ?? []).flatMap(f => (f.blocks ?? []).map(b => b.marker)));
    const used = (this.#spec.markers ?? []).filter(m => wanted.has(m.id));
    return {
      _id: documentId(this.#spec.package, source.key),
      name: source.name,
      type,
      ...(source.img ? { img: source.img } : {}),
      flags: { [MODULE_ID]: { package: this.#spec.package, key: source.key, markers: used } }
    };
  }

  #adversary(source) {
    const where = source.name ?? source.key;
    this.#check([1, 2, 3, 4].includes(source.tier), `${where}: tier must be 1 to 4`);
    this.#check(ADVERSARY_TYPES.includes(source.type), `${where}: unknown type "${source.type}"`);
    this.#check(Number.isInteger(source.difficulty), `${where}: difficulty is missing`);
    const minion = source.type === "minion";
    this.#check(minion || source.thresholds?.length === 2, `${where}: thresholds [major, severe] are required`);
    this.#check(Number.isInteger(source.hp) && Number.isInteger(source.stress), `${where}: hp and stress are required`);
    const actor = this.#actorBase(source, "adversary");
    const attack = source.attack ?? {};
    this.#check(attack.name && Number.isInteger(attack.bonus), `${where}: attack needs name and bonus`);
    this.#check(RANGES.includes(attack.range), `${where}: attack range must be one of ${RANGES.join(", ")}`);
    actor.system = {
      tier: source.tier,
      type: source.type,
      difficulty: source.difficulty,
      damageThresholds: { major: source.thresholds?.[0] ?? 0, severe: source.thresholds?.[1] ?? 0 },
      resources: { hitPoints: { value: 0, max: source.hp }, stress: { value: 0, max: source.stress } },
      description: SpecCompiler.html(source.description),
      ...(source.notes ? { notes: SpecCompiler.html(source.notes) } : {}),
      motivesAndTactics: source.motives ?? "",
      experiences: Object.fromEntries((source.experiences ?? []).map(e =>
        [documentId(actor._id, "experience", e.name), { name: e.name, value: e.value }])),
      attack: {
        name: attack.name,
        range: attack.range,
        target: { type: "any", amount: 1 },
        roll: { type: "attack", bonus: attack.bonus },
        damage: { main: this.#damage(`${where} / ${attack.name}`, attack.damage, attack.damageType) }
      }
    };
    if (source.type === "horde") {
      this.#check(Dice.parse(source.horde?.damage) && source.horde?.hp, `${where}: horde needs {hp, damage}`);
      actor.system.typeData = { type: "horde", hordeHP: source.horde?.hp, hordeDamage: source.horde?.damage };
    }
    actor.prototypeToken = { name: source.name, disposition: -1 };
    actor.items = (source.features ?? []).map(f => this.#feature(actor, f));
    return actor;
  }

  #environment(source) {
    const where = source.name ?? source.key;
    this.#check([1, 2, 3, 4].includes(source.tier), `${where}: tier must be 1 to 4`);
    this.#check(ENVIRONMENT_TYPES.includes(source.type), `${where}: unknown type "${source.type}"`);
    this.#check(Number.isInteger(source.difficulty), `${where}: difficulty is missing`);
    const actor = this.#actorBase(source, "environment");
    const groups = (source.potentialAdversaries ?? []).map(group => {
      const uuids = group.keys.map(key => {
        this.#check((this.#spec.adversaries ?? []).some(a => a.key === key), `${where}: no adversary with key "${key}"`);
        return `Actor.${documentId(this.#spec.package, key)}`;
      });
      return [documentId(actor._id, "group", group.label), { label: group.label, adversaries: uuids }];
    });
    actor.system = {
      tier: source.tier,
      type: source.type,
      difficulty: source.difficulty,
      description: SpecCompiler.html(source.description),
      ...(source.notes ? { notes: SpecCompiler.html(source.notes) } : {}),
      impulses: source.impulses ?? "",
      potentialAdversaries: Object.fromEntries(groups)
    };
    actor.items = (source.features ?? []).map(f => this.#feature(actor, f));
    return actor;
  }

  #feature(actor, source) {
    const where = `${actor.name} / ${source.name}`;
    this.#check(source.name && FORMS.includes(source.form), `${where}: form must be one of ${FORMS.join(", ")}`);
    const id = documentId(actor._id, "feature", source.name);
    const effects = (source.effects ?? []).map(e => ({
      _id: documentId(id, "effect", e.key),
      name: e.name,
      img: e.img ?? ICON,
      transfer: false,
      statuses: e.statuses ?? [],
      description: SpecCompiler.html(e.description),
      system: { changes: [], duration: { type: "temporary" } }
    }));
    const actionIds = new Map((source.actions ?? []).map(a => [a.key, documentId(id, "action", a.key)]));
    const actions = (source.actions ?? []).map(a => this.#action(where, id, source, a, actionIds.get(a.key)));
    const blocks = (source.blocks ?? []).map(block => {
      this.#problems.push(...Blocks.validate(block).map(p => `${where}: ${p}`));
      if (!block.action) return block;
      this.#check(actionIds.has(block.action), `${where}: block refers to unknown action "${block.action}"`);
      return { ...block, action: actionIds.get(block.action) };
    });
    this.#check(!blocks.some(b => b.on === "use") || actions.length, `${where}: a block "on use" needs an action`);
    for (const block of blocks) {
      const markers = (this.#spec.markers ?? []).map(m => m.id);
      if (block.marker) this.#check(markers.includes(block.marker), `${where}: unknown marker "${block.marker}"`);
    }
    this.#report.push({
      actor: actor.name,
      feature: source.name,
      native: actions.map(a => a.name),
      auto: blocks.filter(b => BLOCKS[b.type]?.mode === "auto").map(b => b.type),
      button: blocks.filter(b => BLOCKS[b.type]?.mode === "button").map(b => b.type),
      manual: source.manual ?? []
    });
    return {
      _id: id,
      name: source.name,
      type: "feature",
      img: source.img ?? ICON,
      system: {
        featureForm: source.form,
        description: SpecCompiler.html(source.text),
        actions: Object.fromEntries(actions.map(a => [a._id, a]))
      },
      effects,
      flags: { [MODULE_ID]: { blocks } }
    };
  }

  #action(where, featureId, feature, source, id) {
    this.#check(source.key && ACTION_TYPES.includes(source.type), `${where}: action type must be one of ${ACTION_TYPES.join(", ")}`);
    const action = {
      _id: id,
      type: source.type,
      systemPath: "actions",
      name: source.name ?? feature.name,
      actionType: feature.form === "reaction" ? "reaction" : "action",
      chatDisplay: true,
      cost: Object.entries(source.cost ?? {}).map(([key, value]) => ({ key, value }))
    };
    if (source.range) {
      this.#check(RANGES.includes(source.range), `${where}: unknown range "${source.range}"`);
      action.range = source.range;
    }
    if (source.target) {
      this.#check(["self", "any", "friendly", "hostile"].includes(source.target), `${where}: unknown target "${source.target}"`);
      action.target = { type: source.target, amount: null };
    }
    if (source.effects) {
      action.effects = source.effects.map(key => {
        this.#check((feature.effects ?? []).some(e => e.key === key), `${where}: unknown effect "${key}"`);
        return { _id: documentId(featureId, "effect", key) };
      });
    }
    if (source.type === "healing") action.damage = { resources: SpecCompiler.#resources(source.heal) };
    if (source.damage) action.damage = { main: this.#damage(where, source.damage, source.damageType) };
    if (source.stress !== undefined) {
      this.#check(source.type === "attack", `${where}: only attack actions can make targets mark Stress`);
      this.#check(Number.isInteger(source.stress) && source.stress > 0, `${where}: stress must be a positive number`);
      action.damage = { main: null, ...action.damage, resources: SpecCompiler.#resources({ stress: source.stress }) };
    }
    if (source.type === "attack") {
      // Without a roll type the system skips the attack roll and asks every target for the reaction roll.
      const reactionOnly = source.save && source.attackBonus === undefined;
      action.roll = reactionOnly ? { type: null } : { type: "attack", bonus: source.attackBonus ?? 0 };
    }
    if (source.save) {
      this.#check(source.type === "attack", `${where}: only attack actions have a reaction roll; use the "reaction" block otherwise`);
      this.#check(TRAITS.includes(source.save.trait), `${where}: unknown trait "${source.save.trait}"`);
      this.#check(Number.isInteger(source.save.difficulty), `${where}: the reaction roll needs a difficulty`);
      action.save = { trait: source.save.trait, difficulty: source.save.difficulty, damageMod: source.save.damageMod ?? "none" };
    }
    return action;
  }

  /** Fixed amounts of resources an action restores (healing) or marks (attack). */
  static #resources(amounts) {
    return Object.fromEntries(Object.entries(amounts ?? {}).map(([key, amount]) => [key, {
      applyTo: key,
      value: { multiplier: "flat", dice: "d6", custom: { enabled: true, formula: String(amount) } }
    }]));
  }

  #damage(where, formula, type = "physical") {
    const dice = Dice.parse(formula);
    this.#check(dice, `${where}: unsupported damage formula "${formula}"`);
    this.#check(DAMAGE_TYPES.includes(type), `${where}: unknown damage type "${type}"`);
    return {
      type: [type],
      applyTo: "hitPoints",
      value: { multiplier: "flat", flatMultiplier: dice?.count ?? 1, dice: dice?.die ?? "d6", bonus: dice?.bonus ?? null }
    };
  }

  /** Escaped paragraphs; `**bold**` and `` `code` `` become bold. */
  static html(text) {
    if (!text) return "";
    const escaped = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return escaped.split(/\n+/).map(line => `<p>${line.replace(/\*\*(.+?)\*\*|`(.+?)`/g, (_, b, c) => `<strong>${b ?? c}</strong>`)}</p>`).join("");
  }
}
