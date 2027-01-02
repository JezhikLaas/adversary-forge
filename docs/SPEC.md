# Spec format

One JSON file per creature: `adversaries/<key>.json` and `environments/<key>.json`. See `adversaries/shadow.json`.
Named scene points the blocks use are listed once in `markers.json` (`[{ "id": "water", "label": "Wasserstelle",
"hint": "…" }]`). A marker is a kind of place, not a creature's property: reuse an existing one if the same spot is
meant in a scene, add one if two creatures could mean different spots. The creature's own word for it goes into the
block's `note`.
The files are independent of the system version; only `forge/` translates them into system data.

**Adversary:** `key, name, tier (1-4), type, difficulty, thresholds [major, severe], hp, stress, description,
motives, img, experiences [{name, value}], attack {name, bonus, range, damage, damageType}, notes, features`.
`img` only counts on the first import; after that the image set in the world stays.
Types: bruiser, horde (needs `horde {hp, damage}`), leader, minion, ranged, skulk, social, solo, standard, support.

**Environment:** `key, name, tier, type (exploration|social|traversal|event), difficulty, description, impulses,
potentialAdversaries [{label, keys}], notes, features`. `keys` are adversaries of the library.

`notes` is for hints to the GM and fills the Notes tab of the sheet.

A re-import never replaces filled content with empty content: if the description, notes, motives, impulses, experiences
or potential adversaries are missing in the file, those in the world stay. If the file has them, the file wins. To
remove such content, delete it in the world too.

**Feature:** `name, form (passive|action|reaction), text, actions, effects, blocks, manual [string]`.
In `text` and `notes`, `**bold**` and `` `code` `` become bold.

**Action:** `key, type (attack|damage|healing|effect), name, cost {fear|stress: n}, target (self|any|friendly|hostile),
range, damage "2d8+3", damageType (physical|magical), heal {hitPoints, stress, fear}, attackBonus,
save {trait, difficulty, damageMod} (attack only), stress n (attack only, targets mark it), effects [effect keys]`.
An attack with `save` and without `attackBonus` has no attack roll: every target makes the reaction roll. Applied to
the targets, `damage` respects the result, but `stress` hits everyone, and an effect may skip failed targets that
come after a successful one (system 2.15.1). With several targets, select the tokens that failed and apply to the
selection in the chat card.
**Effect:** `key, name, statuses, description`.

Ranges: melee, veryClose, close, far.

## Blocks

`{ "type": …, "on": …, "action": "<action key, optional>", …parameters }`

| type | on | parameters | does |
|---|---|---|---|
| hold | attack | status `restrained` | holds the targets that were hit, card to release |
| pull | spotlight | marker, note (optional), distance, damage, damageType | button: drag self and held targets towards the marker, damage |
| countdown | use | name, change | changes the countdown whose name contains `name` |
| modifier | use | key `difficulty`, value, until | temporary override |
| condition | use | status (vulnerable, restrained, hidden), until | condition on itself |
| teleport | use | range | button, then click the destination |
| surcharge | use | resource `fear`, value, whenStatus | extra cost while it has the status |
| near | use | marker, note (optional), range | warns if too far from the marker |
| reaction | use | trait, difficulty, range, stress, once | card per character in range: request roll, mark Stress |
| remind | spotlight, combatStart, attack | text | GM card |

`until`: spotlight (its next spotlight), pcTurnEnd (spotlight leaves a character), manual.
