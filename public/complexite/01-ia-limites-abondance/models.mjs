/**
 * Maldoju · Le coût de la complexité, numéro 1.
 * Modèles pédagogiques sans calibration prédictive.
 *
 * Ces fonctions n'accèdent ni au réseau, ni au DOM, ni au stockage.
 * Les valeurs sont des hypothèses de scénario, pas des observations.
 */

export const PARAMETER_RANGES = Object.freeze({
  efficiencyGain: [0.25, 40],
  usageMultiplier: [0.25, 40],
  priceReduction: [0.25, 40],
  elasticity: [0, 2],
  autonomousDemand: [0.25, 10],
  periods: [1, 100],
  initialCapacity: [0, 10000],
  initialDemand: [0, 10000],
  investmentPerPeriod: [0, 1000],
  resourceBudget: [0, 1000],
  depreciationRate: [0, 1],
  maintenanceRate: [0, 2],
  coordinationRate: [0, 2],
  coordinationGain: [1, 20],
  demandGrowth: [-0.5, 0.5],
});

export const MODEL_NOTES = Object.freeze({
  energy: {
    status: 'Scénario à tâches et périmètre comparables, sans prévision des usages.',
    formula: 'énergie relative = volume relatif / gain d’efficacité énergétique',
    baseline: 'La situation initiale vaut 1 pour le volume et l’énergie totale.',
    boundary: 'Le calcul porte sur les tâches étudiées. Il exclut la fabrication des équipements, leur renouvellement et les effets hors de ce périmètre.',
    source: 'https://www.iea.org/reports/key-questions-on-energy-and-ai/executive-summary',
  },
  demand: {
    status: 'Relation de demande choisie pour l’expérience ; élasticité hypothétique.',
    formula: 'volume relatif = demande autonome × baisse du prix^élasticité',
    separation: 'La baisse du prix monétaire et le gain d’efficacité énergétique sont deux paramètres indépendants.',
  },
  maintenance: {
    status: 'Organisation fictive ; aucune unité d’énergie et aucune date réelle.',
    capacityUnit: 'unité de capacité ; une unité permet au maximum une unité de service par période',
    demandUnit: 'unité de service demandée par période',
    budgetUnit: 'unité d’effort disponible par période',
    maintenanceRateUnit: 'unité d’effort par unité de capacité et par période',
    investmentRule: 'Une unité d’effort finance une unité de capacité nouvelle. Les frais de maintien et de coordination sont servis avant l’investissement.',
    depreciationRule: 'Une fraction fixe du stock disparaît à chaque période, indépendamment des frais de maintien. La maintenance finance le fonctionnement dans ce modèle ; elle ne supprime pas l’usure.',
    shortfallRule: 'Si le budget ne couvre pas les frais de fonctionnement, la capacité utilisable est réduite dans la même proportion. Cette relation est une hypothèse pédagogique.',
    demandRule: 'La demande évolue de façon exogène. Elle ne modifie pas automatiquement le programme d’investissement choisi.',
    aiRule: 'Le paramètre de coordination réduit exclusivement l’effort de coordination par unité. Aucun effet sur la maintenance, l’usure ou l’énergie n’est supposé.',
    omissions: 'Les coûts de mise en place et d’exploitation de l’IA, la qualité du service et les réactions des acteurs sont omis. Le gain de coordination est une hypothèse choisie, pas un effet mesuré de l’IA.',
    timing: 'La série décrit les états de 0 à N. Les flux sont ceux des N transitions entre états. Une période est abstraite.',
  },
});

const EPSILON = 1e-12;

function bounded(name, value) {
  const [min, max] = PARAMETER_RANGES[name];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} doit être un nombre fini entre ${min} et ${max}.`);
  }
  return value;
}

function energyResult(efficiencyGain, usageMultiplier) {
  const energyMultiplier = usageMultiplier / efficiencyGain;
  return {
    efficiencyGain,
    usageMultiplier,
    energyPerTaskMultiplier: 1 / efficiencyGain,
    energyMultiplier,
    energyChangePercent: (energyMultiplier - 1) * 100,
    breakEvenUsage: efficiencyGain,
    direction: Math.abs(energyMultiplier - 1) < EPSILON ? 'stable' : energyMultiplier > 1 ? 'increase' : 'decrease',
  };
}

export function energyScenario({ efficiencyGain = 10, usageMultiplier = 20 } = {}) {
  return energyResult(bounded('efficiencyGain', efficiencyGain), bounded('usageMultiplier', usageMultiplier));
}

export function energyDemandScenario({
  efficiencyGain = 10,
  priceReduction = 5,
  elasticity = 0.8,
  autonomousDemand = 2,
} = {}) {
  bounded('efficiencyGain', efficiencyGain);
  bounded('priceReduction', priceReduction);
  bounded('elasticity', elasticity);
  bounded('autonomousDemand', autonomousDemand);
  const priceDrivenMultiplier = priceReduction ** elasticity;
  const usageMultiplier = autonomousDemand * priceDrivenMultiplier;
  return {
    ...energyResult(efficiencyGain, usageMultiplier),
    priceReduction,
    priceMultiplier: 1 / priceReduction,
    elasticity,
    autonomousDemand,
    priceDrivenMultiplier,
    energyMultiplierWithoutPriceResponse: autonomousDemand / efficiencyGain,
    assumptionBased: true,
  };
}

export function energyGrid({
  efficiencyGains = [1, 2, 5, 10, 20, 40],
  usageMultipliers = [1, 2, 5, 10, 20, 40],
} = {}) {
  for (const [name, values] of [['efficiencyGain', efficiencyGains], ['usageMultiplier', usageMultipliers]]) {
    if (!Array.isArray(values) || values.length === 0 || values.length > 100) {
      throw new RangeError('Une grille doit contenir entre 1 et 100 valeurs sur chaque axe.');
    }
    values.forEach(value => bounded(name, value));
  }
  return {
    efficiencyGains: [...efficiencyGains],
    usageMultipliers: [...usageMultipliers],
    // Ligne = multiplicateur de volume ; colonne = gain d’efficacité.
    cells: usageMultipliers.map(usageMultiplier =>
      efficiencyGains.map(efficiencyGain => energyResult(efficiencyGain, usageMultiplier))),
  };
}

export function maintenanceScenario({
  periods = 20,
  initialCapacity = 40,
  initialDemand = 40,
  investmentPerPeriod = 4,
  resourceBudget = 12,
  depreciationRate = 0.05,
  maintenanceRate = 0.1,
  coordinationRate = 0.1,
  coordinationGain = 1,
  demandGrowth = 0.04,
} = {}) {
  const parameters = {
    periods, initialCapacity, initialDemand, investmentPerPeriod, resourceBudget,
    depreciationRate, maintenanceRate, coordinationRate, coordinationGain, demandGrowth,
  };
  for (const [name, value] of Object.entries(parameters)) bounded(name, value);
  if (!Number.isInteger(periods)) throw new RangeError('periods doit être un entier.');

  function stateAt(period, capacity, demand) {
    const maintenanceCost = capacity * maintenanceRate;
    const coordinationCost = capacity * coordinationRate / coordinationGain;
    const operatingCost = maintenanceCost + coordinationCost;
    const operatingSpend = Math.min(resourceBudget, operatingCost);
    const operatingShortfall = Math.max(0, operatingCost - resourceBudget);
    const operatingCoverage = operatingCost === 0 ? 1 : operatingSpend / operatingCost;
    const serviceCapacity = capacity * operatingCoverage;
    const servedDemand = Math.min(serviceCapacity, demand);
    const investmentBudget = Math.max(0, resourceBudget - operatingSpend);
    const investment = Math.min(investmentPerPeriod, investmentBudget);
    const depreciation = capacity * depreciationRate;
    return {
      period, capacity, demand, maintenanceCost, coordinationCost, operatingCost,
      operatingSpend, operatingShortfall, operatingCoverage, serviceCapacity,
      servedDemand,
      unmetDemand: Math.max(0, demand - servedDemand),
      demandCoverage: demand === 0 ? 1 : servedDemand / demand,
      investmentBudget,
      investment,
      investmentShortfall: investmentPerPeriod - investment,
      depreciation,
      netInvestment: investment - depreciation,
      budgetUsed: operatingSpend + investment,
      budgetUnused: resourceBudget - operatingSpend - investment,
    };
  }

  const series = [stateAt(0, initialCapacity, initialDemand)];
  const flows = [];
  for (let period = 0; period < periods; period += 1) {
    const before = series[period];
    const nextCapacity = Math.max(0, before.capacity - before.depreciation + before.investment);
    const nextDemand = before.demand * (1 + demandGrowth);
    flows.push({
      fromPeriod: period,
      toPeriod: period + 1,
      capacityStart: before.capacity,
      capacityEnd: nextCapacity,
      maintenanceCost: before.maintenanceCost,
      coordinationCost: before.coordinationCost,
      operatingSpend: before.operatingSpend,
      operatingShortfall: before.operatingShortfall,
      investment: before.investment,
      depreciation: before.depreciation,
      budgetUsed: before.budgetUsed,
      budgetUnused: before.budgetUnused,
    });
    series.push(stateAt(period + 1, nextCapacity, nextDemand));
  }
  const last = series.at(-1);
  return {
    parameters,
    series,
    flows,
    summary: {
      finalCapacity: last.capacity,
      finalDemand: last.demand,
      finalServiceCapacity: last.serviceCapacity,
      finalDemandCoverage: last.demandCoverage,
      capacityChange: last.capacity - initialCapacity,
      totalInvestment: flows.reduce((sum, row) => sum + row.investment, 0),
      totalDepreciation: flows.reduce((sum, row) => sum + row.depreciation, 0),
      totalOperatingSpend: flows.reduce((sum, row) => sum + row.operatingSpend, 0),
      periodsWithOperatingShortfall: flows.filter(row => row.operatingShortfall > EPSILON).length,
    },
  };
}
