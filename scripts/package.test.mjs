import assert from 'node:assert/strict';
import { extractPack } from '@foundryvtt/foundryvtt-cli';
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
test('talent IDs and actions are valid and unique', async () => {
  const dir = join(root, 'src', 'talents');
  const ids = new Set();
  const actions = new Set();
  for (const file of await readdir(dir)) {
    const item = await json(join(dir, file));
    assert.match(item._id, /^[a-zA-Z0-9]{16}$/);
    assert.equal(item._key, "!items!" + item._id);
    assert(!ids.has(item._id));
    ids.add(item._id);
    assert.equal(item.type, 'talent');
    if (item._id !== 'FrostRayRider001') assert(item.system.nodes.length);
    else assert.deepEqual(item.system.nodes, []);
    for (const action of item.system.actions) {
      assert(!actions.has(action.id));
      actions.add(action.id);
      assert.equal(action.target.self, false);
      assert(action.effects.every((effect) => effect.result.type === 'success'));
    }
  }
  assert(ids.has('ArcaneFeint00001'));
  assert(ids.has('FrostRayRider001'));
  assert(actions.has('arcaneFeint'));
});

test('compiled LevelDB pack round-trips Arcane Feint without changing its rules', async () => {
  const stage = join(root, 'dist', 'crucible-content');
  const manifest = await json(join(stage, 'module.json'));
  const source = await json(join(root, 'src', 'talents', 'arcane-feint.json'));
  const temp = await mkdtemp(join(tmpdir(), 'crucible-content-'));
  try {
    const database = join(temp, 'db');
    const extracted = join(temp, 'src');
    await cp(join(stage, manifest.packs[0].path), database, { recursive: true });
    await extractPack(database, extracted);
    const files = await readdir(extracted);
    assert.equal(files.length, 2);
    const items = await Promise.all(files.map(file => json(join(extracted, file))));
    const item = items.find(item => item._id === source._id);
    const rider = items.find(item => item._id === 'FrostRayRider001');
    assert.deepEqual(rider.system, (await json(join(root, 'src', 'talents', 'frost-ray-rider.json'))).system);
    assert.deepEqual(manifest.esmodules, ['scripts/runtime/frost-ray.mjs']);
    assert.equal(await readFile(join(stage, manifest.esmodules[0]), 'utf8'),
      await readFile(join(root, manifest.esmodules[0]), 'utf8'));
    assert.equal(item._id, source._id);
    assert.deepEqual(item.system, source.system);
    const action = item.system.actions[0];
    assert(action.tags.includes('harmless'));
    assert.deepEqual(action.effects[0].statuses, ['exposed']);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
