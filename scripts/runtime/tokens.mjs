import { DaggerheartAdapter } from "../integration/daggerheart-adapter.mjs";
import { Geometry } from "../logic/geometry.mjs";

/** Token positions, distances and movement on the viewed scene. */
export class Tokens {
  /** @returns {TokenDocument|null} the token that stands for the actor right now. */
  static of(actor) {
    if (!actor) return null;
    if (actor.token) return actor.token;
    const active = actor.getActiveTokens();
    return (active.find(t => t.controlled) ?? active[0])?.document ?? null;
  }

  /** @returns {number} scene distance between a token and a token document or canvas point. */
  static distance(token, other) {
    const from = token.object.center;
    if (other.object) return token.object.distanceTo(other.object);
    return canvas.grid.measurePath([from, other]).distance;
  }

  /** @returns {TokenDocument[]} tokens of player characters within the range band. */
  static charactersWithin(token, range) {
    const limit = DaggerheartAdapter.rangeDistance(range);
    return canvas.tokens.placeables
      .filter(t => DaggerheartAdapter.isPlayerCharacter(t.actor) && Tokens.distance(token, t.document) <= limit)
      .map(t => t.document);
  }

  /** Move a token's center to a canvas point. `blink` teleports. */
  static move(token, center, { blink = false } = {}) {
    const x = Math.round(center.x - token.object.w / 2);
    const y = Math.round(center.y - token.object.h / 2);
    return token.move({ x, y, ...(blink ? { action: "blink" } : {}) });
  }

  /** Move a token towards a point by a range band. */
  static pullToward(token, point, range) {
    const pixels = (DaggerheartAdapter.rangeDistance(range) / canvas.grid.distance) * canvas.grid.size;
    return Tokens.move(token, Geometry.stepToward(token.object.center, point, pixels));
  }
}
