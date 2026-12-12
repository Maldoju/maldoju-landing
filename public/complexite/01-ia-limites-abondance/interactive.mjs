import { energyScenario, maintenanceScenario } from './models.mjs';

const DEFAULTS = Object.freeze({ g: 10, v: 20, c: 2, d: 4 });
const LIMITS = Object.freeze({
  g: { min: 1, max: 40, step: 1 },
  v: { min: 1, max: 40, step: 1 },
  c: { min: 1, max: 8, step: 0.5 },
  d: { min: 0, max: 10, step: 0.5 },
});

const number = (value, digits = 1) => new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: digits,
}).format(Math.abs(value) < 1e-10 ? 0 : value);

const signedPercent = value => {
  const clean = Math.abs(value) < 1e-10 ? 0 : value;
  return `${clean > 0 ? '+' : clean < 0 ? '−' : ''}${number(Math.abs(clean))} %`;
};

function sanitize(key, raw) {
  if (raw === null || raw === undefined || String(raw).trim() === '') return DEFAULTS[key];
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULTS[key];
  const { min, max, step } = LIMITS[key];
  const bounded = Math.min(max, Math.max(min, parsed));
  return Number((min + Math.round((bounded - min) / step) * step).toFixed(2));
}

// Export utile pour contrôler les liens de partage sans environnement navigateur.
export function scenarioFromSearch(search = '') {
  const query = new URLSearchParams(search);
  return Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, sanitize(key, query.get(key))]));
}

const escapeXML = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
}[char]));

function chartFont(svg, viewWidth) {
  const actualWidth = svg.getBoundingClientRect().width || viewWidth;
  return Math.max(14, 14 * viewWidth / Math.max(180, actualWidth));
}

function scaleFor(value, targetTicks = 4) {
  const rawStep = Math.max(1, value) / targetTicks;
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const fraction = rawStep / power;
  const niceFraction = [1, 2, 2.5, 5, 10].find(candidate => candidate >= fraction) || 10;
  const step = niceFraction * power;
  return { max: Math.ceil(value / step) * step, step };
}

function setSVG(svg, titleId, title, description, body) {
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-labelledby', `${titleId} ${titleId}-description`);
  svg.innerHTML = `<title id="${titleId}">${escapeXML(title)}</title>`
    + `<desc id="${titleId}-description">${escapeXML(description)}</desc>${body}`;
}

function drawEnergy(svg, scenario) {
  if (!svg) return;
  const width = 640;
  const height = 280;
  const font = chartFont(svg, width);
  const top = Math.max(30, font * 1.4);
  const bottom = height - Math.max(48, font * 1.8);
  const right = width - 18;
  const after = scenario.energyMultiplier * 100;
  const axis = scaleFor(Math.max(100, after) * 1.12);
  const left = Math.max(68, font * (number(axis.max, 0).length * 0.6 + 0.7));
  const y = value => bottom - value / axis.max * (bottom - top);
  const center1 = left + (right - left) * 0.25;
  const center2 = left + (right - left) * 0.75;
  const barWidth = Math.min(116, (right - left) * 0.25);
  let markup = `<g font-family="inherit" font-size="${font}" fill="currentColor">`;
  for (let tick = 0; tick <= axis.max + 1e-9; tick += axis.step) {
    markup += `<line x1="${left}" x2="${right}" y1="${y(tick)}" y2="${y(tick)}" stroke="currentColor" stroke-opacity="0.14" />`
      + `<text x="${left - 10}" y="${y(tick) + font * 0.34}" text-anchor="end" opacity="0.76">${escapeXML(number(tick, 0))}</text>`;
  }
  for (const [center, value, color, label] of [
    [center1, 100, 'var(--chart-muted, #7a898c)', 'Au départ'],
    [center2, after, 'var(--chart-turquoise, #176c65)', 'Votre scénario'],
  ]) {
    markup += `<rect x="${center - barWidth / 2}" y="${y(value)}" width="${barWidth}" height="${Math.max(1, bottom - y(value))}" rx="4" fill="${color}" />`
      + `<text x="${center}" y="${Math.max(top - 3, y(value) - font * 0.45)}" text-anchor="middle" font-weight="650">${escapeXML(number(value))}</text>`
      + `<text x="${center}" y="${bottom + font * 1.3}" text-anchor="middle">${label}</text>`;
  }
  markup += '</g>';
  setSVG(svg, 'energy-chart-title', 'Énergie totale avant et après le scénario',
    `La situation initiale vaut 100. Avec un gain d’efficacité de ${number(scenario.efficiencyGain)} et un volume multiplié par ${number(scenario.usageMultiplier)}, l’indice devient ${number(after)}.`, markup);
}

function drawMaintenance(svg, chosen, baseline) {
  if (!svg) return;
  const width = 720;
  const height = 360;
  const font = chartFont(svg, width);
  const left = Math.max(66, font * 2.65);
  const right = width - Math.max(18, font * 0.5);
  const top = Math.max(20, font * 0.8);
  const bottom = height - font * 2.8;
  const maxValue = Math.max(...chosen.series.map(row => Math.max(row.capacity, row.demand)),
    ...baseline.series.map(row => row.capacity));
  const axis = scaleFor(maxValue * 1.08);
  const x = period => left + period / chosen.parameters.periods * (right - left);
  const y = value => bottom - value / axis.max * (bottom - top);
  const points = (rows, key) => rows.map(row => `${x(row.period).toFixed(2)},${y(row[key]).toFixed(2)}`).join(' ');
  const amber = 'var(--chart-amber, #a96824)';
  const turquoise = 'var(--chart-turquoise, #176c65)';
  const gray = 'var(--chart-muted, #7a898c)';
  let markup = `<g font-family="inherit" font-size="${font}" fill="currentColor">`;
  for (let tick = 0; tick <= axis.max + 1e-9; tick += axis.step) {
    markup += `<line x1="${left}" x2="${right}" y1="${y(tick)}" y2="${y(tick)}" stroke="currentColor" stroke-opacity="0.14" />`
      + `<text x="${left - 10}" y="${y(tick) + font * 0.34}" text-anchor="end" opacity="0.76">${escapeXML(number(tick, 0))}</text>`;
  }
  for (const tick of [0, 5, 10, 15, 20]) {
    markup += `<text x="${x(tick)}" y="${bottom + font * 1.35}" text-anchor="middle" opacity="0.8">${tick}</text>`;
  }
  markup += `<text x="${(left + right) / 2}" y="${bottom + font * 2.55}" text-anchor="middle" opacity="0.76">Périodes abstraites</text>`
    + `<polyline points="${points(chosen.series, 'demand')}" fill="none" stroke="${amber}" stroke-width="3" vector-effect="non-scaling-stroke" />`
    + `<polyline points="${points(baseline.series, 'capacity')}" fill="none" stroke="${gray}" stroke-width="2.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" />`
    + `<polyline points="${points(chosen.series, 'capacity')}" fill="none" stroke="${turquoise}" stroke-width="3" vector-effect="non-scaling-stroke" />`;
  markup += '</g>';
  setSVG(svg, 'maintenance-chart-title', 'Capacité et demande sur vingt périodes abstraites',
    `Avec un gain de coordination de ${number(chosen.parameters.coordinationGain)}, la capacité finale est de ${number(chosen.summary.finalCapacity)} unités, contre ${number(baseline.summary.finalCapacity)} avec un gain de un. La demande finale est de ${number(chosen.summary.finalDemand)} unités de service par période. Toutes les valeurs sont hypothétiques.`, markup);
}

function csvCell(value) {
  const content = typeof value === 'number'
    ? new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits: 8 }).format(value)
    : String(value ?? '');
  return `"${content.replace(/"/g, '""')}"`;
}

function downloadCSV(filename, rows) {
  const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function init() {
  const byId = id => document.getElementById(id);
  const controls = {
    g: byId('energy-efficiency'), v: byId('energy-volume'),
    c: byId('coordination-gain'), d: byId('demand-growth'),
  };
  if (Object.values(controls).some(control => !control)) {
    document.documentElement.dataset.ready = 'false';
    return;
  }
  const text = (id, value) => { const element = byId(id); if (element) element.textContent = value; };
  const initial = scenarioFromSearch(window.location.search);
  for (const [key, control] of Object.entries(controls)) control.value = initial[key];
  let energy;
  let maintenance;
  let baseline;

  const state = () => Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, sanitize(key, control.value)]));
  const clearShare = () => text('share-status', '');

  function updateEnergy() {
    const values = state();
    controls.g.value = values.g;
    controls.v.value = values.v;
    energy = energyScenario({ efficiencyGain: values.g, usageMultiplier: values.v });
    text('efficiency-value', `×${number(values.g)}`);
    text('volume-value', `×${number(values.v)}`);
    text('energy-result', `×${number(energy.energyMultiplier, 2)}`);
    text('energy-change', `${signedPercent(energy.energyChangePercent)} par rapport à la référence`);
    text('energy-unit', `${signedPercent((energy.energyPerTaskMultiplier - 1) * 100)} d’énergie par tâche`);
    const resultSentence = energy.direction === 'stable'
      ? 'Les deux évolutions se compensent et l’énergie totale reste au niveau initial.'
      : `L’énergie totale ${energy.direction === 'increase' ? 'augmente' : 'diminue'} de ${number(Math.abs(energy.energyChangePercent))} %.`;
    text('energy-explanation', `Le volume de tâches est multiplié par ${number(values.v)} et l’énergie nécessaire à chaque tâche est divisée par ${number(values.g)}. ${resultSentence} La comparaison suppose des tâches et un périmètre identiques.`);
    controls.g.setAttribute('aria-valuetext', `Efficacité énergétique multipliée par ${number(values.g)}`);
    controls.v.setAttribute('aria-valuetext', `Volume de tâches multiplié par ${number(values.v)}`);
    for (const button of document.querySelectorAll('[data-energy-preset]')) {
      const [gain, volume] = button.dataset.energyPreset.split(',').map(Number);
      button.setAttribute('aria-pressed', String(gain === values.g && volume === values.v));
    }
    drawEnergy(byId('energy-chart'), energy);
    clearShare();
  }

  function updateMaintenance() {
    const values = state();
    controls.c.value = values.c;
    controls.d.value = values.d;
    maintenance = maintenanceScenario({ coordinationGain: values.c, demandGrowth: values.d / 100 });
    baseline = maintenanceScenario({ coordinationGain: 1, demandGrowth: values.d / 100 });
    text('coordination-value', `×${number(values.c)}`);
    text('demand-value', `${number(values.d)} %`);
    text('maintenance-coverage', `${number(maintenance.summary.finalDemandCoverage * 100)} %`);
    text('maintenance-capacity', `${number(maintenance.summary.finalCapacity)} unités`);
    text('maintenance-baseline', `${number(baseline.summary.finalDemandCoverage * 100)} %`);
    text('maintenance-explanation', `Après vingt périodes abstraites, la capacité atteint ${number(maintenance.summary.finalCapacity)} unités pour une demande de ${number(maintenance.summary.finalDemand)} unités de service par période. La couverture est de ${number(maintenance.summary.finalDemandCoverage * 100)} %, contre ${number(baseline.summary.finalDemandCoverage * 100)} % avec un gain de coordination de ×1. Le gain choisi agit uniquement sur la coordination ; la maintenance et l’usure suivent les mêmes règles dans les deux scénarios.`);
    controls.c.setAttribute('aria-valuetext', `Effort de coordination par unité divisé par ${number(values.c)}`);
    controls.d.setAttribute('aria-valuetext', `Demande augmentant de ${number(values.d)} pour cent par période abstraite`);
    drawMaintenance(byId('maintenance-chart'), maintenance, baseline);
    clearShare();
  }

  for (const key of ['g', 'v']) controls[key].addEventListener('input', updateEnergy);
  for (const key of ['c', 'd']) controls[key].addEventListener('input', updateMaintenance);

  const click = (id, handler) => {
    const element = byId(id);
    if (!element) return;
    if (element.tagName === 'BUTTON') element.type = 'button';
    element.addEventListener('click', event => { event.preventDefault(); handler(event); });
  };
  for (const button of document.querySelectorAll('[data-energy-preset]')) {
    if (button.tagName === 'BUTTON') button.type = 'button';
    button.addEventListener('click', event => {
      event.preventDefault();
      const [gain, volume] = button.dataset.energyPreset.split(',');
      controls.g.value = sanitize('g', gain);
      controls.v.value = sanitize('v', volume);
      updateEnergy();
    });
  }
  click('energy-reset', () => {
    controls.g.value = DEFAULTS.g;
    controls.v.value = DEFAULTS.v;
    updateEnergy();
  });
  click('maintenance-reset', () => {
    controls.c.value = DEFAULTS.c;
    controls.d.value = DEFAULTS.d;
    updateMaintenance();
  });
  click('print-issue', () => window.print());

  click('download-energy', () => {
    const rows = [
      ['Type', 'Variable', 'Valeur', 'Unité ou précision'],
      ['Publication', 'Maldoju', 'Le coût de la complexité, numéro 1', 'L’IA et les limites de l’abondance'],
      ['Statut', 'Scénario pédagogique', 'Valeurs hypothétiques', 'Aucune prévision des usages'],
      ['Paramètre', 'Gain d’efficacité énergétique', energy.efficiencyGain, 'Facteur divisant l’énergie par tâche'],
      ['Paramètre', 'Multiplicateur du volume', energy.usageMultiplier, 'Facteur multipliant le nombre de tâches'],
      ['Référence', 'Énergie par tâche initiale', 1, 'Indice relatif'],
      ['Référence', 'Énergie totale initiale', 100, 'Indice, base 100'],
      ['Résultat', 'Énergie par tâche du scénario', energy.energyPerTaskMultiplier, 'Indice relatif, base 1'],
      ['Résultat', 'Énergie totale du scénario', energy.energyMultiplier * 100, 'Indice, base 100'],
      ['Résultat', 'Variation de l’énergie totale', energy.energyChangePercent, 'Pour cent par rapport à la référence'],
      ['Résultat', 'Volume maintenant l’énergie totale constante', energy.breakEvenUsage, 'Facteur de volume'],
      ['Hypothèse', 'Périmètre', 'Tâches comparables et périmètre constant', 'Fabrication et renouvellement des équipements exclus'],
      ['Méthode', 'Relation', 'Énergie relative = volume relatif / gain d’efficacité', 'Aucune réaction du prix n’est supposée'],
      ['Source de contexte', 'AIE, Key Questions on Energy and AI, 2026', 'https://www.iea.org/reports/key-questions-on-energy-and-ai/executive-summary', 'Les paramètres ne sont pas calibrés sur ce rapport'],
    ];
    downloadCSV(`maldoju-numero-01-energie-g${energy.efficiencyGain}-v${energy.usageMultiplier}.csv`, rows);
  });

  click('download-maintenance', () => {
    const rows = [
      ['Maldoju', 'Le coût de la complexité, numéro 1', 'L’IA et les limites de l’abondance'],
      ['Statut', 'Organisation fictive ; paramètres hypothétiques ; périodes sans date'],
      ['Unité de capacité', 'Une unité de capacité permet au maximum une unité de service par période'],
      ['Budget et frais', 'Unités d’effort par période ; aucune équivalence en euros ou en joules'],
      ['Investissement', 'Une unité d’effort finance une unité de capacité nouvelle'],
      ['Demande', 'Trajectoire exogène, sans adaptation automatique de l’investissement'],
      ['Gain de coordination', 'Effet limité à l’effort de coordination ; coûts de mise en place et d’exploitation de l’IA omis'],
      ['Frais insuffisamment financés', 'Capacité utilisable réduite dans la proportion du budget de fonctionnement couvert'],
      [],
      ['Paramètre', 'Valeur', 'Unité'],
      ['Périodes', maintenance.parameters.periods, 'Périodes abstraites'],
      ['Capacité initiale', maintenance.parameters.initialCapacity, 'Unités de capacité'],
      ['Demande initiale', maintenance.parameters.initialDemand, 'Unités de service par période'],
      ['Budget', maintenance.parameters.resourceBudget, 'Unités d’effort par période'],
      ['Investissement demandé', maintenance.parameters.investmentPerPeriod, 'Unités de capacité par période'],
      ['Taux de dépréciation', maintenance.parameters.depreciationRate * 100, 'Pour cent du stock par période'],
      ['Maintenance', maintenance.parameters.maintenanceRate, 'Unités d’effort par unité de capacité et par période'],
      ['Coordination avant gain', maintenance.parameters.coordinationRate, 'Unités d’effort par unité de capacité et par période'],
      ['Gain de coordination choisi', maintenance.parameters.coordinationGain, 'Diviseur du coût de coordination'],
      ['Gain de coordination de référence', 1, 'Diviseur du coût de coordination'],
      ['Croissance de la demande', maintenance.parameters.demandGrowth * 100, 'Pour cent par période'],
      [],
      ['Scénario', 'Période abstraite', 'Capacité, stock', 'Demande, service par période', 'Capacité utilisable, service par période', 'Demande servie par période', 'Couverture de la demande, %', 'Maintenance, effort par période', 'Coordination, effort par période', 'Investissement possible, capacité par période', 'Dépréciation, capacité par période', 'Budget utilisé, effort par période'],
    ];
    for (const [label, result] of [['Gain choisi', maintenance], ['Gain ×1', baseline]]) {
      for (const row of result.series) rows.push([
        label, row.period, row.capacity, row.demand, row.serviceCapacity, row.servedDemand,
        row.demandCoverage * 100, row.maintenanceCost, row.coordinationCost, row.investment,
        row.depreciation, row.budgetUsed,
      ]);
    }
    rows.push([], ['Lecture de la dernière ligne', 'L’état final est observé après vingt transitions. Les frais et flux affichés à cet état seraient ceux de la période suivante.']);
    downloadCSV('maldoju-numero-01-complexite-scenarios.csv', rows);
  });

  click('share-scenario', async () => {
    const values = state();
    const url = new URL(window.location.href);
    for (const key of Object.keys(DEFAULTS)) url.searchParams.set(key, String(values[key]));
    const href = url.href;
    const status = byId('share-status');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(href);
      text('share-status', 'Le lien avec vos paramètres a été copié.');
    } catch {
      if (!status) return;
      const link = document.createElement('a');
      link.href = href;
      link.textContent = href;
      link.style.overflowWrap = 'anywhere';
      status.replaceChildren(document.createTextNode('Copiez ce lien pour retrouver vos paramètres : '), link);
    }
  });

  updateEnergy();
  updateMaintenance();
  const progress = byId('reading-progress');
  const updateProgress = () => {
    if (!progress) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    progress.style.width = `${(ratio * 100).toFixed(2)}%`;
  };
  updateProgress();
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  window.addEventListener('load', updateProgress, { once: true });
  const redraw = () => {
    drawEnergy(byId('energy-chart'), energy);
    drawMaintenance(byId('maintenance-chart'), maintenance, baseline);
  };
  // Aucun mouvement animé : les changements restent immédiats, y compris avec
  // prefers-reduced-motion. La taille des textes est ajustée au rendu mobile.
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(redraw);
    for (const id of ['energy-chart', 'maintenance-chart']) {
      const svg = byId(id);
      if (svg) observer.observe(svg);
    }
  } else {
    window.addEventListener('resize', redraw, { passive: true });
  }
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
