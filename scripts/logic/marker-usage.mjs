/** Which creatures and features need which marker. Derived from the blocks, so it cannot go stale. */
export class MarkerUsage {
  /**
   * @param {Array<{name: string, markers: object[], features: Array<{name: string, blocks: object[]}>}>} creatures
   * @returns {Array<{id: string, label: string, hint: string, users: Array<{creature: string, feature: string, note: string}>}>}
   */
  static collect(creatures) {
    const markers = new Map();
    for (const creature of creatures) {
      for (const feature of creature.features) {
        for (const block of feature.blocks) {
          const definition = creature.markers.find(m => m.id === block.marker);
          if (!definition) continue;
          if (!markers.has(definition.id)) markers.set(definition.id, { hint: "", ...definition, users: [] });
          const users = markers.get(definition.id).users;
          const note = block.note ?? "";
          if (!users.some(u => u.creature === creature.name && u.feature === feature.name && u.note === note)) {
            users.push({ creature: creature.name, feature: feature.name, note });
          }
        }
      }
    }
    return [...markers.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
}
