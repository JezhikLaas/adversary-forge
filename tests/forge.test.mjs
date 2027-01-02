import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Dice } from "../scripts/logic/dice.mjs";
import { Geometry } from "../scripts/logic/geometry.mjs";
import { Blocks } from "../scripts/logic/blocks.mjs";
import { ForgePackage } from "../scripts/logic/package.mjs";
import { SpecCompiler } from "../forge/spec-compiler.mjs";
import { Library } from "../forge/library.mjs";
import { MarkerUsage } from "../scripts/logic/marker-usage.mjs";
import { DaggerheartAdapter } from "../scripts/integration/daggerheart-adapter.mjs";
import { fileURLToPath } from "node:url";

const read = async file => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), "utf8"));
const shadow = { package: "library", markers: await read("markers.json"), adversaries: [await read("adversaries/shadow.json")] };

test("damage formulas", () => {
  assert.deepEqual(Dice.parse("2d8+3"), { count: 2, die: "d8", bonus: 3 });
  assert.deepEqual(Dice.parse("d6"), { count: 1, die: "d6", bonus: null });
  assert.equal(Dice.parse("2d7"), null);
});

test("a step stops at the target", () => {
  assert.deepEqual(Geometry.stepToward({ x: 0, y: 0 }, { x: 10, y: 0 }, 4), { x: 4, y: 0 });
  assert.deepEqual(Geometry.stepToward({ x: 0, y: 0 }, { x: 3, y: 0 }, 4), { x: 3, y: 0 });
});

test("blocks are validated", () => {
  assert.deepEqual(Blocks.validate({ type: "countdown", on: "use", name: "Portal", change: -1 }), []);
  assert.equal(Blocks.validate({ type: "countdown", on: "spotlight", name: "", change: 0, extra: 1 }).length, 4);
  assert.equal(Blocks.validate({ type: "nope" }).length, 1);
});

test("the shadow compiles into a valid package with stable ids", () => {
  const first = new SpecCompiler(shadow).compile();
  assert.deepEqual(ForgePackage.validate(first.package), []);
  assert.deepEqual(new SpecCompiler(shadow).compile().package, first.package);
  const actor = first.package.actors[0];
  assert.equal(actor.system.attack.damage.main.value.flatMultiplier, 2);
  assert.equal(actor.items.length, 5);
});

test("an attack with a reaction roll only rolls an attack if it has a bonus", () => {
  const compile = action => {
    const creature = { ...shadow.adversaries[0], features: [{ name: "F", form: "action", actions: [{ key: "a", ...action }] }] };
    const { actors } = new SpecCompiler({ ...shadow, adversaries: [creature] }).compile().package;
    return Object.values(actors[0].items[0].system.actions)[0];
  };
  const save = { trait: "agility", difficulty: 14 };
  const reaction = compile({ type: "attack", save, stress: 1 });
  assert.deepEqual(reaction.roll, { type: null });
  assert.deepEqual(reaction.save, { ...save, damageMod: "none" });
  assert.equal(reaction.damage.main, null);
  assert.equal(reaction.damage.resources.stress.value.custom.formula, "1");
  const both = compile({ type: "attack", save, damage: "2d8+3", stress: 1 });
  assert.equal(both.damage.main.value.flatMultiplier, 2);
  assert.ok(both.damage.resources.stress);
  assert.deepEqual(compile({ type: "attack", save, attackBonus: 2 }).roll, { type: "attack", bonus: 2 });
  assert.deepEqual(compile({ type: "attack" }).roll, { type: "attack", bonus: 0 });
  assert.throws(() => compile({ type: "effect", stress: 1 }), /only attack actions/);
  assert.throws(() => compile({ type: "attack", save: { trait: "agility" } }), /difficulty/);
});

test("notes fill the notes of adversaries and environments", () => {
  const environment = { key: "well", name: "Brunnen", tier: 2, type: "event", difficulty: 14, notes: "**Hint**" };
  const spec = { ...shadow, adversaries: [{ ...shadow.adversaries[0], notes: "Hint" }], environments: [environment] };
  const { actors } = new SpecCompiler(spec).compile().package;
  assert.deepEqual(actors.map(a => a.system.notes), ["<p>Hint</p>", "<p><strong>Hint</strong></p>"]);
  assert.equal("notes" in new SpecCompiler(shadow).compile().package.actors[0].system, false);
});

test("a broken spec lists its problems", () => {
  assert.throws(() => new SpecCompiler({ package: "x", adversaries: [{ key: "a", name: "A" }] }).compile(), /tier[\s\S]*difficulty/);
});

test("environments link adversaries of the same package", () => {
  const spec = {
    ...shadow,
    environments: [{ key: "well", name: "Brunnen", tier: 2, type: "event", difficulty: 14,
      potentialAdversaries: [{ label: "Nebel", keys: ["shadow"] }], features: [] }]
  };
  const [adversary, environment] = new SpecCompiler(spec).compile().package.actors;
  assert.deepEqual(Object.values(environment.system.potentialAdversaries)[0].adversaries, [`Actor.${adversary._id}`]);
});

test("both languages have the same keys", async () => {
  const keys = async lang => Object.entries(JSON.parse(await readFile(new URL(`../lang/${lang}.json`, import.meta.url))).ADVERSARY_FORGE)
    .flatMap(([group, entries]) => Object.keys(entries).map(k => `${group}.${k}`)).sort();
  assert.deepEqual(await keys("de"), await keys("en"));
});

test("the whole library compiles and splits into one file per actor plus all.json", async () => {
  const { package: pack } = await Library.compile(fileURLToPath(new URL("..", import.meta.url)));
  const files = Library.split(pack, "1.2.3");
  assert.equal(files.size, pack.actors.length + 1);
  assert.equal(files.get("all.json").system.version, "1.2.3");
});

test("a replaced actor keeps its image, token and size", () => {
  const source = { name: "Neu", img: "new.svg", system: { tier: 2 }, prototypeToken: { name: "Neu", disposition: -1 }, items: [1] };
  const old = { name: "Alt", img: "mine.webp", system: { tier: 1, size: "large" },
    prototypeToken: { name: "Alt", texture: { src: "token.webp" } }, items: [] };
  assert.deepEqual(DaggerheartAdapter.keepWorldData(source, old), {
    name: "Neu", img: "mine.webp", system: { tier: 2, size: "large" },
    prototypeToken: { name: "Neu", texture: { src: "token.webp" } }, items: [1]
  });
  const named = { ...old, system: {}, prototypeToken: { name: "???" } };
  const kept = DaggerheartAdapter.keepWorldData(source, named);
  assert.equal(kept.prototypeToken.name, "???");
  assert.equal("size" in kept.system, false);
});

test("an import never replaces filled content with empty content", () => {
  const replace = (system, old) => DaggerheartAdapter.keepWorldData(
    { name: "A", system, prototypeToken: {} }, { name: "A", system: old, prototypeToken: {} }).system;
  const world = {
    description: "<p>World</p>", notes: "<p>World</p>", motivesAndTactics: "World", impulses: "World",
    experiences: { a: { name: "World", value: 2 } }, potentialAdversaries: { a: { label: "World", adversaries: [] } }
  };
  assert.deepEqual(replace({}, world), world);
  assert.deepEqual(replace({ description: "", notes: "<p></p>", motivesAndTactics: " ", impulses: "", experiences: {}, potentialAdversaries: {} }, world), world);
  const file = {
    description: "<p>File</p>", notes: "<p>File</p>", motivesAndTactics: "File", impulses: "File",
    experiences: { b: { name: "File", value: 3 } }, potentialAdversaries: { b: { label: "File", adversaries: [] } }
  };
  assert.deepEqual(replace(file, world), file);
  assert.deepEqual(replace({ notes: "" }, { notes: "<p></p>", typeData: { type: "horde" } }), { notes: "" });
});

test("a shared marker is listed once with every user", () => {
  const markers = [{ id: "water", label: "Wasserstelle", hint: "h" }];
  const creature = name => ({ name, markers, features: [{ name: "Trinken", blocks: [{ type: "near", marker: "water", note: "Brunnen" }] }] });
  const [marker, ...rest] = MarkerUsage.collect([creature("A"), creature("B")]);
  assert.equal(rest.length, 0);
  assert.deepEqual(marker.users.map(u => u.creature), ["A", "B"]);
});
