import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FROST_RAY_TALENT_ID, registerFrostRay} from './runtime/frost-ray.mjs';

const actor = {uuid: 'Actor.caster'};
const enemy = {uuid: 'Actor.target'};
const enemy2 = {uuid: 'Actor.target2'};
const hit = options => ({roll: {isSuccess: true, isCriticalSuccess: false}, isDamage: true, effects: [], ...options});
const crit = () => hit({roll: {isSuccess: true, isCriticalSuccess: true}});
const miss = () => hit({roll: {isSuccess: false, isCriticalSuccess: false}, isDamage: false});
const fake = (id, statuses, expiry, ability) => ({_id: id, statuses, duration: {value: 1, units: 'rounds', expiry}, ability});
const system = {api: {hooks: {talent: {}}}, CONST: {EFFECTS: {
  slowed: () => fake('slowed', ['slowed'], 'turnEnd'),
  freezing: (_actor, {ability}) => fake('freezing', ['freezing', 'slowed'], 'turnStart', ability)
}}};
assert(registerFrostRay(system));
const hook = system.api.hooks.talent[FROST_RAY_TALENT_ID].applyCriticalEffects;
const cast = (targets, data = {}) => hook.call(actor, {}, {
  isComposed: true, rune: {id: 'frost', scaling: 'wisdom'}, gesture: {id: 'ray'},
  eventsByTarget: new Map(targets.map(([target, ...roll]) => [target, {roll}])), ...data
});

test('each target gets its own outcome; hit lasts through next turn, critical uses one freezing rider', () => {
  const first = hit(), second = crit(), self = hit(), failed = miss();
  cast([[enemy, first], [enemy2, failed, second], [actor, self]]);
  assert.deepEqual(first.effects, [fake('slowed', ['slowed'], 'turnEnd')]);
  assert.deepEqual(second.effects, [fake('freezing', ['freezing', 'slowed'], 'turnEnd', 'wisdom')]);
  assert.deepEqual(failed.effects, []);
  assert.deepEqual(self.effects, []);
});

test('no rider on miss, cancelled roll, healing roll, wrong rune or gesture, or non-composed cast', () => {
  const failed = miss(), cancelled = hit({negated: true}), healing = hit({isDamage: false});
  cast([[enemy, failed, cancelled, healing]]);
  assert([failed, cancelled, healing].every(event => event.effects.length === 0));
  for (const config of [{rune: {id: 'flame'}}, {gesture: {id: 'pulse'}}, {isComposed: false}]) {
    const other = hit();
    cast([[enemy, other]], config);
    assert.deepEqual(other.effects, []);
  }
});

test('critical wins over multiple hits on one target, follows rune scaling, and avoids duplicate effects', () => {
  const ordinary = hit(), decisive = crit();
  const args = [[[enemy, ordinary, decisive]], {rune: {id: 'frost', scaling: 'intellect'}}];
  cast(...args); cast(...args);
  assert.deepEqual(ordinary.effects, []);
  assert.deepEqual(decisive.effects, [fake('freezing', ['freezing', 'slowed'], 'turnEnd', 'intellect')]);
});
