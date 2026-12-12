import { createWorld, stepWorld, perturbWorld, metrics } from './engine.mjs';
import { LivingScene, drawHistory } from './scene.mjs';

const $ = id => document.getElementById(id);
const bound = (n, low, high, fallback) => Number.isFinite(Number(n)) ? Math.max(low, Math.min(high, Number(n))) : fallback;
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WIDTH = 80, HEIGHT = 48, STEP_MS = 110, DEFAULT_SEED = 241212;
const DEFAULT = { flux: 60, variability: 25, diversity: 5, reserves: 55 };
const PRESETS = { stable: 0, seasons: 25, crisis: 85 };
let seed = DEFAULT_SEED, controls = { ...DEFAULT }, startControls = { ...DEFAULT };
let worlds, measures, scenes;
let running = !reduceMotion, stageVisible = true, replaying = false;
let history = [], events = [], actions = [], tourStep = -1;
let lastFrame = 0, lastDraw = 0, accumulator = 0, speed = 1;
let replayable = true, shareRevision = 0;
let layer = 'life';

function parseLink() {
  const q = new URL(location.href).searchParams;
  if (!q.has('seed')) return { tick: 0, actions: [] };
  seed = Math.round(bound(q.get('seed'), 0, 4294967295, DEFAULT_SEED)) >>> 0;
  controls = {
    flux: bound(q.get('f') ?? 60, 0, 100, 60),
    variability: bound(q.get('v') ?? 25, 0, 100, 25),
    diversity: Math.round(bound(q.get('d') ?? 5, 1, 5, 5)),
    reserves: bound(q.get('r') ?? 55, 0, 100, 55),
  };
  const tick = Math.round(bound(q.get('t') ?? 0, 0, 2400, 0));
  let list = [];
  try {
    const raw = q.get('a') || '';
    if (raw.length <= 5500) {
      const decoded = raw ? JSON.parse(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))) : [];
      if (Array.isArray(decoded)) list = decoded.slice(0, 100).filter(a => {
        if (!Array.isArray(a) || a.length > 5 || !Number.isInteger(a[0]) || a[0] < 0 || a[0] > tick) return false;
        if (a[1] === 'env') return a.length === 4 && a.slice(2).every(n => Number.isFinite(n) && n >= 0 && n <= 100);
        if (a[1] === 'drought' || a[1] === 'heat') return a.length === 2;
        if (a[1] === 'wipe') return a.length === 5 && a.slice(2).every(Number.isFinite) && a[2] >= 0 && a[2] < WIDTH && a[3] >= 0 && a[3] < HEIGHT && a[4] >= 1 && a[4] <= 20;
        return false;
      }).sort((a, b) => a[0] - b[0]);
    }
  } catch { list = []; }
  return { tick, actions: list };
}

function engineOptions(strategy) {
  return { width: WIDTH, height: HEIGHT, seed, strategy, flux: controls.flux / 60,
    variability: controls.variability / 100, diversity: controls.diversity,
    reserve: strategy === 'robust' ? controls.reserves / 55 : 1, connections: .7 };
}

function announce(message) { $('status-line').textContent = message; }
function syncControls() {
  for (const [id, value] of Object.entries(controls)) $(id).value = String(value);
  $('flux-value').textContent = integer.format(controls.flux);
  $('variability-value').textContent = integer.format(controls.variability);
  $('diversity-value').textContent = String(controls.diversity);
  $('reserves-value').textContent = integer.format(controls.reserves);
  $('seed-label').textContent = String(seed).padStart(6, '0');
  for (const button of document.querySelectorAll('[data-scenario]')) button.setAttribute('aria-pressed', String(PRESETS[button.dataset.scenario] === controls.variability));
}

function resetWorlds(message) {
  worlds = [createWorld(engineOptions('yield')), createWorld(engineOptions('robust'))];
  history = [];events = [];actions = [];startControls = { ...controls };replayable = true;
  accumulator = 0;lastFrame = 0;
  if (scenes) for (const scene of scenes) { scene.ripples = []; scene.pointer = null; }
  syncControls();sample();update();draw(performance.now());
  if (message) announce(message);
}

function record(action) {
  const last = actions.at(-1);
  if (action[1] === 'env' && last?.[1] === 'env' && last[0] === action[0]) actions[actions.length - 1] = action;
  else actions.push(action);
  if (actions.length > 100) replayable = false;
}

function sample(force = false) {
  measures = worlds.map(metrics);
  const tick = worlds[0].tick;
  if (force || tick % 3 === 0 || history.length === 0) {
    const point = { tick, fast: measures[0].coverage, robust: measures[1].coverage };
    if (history.at(-1)?.tick === tick) history[history.length - 1] = point;
    else history.push(point);
    while (history.length > 1 && history[0].tick < tick - 605) history.shift();
  }
}

function advance() {
  const environment = { flux: controls.flux / 60, variability: controls.variability / 100 };
  for (const world of worlds) stepWorld(world, environment);
  sample();
  if (worlds[0].tick > 2400) replayable = false;
}

function update() {
  if (!measures) return;
  $('generation').textContent = integer.format(worlds[0].tick);
  for (const [index, prefix] of ['fast', 'robust'].entries()) {
    const m = measures[index];
    $(`${prefix}-population`).textContent = `${number.format(m.coverage * 100)} %`;
    $(`${prefix}-population`).title = `${integer.format(m.population)} cellules sur ${integer.format(WIDTH * HEIGHT)}`;
    $(`${prefix}-activity`).textContent = `${number.format(m.activity)} u.`;
    $(`${prefix}-reserve`).textContent = `${number.format(m.reserveSteps || 0)}`;
    $(`canvas-${prefix}`).setAttribute('aria-label', `${prefix === 'fast' ? 'Croissance rapide' : 'Réserves et diversité'}. Période ${worlds[0].tick}. ${integer.format(m.population)} cellules, ${number.format(m.coverage * 100)} % du terrain occupé. Utilisez les boutons de perturbation ou la touche Entrée pour ouvrir une brèche.`);
  }
  const [a, b] = measures;
  const tick = worlds[0].tick;
  let text;
  if (a.extinct && b.extinct) text = 'Les deux prairies sont éteintes. Les ressources seules ne recréent pas de cellules : recommencez pour les réensemencer.';
  else if (controls.flux === 0) text = 'L’apport est coupé. Les ressources encore présentes et les réserves sont progressivement consommées.';
  else if (tick < 30) text = 'Les mêmes emplacements sont ensemencés. Les stratégies regroupent plusieurs traits ; observez leur évolution avant de comparer.';
  else if (a.shockRemaining > 0) text = `La perturbation agit encore pendant ${integer.format(a.shockRemaining)} périodes. La courbe conserve la trace de son déclenchement.`;
  else {
    const gap = Math.abs(a.coverage - b.coverage) * 100;
    const leader = a.coverage >= b.coverage ? 'La croissance rapide' : 'La stratégie de réserves et de diversité';
    text = gap < 1 ? 'Les surfaces occupées sont actuellement proches. Leurs réserves et leur réponse au prochain choc peuvent différer.' : `${leader} occupe actuellement ${number.format(gap)} points de terrain de plus. Comparez aussi le creux traversé et la vitesse de retour après un choc.`;
  }
  $('comparison-outcome').textContent = text;
  $('history-chart').setAttribute('aria-label', `Part de terrain occupée au fil des périodes. Au repère ${tick} : croissance rapide ${number.format(a.coverage * 100)} %, réserves et diversité ${number.format(b.coverage * 100)} %. Les lignes verticales marquent les interventions.`);
  if (a.extinct && b.extinct && running && !replaying) { running = false; updatePlay();announce('Les deux prairies sont éteintes. Le bouton Recommencer permet de repartir sur le même terrain.'); }
  document.documentElement.dataset.tick = String(tick);
}

function draw(time) {
  if (!scenes || !measures) return;
  scenes.forEach((scene, index) => scene.render(worlds[index], measures[index], time, { static: !running || reduceMotion, layer }));
  drawHistory($('history-chart'), history, events);
}

function updatePlay() {
  $('play-toggle').innerHTML = running ? '<span aria-hidden="true">Ⅱ</span> Pause' : '<span aria-hidden="true">▶</span> Jouer';
  $('play-toggle').setAttribute('aria-pressed', String(running));
  document.documentElement.dataset.playing = String(running);
}

function shock(type, x = WIDTH / 2, y = HEIGHT / 2, radius = 7, keep = true) {
  const tick = worlds[0].tick;
  const options = type === 'drought' ? { type, duration: 80, strength: .85 }
    : type === 'heat' ? { type, duration: 65, strength: .9 }
    : { type: 'wipe', x, y, radius, strength: 1 };
  worlds.forEach(world => perturbWorld(world, options));
  if (keep) record(type === 'wipe' ? [tick, type, x, y, radius] : [tick, type]);
  events.push({ tick, type });
  if (type === 'wipe' && scenes) scenes.forEach(scene => scene.shock(x, y, radius, performance.now()));
  sample(true);update();draw(performance.now());
  if (!replaying) {
    if (type === 'drought') announce('Sécheresse commune : l’apport baisse de 85 % pendant 80 périodes. Les réserves peuvent amortir cette interruption.');
    else if (type === 'heat') announce('Canicule commune pendant 65 périodes. Les types de cellules n’ont pas tous le même climat favorable.');
    else announce('Une brèche vient d’être ouverte au même endroit dans les deux prairies. Observez la recolonisation depuis les cellules voisines.');
  }
}

function applyAction(action, keep = true) {
  if (action[1] === 'env') {
    controls.flux = action[2];controls.variability = action[3];
    if (keep) record(action);
  } else shock(action[1], action[2], action[3], action[4], keep);
}

async function replay(link) {
  replaying = true;running = false;updatePlay();
  announce('Le scénario partagé se reconstitue sur les deux prairies.');
  let index = 0;
  while (worlds[0].tick <= link.tick) {
    while (index < link.actions.length && link.actions[index][0] === worlds[0].tick) applyAction(link.actions[index++]);
    if (worlds[0].tick === link.tick) break;
    advance();
    if (worlds[0].tick % 60 === 0) { update();draw(performance.now());await new Promise(requestAnimationFrame); }
  }
  replaying = false;syncControls();update();draw(performance.now());
  announce(`Scénario partagé au repère ${integer.format(worlds[0].tick)}. Appuyez sur Jouer pour poursuivre.`);
}

async function share() {
  const revision = ++shareRevision;
  const url = new URL('https://maldoju.com/');
  const exact = replayable && actions.length <= 100;
  const initial = exact ? startControls : controls;
  url.searchParams.set('seed', String(seed));
  for (const [short, key] of [['f', 'flux'], ['v', 'variability'], ['d', 'diversity'], ['r', 'reserves']]) url.searchParams.set(short, String(initial[key]));
  if (exact) {
    url.searchParams.set('t', String(worlds[0].tick));
    if (actions.length) url.searchParams.set('a', btoa(JSON.stringify(actions)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
  }
  const explanation = exact ? 'Lien copié. Il reconstitue ce terrain, ses interventions et la période observée.' : 'Lien copié. Il relance un nouveau parcours avec le même terrain et les réglages actuels.';
  try {
    await navigator.clipboard.writeText(url.href);
    if (revision === shareRevision) $('share-status').textContent = explanation;
  } catch {
    const line = document.createElement('span');line.textContent = exact ? 'Ce lien reconstitue le scénario. ' : 'Ce lien relance les réglages actuels. ';
    const link = document.createElement('a');link.href = url.href;link.textContent = 'Ouvrir le lien à partager';
    $('share-status').replaceChildren(line, link);
  }
}

function tour(index) {
  tourStep = index;
  const panel = $('guided-tour');
  document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
  if (index < 0 || index > 3) { panel.hidden = true;return; }
  panel.hidden = false;
  $('tour-step').textContent = `0${index + 1} / 04`;
  $('tour-next').textContent = index === 3 ? 'Explorer librement →' : 'Continuer →';
  const steps = [
    ['Dans un milieu stable, laissez les colonies s’installer. La croissance rapide privilégie la multiplication ; l’autre prairie accumule davantage de réserves.', 'energy'],
    ['Les variations augmentent dans les deux mondes. Les couleurs représentent des types aux climats favorables différents. Regardez lesquels restent présents.', 'variation'],
    ['Une sécheresse réduit maintenant l’apport. Les ressources stockées retardent le manque. La courbe montre le creux traversé, puis la reprise éventuelle.', 'shocks'],
    ['L’apport est maintenant coupé. Les réserves restent finies. Remontez le curseur pour rétablir le flux, ou poursuivez jusqu’à leur épuisement.', 'energy'],
  ];
  $('tour-text').textContent = steps[index][0];
  document.querySelector(`[data-tour="${steps[index][1]}"]`)?.classList.add('tour-highlight');
  if (index === 0) { controls = { ...DEFAULT, variability: 0 };resetWorlds();running = !reduceMotion; }
  if (index === 1) { controls.variability = 85;record([worlds[0].tick, 'env', controls.flux, controls.variability]); }
  if (index === 2) shock('drought');
  if (index === 3) { controls.flux = 0;record([worlds[0].tick, 'env', controls.flux, controls.variability]); }
  syncControls();updatePlay();
}

function wire() {
  $('play-toggle').addEventListener('click', () => { if (replaying) return;running = !running;accumulator = 0;updatePlay();draw(performance.now()); });
  $('restart').addEventListener('click', () => { if (replaying) return;resetWorlds('Les deux prairies repartent sur les mêmes emplacements, avec les réglages affichés.');running = !reduceMotion;updatePlay(); });
  $('new-seed').addEventListener('click', () => {
    if (replaying) return;
    seed = crypto.getRandomValues(new Uint32Array(1))[0];
    resetWorlds('Un autre terrain est ensemencé à l’identique dans les deux mondes.');
    running = !reduceMotion;updatePlay();
  });
  for (const id of ['flux', 'variability']) $(id).addEventListener('input', () => {
    if (replaying) return;
    controls[id] = Number($(id).value);syncControls();record([worlds[0].tick, 'env', controls.flux, controls.variability]);
    if (id === 'flux') announce(controls.flux === 0 ? 'L’apport est coupé dans les deux mondes. Les ressources et réserves restantes continuent d’être consommées.' : `Apport réglé sur l’indice ${controls.flux} dans les deux mondes.`);
    else announce(`Variations réglées sur l’indice ${controls.variability} dans les deux mondes.`);
  });
  for (const id of ['diversity', 'reserves']) $(id).addEventListener('input', () => {
    if (replaying) return;
    controls[id] = Number($(id).value);resetWorlds('Les deux prairies sont réensemencées pour comparer les nouveaux réglages depuis un même état initial.');running = !reduceMotion;updatePlay();
  });
  for (const button of document.querySelectorAll('[data-scenario]')) button.addEventListener('click', () => {
    if (replaying) return;
    controls.variability = PRESETS[button.dataset.scenario];resetWorlds('Les deux prairies repartent avec le climat choisi, sur le même terrain.');running = !reduceMotion;updatePlay();
  });
  $('shock-drought').addEventListener('click', () => { if (!replaying) shock('drought'); });
  $('shock-heat').addEventListener('click', () => { if (!replaying) shock('heat'); });
  $('shock-storm').addEventListener('click', () => { if (!replaying) shock('wipe', 40, 24, 10); });
  $('share-world').addEventListener('click', share);
  for (const button of document.querySelectorAll('[data-layer]')) button.addEventListener('click', () => {
    layer = button.dataset.layer;
    for (const b of document.querySelectorAll('[data-layer]')) b.setAttribute('aria-pressed', String(b === button));
    $('layer-help').textContent = layer === 'life' ? 'Couleurs : climats préférés. Éclat : réserves. Anneaux : naissances.' : 'La ressource locale va du bleu sombre au doré. Les points clairs indiquent les cellules qui la prélèvent.';
    draw(performance.now());
  });
  $('tour-start').addEventListener('click', () => { if (replaying) return;tour(0);$('simulateur').scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' }); });
  $('tour-next').addEventListener('click', () => { if (tourStep === 3) {tour(-1);controls = { ...DEFAULT };resetWorlds('L’exploration libre reprend avec un apport rétabli.');running = !reduceMotion;updatePlay();} else tour(tourStep + 1); });
  $('tour-close').addEventListener('click', () => tour(-1));

  for (const [index, canvas] of [$('canvas-fast'), $('canvas-robust')].entries()) {
    let down = null;
    const position = event => {
      const box = canvas.getBoundingClientRect();
      return { x: Math.max(0, Math.min(WIDTH - 1, Math.floor((event.clientX - box.left) / box.width * WIDTH))), y: Math.max(0, Math.min(HEIGHT - 1, Math.floor((event.clientY - box.top) / box.height * HEIGHT))) };
    };
    canvas.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') { const point = position(event);for (const scene of scenes) scene.pointer = point;if (!running) draw(performance.now()); } });
    canvas.addEventListener('pointerleave', () => { for (const scene of scenes) scene.pointer = null;if (!running) draw(performance.now()); });
    canvas.addEventListener('pointerdown', event => { down = { x: event.clientX, y: event.clientY, time: performance.now() }; });
    canvas.addEventListener('pointercancel', () => { down = null; });
    canvas.addEventListener('pointerup', event => {
      if (!replaying && down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 12 && performance.now() - down.time < 700) { const point = position(event);shock('wipe', point.x, point.y, 5); }
      down = null;
    });
    canvas.addEventListener('keydown', event => {
      if (replaying) return;
      if (event.key === ' ') { event.preventDefault();running = !running;updatePlay(); }
      if (event.key === 'Enter') { event.preventDefault();const p = scenes[index].pointer || { x: 40, y: 24 };shock('wipe', p.x, p.y, 5); }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();const p = scenes[index].pointer || { x: 40, y: 24 };
        if (event.key === 'ArrowLeft') p.x = Math.max(0, p.x - 2);
        if (event.key === 'ArrowRight') p.x = Math.min(WIDTH - 1, p.x + 2);
        if (event.key === 'ArrowUp') p.y = Math.max(0, p.y - 2);
        if (event.key === 'ArrowDown') p.y = Math.min(HEIGHT - 1, p.y + 2);
        scenes.forEach(scene => { scene.pointer = { ...p }; });draw(performance.now());
      }
    });
  }
  $('speed-toggle')?.addEventListener('click', () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;$('speed-toggle').textContent = `×${speed}`;$('speed-toggle').setAttribute('aria-label', `Vitesse ${speed}. Cliquer pour changer.`); });
  new ResizeObserver(() => draw(performance.now())).observe($('simulateur'));
  new IntersectionObserver(entries => { stageVisible = entries[0].isIntersecting;lastFrame = 0;accumulator = 0; }, { rootMargin: '200px' }).observe($('simulateur'));
  document.addEventListener('visibilitychange', () => { lastFrame = 0;accumulator = 0; });
}

function frame(time) {
  if (!document.hidden && stageVisible && !replaying) {
    const delta = lastFrame ? Math.min(200, time - lastFrame) : 0;
    if (running) {
      accumulator += delta * speed;
      let advanced = false, steps = 0;
      while (accumulator >= STEP_MS && steps < 8) { advance();accumulator -= STEP_MS;advanced = true;steps++; }
      if (advanced) update();
    }
    const hasEffects = scenes.some(scene => scene.ripples.some(r => time - r.time < 1100));
    if ((running || hasEffects) && time - lastDraw > (reduceMotion ? 100 : 33)) { draw(time);lastDraw = time; }
  }
  lastFrame = time;
  requestAnimationFrame(frame);
}

async function initialise() {
  const link = parseLink();
  scenes = [new LivingScene($('canvas-fast')), new LivingScene($('canvas-robust'))];
  resetWorlds();wire();updatePlay();
  if (link.tick || link.actions.length) await replay(link);
  else if (reduceMotion) announce('L’animation est en pause selon vos préférences de mouvement. Appuyez sur Jouer pour lancer les prairies.');
  document.documentElement.dataset.ready = 'true';
  requestAnimationFrame(frame);
}

initialise().catch(error => {
  console.error('Initialisation du laboratoire', error);
  announce('Le laboratoire n’a pas pu démarrer. Rechargez la page ; les explications et les sources restent accessibles.');
  document.documentElement.dataset.ready = 'error';
});
