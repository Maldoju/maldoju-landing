import test from 'node:test';
import assert from 'node:assert/strict';
import { energyScenario, energyDemandScenario, energyGrid, maintenanceScenario } from '../public/complexite/01-ia-limites-abondance/models.mjs';

function close(actual, expected, message = '') {
  assert.ok(Math.abs(actual - expected) <= 1e-10 * Math.max(1, Math.abs(expected)), `${message} (${actual} vs ${expected})`);
}

test('une tâche dix fois plus efficace, utilisée vingt fois plus, double la consommation', () => {
  const result = energyScenario({ efficiencyGain: 10, usageMultiplier: 20 });
  assert.equal(result.energyMultiplier, 2);
  assert.equal(result.energyChangePercent, 100);
  assert.equal(result.direction, 'increase');
});

test('le volume peut croître sans hausse totale si le gain est suffisant', () => {
  const result = energyScenario({ efficiencyGain: 10, usageMultiplier: 5 });
  assert.equal(result.energyMultiplier, 0.5);
  assert.equal(result.energyChangePercent, -50);
  assert.equal(result.direction, 'decrease');
});

test('le seuil stable est valide aussi bien pour une amélioration que pour une dégradation', () => {
  for (const value of [0.25, 0.5, 1, 2, 7.5, 10, 40]) {
    const result = energyScenario({ efficiencyGain: value, usageMultiplier: value });
    assert.equal(result.energyMultiplier, 1);
    assert.equal(result.breakEvenUsage, value);
    assert.equal(result.direction, 'stable');
  }
});

test('la relation de demande ne réagit pas au prix lorsque l’élasticité vaut zéro', () => {
  for (const priceReduction of [0.25, 1, 5, 40]) {
    const result = energyDemandScenario({ priceReduction, elasticity: 0, autonomousDemand: 3, efficiencyGain: 10 });
    assert.equal(result.usageMultiplier, 3);
    assert.equal(result.energyMultiplier, 0.3);
  }
});

test('l’efficacité énergétique ne modifie pas automatiquement le prix ni la demande', () => {
  const one = energyDemandScenario({ efficiencyGain: 1, priceReduction: 4, elasticity: 0.5 });
  const ten = energyDemandScenario({ efficiencyGain: 10, priceReduction: 4, elasticity: 0.5 });
  assert.equal(one.usageMultiplier, ten.usageMultiplier);
  assert.equal(one.priceMultiplier, ten.priceMultiplier);
  close(ten.energyMultiplier, one.energyMultiplier / 10);
});

test('les volumes calculés dans la variante peuvent dépasser la plage manuelle', () => {
  const result = energyDemandScenario({ priceReduction: 40, elasticity: 2, autonomousDemand: 10 });
  assert.equal(result.usageMultiplier, 16000);
  assert.ok(Number.isFinite(result.energyMultiplier));
});

test('la grille conserve l’orientation des axes et les seuils', () => {
  const result = energyGrid({ efficiencyGains: [1, 10], usageMultipliers: [1, 20] });
  assert.equal(result.cells[0][0].energyMultiplier, 1);
  assert.equal(result.cells[1][1].energyMultiplier, 2);
  assert.equal(result.cells[0][1].energyMultiplier, 0.1);
  assert.equal(result.cells[1][0].energyMultiplier, 20);
});

test('les paramètres absents prennent des valeurs pédagogiques finies', () => {
  assert.ok(Number.isFinite(energyScenario().energyMultiplier));
  assert.ok(Number.isFinite(energyDemandScenario().energyMultiplier));
  assert.equal(maintenanceScenario().series.length, 21);
  assert.equal(maintenanceScenario().flows.length, 20);
});

test('les valeurs hors domaine ou non numériques sont refusées', () => {
  for (const value of [NaN, Infinity, -1, 0, 100, '10', null]) {
    assert.throws(() => energyScenario({ efficiencyGain: value }), RangeError);
  }
  assert.throws(() => energyGrid({ efficiencyGains: [] }), RangeError);
  assert.throws(() => maintenanceScenario({ periods: 2.5 }), RangeError);
  assert.throws(() => maintenanceScenario({ depreciationRate: 1.1 }), RangeError);
  assert.throws(() => maintenanceScenario({ coordinationGain: 0 }), RangeError);
});

test('sans frais ni usure, l’investissement s’ajoute intégralement au stock', () => {
  const result = maintenanceScenario({
    periods: 20, initialCapacity: 10, resourceBudget: 10, investmentPerPeriod: 3,
    maintenanceRate: 0, coordinationRate: 0, depreciationRate: 0,
  });
  assert.equal(result.summary.finalCapacity, 70);
  assert.equal(result.summary.totalInvestment, 60);
  assert.equal(result.summary.totalDepreciation, 0);
});

test('sans investissement, le stock suit une dépréciation géométrique', () => {
  const result = maintenanceScenario({ initialCapacity: 100, investmentPerPeriod: 0, depreciationRate: 0.1, periods: 20 });
  close(result.summary.finalCapacity, 100 * 0.9 ** 20);
  close(result.summary.finalCapacity + result.summary.totalDepreciation, 100);
});

test('le budget est respecté même avec un besoin de fonctionnement très supérieur', () => {
  const result = maintenanceScenario({ initialCapacity: 100, resourceBudget: 1, investmentPerPeriod: 20, maintenanceRate: 0.5, coordinationRate: 0.5 });
  for (const row of result.series) {
    assert.ok(row.budgetUsed <= 1 + 1e-12);
    assert.ok(row.budgetUnused >= -1e-12);
    assert.ok(row.investment >= 0);
    assert.ok(row.serviceCapacity <= row.capacity + 1e-12);
    assert.ok(row.demandCoverage >= 0 && row.demandCoverage <= 1);
  }
  assert.equal(result.summary.totalInvestment, 0);
});

test('le stock final respecte le bilan cumulé investissement moins dépréciation', () => {
  for (const coordinationGain of [1, 2, 5, 20]) {
    const result = maintenanceScenario({ coordinationGain });
    close(result.summary.finalCapacity, 40 + result.summary.totalInvestment - result.summary.totalDepreciation);
  }
});

test('le gain de coordination libère des ressources sans réduire la maintenance à stock égal', () => {
  const baseline = maintenanceScenario({ coordinationGain: 1 });
  const efficient = maintenanceScenario({ coordinationGain: 4 });
  assert.equal(baseline.series[0].maintenanceCost, efficient.series[0].maintenanceCost);
  assert.equal(baseline.series[0].coordinationCost / 4, efficient.series[0].coordinationCost);
  assert.ok(efficient.summary.finalCapacity > baseline.summary.finalCapacity);
  assert.ok(efficient.summary.finalDemandCoverage > baseline.summary.finalDemandCoverage);
});

test('la demande est exogène et ne déclenche aucun investissement caché', () => {
  const stable = maintenanceScenario({ demandGrowth: 0 });
  const growing = maintenanceScenario({ demandGrowth: 0.2 });
  close(stable.summary.finalCapacity, growing.summary.finalCapacity);
  assert.ok(growing.summary.finalDemand > stable.summary.finalDemand);
  assert.ok(growing.summary.finalDemandCoverage < stable.summary.finalDemandCoverage);
});

test('un équilibre peut être maintenu sans effondrement imposé', () => {
  const result = maintenanceScenario({
    initialCapacity: 40, initialDemand: 40, investmentPerPeriod: 2,
    resourceBudget: 12, depreciationRate: 0.05, demandGrowth: 0,
  });
  for (const row of result.series) {
    assert.equal(row.capacity, 40);
    assert.equal(row.demandCoverage, 1);
  }
});

test('zéro budget, zéro demande et zéro stock ne produisent ni NaN ni division par zéro', () => {
  const result = maintenanceScenario({ initialCapacity: 0, initialDemand: 0, resourceBudget: 0 });
  for (const row of result.series) {
    for (const value of Object.values(row)) assert.ok(Number.isFinite(value));
    assert.equal(row.capacity, 0);
    assert.equal(row.demandCoverage, 1);
  }
});

test('les calculs ne modifient pas les paramètres fournis', () => {
  const input = Object.freeze({ efficiencyGains: Object.freeze([1, 10]), usageMultipliers: Object.freeze([1, 20]) });
  const grid = energyGrid(input);
  grid.efficiencyGains.push(30);
  assert.equal(input.efficiencyGains.length, 2);
  const parameters = Object.freeze({ coordinationGain: 4 });
  maintenanceScenario(parameters);
  assert.deepEqual(parameters, { coordinationGain: 4 });
});
