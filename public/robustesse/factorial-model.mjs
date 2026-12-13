/* Shared, dependency-free specification for the browser and the Node experiment. */
import { createWorld, stepWorld, perturbWorld, metrics } from './engine.mjs';

export const SOURCE_COMMIT = 'a9b0315980f39507a6ffd9891e65f4129b9d572b';
export const WARMUP = 360;
export const RECOVERY = 320;
export const profileId = (d, c, t) => `d${d}-c${Math.round(c * 100)}-t${Math.round(t * 100)}`;
export const PROFILES = Object.freeze([1, 5].flatMap(diversity => [1.95, 3, 4.6].flatMap(capacity => [1.4, 2.8].map(threshold => ({
  id: profileId(diversity, capacity, threshold), diversity, capacity, threshold,
  speciesPool: diversity === 1 ? [3] : [1, 2, 3, 4, 5], mutationRate: 0.018,
  feasible: threshold <= capacity * 0.9985 - 0.04,
  label: `${diversity} type${diversity > 1 ? 's' : ''} · C ${capacity.toFixed(2)} · S ${threshold.toFixed(2)}`,
})))));
export const REGIMES = Object.freeze([
  { id: 'stable', label: 'Milieu stable', type: 'none', variability: 0, strength: 0, duration: 80 },
  { id: 'mild', label: 'Variabilité faible', type: 'none', variability: 0.25, strength: 0, duration: 80 },
  { id: 'variable', label: 'Variabilité forte', type: 'none', variability: 0.85, strength: 0, duration: 80 },
  ...[0.5, 0.75, 0.9, 1].flatMap(strength => [40, 80, 160, 320].map(duration => ({
    id: `drought-${Math.round(strength * 100)}-${duration}`, label: `Sécheresse ${Math.round(strength * 100)} % · ${duration} périodes`,
    type: 'drought', variability: 0.25, strength, duration,
  }))),
  { id: 'shutdown', label: 'Arrêt des apports · 600 périodes', type: 'drought', variability: 0.25, strength: 1, duration: 600 },
  { id: 'heat', label: 'Canicule · climat variable', type: 'heat', variability: 0.25, strength: 0.9, duration: 65 },
  { id: 'heat-stable', label: 'Canicule · climat stable', type: 'heat', variability: 0, strength: 0.85, duration: 80 },
]);
export function createExperimentWorld({ profile = PROFILES[0], regime = REGIMES[1], seed = 1, width = 56, height = 40 } = {}) {
  return createWorld({ width, height, seed, strategy: 'robust', flux: 1, connections: 0.7,
    variability: regime.variability, reserve: 1, ...profile });
}
export function applyExperimentShock(world, regime) {
  if (regime.type !== 'none') perturbWorld(world, { type: regime.type, strength: regime.strength, duration: regime.duration });
  return world;
}
export { stepWorld, metrics };
