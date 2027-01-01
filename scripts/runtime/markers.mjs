import { MARKERS_FLAG, MODULE_ID } from "../constants.mjs";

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

  /** @returns {Map<string, string>} marker id -> label, from all imported actors. */
  static known() {
    const markers = new Map();
    for (const actor of game.actors) {
      for (const marker of actor.getFlag(MODULE_ID, MARKERS_FLAG) ?? []) markers.set(marker.id, marker.label);
    }
    return markers;
  }
}
