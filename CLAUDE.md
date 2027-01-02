# CLAUDE.md – adversary-forge

Published module of the maintainer (MIT, listed on the Domla module page): turns text descriptions of Daggerheart adversaries and
environments into packages with automation for Foundry v14. Concept: project doc `adversary-forge/KONZEPT.md`.
Conventions as in `daggerheart-currency` and `bazaar-and-barter`: vanilla ES modules, no build step, no
dependencies, ApplicationV2 + DialogV2, i18n en+de under `ADVERSARY_FORGE.*`, classes `domla` + `adversary-forge`,
theme colours only from `styles/domla.css`, code and comments in English, discussion in German.

## Publishing
- The repository is public. Creature files are ignored by git so players cannot read them; only `adversaries/shadow.json`
  is tracked, as example and test fixture. Never force-add others or put their content into tracked files or commit
  messages. Git does not back them up.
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

## Delivery and release
- New or changed creatures need no deployment: `npm run build`, then the maintainer imports a file from `dist/` in the
  world (hammer button). Re-import after a rebuild replaces the actor; tokens on a map may need to be placed again.
- Module code (`module.json`, `scripts/`, `templates/`, `styles/`, `lang/`, `assets/`) has to reach the live server:
  copy it and reload Foundry, or release it. Say which files changed.
- Versions: `<Daggerheart version>.<n>`, e.g. tag `v2.15.1.1`. The first three parts equal `system.lock.json`, `n` counts
  our releases for it from 1. Never use a hyphen (Foundry would sort `-10` before `-9`) or go back to lower numbers.
- Releases: tag `v*` on branch `master`; the workflow checks the tag, the tests and `hosting.json`. The maintainer commits, pushes
  and tags.

## Status
0.1.0, unit tests pass. Confirmed in a real world (2027-01-01, Daggerheart 2.15.0): import, healing with countdown
(Gieriger Schluck), hold and drag. Not yet confirmed: reaction roll on a player client, teleport, vulnerable from
light and its expiry, Fear surcharge, distance warning, difficulty returning, the marker window after the rework.
Foundry collections are not arrays (no `flatMap`): test fakes must behave like them.

## Known limits
- `pcTurnEnd` ends when the spotlight leaves a character, also if the effect began during that turn.
- Reminders, drag and expiry need the spotlight to be set in Foundry.
- Countdown blocks find a countdown whose name contains the given text; the GM creates it.
