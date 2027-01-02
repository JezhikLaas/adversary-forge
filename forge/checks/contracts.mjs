/**
 * Everything the module and the compiler assume about the system, as a pattern in its sources.
 * A failed entry names the place to adapt. Extend this list whenever new system knowledge is used.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const ADAPTER = "scripts/integration/daggerheart-adapter.mjs";
const COMPILER = "forge/spec-compiler.mjs";
const RUNNER = "scripts/runtime/block-runner.mjs";
const BASE_ACTION = "module/data/action/baseAction.mjs";
const ACTOR = "module/documents/actor.mjs";
const SETTINGS = "module/config/settingsConfig.mjs";

const contract = (ours, file, pattern, what) => ({ ours, file, pattern, what });

export const CONTRACTS = [
  contract("scripts/main.mjs", BASE_ACTION, /Hooks\.call\(`\$\{CONFIG\.DH\.id\}\.preUseAction`, this, config\)/, "hook preUseAction"),
  contract("scripts/main.mjs", BASE_ACTION, /Hooks\.call\(`\$\{CONFIG\.DH\.id\}\.postUseAction`, this, config\)/, "hook postUseAction"),
  contract(ADAPTER, BASE_ACTION, /get item\(\)/, "Action#item"),
  contract(RUNNER, "module/data/chat-message/helpers.mjs", /id: token\?\.id/, "targets carry the token id"),
  contract(RUNNER, "module/dice/d20Roll.mjs", /isHit\(tokenOrActorOrTarget\)/, "D20Roll#isHit"),
  contract(RUNNER, "module/dice/d20Roll.mjs", /config\.evaluated = roll/, "roll result in config.evaluated"),
  contract(ADAPTER, ACTOR, /async modifyResource\(resources\)/, "Actor#modifyResource"),
  contract(ADAPTER, ACTOR, /async takeDamage\(args, \{ actionUuid = null/, "Actor#takeDamage"),
  contract(ADAPTER, ACTOR, /'total' in args \? args/, "takeDamage accepts {total, damageTypes}"),
  contract(ADAPTER, ACTOR, /async diceRoll\(config\)/, "Actor#diceRoll"),
  contract(ADAPTER, ACTOR, /this\.system\.metadata\.usesSize && !data\.system\?\.size/, "token size in system.size"),
  contract(ADAPTER, "module/data/actor/base.mjs", /schema\.description = /, "content field description"),
  contract(ADAPTER, "module/data/actor/adversary.mjs", /motivesAndTactics: new [\s\S]*notes: new [\s\S]*experiences: new /, "content fields of adversaries"),
  contract(ADAPTER, "module/data/actor/environment.mjs", /impulses: new [\s\S]*potentialAdversaries: new [\s\S]*notes: new /, "content fields of environments"),
  contract(ADAPTER, SETTINGS, /variantRules: 'VariantRules'/, "setting VariantRules"),
  contract(ADAPTER, SETTINGS, /Fear: 'ResourcesFear'/, "setting ResourcesFear"),
  contract(ADAPTER, SETTINGS, /Countdowns: 'Countdowns'/, "setting Countdowns"),
  contract(ADAPTER, SETTINGS, /SpotlightTracker: 'SpotlightTracker'/, "setting SpotlightTracker"),
  contract(ADAPTER, "module/data/spotlightTracker.mjs", /spotlightedTokens/, "spotlight tracker field"),
  contract(ADAPTER, "module/data/settings/VariantRules.mjs", /rangeMeasurement[\s\S]*melee[\s\S]*veryClose[\s\S]*close[\s\S]*far/, "range distances"),
  contract(ADAPTER, "module/applications/ui/countdowns.mjs", /static async gmSetSetting\(data\)/, "DhCountdowns.gmSetSetting"),
  contract(ADAPTER, "module/applications/ui/countdowns.mjs", /countdown\.progress\.current/, "countdown progress"),
  contract("scripts/runtime/spotlight-watch.mjs", "module/applications/ui/combatTracker.mjs", /turn: this\.viewed\.turn === toggleTurn \? null : toggleTurn/, "spotlight is the combat turn"),
  contract(COMPILER, BASE_ACTION, /get hasRoll\(\) \{\s*return !!this\.roll\?\.type;/, "no attack roll without a roll type"),
  contract(COMPILER, "module/data/fields/action/saveField.mjs", /!config\.hasRoll \|\| config\.evaluated\?\.isHit\(t\)/, "without an attack roll every target makes the reaction roll"),
  contract(COMPILER, "module/data/fields/action/effectsField.mjs", /this\.hasSave && baseToken\.saveResult\?\.success === true/, "a successful reaction roll prevents the effects"),
  contract(COMPILER, "module/config/actionConfig.mjs", /none: \{[^}]*mod: 0,\s*onSuccess: true/, "a successful reaction roll prevents the damage")
];

export class Contracts {
  /** @returns {Promise<string[]>} broken assumptions, empty if all hold. */
  static async verify(source, contracts = CONTRACTS) {
    const problems = [];
    for (const { ours, file, pattern, what } of contracts) {
      const text = await readFile(join(source, file), "utf8").catch(() => null);
      if (text === null) problems.push(`${what}: ${file} is gone (adapt ${ours})`);
      else if (!pattern.test(text)) problems.push(`${what}: changed in ${file} (adapt ${ours})`);
    }
    return problems;
  }
}
