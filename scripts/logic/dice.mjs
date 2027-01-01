/** Damage formulas of the form `2d8+3`. */
export class Dice {
  static #PATTERN = /^(\d*)(d(?:4|6|8|10|12|20))([+-]\d+)?$/;

  /**
   * @param {string} formula
   * @returns {{count: number, die: string, bonus: number|null}|null} null if the formula is not supported.
   */
  static parse(formula) {
    const match = Dice.#PATTERN.exec(String(formula ?? "").replaceAll(" ", "").toLowerCase());
    if (!match) return null;
    const count = match[1] === "" ? 1 : Number(match[1]);
    if (count < 1) return null;
    return { count, die: match[2], bonus: match[3] ? Number(match[3]) : null };
  }
}
