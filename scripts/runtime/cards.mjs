import { MODULE_ID, TEMPLATE_ROOT } from "../constants.mjs";

/** Chat cards for the GM with the buttons of a block. */
export class Cards {
  static #handlers = new Map();

  /** @param {string} name @param {(data: object, button: HTMLElement) => Promise<void>} handler */
  static handle(name, handler) {
    Cards.#handlers.set(name, handler);
  }

  /**
   * @param {object} card `{title, text, rows: [{label, buttons: [{action, label, data}]}]}`
   */
  static async post({ title, text = "", rows = [] }) {
    const prepared = rows.map(row => ({
      ...row, buttons: row.buttons.map(b => ({ ...b, data: JSON.stringify(b.data ?? {}) }))
    }));
    const content = await foundry.applications.handlebars.renderTemplate(
      `${TEMPLATE_ROOT}/card.hbs`, { title, text, rows: prepared });
    return ChatMessage.implementation.create({
      content, whisper: ChatMessage.implementation.getWhisperRecipients("GM").map(u => u.id)
    });
  }

  static register() {
    Hooks.on("renderChatMessageHTML", (message, html) => {
      for (const button of html.querySelectorAll(`button[data-${MODULE_ID}]`)) {
        button.addEventListener("click", async () => {
          if (!game.user.isGM) return;
          const handler = Cards.#handlers.get(button.getAttribute(`data-${MODULE_ID}`));
          button.disabled = true;
          try {
            await handler?.(JSON.parse(button.dataset.payload), button);
          } finally {
            button.disabled = false;
          }
        });
      }
    });
  }
}
