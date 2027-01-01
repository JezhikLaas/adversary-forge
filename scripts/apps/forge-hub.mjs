import { TEMPLATE_ROOT } from "../constants.mjs";
import { Logger } from "../logger.mjs";
import { Importer } from "../runtime/importer.mjs";
import { Markers } from "../runtime/markers.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// noinspection JSUnusedGlobalSymbols -- Foundry reads the static fields and calls the underscore methods.
/** The GM window: import packages and place the markers of the viewed scene. */
export class ForgeHub extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "adversary-forge-hub",
    classes: ["domla", "adversary-forge"],
    window: { title: "ADVERSARY_FORGE.Hub.title", icon: "fa-solid fa-hammer", resizable: true },
    position: { width: 480 },
    actions: { place: ForgeHub.#place }
  };

  static PARTS = { body: { template: `${TEMPLATE_ROOT}/hub.hbs` } };

  static open() {
    return new ForgeHub().render({ force: true });
  }

  async _prepareContext() {
    return {
      markers: Markers.needed().map(marker => ({ ...marker, placed: Markers.get(marker.id) !== null })),
      hasScene: Boolean(canvas.scene)
    };
  }

  #hooks = [];

  /** The list follows the tokens of the viewed scene. */
  _onFirstRender(context, options) {
    super._onFirstRender(context, options);
    this.#hooks = ["createToken", "deleteToken", "canvasReady"].map(name => [name, Hooks.on(name, () => this.render())]);
  }

  _onClose(options) {
    super._onClose(options);
    for (const [name, id] of this.#hooks) Hooks.off(name, id);
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.querySelector("[data-package]").addEventListener("change", async event => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const actors = await Importer.import(JSON.parse(await file.text()));
        ui.notifications.info(game.i18n.format("ADVERSARY_FORGE.Import.done", { count: actors.length }));
      } catch (error) {
        Logger.error("Import failed.", error);
        ui.notifications.error(game.i18n.format("ADVERSARY_FORGE.Import.failed", { reason: error.message }));
      }
      this.render();
    });
  }

  static async #place(event, target) {
    if (!canvas.scene) return;
    await this.minimize();
    const point = await Markers.pick(game.i18n.localize("ADVERSARY_FORGE.Notify.pickMarker"));
    if (point) await Markers.set(target.dataset.marker, point);
    await this.maximize();
    this.render();
  }
}
