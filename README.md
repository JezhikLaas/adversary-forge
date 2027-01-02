# Adversary Forge

A Foundry VTT module and a small build system for **your own Daggerheart adversaries and environments**:
describe them once, keep them as files in this repository, build them for the current system version and
import them with as much automation as possible.

> **Status:** pre-release (0.1), not yet tested in a live world. Requires Foundry VTT v14 and
> [Daggerheart by Foundryborne](https://github.com/Foundryborne/daggerheart) 2.15.1 or newer.

## Installation

In Foundry's setup screen: **Add-on Modules → Install Module**, paste the manifest URL
of the latest release into the field at the bottom and click **Install**:

```
https://github.com/JezhikLaas/adversary-forge/releases/latest/download/module.json
```

Then enable **Adversary Forge** in your world.

## AI Info
This module has been developed with the help of Claude Code.

## Features

- **One file per creature** – `adversaries/` and `environments/`, independent of the system version.
- **Checked against the system** – the build compares the generated data and the module's assumptions with
  the sources of the Daggerheart release, and writes nothing if something no longer fits.
- **Native where possible** – attacks, costs and healing stay ordinary system actions.
- **Automation blocks** – holding and dragging a target, countdowns, temporary modifiers and conditions,
  teleporting, reaction rolls, Fear surcharges, distance checks and reminders.
- **Scene markers** – reusable places on the map, such as a water spot, with a list of who needs them.
- **Safe re-import** – rebuilt creatures replace the imported ones after asking and keep their image and
  token. Text you added in the world stays where the file has none.
- **English and German** interface.

## From description to game

The module ships no ready-made creatures. To make your own, clone this repository (see Development).

1. Write the creature to `adversaries/<key>.json` or `environments/<key>.json` (format:
   [docs/SPEC.md](docs/SPEC.md); Claude does this from a plain text description). New markers go into
   `markers.json`.
2. Run `npm run build`. It lists per feature what runs natively, automatically, by button or by hand.
3. Import the file from `dist/` in your world.

## Getting started (GM)

Open the **hammer button in the token controls** and choose `dist/all.json` or a single creature. The actors
are created in the folder **Adversary Forge**. Replacing an actor keeps its image, prototype token
and token size; other changes made to it in Foundry are lost.

Then prepare the scene:

- Drag the actor onto the map.
- Place the markers in the same window. It lists those the creatures on the map need, and which feature uses each.
- Create the countdowns the creature mentions; the name must contain the word used in its feature.

## At the table

- Target tokens before attacking, so a hit can be applied to them.
- Set the spotlight through the combat tracker or the spotlight macro. Dragging and expiring effects depend
  on it.
- Buttons appear as chat cards that only the GM sees.

## System updates

Foundryborne releases often. After a release runs on your server:

```bash
npm run update          # newest release
npm run update 2.15.0   # a particular one
```

The command fetches the release, runs the checks, rebuilds `dist/` and records the version in
`system.lock.json` and `module.json`. If a check fails, nothing changes and the output names what to adapt.
The checks find renamed or removed fields and functions, not changed behaviour, so try the creatures briefly
after an update.

## Known limitations

- Daggerheart only.
- Automation that needs a token (holding, teleporting, reaction rolls) does not work for an environment
  that has none.
- A mechanic without a matching block stays manual until the module is extended.
- Dice, line of sight and rulings such as "is the light honest" stay with the table.

## Development

No dependencies – plain ES modules. Node ≥ 20 and git are needed for the build.

```bash
git clone https://github.com/JezhikLaas/adversary-forge.git
ln -s "$PWD/adversary-forge" <FoundryData>/Data/modules/adversary-forge
npm run build   # dist/ from the creature files
npm test        # unit tests for the pure logic
```

Architecture and conventions are documented in [CLAUDE.md](CLAUDE.md).

### Releasing

Versions have four parts, such as `2.15.1.1`: the first three are the Daggerheart version the module was checked
against (`system.lock.json`), the fourth counts our releases for it and starts again at 1 after a system update.

Publish a GitHub release by pushing a tag such as `v2.15.1.1`. The release workflow stops if the tag does not fit
`system.lock.json`. Otherwise it runs the tests, writes
version and URLs into `module.json` and attaches `module.json` and `module.zip` to the release. A release is
only needed when the module itself changes, not for new creatures.

## Foundry VTT Hosting

This module is made by the people behind Domla Foundry Hosting:
[managed Foundry VTT hosting from Germany](https://foundry.domla.de/en) for pen & paper groups.
No port forwarding, servers in Germany, support in English and German, and 14 days free to try.
All you need is your own Foundry VTT license. The module does not depend on our hosting.

Auf Deutsch: [Foundry VTT Hosting aus Deutschland](https://foundry.domla.de/)

## License

Code: [MIT](LICENSE) © 2027 Jözhik

The Cinzel font in `assets/fonts/` is under the [SIL Open Font License](assets/fonts/OFL.txt).
