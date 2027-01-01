# CLAUDE.md – adversary-forge

Published module of the maintainer (MIT, listed on the Domla module page): turns text descriptions of Daggerheart adversaries and
environments into packages with automation for Foundry v14. Concept: project doc `adversary-forge/KONZEPT.md`.
Conventions as in `daggerheart-currency` and `bazaar-and-barter`: vanilla ES modules, no build step, no
dependencies, ApplicationV2 + DialogV2, i18n en+de under `ADVERSARY_FORGE.*`, classes `domla` + `adversary-forge`,
theme colours only from `styles/domla.css`, code and comments in English, discussion in German.

## Publishing
- The repository is public: creature files are visible to everyone.
- `hosting.json` (de/en) feeds the module page and is attached to each release. Announcements only for new modules and
  major versions; never change an announcement id. Checked by `.github/hosting-check.jq`.

## Turning a description into library content

1. Read `docs/SPEC.md`.
2. Write `adversaries/<key>.json` or `environments/<key>.json` (reuse a marker from `markers.json` if it means the
   same spot, see `docs/SPEC.md`). Keep the
   maintainer's wording in `text`; never invent stats. Ask if a required value is missing.
3. For every part of a feature choose, in this order: native action, existing block, `manual` entry.
   Suggest a new block only if it would serve more than one creature.
4. `npm run build`, then `npm test`.
5. Tell the maintainer what runs by itself, what is a button and what stays manual.

## System updates

The live system runs the newest Foundryborne release, and releases are frequent.
`npm run update` clones that release into `.cache/`, checks `forge/checks/contracts.mjs` (assumptions about the
system sources) and `forge/checks/shape.mjs` (generated fields and values against the compendia), builds `dist/`
and only then writes `system.lock.json` and the system compatibility in `module.json`.
If a check fails: fix the adapter or the compiler, never the content files, and never just loosen a contract.
Every new piece of system knowledge gets a contract. The checks find renamed or removed things, not changed
behaviour, so a short test in Foundry is still needed after an update.

## Architecture
- Content: `adversaries/`, `environments/`, `markers.json`. Output: `dist/` (generated, not in git).
- `forge/` compiles content (Node ≥ 20 and git). `scripts/` is the Foundry module; it runs the blocks.
- `scripts/logic/` is pure and unit tested. `logic/blocks.mjs` is the only list of block types, used by both
  the forge and the module. A new block: definition there, case in `runtime/block-runner.mjs`, row in `docs/SPEC.md`.
- System knowledge only in `integration/daggerheart-adapter.mjs` (and the data format in `forge/spec-compiler.mjs`),
  checked against the version in `system.lock.json`.
- Blocks live in `flags.adversary-forge.blocks` of the feature items, so copies and variants keep them.
- Blocks run on the GM's client: feature actions and the standard attack via `daggerheart.preUseAction` /
  `postUseAction`, spotlight via `updateCombat` and the system's spotlight tracker.

## Status
0.1.0: unit tests pass; **not yet tried in a real Foundry world**. To check there: import, attack with hit on a
targeted token, drag card, reaction roll on a player client, teleport and marker click, countdown change,
difficulty effect, spotlight in and out of combat.

## Known limits
- `pcTurnEnd` ends when the spotlight leaves a character, also if the effect began during that turn.
- Reminders, drag and expiry need the spotlight to be set in Foundry.
- Countdown blocks find a countdown whose name contains the given text; the GM creates it.
