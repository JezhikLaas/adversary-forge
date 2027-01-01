import { MARKERS_FLAG, MODULE_ID } from "../constants.mjs";
import { MarkerUsage } from "../logic/marker-usage.mjs";

/** Named points of a scene, such as a well. Stored as a scene flag. */
export class Markers {
  static get(id, scene = canvas.scene) {
    return scene?.getFlag(MODULE_ID, MARKERS_FLAG)?.[id] ?? null;
  }

  static set(id, point, scene = canvas.scene) {
    return scene.setFlag(MODULE_ID, MARKERS_FLAG, { [id]: { x: Math.round(point.x), y: Math.round(point.y) } });
  }

  /**
   * Wait for a click on the canvas.
   * @returns {Promise<{x: number, y: number}|null>} null on right click or Escape.
   */
  static pick(hint) {
    ui.notifications.info(hint);
    return new Promise(resolve => {
      const finish = point => {
        canvas.stage.off("pointerdown", onDown);
        window.removeEventListener("keydown", onKey, true);
        resolve(point);
      };
      const onDown = event => finish(event.button === 0 ? event.data.getLocalPosition(canvas.stage) : null);
      const onKey = event => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        finish(null);
      };
      canvas.stage.on("pointerdown", onDown);
      window.addEventListener("keydown", onKey, true);
    });
  }

  /** @returns {string} the name of a marker as the imported actors know it. */
  static label(id) {
    for (const actor of game.actors) {
      const marker = actor.getFlag(MODULE_ID, MARKERS_FLAG)?.find(m => m.id === id);
      if (marker) return marker.label;
    }
    return id;
  }

  /** The markers the creatures with a token on the scene need, with who uses them. */
  static needed(scene = canvas.scene) {
    const actors = new Map();
    for (const token of scene?.tokens ?? []) {
      if (token.actor) actors.set(token.actorId, token.actor);
    }
    return MarkerUsage.collect([...actors.values()].map(actor => ({
      name: actor.name,
      markers: actor.getFlag(MODULE_ID, MARKERS_FLAG) ?? [],
      features: actor.items.map(item => ({ name: item.name, blocks: item.flags?.[MODULE_ID]?.blocks ?? [] }))
    })));
  }
}
