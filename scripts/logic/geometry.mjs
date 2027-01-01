/** Plain 2D helpers in canvas pixels. */
export class Geometry {
  /**
   * The point reached when moving from `from` towards `to` by at most `length`.
   * @param {{x: number, y: number}} from
   * @param {{x: number, y: number}} to
   * @param {number} length
   * @returns {{x: number, y: number}}
   */
  static stepToward(from, to, length) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= length) return { x: to.x, y: to.y };
    const factor = length / distance;
    return { x: from.x + dx * factor, y: from.y + dy * factor };
  }
}
