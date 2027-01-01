import { MODULE_ID } from "./constants.mjs";
import { ForgeHub } from "./apps/forge-hub.mjs";

// noinspection JSUnusedGlobalSymbols -- Foundry calls onChange.
/** The GM button in the token controls. */
export class EntryPoints {
  static register() {
    Hooks.on("getSceneControlButtons", controls => {
      const tools = controls.tokens?.tools;
      if (!tools || !game.user.isGM) return;
      tools[MODULE_ID] = {
        name: MODULE_ID,
        order: Object.keys(tools).length,
        title: "ADVERSARY_FORGE.Hub.title",
        icon: "fa-solid fa-hammer",
        button: true,
        visible: true,
        onChange: () => ForgeHub.open()
      };
    });
  }
}
