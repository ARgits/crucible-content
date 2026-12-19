export const FROST_RAY_TALENT_ID = 'FrostRayRider001';

export function applyFrostRayRider(actor, action, effects) {
  if (!action.isComposed || action.rune?.id !== 'frost' || action.gesture?.id !== 'ray') return;

  for (const [target, group] of action.eventsByTarget) {
    if (!target || target === actor) continue;
    const hits = group.roll.filter(event => !event.negated && event.isDamage && event.roll?.isSuccess);
    const critical = hits.find(event => event.roll.isCriticalSuccess);
    const hit = critical ?? hits[0];
    if (!hit) continue;

    // Use the system's own Freezing damage and status; both riders expire after the target's next turn.
    const effect = critical
      ? effects.freezing(actor, {ability: action.rune.scaling ?? 'wisdom'})
      : effects.slowed(actor);
    if (critical) effect.duration = {...effect.duration, expiry: 'turnEnd'};
    if (!hit.effects.some(existing => existing._id === effect._id)) hit.effects.push(effect);
  }
}

export function registerFrostRay(system) {
  const registry = system?.api?.hooks?.talent;
  const effects = system?.CONST?.EFFECTS;
  if (!registry || typeof effects?.slowed !== 'function' || typeof effects?.freezing !== 'function') return false;
  registry[FROST_RAY_TALENT_ID] = {
    applyCriticalEffects(_item, action) {
      // In Crucible 0.12.0 this hook runs on damaging actions even on ordinary hits.
      applyFrostRayRider(this, action, effects);
    }
  };
  return true;
}

if (globalThis.Hooks) Hooks.once('setup', () => {
  if (game.system.id === 'crucible' && !registerFrostRay(game.system)) {
    console.warn('Crucible Content: Frost Ray hook unavailable.');
  }
});
