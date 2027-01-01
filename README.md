# Adversary Forge

Private library of Daggerheart adversaries and environments, plus the Foundry v14 module that runs their automation.

| Folder | Content |
|---|---|
| `adversaries/`, `environments/` | one file per creature, edit these |
| `dist/` | generated packages for import (`all.json` and one per creature) |
| `forge/` | build system |
| `scripts/`, `templates/`, `styles/`, `lang/`, `assets/` | the Foundry module |

## Commands (Node 20 or newer, git)
- `npm run update`: after a Daggerheart release. Checks the new version, rebuilds, records it.
- `npm run build`: after changing content.
- `npm test`

## In Foundry
1. Copy or link this folder to `<Foundry data>/Data/modules/adversary-forge` and enable the module.
   For a remote server copy `module.json`, `scripts`, `templates`, `styles`, `lang`, `assets`.
2. Token controls, hammer button: import `dist/all.json` or a single creature.
3. Place the markers once per scene, create the countdowns the creatures mention.
4. Set the spotlight through the combat tracker or the spotlight macro; target tokens before attacking.
