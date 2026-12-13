#!/usr/bin/env node
/** Reproduce the complete Maldoju factorial experiment with Node >= 20, no package dependency. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { cpus } from 'node:os';
import { createExperimentWorld, applyExperimentShock, PROFILES, REGIMES, WARMUP, RECOVERY, SOURCE_COMMIT, stepWorld, metrics } from '../public/robustesse/factorial-model.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEST = resolve(ROOT, 'public/robustesse/data');
const TRACE_REGIMES = new Set(['stable', 'variable', 'drought-90-80', 'drought-75-160', 'heat-stable', 'shutdown']);
const FIELDS = ['populationPre', 'populationEnd', 'population160', 'population320', 'minPopulation', 'minPopulationAll', 'retention', 'activityRatio', 'controlRatioEnd', 'controlRatio160', 'controlRatio320', 'populationAUC', 'extinctionEnd', 'extinction320', 'meanReservePre', 'realizedDiversityPre'];
async function provenance() {
  const hashes = {};
  for (const [key, file] of [['engineSha', 'public/robustesse/engine.mjs'], ['modelSha', 'public/robustesse/factorial-model.mjs'], ['runnerSha', 'scripts/factorial-experiment.mjs']]) {
    hashes[key] = createHash('sha256').update(await readFile(resolve(ROOT, file))).digest('hex');
  }
  return { sourceCommit: SOURCE_COMMIT, ...hashes };
}
function verifyProvenance(saved, current, phase) {
  if (!saved) throw new Error(`Checkpoint ${phase} has no provenance; rerun that phase with the current source.`);
  for (const key of ['sourceCommit', 'engineSha', 'modelSha', 'runnerSha']) {
    if (saved[key] !== current[key]) throw new Error(`Checkpoint ${phase}: ${key} differs from the current source; do not mix runs.`);
  }
}
function population(w) { let n = 0; for (const c of w.cells) if (c) n++; return n; }
function timeline(world, steps) {
  const populations = new Array(steps + 1), activity = new Array(steps + 1).fill(0);
  populations[0] = population(world);
  let maxBalanceError = 0;
  for (let t = 1; t <= steps; t++) {
    stepWorld(world); populations[t] = population(world); activity[t] = activity[t - 1] + world.last.activity;
    if (t % 40 === 0 || t === steps) maxBalanceError = Math.max(maxBalanceError, Math.abs(metrics(world).balanceError));
  }
  return { populations, activity, maxBalanceError };
}
function runBlock(job) {
  const rows = [], traces = [];
  let maxBalanceError = 0;
  for (const profile of job.profiles) {
    for (const variability of [...new Set(job.regimes.map(r => r.variability))]) {
      const regimes = job.regimes.filter(r => r.variability === variability);
      const world = createExperimentWorld({ profile, regime: { variability }, seed: job.seed, ...job.grid });
      for (let i = 0; i < WARMUP; i++) stepWorld(world);
      const pre = metrics(world), maxHorizon = Math.max(...regimes.map(r => r.duration + RECOVERY));
      const control = timeline(structuredClone(world), maxHorizon);
      maxBalanceError = Math.max(maxBalanceError, Math.abs(pre.balanceError), control.maxBalanceError);
      for (const regime of regimes) {
        const horizon = regime.duration + RECOVERY;
        let run = control;
        if (regime.type !== 'none') {
          const branch = structuredClone(world); applyExperimentShock(branch, regime); run = timeline(branch, horizon);
        }
        maxBalanceError = Math.max(maxBalanceError, run.maxBalanceError);
        const p = run.populations, c = control.populations, d = regime.duration;
        const minPopulation = Math.min(...p.slice(0, d + 1));
        const row = { phase: job.phase, seed: job.seed, width: job.grid.width, height: job.grid.height,
          regimeId: regime.id, profileId: profile.id, diversity: profile.diversity, capacity: profile.capacity, threshold: profile.threshold,
          mutationRate: profile.mutationRate, speciesPool: profile.speciesPool.join('|'),
          populationPre: pre.population, populationEnd: p[d], population160: p[d + 160], population320: p[d + 320],
          minPopulation, minPopulationAll: Math.min(...p.slice(0, horizon + 1)),
          retention: pre.population ? minPopulation / pre.population : null,
          activityRatio: control.activity[d] ? run.activity[d] / control.activity[d] : null,
          controlRatioEnd: c[d] ? p[d] / c[d] : null,
          controlRatio160: c[d + 160] ? p[d + 160] / c[d + 160] : null,
          controlRatio320: c[d + 320] ? p[d + 320] / c[d + 320] : null,
          populationAUC: p.slice(1, d + 1).reduce((a, b) => a + b, 0) / (d * world.size),
          extinctionEnd: p[d] === 0 ? 1 : 0, extinction320: p[d + 320] === 0 ? 1 : 0,
          meanReservePre: pre.meanReserve, realizedDiversityPre: pre.diversity,
          controlPopulationEnd: c[d], controlPopulation160: c[d + 160], controlPopulation320: c[d + 320],
          activityDuringShock: run.activity[d], controlActivityDuringShock: control.activity[d],
          maxBalanceError: run.maxBalanceError };
        rows.push(row);
        if (job.phase === 'main' && TRACE_REGIMES.has(regime.id)) {
          const t = [...new Set([0, ...Array.from({ length: Math.floor(horizon / 10) }, (_, k) => (k + 1) * 10), d, d + 160, horizon])].sort((a, b) => a - b);
          traces.push({ regimeId: regime.id, profileId: profile.id, seed: job.seed, t: t.map(x => x + WARMUP), population: t.map(x => p[x]) });
        }
      }
    }
  }
  return { rows, traces, maxBalanceError };
}
function random(seed = 20261213) {
  let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function summary(values, binary = false) {
  const x = values.filter(v => Number.isFinite(v)), n = x.length;
  if (!n) return { mean: null, low: null, high: null, n: 0 };
  const mean = x.reduce((a, b) => a + b, 0) / n;
  if (binary) {
    const z = 1.959963984540054, z2 = z * z, den = 1 + z2 / n, center = (mean + z2 / (2 * n)) / den;
    const half = z * Math.sqrt(mean * (1 - mean) / n + z2 / (4 * n * n)) / den;
    return { mean, low: Math.max(0, center - half), high: Math.min(1, center + half), n };
  }
  const rng = random(), samples = new Array(2000);
  for (let b = 0; b < samples.length; b++) { let sum = 0; for (let j = 0; j < n; j++) sum += x[Math.floor(rng() * n)]; samples[b] = sum / n; }
  samples.sort((a, b) => a - b);
  return { mean, low: samples[49], high: samples[1949], n };
}
function aggregate(rows) {
  const groups = new Map();
  for (const r of rows) { const key = `${r.phase}/${r.regimeId}/${r.profileId}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); }
  return [...groups.values()].map(g => {
    const r = g[0], out = { phase: r.phase, regimeId: r.regimeId, profileId: r.profileId, n: g.length, width: r.width, height: r.height };
    for (const f of FIELDS) out[f] = summary(g.map(x => x[f]), f.startsWith('extinction'));
    return out;
  });
}
function effects(rows) {
  const out = [], metricsList = ['populationEnd', 'population160', 'population320', 'retention'];
  for (const phase of [...new Set(rows.map(r => r.phase))].filter(p => p !== 'controls')) {
    const phaseRows = rows.filter(r => r.phase === phase);
    for (const regimeId of [...new Set(phaseRows.map(r => r.regimeId))]) {
      const regimeRows = phaseRows.filter(r => r.regimeId === regimeId);
      for (const [plan, capacities] of [['historical', [1.95, 4.6]], ['feasible', [3, 4.6]]]) {
        for (const metric of metricsList) for (const term of ['D', 'C', 'T', 'D:C', 'D:T', 'C:T', 'D:C:T']) {
          const vals = [];
          for (const seed of [...new Set(regimeRows.map(r => r.seed))]) {
            const cell = regimeRows.filter(r => r.seed === seed && capacities.includes(r.capacity));
            if (cell.length !== 8 || cell.some(r => !Number.isFinite(r[metric]))) continue;
            let sum = 0;
            for (const r of cell) {
              const signs = { D: r.diversity === 5 ? 1 : -1, C: r.capacity === capacities[1] ? 1 : -1, T: r.threshold === 2.8 ? 1 : -1 };
              sum += r[metric] * term.split(':').reduce((a, k) => a * signs[k], 1);
            }
            vals.push(sum / (2 ** (3 - term.split(':').length)));
          }
          if (vals.length) { const s = summary(vals); out.push({ phase, regimeId, plan, metric, term, estimate: s.mean, low: s.low, high: s.high, n: s.n }); }
        }
      }
    }
  }
  return out;
}
function comparisons(rows) {
  const out = [];
  for (const phase of [...new Set(rows.map(r => r.phase))]) for (const regimeId of [...new Set(rows.filter(r => r.phase === phase).map(r => r.regimeId))]) {
    const rr = rows.filter(r => r.phase === phase && r.regimeId === regimeId);
    for (const metric of ['populationEnd', 'population160', 'population320', 'retention']) {
      const differences = [];
      for (const seed of [...new Set(rr.map(r => r.seed))]) {
        const a = rr.find(r => r.seed === seed && r.profileId === 'd1-c195-t140'), b = rr.find(r => r.seed === seed && r.profileId === 'd5-c460-t280');
        if (a && b && Number.isFinite(a[metric]) && Number.isFinite(b[metric])) differences.push(b[metric] - a[metric]);
      }
      if (differences.length) { const s = summary(differences); out.push({ phase, regimeId, metric, estimate: s.mean, low: s.low, high: s.high, n: s.n, positive: differences.filter(v => v > 0).length, negative: differences.filter(v => v < 0).length, zero: differences.filter(v => v === 0).length }); }
    }
  }
  return out;
}
function aggregateTraces(traces) {
  const groups = new Map(); for (const t of traces) { const k = `${t.regimeId}/${t.profileId}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  return [...groups.values()].map(g => ({ regimeId: g[0].regimeId, profileId: g[0].profileId, n: g.length, t: g[0].t,
    population: g[0].t.map((_, i) => g.reduce((a, b) => a + b.population[i], 0) / g.length) }));
}
function compositionContrasts(rows) {
  const out = [];
  const controls = rows.filter(r => r.phase === 'controls'), main = rows.filter(r => r.phase === 'main');
  for (const regimeId of [...new Set(controls.map(r => r.regimeId))]) for (const metric of ['populationEnd', 'population160', 'population320']) {
    for (const comparison of ['mix-vs-mean-monoculture', 'mix-vs-best-monoculture-per-seed', 'mutation-effect', ...[1, 2, 3, 4, 5].map(i => `mix-vs-mono-${i}`)]) {
      const values = [];
      for (const seed of [...new Set(controls.filter(r => r.regimeId === regimeId).map(r => r.seed))]) {
        const rr = controls.filter(r => r.seed === seed && r.regimeId === regimeId), mix = rr.find(r => r.profileId === 'mix-no-mutation');
        if (!mix) continue;
        const mono = [1, 2, 3, 4, 5].map(i => rr.find(r => r.profileId === `mono-${i}`)?.[metric]);
        if (mono.some(v => !Number.isFinite(v))) continue;
        if (comparison === 'mix-vs-mean-monoculture') values.push(mix[metric] - mono.reduce((a, b) => a + b, 0) / 5);
        else if (comparison === 'mix-vs-best-monoculture-per-seed') values.push(mix[metric] - Math.max(...mono));
        else if (comparison === 'mutation-effect') {
          const mutated = main.find(r => r.regimeId === regimeId && r.seed === seed && r.profileId === 'd5-c460-t280');
          if (mutated) values.push(mutated[metric] - mix[metric]);
        } else values.push(mix[metric] - mono[Number(comparison.at(-1)) - 1]);
      }
      if (values.length) { const s = summary(values); out.push({ regimeId, metric, comparison, estimate: s.mean, low: s.low, high: s.high, n: s.n }); }
    }
  }
  return out;
}
async function pool(jobs, count) {
  const results = new Array(jobs.length); let next = 0, completed = 0;
  await Promise.all(Array.from({ length: Math.min(count, jobs.length) }, async () => {
    for (;;) { const i = next++; if (i >= jobs.length) return;
      results[i] = await new Promise((res, rej) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: jobs[i] });
        worker.once('message', res); worker.once('error', rej); worker.once('exit', code => { if (code) rej(new Error(`Worker exit ${code}`)); });
      }); completed++; process.stderr.write(`${jobs[i].phase}: ${completed}/${jobs.length} seed ${jobs[i].seed}\n`);
    }
  }));
  return { rows: results.flatMap(r => r.rows), traces: results.flatMap(r => r.traces), maxBalanceError: Math.max(...results.map(r => r.maxBalanceError)) };
}
async function output(combined, finishedPhases, started) {
  const rows = combined.flatMap(r => r.rows).sort((a, b) => a.phase.localeCompare(b.phase) || a.regimeId.localeCompare(b.regimeId) || a.profileId.localeCompare(b.profileId) || a.seed - b.seed);
  const allResults = aggregate(rows), allEffects = effects(rows), allComparisons = comparisons(rows);
  const rawHeader = Object.keys(rows[0]);
  const csv = rawHeader.join(',') + '\n' + rows.map(r => rawHeader.map(k => r[k] == null ? '' : String(r[k])).join(',')).join('\n') + '\n';
  await writeFile(resolve(DEST, 'factorial-raw.csv'), csv);
  const results = { metadata: { schemaVersion: 1, sourceCommit: SOURCE_COMMIT, experiment: 'maldoju-factorial-2026-12-13',
    date: '2026-12-13', grid: { width: 56, height: 40 }, seeds: Array.from({ length: 24 }, (_, i) => i + 1),
    warmup: WARMUP, recovery: RECOVERY, bootstrapResamples: 2000, bootstrapSeed: 20261213,
    confidence: 0.95, interval: 'percentile bootstrap of paired seed blocks; Wilson for extinction frequencies',
    finishedPhases, rows: rows.length,
    phases: [
      { id: 'main', seeds: [1, 24], grid: [56, 40], regimes: 22, profiles: 12, role: 'exploration' },
      { id: 'validation', seeds: [1001, 1032], grid: [56, 40], regimes: 4, profiles: 12, role: 'independent seed replication of prespecified contrasts' },
      { id: 'size-sensitivity', seeds: [2001, 2012], grid: [80, 48], regimes: 2, profiles: 12, role: 'sensitivity on an additional grid and seed sample' },
      { id: 'controls', seeds: [1, 24], grid: [56, 40], regimes: 4, profiles: 6, role: 'species composition and mutation controls' },
      { id: 'counterexample-validation', seeds: [3001, 3032], grid: [56, 40], regimes: 1, profiles: 2, role: 'replication of a counterexample selected after inspection of the principal map; independent of main seeds; shares seeds with diversity-validation' },
      { id: 'diversity-validation', seeds: [3001, 3032], grid: [56, 40], regimes: 1, profiles: 8, role: 'replication of a diversity counterexample selected after inspection of the principal map; independent of main seeds; shares seeds with counterexample-validation' },
    ].filter(p => finishedPhases.includes(p.id)),
    maxBalanceError: Math.max(...combined.map(r => r.maxBalanceError)),
    limitations: ['Les intervalles concernent les graines simulées, pas des écosystèmes réels.', 'La carte explore les régimes sans correction pour comparaisons multiples.', 'Diversité : accès à cinq optima, composition et mutation comprises.', 'Les phases validation et size-sensitivity sont spécifiées avant lecture des résultats; elles ne constituent pas une validation empirique.'],
    metrics: { populationEnd: 'Population à la fin de la fenêtre de choc (ou fenêtre témoin).', population160: 'Population 160 périodes après cette fenêtre.', population320: 'Population 320 périodes après cette fenêtre.', retention: 'Minimum entre début et fin du choc / population au début. Inclut les naissances.', activityRatio: 'Captation cumulée durant le choc / captation du témoin non choqué apparié.', populationAUC: 'Moyenne temporelle de la couverture pendant le choc.', extinction320: 'Fréquence de population nulle 320 périodes après le choc.' } },
    profiles: PROFILES, regimes: REGIMES,
    results: allResults.filter(r => r.phase === 'main'), effects: allEffects.filter(r => r.phase === 'main'),
    comparisons: allComparisons.filter(r => r.phase === 'main'), trajectories: aggregateTraces(combined.flatMap(r => r.traces)),
    validation: { results: allResults.filter(r => r.phase !== 'main'), effects: allEffects.filter(r => r.phase !== 'main'), comparisons: allComparisons.filter(r => r.phase !== 'main'), compositionContrasts: compositionContrasts(rows) } };
  await writeFile(resolve(DEST, 'factorial-results.json'), JSON.stringify(results));
  const files = ['public/robustesse/engine.mjs', 'public/robustesse/data/original-engine.mjs', 'public/robustesse/factorial-model.mjs', 'scripts/factorial-experiment.mjs', 'public/robustesse/data/factorial-results.json', 'public/robustesse/data/factorial-raw.csv', ...finishedPhases.map(p => `public/robustesse/data/factorial-checkpoint-${p}.json`)];
  const hashes = [];
  for (const file of files) { const data = await readFile(resolve(ROOT, file)); hashes.push({ file, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }); }
  await writeFile(resolve(DEST, 'factorial-manifest.json'), JSON.stringify({ experiment: results.metadata.experiment, sourceCommit: SOURCE_COMMIT, command: 'node scripts/factorial-experiment.mjs --workers 4', node: process.version, finishedPhases,
    checkpointAttestations: combined.map((r, i) => ({ phase: finishedPhases[i], attestation: r.provenance?.attestation ?? null })).filter(r => r.attestation), files: hashes }, null, 2) + '\n');
  process.stderr.write(`Saved ${rows.length} rows, phases ${finishedPhases.join(',')}, max budget error ${results.metadata.maxBalanceError}\n`);
}
async function main() {
  const args = process.argv.slice(2), workerArg = args.indexOf('--workers'), phaseArg = args.indexOf('--phase');
  const workers = Math.max(1, Math.min(8, Number(args[workerArg + 1]) || Math.min(4, cpus().length)));
  const requested = phaseArg >= 0 ? args[phaseArg + 1] : 'all', started = performance.now();
  await mkdir(DEST, { recursive: true });
  if (args.includes('--aggregate-only')) {
    const finished = [], combined = [];
    const current = await provenance();
    for (const phase of ['main', 'validation', 'size-sensitivity', 'controls', 'counterexample-validation', 'diversity-validation']) {
      try {
        const checkpoint = JSON.parse(await readFile(resolve(DEST, `factorial-checkpoint-${phase}.json`), 'utf8'));
        verifyProvenance(checkpoint.provenance, current, phase); combined.push(checkpoint); finished.push(phase);
      }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    if (!finished.includes('main')) throw new Error('No main checkpoint: run the complete experiment first.');
    await output(combined, finished, started); return;
  }
  const selected = ids => REGIMES.filter(r => ids.includes(r.id));
  const phasePlans = [
    { phase: 'main', seeds: Array.from({ length: 24 }, (_, i) => i + 1), grid: { width: 56, height: 40 }, profiles: PROFILES, regimes: REGIMES },
    { phase: 'validation', seeds: Array.from({ length: 32 }, (_, i) => i + 1001), grid: { width: 56, height: 40 }, profiles: PROFILES, regimes: selected(['stable', 'variable', 'drought-90-80', 'heat-stable']) },
    { phase: 'size-sensitivity', seeds: Array.from({ length: 12 }, (_, i) => i + 2001), grid: { width: 80, height: 48 }, profiles: PROFILES, regimes: selected(['drought-90-80', 'heat-stable']) },
    { phase: 'controls', seeds: Array.from({ length: 24 }, (_, i) => i + 1), grid: { width: 56, height: 40 },
      profiles: [...[1, 2, 3, 4, 5].map(type => ({ id: `mono-${type}`, diversity: 1, capacity: 4.6, threshold: 2.8, speciesPool: [type], mutationRate: 0, feasible: true })),
        { id: 'mix-no-mutation', diversity: 5, capacity: 4.6, threshold: 2.8, speciesPool: [1, 2, 3, 4, 5], mutationRate: 0, feasible: true }],
      regimes: selected(['stable', 'variable', 'drought-90-80', 'heat-stable']) },
    { phase: 'counterexample-validation', seeds: Array.from({ length: 32 }, (_, i) => i + 3001), grid: { width: 56, height: 40 },
      profiles: PROFILES.filter(p => ['d1-c195-t140', 'd5-c460-t280'].includes(p.id)), regimes: selected(['drought-75-160']) },
    { phase: 'diversity-validation', seeds: Array.from({ length: 32 }, (_, i) => i + 3001), grid: { width: 56, height: 40 },
      profiles: PROFILES.filter(p => p.capacity >= 3), regimes: selected(['drought-50-80']) },
  ];
  const combined = [], finished = [];
  for (const plan of phasePlans) {
    if (requested !== 'all' && plan.phase !== requested) continue;
    const jobs = plan.seeds.map(seed => ({ phase: plan.phase, seed, grid: plan.grid, profiles: plan.profiles, regimes: plan.regimes }));
    process.stderr.write(`Starting ${plan.phase}: ${jobs.length} seed blocks; ${plan.profiles.length} profiles; ${plan.regimes.length} regimes; ${workers} workers\n`);
    const before = await provenance();
    const result = await pool(jobs, workers);
    verifyProvenance(before, await provenance(), plan.phase);
    result.provenance = before; combined.push(result); finished.push(plan.phase);
    // Phase checkpoint is a scientific output, not an additional observation.
    await writeFile(resolve(DEST, `factorial-checkpoint-${plan.phase}.json`), JSON.stringify(result));
    // A standalone secondary phase must not erase the existing principal atlas.
    if (requested === 'all' || plan.phase === 'main') await output(combined, finished, started);
  }
}
if (isMainThread) await main(); else parentPort.postMessage(runBlock(workerData));
