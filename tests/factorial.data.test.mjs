import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const folder = resolve(root, 'public/robustesse/data');
const data = JSON.parse(await readFile(resolve(folder, 'factorial-results.json'), 'utf8'));
const lines = (await readFile(resolve(folder, 'factorial-raw.csv'), 'utf8')).trim().split('\n');
const header = lines.shift().split(',');
const rows = lines.map(line => Object.fromEntries(line.split(',').map((value, i) => [header[i], value])));

test('les données publiées contiennent chaque observation du protocole, une seule fois', () => {
  assert.equal(rows.length, 9056);
  assert.equal(data.metadata.rows, rows.length);
  const expected = { main: 6336, validation: 1536, 'size-sensitivity': 288, controls: 576, 'counterexample-validation': 64, 'diversity-validation': 256 };
  for (const [phase, count] of Object.entries(expected)) assert.equal(rows.filter(row => row.phase === phase).length, count);
  const keys = rows.map(r => [r.phase, r.seed, r.regimeId, r.profileId].join('/'));
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(new Set(data.metadata.finishedPhases), new Set(Object.keys(expected)));
  const seedSets = ['main', 'validation', 'size-sensitivity'].map(phase => new Set(rows.filter(r => r.phase === phase).map(r => r.seed)));
  for (let i = 0; i < seedSets.length; i++) for (let j = i + 1; j < seedSets.length; j++) assert.equal([...seedSets[i]].some(seed => seedSets[j].has(seed)), false);
});

test('chaque moyenne affichée du plan principal correspond au CSV par graine', () => {
  assert.equal(data.results.length, data.profiles.length * data.regimes.length);
  for (const result of data.results) {
    const observed = rows.filter(r => r.phase === 'main' && r.profileId === result.profileId && r.regimeId === result.regimeId);
    assert.equal(observed.length, 24);
    for (const [field, interval] of Object.entries(result)) {
      if (!interval || typeof interval !== 'object' || !('mean' in interval)) continue;
      const values = observed.filter(r => r[field] !== '').map(r => Number(r[field]));
      assert.equal(interval.n, values.length, `${result.profileId}/${result.regimeId}/${field}`);
      if (!values.length) { assert.equal(interval.mean, null); continue; }
      assert.ok(values.every(Number.isFinite));
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      assert.ok(Math.abs(mean - interval.mean) <= 1e-10, `${field}: ${mean} ≠ ${interval.mean}`);
      assert.ok(Number.isFinite(interval.low) && Number.isFinite(interval.high));
      assert.ok(interval.low <= interval.high);
      if (field.startsWith('extinction') && interval.mean === 0) assert.ok(interval.high > 0, 'Aucune extinction observée ne justifie pas une incertitude nulle.');
    }
  }
});

test('le manifeste lie les sorties et le protocole aux octets effectivement publiés', async () => {
  const manifest = JSON.parse(await readFile(resolve(folder, 'factorial-manifest.json'), 'utf8'));
  assert.equal(manifest.sourceCommit, 'a9b0315980f39507a6ffd9891e65f4129b9d572b');
  for (const item of manifest.files) {
    const bytes = await readFile(resolve(root, item.file));
    assert.equal(bytes.length, item.bytes, item.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256, item.file);
  }
  const original = await readFile(resolve(folder, 'original-engine.mjs'));
  assert.equal(createHash('sha256').update(original).digest('hex'), '30bc2a913bd23c4f4261dafe9f43a6eadd095b450521df51a32a8360abd9d170');
});
