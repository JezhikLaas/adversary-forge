import { MODULE_ID, REACTION_QUERY } from "../constants.mjs";
import { Logger } from "../logger.mjs";
import { Blocks } from "../logic/blocks.mjs";
import { DaggerheartAdapter } from "../integration/daggerheart-adapter.mjs";
import { Tokens } from "./tokens.mjs";
import { Markers } from "./markers.mjs";
import { Effects } from "./effects.mjs";
import { Cards } from "./cards.mjs";

const t = (key, data) => game.i18n.format(`ADVERSARY_FORGE.${key}`, data ?? {});

/** Runs the blocks of an actor's features. Everything happens on the GM's client. */
export class BlockRunner {
  /** Blocks of all features for a trigger, with their feature. */
  static #blocks(actor, on) {
    return Array.from(actor.items).flatMap(item =>
      Blocks.select(item.flags?.[MODULE_ID]?.blocks, on).map(block => ({ item, block })));
  }

  /** Before an action: refuse what cannot be paid, warn about distance. */
  static beforeUse(action) {
    const item = action.item;
    if (!game.user.isGM || !item) return true;
    const token = Tokens.of(action.actor);
    for (const block of Blocks.select(item.flags?.[MODULE_ID]?.blocks, "use", action.id)) {
      if (block.type === "surcharge" && action.actor.statuses.has(block.whenStatus)) {
        const own = action.cost?.find(c => c.key === block.resource)?.value ?? 0;
        if (DaggerheartAdapter.fear < own + block.value) {
          ui.notifications.warn(t("Notify.notEnoughFear", { value: own + block.value }));
          return false;
        }
      }
      if (block.type === "near" && token) {
        const marker = Markers.get(block.marker);
        if (!marker) ui.notifications.warn(t("Notify.markerMissing", { marker: Markers.label(block.marker) }));
        else if (Tokens.distance(token, marker) > DaggerheartAdapter.rangeDistance(block.range)) {
          ui.notifications.warn(t("Notify.tooFar", { marker: Markers.label(block.marker) }));
        }
      }
    }
    return true;
  }

  /** After an action: the standard attack triggers `attack` blocks, a feature action its `use` blocks. */
  static async afterUse(action, config) {
    if (!game.user.isGM || !action.actor) return;
    const token = Tokens.of(action.actor);
    if (DaggerheartAdapter.isStandardAttack(action)) {
      for (const { item, block } of BlockRunner.#blocks(action.actor, "attack")) {
        await BlockRunner.#run({ actor: action.actor, token, item, block, config });
      }
    } else if (action.item) {
      for (const block of Blocks.select(action.item.flags?.[MODULE_ID]?.blocks, "use", action.id)) {
        await BlockRunner.#run({ actor: action.actor, token, item: action.item, block, config });
      }
    }
  }

  /** Spotlight and combat start. */
  static async trigger(on, actor, token) {
    for (const { item, block } of BlockRunner.#blocks(actor, on)) {
      await BlockRunner.#run({ actor, token, item, block }).catch(error => Logger.error(`Block ${block.type} failed.`, error));
    }
  }

  static async #run(context) {
    const { actor, token, item, block } = context;
    const title = `${token?.name ?? actor.name}: ${item.name}`;
    switch (block.type) {
      case "remind":
        return Cards.post({ title, text: block.text });
      case "countdown":
        if (!await DaggerheartAdapter.changeCountdown(block.name, block.change)) {
          ui.notifications.warn(t("Notify.countdownMissing", { name: block.name }));
        }
        return;
      case "surcharge":
        if (actor.statuses.has(block.whenStatus)) await DaggerheartAdapter.spendFear(actor, block.value);
        return;
      case "modifier":
        await Effects.remove(actor, f => f.kind === `modifier:${item.id}`);
        return Effects.create(actor, {
          name: item.name, until: block.until, source: token?.uuid, kind: `modifier:${item.id}`,
          changes: [{ key: `system.${block.key}`, type: "override", value: block.value }]
        });
      case "condition":
        await Effects.remove(actor, f => f.kind === `condition:${item.id}`);
        return Effects.create(actor, {
          name: item.name, statuses: [block.status], until: block.until, source: token?.uuid, kind: `condition:${item.id}`
        });
      case "hold": return BlockRunner.#hold(context, title);
      case "pull": return BlockRunner.#pull(context, title);
      case "teleport":
        if (!token) return;
        return Cards.post({ title, rows: [{ label: "", buttons: [
          { action: "teleport", label: t("Card.pickTarget"), data: { token: token.uuid, range: block.range } }] }] });
      case "reaction": return BlockRunner.#reaction(context, title);
    }
  }

  static async #hold({ token, item, block, config }, title) {
    if (!token) return;
    const hits = (config?.targets ?? []).filter(target =>
      target.hitResult?.success || config.evaluated?.isHit?.(target));
    for (const hit of hits) {
      const victim = canvas.scene.tokens.get(hit.id);
      if (!victim?.actor) continue;
      await Effects.remove(victim.actor, f => f.kind === "hold" && f.source === token.uuid);
      await Effects.create(victim.actor, { name: item.name, statuses: [block.status], source: token.uuid, kind: "hold" });
    }
    const held = Effects.heldBy(token.uuid);
    const rows = held.map(v => ({ label: v.name, buttons: [
      { action: "release", label: t("Card.release"), data: { token: v.uuid, source: token.uuid } }] }));
    if (!(config?.targets ?? []).length) {
      rows.push({ label: t("Card.noTarget"), buttons: [
        { action: "hold", label: t("Card.holdTargets"), data: { source: token.uuid, name: item.name, status: block.status } }] });
    }
    if (rows.length) await Cards.post({ title, rows });
  }

  static async #pull({ token, block }, title) {
    if (!token) return;
    const held = Effects.heldBy(token.uuid);
    if (!held.length) return;
    await Cards.post({ title, rows: held.map(v => ({ label: v.name, buttons: [
      { action: "pull", label: t("Card.pull", { damage: block.damage }), data: {
        source: token.uuid, token: v.uuid, marker: block.marker, distance: block.distance,
        damage: block.damage, damageType: block.damageType } },
      { action: "release", label: t("Card.release"), data: { token: v.uuid, source: token.uuid } }] })) });
  }

  static async #reaction({ token, item, block }, title) {
    if (!token) return;
    const seen = token.getFlag(MODULE_ID, `seen.${item.id}`) ?? [];
    const characters = Tokens.charactersWithin(token, block.range).filter(c => !block.once || !seen.includes(c.actor.uuid));
    if (!characters.length) return void ui.notifications.info(t("Notify.noCharacters"));
    if (block.once) await token.setFlag(MODULE_ID, `seen.${item.id}`, [...seen, ...characters.map(c => c.actor.uuid)]);
    await Cards.post({
      title,
      text: t("Card.reaction", { trait: game.i18n.localize(CONFIG.DH.ACTOR.abilities[block.trait].label), difficulty: block.difficulty }),
      rows: characters.map(c => ({ label: c.name, buttons: [
        { action: "roll", label: t("Card.requestRoll"), data: { actor: c.actor.uuid, trait: block.trait, difficulty: block.difficulty, stress: block.stress } },
        { action: "stress", label: t("Card.markStress", { value: block.stress }), data: { actor: c.actor.uuid, stress: block.stress } }] }))
    });
  }

  /** The buttons of the cards. */
  static registerCards() {
    Cards.handle("teleport", async ({ token: uuid, range }) => {
      const token = await fromUuid(uuid);
      if (token?.parent !== canvas.scene) return void ui.notifications.warn(t("Notify.wrongScene"));
      const point = await Markers.pick(t("Notify.pickTarget"));
      if (!point) return;
      if (Tokens.distance(token, point) > DaggerheartAdapter.rangeDistance(range)) ui.notifications.warn(t("Notify.outOfRange"));
      await Tokens.move(token, canvas.grid.getCenterPoint(point), { blink: true });
    });

    Cards.handle("hold", async ({ source, name, status }) => {
      const targets = [...game.user.targets];
      if (!targets.length) return void ui.notifications.warn(t("Notify.targetFirst"));
      for (const target of targets) {
        await Effects.create(target.actor, { name, statuses: [status], source, kind: "hold" });
      }
    });

    Cards.handle("release", async ({ token: uuid, source }) => {
      const token = await fromUuid(uuid);
      if (token?.actor) await Effects.remove(token.actor, f => f.kind === "hold" && f.source === source);
    });

    Cards.handle("pull", async data => {
      const source = await fromUuid(data.source);
      const victim = await fromUuid(data.token);
      const marker = Markers.get(data.marker);
      if (!source?.object || !victim?.object) return void ui.notifications.warn(t("Notify.wrongScene"));
      if (!Effects.find(victim.actor, f => f.kind === "hold" && f.source === data.source).length) {
        return void ui.notifications.info(t("Notify.notHeld"));
      }
      if (marker) {
        await Tokens.pullToward(source, marker, data.distance);
        await Tokens.pullToward(victim, marker, data.distance);
      } else ui.notifications.warn(t("Notify.markerMissing", { marker: Markers.label(data.marker) }));
      const roll = await new Roll(data.damage).evaluate();
      await roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: source }) });
      await DaggerheartAdapter.damage(victim.actor, roll.total, data.damageType);
    });

    Cards.handle("stress", async ({ actor: uuid, stress }) => {
      const actor = await fromUuid(uuid);
      if (actor) await DaggerheartAdapter.markStress(actor, stress);
    });

    Cards.handle("roll", async ({ actor: uuid, trait, difficulty, stress }) => {
      const actor = await fromUuid(uuid);
      if (!actor) return;
      const owner = game.users.find(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"));
      const data = { actorId: uuid, trait, difficulty };
      const result = owner ? await owner.query(REACTION_QUERY, data) : await BlockRunner.reactionQuery(data);
      if (!result) return;
      if (!result.success) await DaggerheartAdapter.markStress(actor, stress);
      await Cards.post({ title: actor.name, text: t(result.success ? "Card.success" : "Card.failure", { total: result.total }) });
    });
  }

  /** Runs on the client that rolls. */
  static async reactionQuery({ actorId, trait, difficulty }) {
    const actor = await fromUuid(actorId);
    if (!actor?.isOwner) return null;
    return DaggerheartAdapter.reactionRoll(actor, trait, difficulty);
  }
}
