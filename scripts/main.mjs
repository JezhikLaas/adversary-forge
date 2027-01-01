/**
 * Entry point. Registers hooks only; all logic lives in dedicated classes.
 * @module main
 */
import { MODULE_ID, REACTION_QUERY } from "./constants.mjs";
import { Logger } from "./logger.mjs";
import { EntryPoints } from "./entry-points.mjs";
import { ForgeHub } from "./apps/forge-hub.mjs";
import { BlockRunner } from "./runtime/block-runner.mjs";
import { Cards } from "./runtime/cards.mjs";
import { SpotlightWatch } from "./runtime/spotlight-watch.mjs";
import { Importer } from "./runtime/importer.mjs";

Hooks.once("init", () => {
  if (game.system.id !== "daggerheart") {
    Logger.warn("Inactive: Daggerheart only.");
    return;
  }
  EntryPoints.register();
  Cards.register();
  BlockRunner.registerCards();
  SpotlightWatch.register();
  CONFIG.queries[REACTION_QUERY] = data => BlockRunner.reactionQuery(data);
  Hooks.on("daggerheart.preUseAction", action => BlockRunner.beforeUse(action));
  Hooks.on("daggerheart.postUseAction", (action, config) => {
    BlockRunner.afterUse(action, config).catch(error => Logger.error("Block failed.", error));
  });
  // noinspection JSUnusedGlobalSymbols -- the API is called by macros.
  game.modules.get(MODULE_ID).api = {
    open: () => ForgeHub.open(),
    importPackage: data => Importer.import(data)
  };
});
