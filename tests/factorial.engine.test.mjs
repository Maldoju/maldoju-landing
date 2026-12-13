import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../public/robustesse/engine.mjs';
import * as original from '../public/robustesse/data/original-engine.mjs';
import { PROFILES, createExperimentWorld } from '../public/robustesse/factorial-model.mjs';

const arrays = ['cells', 'energy', 'resources', 'ages', 'terrain', 'climate', 'blocked'];
function exact(a, b) { for (const key of arrays) assert.deepEqual(a[key], b[key], key); assert.deepEqual(engine.metrics(a), original.metrics(b)); }
test('historical default trajectories remain bit-for-bit identical to the frozen source commit', () => {
  for (const seed of [1, 42, 241212]) for (const strategy of ['yield', 'robust']) {
    const options = { seed, strategy, width: 40, height: 28, variability: .25 };
    const a = engine.createWorld(options), b = original.createWorld(options); exact(a, b);
    for (let t = 0; t < 400; t++) {
      if (t === 120) { const shock = { type: 'drought', strength: .9, duration: 80 }; engine.perturbWorld(a, shock); original.perturbWorld(b, shock); }
      const overrides = t > 250 ? { reserve: .6 } : {};
      engine.stepWorld(a, overrides); original.stepWorld(b, overrides);
    }
    exact(a, b);
  }
});
test('independent endpoints reproduce both historical strategies exactly', () => {
  for (const [strategy, id] of [['yield', 'd1-c195-t140'], ['robust', 'd5-c460-t280']]) {
    const options = { seed: 7, width: 40, height: 28, variability: .25 };
    const a = createExperimentWorld({ profile: PROFILES.find(p => p.id === id), seed: 7, width: 40, height: 28 });
    const b = original.createWorld({ ...options, strategy });
    for (let t = 0; t < 500; t++) { engine.stepWorld(a); original.stepWorld(b); }
    exact(a, b);
  }
});
test('the twelve profiles have equal initial budgets and independent capacity, threshold, and pools', () => {
  const worlds = PROFILES.map(profile => createExperimentWorld({ profile, seed: 11, width: 40, height: 28 }));
  const first = structuredClone(worlds[0]);
  for (let i = 0; i < worlds.length; i++) {
    const w = worlds[i], p = PROFILES[i];
    assert.deepEqual(w.cells.map(v => v ? 1 : 0), first.cells.map(v => v ? 1 : 0));
    for (const key of ['energy', 'resources', 'terrain', 'climate']) assert.deepEqual(w[key], first[key]);
    assert.equal(w.initialEnergy, first.initialEnergy); assert.equal(w.params.capacity, p.capacity); assert.equal(w.params.threshold, p.threshold); assert.deepEqual(w.params.speciesPool, p.speciesPool);
    engine.stepWorld(w, { capacity: 4.7 }); assert.equal(w.params.threshold, p.threshold); assert.deepEqual(w.params.speciesPool, p.speciesPool);
  }
});
test('capacity below post-maintenance reproduction threshold is structurally sterile and conserves resources', () => {
  const w = engine.createWorld({ seed: 19, width: 32, height: 24, capacity: 1.95, threshold: 2.8, flux: 2.5, variability: 0 });
  let births = 0;
  for (let i = 0; i < 700; i++) { engine.stepWorld(w); births += w.last.births; }
  assert.equal(births, 0); assert.ok(Math.abs(engine.metrics(w).balanceError) < 1e-7);
  const feasible = engine.createWorld({ seed: 19, width: 32, height: 24, capacity: 3, threshold: 2.8, flux: 2.5, variability: 0 });
  for (let i = 0; i < 300; i++) { engine.stepWorld(feasible); births += feasible.last.births; }
  assert.ok(births > 0);
});
test('single-species controls cannot generate another species, including with default mutation', () => {
  for (const type of [1, 2, 3, 4, 5]) {
    const w = engine.createWorld({ seed: 12, width: 32, height: 24, speciesPool: [type], capacity: 4.6, threshold: 2.8 });
    engine.runWorld(w, 500); for (const cell of w.cells) assert.ok(cell === 0 || cell === type);
  }
});
