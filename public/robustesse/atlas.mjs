import { createWorld, stepWorld, perturbWorld, metrics } from './engine.mjs';
import { LivingScene } from './scene.mjs';
import { PROFILES, REGIMES, profileId } from './factorial-model.mjs';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const fixed = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const bound = (x, a, b) => Math.min(b, Math.max(a, x));
const finite = value => typeof value === 'number' && Number.isFinite(value);
const fmt = value => finite(value) ? number.format(value) : '—';
const signed = value => finite(value) ? `${value > 0 ? '+' : ''}${fmt(value)}` : '—';
const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };
const METRICS = {
  endPopulation: { field: 'populationEnd', label: 'Population à la fin du choc', unit: 'cellules', factor: 1 },
  finalPopulation: { field: 'population160', label: 'Population à +160 périodes', unit: 'cellules', factor: 1 },
  longPopulation: { field: 'population320', label: 'Population à +320 périodes', unit: 'cellules', factor: 1 },
  retention: { field: 'retention', label: 'Minimum relatif pendant le choc', unit: '% de la population avant choc', factor: 100 },
  activity: { field: 'activityRatio', label: 'Captation pendant le choc / témoin', unit: '% de la captation du témoin', factor: 100 },
  extinction: { field: 'extinction320', label: 'Extinction à +320 périodes', unit: '% des graines', factor: 100 },
};
let data = null, resultIndex = new Map(), currentRegime = 'drought-90-80', mapSelectedRegime = 'drought-90-80';
let mapProfile = profileId(5, 4.6, 2.8), mapMetric = 'endPopulation';
let mapPoints = [], projected = [], yaw = -0.65, hoverId = null, mapDirty = true;
let mapWidth = 0, mapHeight = 0;
const mapCanvas = $('terrain-canvas'), mapCtx = mapCanvas.getContext('2d');

function result(regimeId = currentRegime, profile = mapProfile) { return resultIndex.get(`${regimeId}|${profile}`); }
function estimate(row, metric = mapMetric) {
  const m = METRICS[metric]; const r = row?.[m.field];
  if (!r || !finite(r.mean)) return { mean: null, low: null, high: null };
  return { mean: r.mean * m.factor, low: finite(r.low) ? r.low * m.factor : null, high: finite(r.high) ? r.high * m.factor : null };
}
function currentProfile() { return (data?.profiles || PROFILES).find(p => p.id === mapProfile) || PROFILES.at(-1); }
function regime(id = currentRegime) { return (data?.regimes || REGIMES).find(r => r.id === id); }
function isMapRegime(r) { return r?.type === 'drought' && r.duration <= 320 && r.strength >= .5; }
function profileLabel(p) { return `${p.diversity} type${p.diversity > 1 ? 's' : ''} · capacité ${fixed.format(p.capacity)} · seuil ${fixed.format(p.threshold)}`; }
function profileControls() {
  const p = currentProfile();
  $('map-diversity').value = String(p.diversity); $('map-capacity').value = String(p.capacity); $('map-threshold').value = String(p.threshold);
  $('map-warning').hidden = p.feasible !== false;
}
function chooseProfile(id) {
  if (!(data?.profiles || PROFILES).some(p => p.id === id)) return;
  mapProfile = id; profileControls(); refreshMap(); renderProfiles(); renderSelection(); renderTrajectory();
}
function chooseRegime(id, scroll = false) {
  if (!(data?.regimes || REGIMES).some(r => r.id === id)) return;
  currentRegime = id; $('regime-select').value = id;
  if(isMapRegime(regime(id)))mapSelectedRegime=id;
  renderSelection(); renderProfiles(); renderEffects(); renderTrajectory(); mapDirty = true;
  const r = regime();
  $('regime-note').textContent = r.type === 'none'
    ? `Sans choc ponctuel · variabilité du milieu ${fmt(r.variability)}. ${r.variability===0?'Le climat ne varie pas dans le temps; le microclimat reste hétérogène dans l’espace.':'Le repère de comparaison conserve la même durée d’observation.'}`
    : `${r.type === 'heat' ? 'Décalage climatique' : 'Réduction des apports'} ${r.type === 'heat' ? fmt(r.strength * 1.35) : `${fmt(r.strength * 100)} %`} · ${r.duration} périodes · variabilité du milieu ${fmt(r.variability)}.`;
  if (scroll) $('mecanismes').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
function refreshMap() {
  if (!data) return;
  mapPoints = data.regimes.filter(isMapRegime).map(r => ({ ...r, ...estimate(result(r.id)), record: result(r.id) })).filter(r => finite(r.mean));
  const p = currentProfile();
  $('map-caption').textContent = `${p.diversity} type${p.diversity > 1 ? 's' : ''} · capacité ${fixed.format(p.capacity)} · seuil ${fixed.format(p.threshold)} · ${METRICS[mapMetric].label.toLowerCase()}`;
  $('terrain-scale').textContent = mapMetric === 'extinction' ? '0–100 % éteintes · plus haut = risque accru' : mapMetric === 'retention' ? '0–100 % du niveau initial · échelle commune' : mapMetric === 'activity' ? `0–${integer.format(mapMaximum())} % du témoin · échelle commune` : `0–${integer.format(mapMaximum())} cellules · échelle commune aux 12 profils`;
  document.querySelector('.color-ramp').style.background = mapMetric === 'extinction' ? 'linear-gradient(90deg,#3e6767,#bf8c82,#e6b091)' : 'linear-gradient(90deg,#403957,#63b094,#c0ecb0)';
  renderMapTable(); mapDirty = true;
}
function mapMaximum(){
  if(mapMetric==='retention'||mapMetric==='extinction')return 100;
  if(!data)return 1;
  const regimeIds=new Set(data.regimes.filter(isMapRegime).map(r=>r.id));
  const values=data.results.filter(r=>regimeIds.has(r.regimeId)).map(r=>estimate(r).mean).filter(finite);
  const step=mapMetric==='activity'?25:250;
  return Math.max(step,Math.ceil(Math.max(1,...values)/step)*step);
}
function renderSelection() {
  if (!data) return;
  const r = regime(mapSelectedRegime), row = result(mapSelectedRegime), v = estimate(row), m = METRICS[mapMetric];
  $('selected-title').textContent = r.label;
  const sampleSize=row?.[m.field]?.n??row?.n??data.metadata?.seeds?.length??'—';
  const baselineDetail=mapMetric==='retention'?` Population avant choc : ${fmt(row?.populationPre?.mean)} cellules; minimum moyen : ${fmt(row?.minPopulation?.mean)} cellules.`:'';
  $('selected-description').textContent = `${profileLabel(currentProfile())}. ${sampleSize} graines appariées.${baselineDetail}`;
  $('selected-value').textContent = fmt(v.mean); $('selected-unit').textContent = m.unit;
  $('selected-ci').textContent = finite(v.low) && finite(v.high) ? `IC à 95 % [${fmt(v.low)} ; ${fmt(v.high)}]` : 'Intervalle indisponible';
  mapCanvas.setAttribute('aria-label', `${m.label}. ${r.label} : ${fmt(v.mean)} ${m.unit}. Flèches pour sélectionner un point de la carte.`);
  $('board-measure').textContent = m.label;
}
function renderMapTable() {
  const body = $('map-table').querySelector('tbody'); body.replaceChildren();
  for (const point of mapPoints) {
    const row = el('tr');
    const intensity = el('td'); const button = el('button', '', `${fmt(point.strength * 100)} %`);
    button.type = 'button'; button.addEventListener('click', () => chooseRegime(point.id)); intensity.append(button);
    row.append(intensity, el('td', '', `${point.duration} périodes`), el('td', '', `${fmt(point.mean)} ${METRICS[mapMetric].unit}`), el('td', '', `[${fmt(point.low)} ; ${fmt(point.high)}]`)); body.append(row);
  }
}
function renderProfiles() {
  if (!data) return;
  const root = $('profile-rows'); root.replaceChildren();
  const values = data.profiles.map(p => ({ p, v: estimate(result(currentRegime, p.id)) }));
  const max = Math.max(1, ...values.flatMap(({ v }) => [v.high || 0, v.mean || 0]));
  for (const { p, v } of values) {
    const button = el('button', `profile-row${p.diversity === 5 ? ' mixed' : ''}${!p.feasible ? ' sterile' : ''}${p.id === mapProfile ? ' active' : ''}`);
    button.type = 'button'; button.setAttribute('aria-pressed', String(p.id === mapProfile));
    button.setAttribute('aria-label', `${profileLabel(p)}. ${METRICS[mapMetric].label} : ${fmt(v.mean)} ${METRICS[mapMetric].unit}. IC à 95 % de ${fmt(v.low)} à ${fmt(v.high)}.${!p.feasible ? ' Reproduction inaccessible.' : ''}`);
    const label = el('span', 'profile-label'); label.append(el('strong', '', `${p.diversity} type${p.diversity > 1 ? 's' : ''}`));
    label.append(document.createTextNode(` C ${fixed.format(p.capacity)}`), el('small', '', `Seuil ${fixed.format(p.threshold)}${!p.feasible ? ' · inaccessible' : ''}`));
    const track = el('span', 'profile-bar-track'); const bar = el('span', 'profile-bar'); bar.style.width = `${100 * (v.mean || 0) / max}%`;
    const uncertainty = el('span', 'profile-error'); uncertainty.style.left = `${100 * (v.low || 0) / max}%`; uncertainty.style.width = `${100 * Math.max(0, (v.high || 0) - (v.low || 0)) / max}%`;
    track.append(bar, uncertainty); button.append(label, track, el('span', 'profile-number', fmt(v.mean)));
    button.addEventListener('click', () => chooseProfile(p.id)); root.append(button);
  }
}
function renderEffects() {
  const root = $('effects-list'); root.replaceChildren();
  if (!data) return;
  const m = METRICS[mapMetric];
  const terms = [
    ['D', 'Diversité · 5 types − 1 type'],
    ['C', 'Capacité · 4,60 − 3,00'],
    ['T', 'Seuil · 2,80 − 1,40'],
  ];
  const effects = data.effects?.filter(e => e.regimeId === currentRegime && e.plan === 'feasible' && e.metric === m.field) || [];
  if (!effects.length) { root.append(el('p', 'small-note', 'Les contrastes factoriels sont disponibles pour les populations et le minimum relatif. Choisissez un de ces critères pour les examiner.')); return; }
  const scale = Math.max(1, ...effects.filter(e => ['D', 'C', 'T'].includes(e.term)).flatMap(e => [Math.abs(e.low * m.factor), Math.abs(e.high * m.factor)]));
  const unit = mapMetric === 'retention' ? 'points de population relative' : 'cellules';
  for (const [term, label] of terms) {
    const e = effects.find(v => v.term === term); if (!e) continue;
    const article = el('div', 'effect'); const head = el('div', 'effect-header');
    head.append(el('h4', '', label), el('span', `effect-value${e.estimate < 0 ? ' negative' : ''}`, signed(e.estimate * m.factor)));
    const axis = el('div', 'effect-axis'); const range = el('span', 'effect-range'); const point = el('span', 'effect-point');
    range.style.left = `${50 + (e.low * m.factor / scale) * 46}%`; range.style.width = `${((e.high - e.low) * m.factor / scale) * 46}%`;
    point.style.left = `${50 + (e.estimate * m.factor / scale) * 46}%`; axis.append(range, point); axis.setAttribute('aria-hidden', 'true');
    article.append(head, axis, el('small', '', `${unit} · IC 95 % [${fmt(e.low * m.factor)} ; ${fmt(e.high * m.factor)}]`)); root.append(article);
  }
  const interactions = effects.filter(e => e.term.includes(':'));
  if (interactions.length) {
    const details = el('details', 'effect-interactions'); const summary = el('summary', '', 'Examiner les interactions'); details.append(summary);
    for (const e of interactions) details.append(el('p', 'small-note', `${e.term.replaceAll(':', ' × ')} : ${signed(e.estimate * m.factor)} ${unit}, IC [${fmt(e.low * m.factor)} ; ${fmt(e.high * m.factor)}].`));
    details.append(el('p', 'small-note', 'Les interactions sont des différences de différences (ordre 2), ou leur différence (ordre 3). Elles ne s’interprètent pas comme une part de variance expliquée.')); root.append(details);
  }
  $('effects-description').textContent = `Effets moyens dans le sous-plan où tous les seuils sont accessibles, capacités 3,00 et 4,60. Chaque contraste est apparié par graine et moyenné sur les autres facteurs.`;
}

function renderTrajectory(){
  if(!data)return;
  const choice=$('trajectory-comparison').value,p=currentProfile();
  let ids=[profileId(1,1.95,1.4),profileId(5,4.6,2.8)];
  if(choice==='D')ids=[profileId(1,p.capacity,p.threshold),profileId(5,p.capacity,p.threshold)];
  if(choice==='C')ids=[profileId(p.diversity,3,p.threshold),profileId(p.diversity,4.6,p.threshold)];
  if(choice==='T')ids=[profileId(p.diversity,p.capacity,1.4),profileId(p.diversity,p.capacity,2.8)];
  const traces=ids.map(id=>data.trajectories?.find(t=>t.regimeId===currentRegime&&t.profileId===id));
  const canvas=$('trajectory-canvas'),legend=$('trajectory-legend'),buttons=$('trajectory-regimes');legend.replaceChildren();buttons.replaceChildren();
  const colors=['#e8bc83','#97dfc3'];
  for(const[id,i]of ids.map((id,i)=>[id,i])){const prof=data.profiles.find(p=>p.id===id);const s=el('span'),line=el('i');line.style.background=colors[i];s.append(line,document.createTextNode(prof?profileLabel(prof):id));legend.append(s);}
  const available=[...new Set((data.trajectories||[]).map(t=>t.regimeId))];
  for(const id of available){const r=regime(id);if(!r)continue;const button=el('button','',r.label);button.type='button';button.setAttribute('aria-pressed',String(id===currentRegime));button.addEventListener('click',()=>chooseRegime(id));buttons.append(button);}
  $('trajectory-description').textContent=choice==='historical'?'Les courbes montrent la population moyenne. Les profils historiques combinent des différences de diversité, de capacité et de seuil. Les autres choix isolent un facteur à la fois.':'Les deux courbes partagent les mêmes graines et les mêmes autres réglages. Elles montrent la population moyenne, sans bande d’incertitude temporelle.';
  const{ctx,w,h}=fitCanvas(canvas);ctx.clearRect(0,0,w,h);
  if(traces.some(t=>!t||!Array.isArray(t.t)||!t.t.length)){
    canvas.hidden=true;$('trajectory-note').textContent='Les trajectoires détaillées n’ont pas été enregistrées pour ce régime. Les observations et intervalles ci-dessus restent disponibles. Choisissez un des régimes enregistrés ci-dessous.';return;
  }
  canvas.hidden=false;
  // Canvas sizing is repeated after becoming visible, so a hidden chart never retains a 1px backing store.
  const sized=fitCanvas(canvas),width=sized.w,height=sized.h;
  const margin={left:43,right:15,top:25,bottom:29},cw=width-margin.left-margin.right,ch=height-margin.top-margin.bottom;
  const start=Math.min(...traces.flatMap(t=>t.t)),end=Math.max(...traces.flatMap(t=>t.t));
  const max=Math.max(100,Math.ceil(Math.max(...traces.flatMap(t=>t.population))/250)*250);
  const x=t=>margin.left+(t-start)/Math.max(1,end-start)*cw,y=n=>margin.top+(1-n/max)*ch;
  const r=regime(),shockEnd=360+r.duration;
  if(r.type!=='none'){ctx.fillStyle=r.type==='heat'?'#dca78013':'#9da5d013';ctx.fillRect(x(360),margin.top,x(shockEnd)-x(360),ch);}
  ctx.font='9px ui-monospace, monospace';ctx.textAlign='right';ctx.fillStyle='#809e8c';
  for(const v of [0,.5,1]){const py=y(max*v);ctx.fillText(integer.format(max*v),margin.left-7,py+3);ctx.strokeStyle='#acc6ac1a';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(margin.left,py);ctx.lineTo(width-margin.right,py);ctx.stroke();}
  ctx.textAlign='center';
  for(const [tick,label]of [[360,'Avant'],[shockEnd,'Fin'],[shockEnd+160,'+160'],[shockEnd+320,'+320']]){
    if(tick<start||tick>end)continue;const px=x(tick);ctx.fillStyle='#86a895';ctx.fillText(label,px,height-9);ctx.strokeStyle='#a5c1a525';ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(px,margin.top);ctx.lineTo(px,height-margin.bottom);ctx.stroke();ctx.setLineDash([]);
  }
  for(const[t,i]of traces.map((t,i)=>[t,i])){
    ctx.strokeStyle=colors[i];ctx.lineWidth=2;ctx.lineJoin='round';ctx.beginPath();t.t.forEach((tick,k)=>k?ctx.lineTo(x(tick),y(t.population[k])):ctx.moveTo(x(tick),y(t.population[k])));ctx.stroke();
    ctx.fillStyle=colors[i];for(const k of [0,t.t.length-1]){ctx.beginPath();ctx.arc(x(t.t[k]),y(t.population[k]),3,0,Math.PI*2);ctx.fill();}
  }
  $('trajectory-note').textContent=`Moyennes sur ${traces[0].n} graines. Un point enregistré toutes les 10 périodes. La zone teintée correspond au choc. Les intervalles aux horizons observés figurent dans les résultats ci-dessus.`;
  canvas.setAttribute('aria-label',`${r.label}. ${ids.map((id,i)=>`${profileLabel(data.profiles.find(p=>p.id===id))}, population initiale ${fmt(traces[i].population[0])}, finale ${fmt(traces[i].population.at(-1))}`).join('. ')}.`);
}
$('trajectory-comparison').addEventListener('change',()=>renderTrajectory());

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect(); const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
  const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); return { ctx, w, h };
}
function rgb(v, alpha = 1) {
  const stops = mapMetric === 'extinction' ? [[62,103,103],[126,125,124],[191,140,130],[230,176,145]] : [[64,57,87],[62,119,124],[99,176,148],[192,236,176]];
  const t = bound(v, 0, 1) * 3, i = Math.min(2, Math.floor(t)), f = t - i;
  const c = stops[i].map((x, k) => Math.round(x + (stops[i + 1][k] - x) * f)); return `rgba(${c.join(',')},${alpha})`;
}
function project(x, y, z = 0) {
  const rx = x * Math.cos(yaw) - y * Math.sin(yaw), ry = x * Math.sin(yaw) + y * Math.cos(yaw);
  return { x: mapWidth * .5 + rx * mapWidth * .285, y: mapHeight * .585 + ry * mapHeight * .155 - z * mapHeight * .35, depth: ry };
}
function polygon(points, fill, stroke, width = 1) {
  if (!points.length) return;
  mapCtx.beginPath(); points.forEach((p, i) => i ? mapCtx.lineTo(p.x, p.y) : mapCtx.moveTo(p.x, p.y)); mapCtx.closePath();
  if (fill) { mapCtx.fillStyle = fill; mapCtx.fill(); }
  if (stroke) { mapCtx.strokeStyle = stroke; mapCtx.lineWidth = width; mapCtx.stroke(); }
}
function drawMap() {
  const { w, h } = fitCanvas(mapCanvas); mapWidth = w; mapHeight = h; mapCtx.clearRect(0, 0, w, h);
  if (!mapPoints.length) {
    mapCtx.fillStyle = '#7b9b8e'; mapCtx.font = `${w < 500 ? 10 : 12}px ui-monospace, monospace`; mapCtx.textAlign = 'center'; mapCtx.fillText(data ? 'Aucun point disponible pour ce profil.' : 'Lecture des résultats calculés…', w / 2, h / 2); return;
  }
  const depths = [...new Set(mapPoints.map(p => p.strength))].sort((a, b) => a - b);
  const durations = [...new Set(mapPoints.map(p => p.duration))].sort((a, b) => a - b);
  const maxZ = mapMaximum();
  const minLog = Math.log2(durations[0]), logRange = Math.max(1, Math.log2(durations.at(-1)) - minLog);
  const minS = depths[0], sRange = Math.max(.01, depths.at(-1) - minS);
  const coordinates = p => ({ x: (Math.log2(p.duration) - minLog) / logRange * 2 - 1, y: (p.strength - minS) / sRange * 2 - 1, z: p.mean / maxZ });
  const points = mapPoints.map(p => ({ ...p, ...coordinates(p) }));
  const base = [[-1.08,-1.08],[1.08,-1.08],[1.08,1.08],[-1.08,1.08]].map(([x,y])=>project(x,y,-.035));
  polygon(base, '#0b1c20d9', '#63967e29');
  for (let k=0;k<=8;k++) {
    const t=-1+k*.25; const a=project(-1,t),b=project(1,t),c=project(t,-1),d=project(t,1);
    mapCtx.strokeStyle='#8cc7a512';mapCtx.lineWidth=.6;mapCtx.beginPath();mapCtx.moveTo(a.x,a.y);mapCtx.lineTo(b.x,b.y);mapCtx.moveTo(c.x,c.y);mapCtx.lineTo(d.x,d.y);mapCtx.stroke();
  }
  const triangles=[]; const quads=[];
  for(let ix=0;ix<durations.length-1;ix++)for(let iy=0;iy<depths.length-1;iy++){
    const lookup=(i,j)=>points.find(p=>p.duration===durations[i]&&p.strength===depths[j]);
    const q=[lookup(ix,iy),lookup(ix+1,iy),lookup(ix+1,iy+1),lookup(ix,iy+1)];
    if(q.every(Boolean)){quads.push(q);triangles.push([q[0],q[1],q[2]],[q[0],q[2],q[3]]);}
  }
  const faces=[];
  for(const q of quads) {
    for(const [a,b] of [[q[0],q[1]],[q[1],q[2]],[q[2],q[3]],[q[3],q[0]]]) {
      const boundary = (a.duration===b.duration&&(a.duration===durations[0]||a.duration===durations.at(-1)))||(a.strength===b.strength&&(a.strength===depths[0]||a.strength===depths.at(-1)));
      if(boundary)faces.push({pts:[project(a.x,a.y,0),project(b.x,b.y,0),project(b.x,b.y,b.z),project(a.x,a.y,a.z)],depth:(project(a.x,a.y).depth+project(b.x,b.y).depth)/2,z:(a.z+b.z)/2});
    }
  }
  faces.sort((a,b)=>a.depth-b.depth);
  for(const f of faces)polygon(f.pts,rgb(f.z,.09),'#82c4a71c',.6);
  triangles.sort((a,b)=>a.reduce((s,p)=>s+project(p.x,p.y).depth,0)-b.reduce((s,p)=>s+project(p.x,p.y).depth,0));
  for(const triangle of triangles){
    const avg=triangle.reduce((s,p)=>s+p.z,0)/3;const coords=triangle.map(p=>project(p.x,p.y,p.z));
    polygon(coords,rgb(avg,.3+avg*.18),rgb(avg,.5),.7);
    for(let level=.06;level<1;level+=.065){
      const intersections=[];
      for(let j=0;j<3;j++){
        const a=triangle[j],b=triangle[(j+1)%3];if((a.z<level&&b.z>=level)||(b.z<level&&a.z>=level)){const t=(level-a.z)/(b.z-a.z);intersections.push(project(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,level));}
      }
      if(intersections.length===2){mapCtx.strokeStyle=rgb(level,.42);mapCtx.lineWidth=.7;mapCtx.beginPath();mapCtx.moveTo(intersections[0].x,intersections[0].y);mapCtx.lineTo(intersections[1].x,intersections[1].y);mapCtx.stroke();}
    }
  }
  projected = points.map(p=>({...p,screen:project(p.x,p.y,p.z)}));
  for(const p of projected.sort((a,b)=>a.screen.depth-b.screen.depth)){
    const selected=p.id===mapSelectedRegime, hovered=p.id===hoverId;
    if(selected||hovered){
      const ground=project(p.x,p.y);mapCtx.strokeStyle='#c8efd47a';mapCtx.setLineDash([2,4]);mapCtx.lineWidth=1;mapCtx.beginPath();mapCtx.moveTo(ground.x,ground.y);mapCtx.lineTo(p.screen.x,p.screen.y);mapCtx.stroke();mapCtx.setLineDash([]);
      mapCtx.fillStyle='#c3efcc0d';mapCtx.beginPath();mapCtx.ellipse(ground.x,ground.y,18,6,0,0,Math.PI*2);mapCtx.fill();
    }
    mapCtx.shadowColor=rgb(p.z,1);mapCtx.shadowBlur=selected?18:8;mapCtx.fillStyle=selected?'#eff4cf':rgb(p.z,.95);mapCtx.beginPath();mapCtx.arc(p.screen.x,p.screen.y,selected?5.5:hovered?4.5:2.7,0,Math.PI*2);mapCtx.fill();mapCtx.shadowBlur=0;
    if(selected){mapCtx.strokeStyle='#d5f1c96b';mapCtx.lineWidth=1;mapCtx.beginPath();mapCtx.arc(p.screen.x,p.screen.y,10,0,Math.PI*2);mapCtx.stroke();}
  }
  mapCtx.font=`${w<500?8:10}px ui-monospace, monospace`;mapCtx.textAlign='center';mapCtx.fillStyle='#90b9a2';
  for(const duration of durations){const x=(Math.log2(duration)-minLog)/logRange*2-1,p=project(x,1.16);mapCtx.fillText(String(duration),p.x,p.y+6);}
  mapCtx.fillStyle='#94afb1';
  for(const strength of depths){const y=(strength-minS)/sRange*2-1,p=project(-1.18,y);mapCtx.fillText(`${fmt(strength*100)} %`,p.x-7,p.y+3);}
  // Keep the altitude ruler clear of the projected surface and the caption.
  // Its pixel span equals the z projection, and its scale is shared by all profiles.
  const ruler={x:w-(w<500?42:68),y:h*.51},top={x:w-(w<500?42:68),y:h*.16};mapCtx.strokeStyle='#9dc4a532';mapCtx.beginPath();mapCtx.moveTo(ruler.x,ruler.y);mapCtx.lineTo(top.x,top.y);mapCtx.stroke();
  mapCtx.fillStyle='#7fa78e';mapCtx.textAlign='left';mapCtx.font=`${w<500?7:9}px ui-monospace, monospace`;
  mapCtx.fillText(METRICS[mapMetric].factor===100?'%':'cellules',top.x+8,top.y-12);
  for(const t of [0,.5,1]){const p={x:ruler.x,y:ruler.y-t*h*.35};mapCtx.fillText(fmt(maxZ*t),p.x+8,p.y+3);mapCtx.beginPath();mapCtx.moveTo(p.x-3,p.y);mapCtx.lineTo(p.x+3,p.y);mapCtx.stroke();}
  const chosen=projected.find(p=>p.id===(hoverId||mapSelectedRegime));
  if(chosen){
    const title=`${fmt(chosen.strength*100)} % · ${chosen.duration} périodes`,value=`${fmt(chosen.mean)} ${METRICS[mapMetric].factor===100?'%':'cellules'}`;
    const bw=w<500?127:156,bh=53,tx=bound(chosen.screen.x+15,10,w-bw-10),ty=bound(chosen.screen.y-66,56,h-bh-80);
    mapCtx.fillStyle='#071a1aeb';mapCtx.strokeStyle='#9dd1b25a';mapCtx.lineWidth=1;mapCtx.beginPath();mapCtx.roundRect?mapCtx.roundRect(tx,ty,bw,bh,4):mapCtx.rect(tx,ty,bw,bh);mapCtx.fill();mapCtx.stroke();
    mapCtx.textAlign='left';mapCtx.fillStyle='#94b9a6';mapCtx.font=`${w<500?8:9}px ui-monospace, monospace`;mapCtx.fillText(title,tx+11,ty+18);mapCtx.fillStyle='#e6edcd';mapCtx.font=`${w<500?15:18}px Georgia, serif`;mapCtx.fillText(value,tx+11,ty+40);
  }
}
mapCanvas.addEventListener('pointermove',event=>{
  if(event.pointerType==='touch')return;const rect=mapCanvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
  const nearest=projected.map(p=>({p,d:Math.hypot(p.screen.x-x,p.screen.y-y)})).sort((a,b)=>a.d-b.d)[0];
  const next=nearest&&nearest.d<42?nearest.p.id:null;if(next!==hoverId){hoverId=next;mapDirty=true;}
});
mapCanvas.addEventListener('pointerleave',()=>{hoverId=null;mapDirty=true;});
mapCanvas.addEventListener('click',event=>{
  const rect=mapCanvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
  const nearest=projected.map(p=>({p,d:Math.hypot(p.screen.x-x,p.screen.y-y)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<65)chooseRegime(nearest.p.id);
});
mapCanvas.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key)||!mapPoints.length)return;
  event.preventDefault();const p=mapPoints.find(p=>p.id===mapSelectedRegime)||mapPoints[0];
  const ds=[...new Set(mapPoints.map(p=>p.duration))].sort((a,b)=>a-b),ss=[...new Set(mapPoints.map(p=>p.strength))].sort((a,b)=>a-b);
  let x=ds.indexOf(p.duration),y=ss.indexOf(p.strength);
  if(event.key==='ArrowLeft')x--;if(event.key==='ArrowRight')x++;if(event.key==='ArrowUp')y++;if(event.key==='ArrowDown')y--;if(event.key==='Home'){x=0;y=0;}
  const next=mapPoints.find(p=>p.duration===ds[bound(x,0,ds.length-1)]&&p.strength===ss[bound(y,0,ss.length-1)]);if(next)chooseRegime(next.id);
});
$('rotate-left').addEventListener('click',()=>{yaw-=.18;mapDirty=true;});$('rotate-right').addEventListener('click',()=>{yaw+=.18;mapDirty=true;});$('reset-view').addEventListener('click',()=>{yaw=-.65;mapDirty=true;});
for(const id of ['map-diversity','map-capacity','map-threshold'])$(id).addEventListener('change',()=>chooseProfile(profileId(Number($('map-diversity').value),Number($('map-capacity').value),Number($('map-threshold').value))));
$('map-metric').addEventListener('change',()=>{mapMetric=$('map-metric').value;refreshMap();renderSelection();renderProfiles();renderEffects();});
$('regime-select').addEventListener('change',()=>chooseRegime($('regime-select').value));

function renderCounterexamples(){
  const root=$('counterexample-list');root.replaceChildren();let index=0;
  function add(title,text,regimeId){const a=el('article');a.append(el('span','case-index',String(++index).padStart(2,'0')));const b=el('div');b.append(el('h3','',title),el('p','',text));if(regimeId){const button=el('button','',`Examiner ${regime(regimeId)?.label?.toLowerCase()||'ce régime'} ↗`);button.type='button';button.addEventListener('click',()=>chooseRegime(regimeId,true));b.append(button);}a.append(b);root.append(a);return b;}
  function independent(container,id,fields){
    const labels={populationEnd:'en fin de choc',population160:'à +160 périodes',population320:'à +320 périodes'};
    const contrasts=fields.map(field=>data.validation?.comparisons?.find(c=>c.phase==='validation'&&c.regimeId===id&&c.metric===field)).filter(Boolean);
    if(!contrasts.length)return;
    container.append(el('p','case-validation',`Réplication sur ${contrasts[0].n} graines indépendantes. Écart profil diversifié à stockage élevé moins profil historique à croissance précoce : ${contrasts.map(c=>`${signed(c.estimate)} cellules ${labels[c.metric]}, IC 95 % [${fmt(c.low)} ; ${fmt(c.high)}]`).join(' ; ')}.`));
  }
  const low=profileId(1,1.95,1.4),high=profileId(5,4.6,2.8);
  const earlyStock=result('drought-90-80',profileId(5,4.6,1.4)),lateStock=result('drought-90-80',profileId(5,4.6,2.8));
  if(earlyStock&&lateStock)add('Un grand réservoir peut rester peu rempli.',`Cinq types et une capacité de 4,60 dans les deux cas. En relevant uniquement le seuil de 1,40 à 2,80, la réserve moyenne avant choc passe de ${fixed.format(earlyStock.meanReservePre.mean)} à ${fixed.format(lateStock.meanReservePre.mean)}. Après une sécheresse de 90 % pendant 80 périodes, les populations sont ${fmt(earlyStock.populationEnd.mean)} et ${fmt(lateStock.populationEnd.mean)} cellules, puis ${fmt(earlyStock.population160.mean)} et ${fmt(lateStock.population160.mean)} à +160 périodes. La capacité disponible et le stock effectivement accumulé ont des effets différents.`,'drought-90-80');
  const stableA=result('stable',low),stableB=result('stable',high);
  if(stableA&&stableB){const article=add('Le milieu stable ne récompense pas tous les paris.',`À la fin de la fenêtre d’observation, le profil historique à croissance précoce compte ${fmt(stableA.populationEnd.mean)} cellules, contre ${fmt(stableB.populationEnd.mean)} pour le profil diversifié à stockage élevé. Cette comparaison regroupe les trois facteurs; les contrastes séparés figurent au-dessus.`,'stable');independent(article,'stable',['populationEnd']);}
  const heatA=result('heat-stable',low),heatB=result('heat-stable',high);
  if(heatA&&heatB){
    const reversal=(heatB.populationEnd.mean-heatA.populationEnd.mean)*(heatB.population160.mean-heatA.population160.mean)<0;
    const article=add(reversal?'L’ordre des profils peut s’inverser après le choc.':'Le résultat change avec l’horizon observé.',`En canicule sur milieu stable, les profils historiques comptent respectivement ${fmt(heatA.populationEnd.mean)} et ${fmt(heatB.populationEnd.mean)} cellules en fin de choc, puis ${fmt(heatA.population160.mean)} et ${fmt(heatB.population160.mean)} à +160 périodes. La résistance au creux et la croissance ultérieure restent deux observations distinctes.`,'heat-stable');independent(article,'heat-stable',['populationEnd','population160']);
    const sensitivity=data.validation?.comparisons?.find(c=>c.phase==='size-sensitivity'&&c.regimeId==='heat-stable'&&c.metric==='population160');
    if(sensitivity){
      const changedSign=Math.sign(sensitivity.estimate)!==Math.sign(heatB.population160.mean-heatA.population160.mean);
      const delta=`${sensitivity.estimate>0?'+':''}${fixed.format(sensitivity.estimate)}`;
      article.append(el('p','case-validation',`Le lot 80 × 48, sur ${sensitivity.n} autres graines, donne à +160 périodes un écart de ${delta} cellules, IC 95 % [${fixed.format(sensitivity.low)} ; ${fixed.format(sensitivity.high)}]. ${changedSign?'L’inversion observée sur la grille 56 × 40 n’est donc pas reproduite dans ce lot. ':''}La taille, les proportions de la grille et les graines changent ensemble. Ce résultat montre une sensibilité, sans permettre de l’attribuer à la taille seule.`));
    }
  }
  const shutA=result('shutdown',low),shutB=result('shutdown',high);
  if(shutA&&shutB)add('Un stock fini ne garantit pas une survie illimitée.',`Après 600 périodes sans apport, les populations moyennes des deux profils historiques sont ${fmt(shutA.populationEnd.mean)} et ${fmt(shutB.populationEnd.mean)}. À +320 périodes, ${fmt(shutA.extinction320.mean*100)} % et ${fmt(shutB.extinction320.mean*100)} % des graines sont éteintes. Le retour des ressources ne recrée pas de cellules.`,'shutdown');
  add('Un seuil élevé peut interdire toute descendance.', 'Avec une capacité de 1,95, le stock disponible après entretien ne peut dépasser 1,907075. Un seuil de 2,80 rend la reproduction impossible. Le sous-plan à capacités 3,00 et 4,60 permet d’examiner les effets sans cette contrainte.','mild');
  const variableA=result('variable',low),variableB=result('variable',high);
  if(variableA&&variableB){const article=add('La variabilité déplace les conditions favorables.',`Sans choc ponctuel, mais avec une forte variabilité du milieu, les profils historiques comptent ${fmt(variableA.populationEnd.mean)} et ${fmt(variableB.populationEnd.mean)} cellules à la fin de la fenêtre témoin. Le contraste change donc avec le milieu, à critères et horizons identiques.`,'variable');independent(article,'variable',['populationEnd']);}
  const composition=data.validation?.compositionContrasts?.filter(c=>c.comparison==='mix-vs-best-monoculture-per-seed'&&c.metric==='populationEnd')||[];
  const worst=composition.sort((a,b)=>a.estimate-b.estimate)[0];
  if(worst)add('Le choix des types change le résultat.',`Dans le contrôle ${regime(worst.regimeId)?.label?.toLowerCase()}, le mélange sans mutation compte ${signed(worst.estimate)} cellules par rapport à la meilleure monoculture de chaque graine, IC 95 % [${fmt(worst.low)} ; ${fmt(worst.high)}], sur ${worst.n} graines. Ce meilleur type est choisi après calcul : il constitue un contrôle exigeant, pas une stratégie disponible à l’avance.`,worst.regimeId);
  const droughtEnd=data.comparisons?.find(c=>c.regimeId==='drought-75-160'&&c.metric==='populationEnd');
  const droughtLater=data.comparisons?.find(c=>c.regimeId==='drought-75-160'&&c.metric==='population160');
  if(droughtEnd&&droughtLater){
    const article=add('Une sécheresse révèle une autre inversion.',`Cas sélectionné après exploration. Sous une réduction des apports de 75 % pendant 160 périodes, l’écart entre les deux profils historiques (diversifié moins croissance précoce) passe de ${signed(droughtEnd.estimate)} cellules en fin de choc à ${signed(droughtLater.estimate)} cellules à +160 périodes.`,'drought-75-160');
    const end=data.validation?.comparisons?.find(c=>c.phase==='counterexample-validation'&&c.regimeId==='drought-75-160'&&c.metric==='populationEnd');
    const later=data.validation?.comparisons?.find(c=>c.phase==='counterexample-validation'&&c.regimeId==='drought-75-160'&&c.metric==='population160');
    if(end&&later){const concordant=end.low>0&&later.high<0;article.append(el('p','case-validation',`Vérification ciblée sur ${end.n} nouvelles graines, 3001 à 3032. ${concordant?'L’inversion est retrouvée avec des intervalles de part et d’autre de zéro. ':''}Écart en fin de choc ${signed(end.estimate)} cellules, IC [${fmt(end.low)} ; ${fmt(end.high)}]; à +160 périodes ${signed(later.estimate)}, IC [${fmt(later.low)} ; ${fmt(later.high)}]. Ce lot a été défini après sélection du cas.`));}
  }
  const adverseD=data.effects?.find(e=>e.regimeId==='drought-50-80'&&e.plan==='feasible'&&e.metric==='populationEnd'&&e.term==='D');
  if(adverseD){
    const article=add('Ajouter des types peut réduire la population.',`Cas sélectionné après exploration. Sous une sécheresse de 50 % pendant 80 périodes, le passage du type central au mélange de cinq types change la population de ${signed(adverseD.estimate)} cellules en moyenne dans le sous-plan faisable, IC [${fmt(adverseD.low)} ; ${fmt(adverseD.high)}]. Les capacités et seuils sont appariés puis moyennés.`,'drought-50-80');
    const confirmation=data.validation?.effects?.find(e=>e.phase==='diversity-validation'&&e.regimeId==='drought-50-80'&&e.plan==='feasible'&&e.metric==='populationEnd'&&e.term==='D');
    if(confirmation)article.append(el('p','case-validation',`Vérification ciblée sur ${confirmation.n} nouvelles graines, 3001 à 3032 : ${signed(confirmation.estimate)} cellules, IC 95 % [${fmt(confirmation.low)} ; ${fmt(confirmation.high)}]. ${confirmation.high<0?'L’effet négatif est retrouvé sur ce lot. ':''}Le régime a été choisi après lecture de la carte, puis vérifié séparément.`));
  }
  $('validation-note').textContent=`Les comparaisons principales reposent sur 24 graines. La réplication prévue avant lecture des résultats utilise les graines 1001 à 1032. Les deux vérifications ciblées utilisent les graines 3001 à 3032, après sélection des cas dans la carte exploratoire. Les intervalles sont ponctuels, sans correction de multiplicité. La sélection du contrôle de composition présenté est exploratoire. Les chiffres restent des propriétés de ce modèle.`;
}
function renderProtocol(){
  const m=data.metadata||{},root=$('protocol-content');root.replaceChildren();
  const dl=el('dl');
  const rows=[
    ['Moteur de référence',m.sourceCommit||'a9b0315980f39507a6ffd9891e65f4129b9d572b'],
    ['Plan principal','2 diversités × 3 capacités × 2 seuils, soit 12 profils'],
    ['Dimensions',Array.isArray(m.grid)?m.grid.join(' × '):m.grid&&typeof m.grid==='object'?`${m.grid.width} × ${m.grid.height}`:String(m.grid||'56 × 40')],
    ['Graines principales',Array.isArray(m.seeds)?m.seeds.join(', '):String(m.seeds||'Voir fichier JSON')],
    ['Unités indépendantes',`${m.seeds?.length||24} graines pour le plan principal; les profils et régimes sont appariés au sein de chaque graine`],
    ['Observations totales',`${integer.format(m.rows||data.results.reduce((sum,r)=>sum+(r.n||0),0))}, contrôles et lots supplémentaires inclus`],
    ['Période avant choc',String(m.warmup??360)],
    ['Récupération','160 et 320 périodes après la fin du choc'],
    ['Intervalles','Bootstrap apparié par bloc de graines; Wilson pour les fréquences d’extinction; IC à 95 %'],
    ['Sous-plan faisable','Capacités 3,00 et 4,60; seuils 1,40 et 2,80'],
    ['Diversité','Type central seul ou mélange de cinq optima climatiques'],
    ['Milieu stable','Variabilité temporelle nulle; le terrain et le microclimat restent hétérogènes dans l’espace'],
    ['Mutations','Probabilité historique 0,018; contrôle spécifique sans mutation'],
    ['Reproduction','node scripts/factorial-experiment.mjs --workers 4'],
  ];
  for(const [k,v]of rows){dl.append(el('dt','',k),el('dd','',v));}root.append(dl);
}
async function loadData(){
  try{
    const response=await fetch('/robustesse/data/factorial-results.json',{cache:'no-cache'});if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const parsed=await response.json();if(!Array.isArray(parsed.profiles)||!Array.isArray(parsed.regimes)||!Array.isArray(parsed.results))throw new Error('Structure du fichier de résultats inconnue');
    data=parsed;resultIndex=new Map(data.results.map(r=>[`${r.regimeId}|${r.profileId}`,r]));
    $('regime-count').textContent=integer.format(data.regimes.length);
    const runs=data.results.reduce((sum,r)=>sum+(r.n||0),0);$('run-count').textContent=integer.format(runs);
    $('seed-unit').textContent=`${data.metadata?.seeds?.length||24} graines indépendantes. Profils et régimes appariés.`;
    const select=$('regime-select');select.replaceChildren();for(const r of data.regimes){const option=el('option','',r.label);option.value=r.id;select.append(option);}
    profileControls();refreshMap();chooseRegime(currentRegime);renderCounterexamples();renderProtocol();
    $('data-status').textContent=`${integer.format(runs)} observations dans le plan principal · ${data.metadata?.seeds?.length||24} graines (unités indépendantes). Intervalles ponctuels à 95 %, sans correction de multiplicité. Les facettes interpolent les points calculés, sans mesure supplémentaire.`;
    document.documentElement.dataset.atlasReady='true';
  }catch(error){$('data-status').textContent=`Les résultats n’ont pas pu être chargés (${error.message}). Les simulations en direct restent disponibles. Le dépôt donne accès aux données et à la commande de reproduction.`;$('data-status').classList.add('error');document.documentElement.dataset.atlasReady='error';}
}

/* Live experiment: same engine, independently controlled factors, no display-only cells. */
const WIDTH=56,HEIGHT=40,MAX_REPLAY=2400;
let worlds=[],measurements=[],scenes=[],history=[],events=[],liveRunning=false,liveVisible=false,liveDirty=true;
let liveLast=0,liveAccumulator=0,maturing=false,liveSeed=42,shareable=true;
function getLiveProfile(letter){return {diversity:Number($(`live-d-${letter}`).value),capacity:Number($(`live-c-${letter}`).value),threshold:Number($(`live-t-${letter}`).value)};}
function liveOptions(letter){const p=getLiveProfile(letter);return{width:WIDTH,height:HEIGHT,seed:liveSeed,strategy:'robust',flux:1,connections:.7,variability:Number($('live-variability').value),reserve:1,...p,speciesPool:p.diversity===1?[3]:[1,2,3,4,5],mutationRate:.018};}
function sampleLive(force=false){
  measurements=worlds.map(metrics);const tick=worlds[0].tick;
  if(force||tick%3===0){const point={tick,a:measurements[0].population,b:measurements[1].population};if(history.at(-1)?.tick===tick)history[history.length-1]=point;else history.push(point);if(history.length>1001)history.shift();}
  liveDirty=true;
}
function updateLive(){
  const tick=worlds[0]?.tick||0;$('live-tick').textContent=integer.format(tick);
  for(const[i,letter]of ['a','b'].entries()){
    const m=measurements[i];if(!m)continue;$(`live-pop-${letter}`).textContent=`${integer.format(m.population)} cellules`;$(`live-reserve-${letter}`).textContent=fmt(m.meanReserve);$(`live-types-${letter}`).textContent=m.diversity;
    const p=getLiveProfile(letter);$(`live-warning-${letter}`).hidden=p.threshold<=p.capacity*.9985-.04;
    $(`world-${letter}`).setAttribute('aria-label',`Profil ${letter.toUpperCase()}, période ${tick}, ${m.population} cellules, ${fmt(m.meanReserve)} de réserve moyenne, ${m.diversity} types présents.`);
  }
  $('live-play').textContent=liveRunning?'Pause':'Lancer';$('live-play').setAttribute('aria-pressed',String(liveRunning));$('live-mature').disabled=tick>=360||maturing;
  $('live-history').setAttribute('aria-label',`Évolution des populations. Période ${tick}, profil A ${measurements[0]?.population||0}, profil B ${measurements[1]?.population||0} cellules.`);
}
function resetLive(message=true){
  liveSeed=bound(Math.round(Number($('live-seed').value)||42),1,4294967295);$('live-seed').value=String(liveSeed);
  worlds=['a','b'].map(letter=>createWorld(liveOptions(letter)));history=[];events=[];shareable=true;liveAccumulator=0;liveLast=0;sampleLive(true);updateLive();
  if(message)$('live-status').textContent=`Graine ${liveSeed}. Les deux mondes recommencent avec les mêmes emplacements et ressources initiales. Leurs facteurs sont indépendants.`;
}
function advanceLive(){for(const w of worlds)stepWorld(w);sampleLive();if(worlds[0].tick>MAX_REPLAY)shareable=false;if(measurements.every(m=>m.extinct)){liveRunning=false;updateLive();}}
function applyLiveShock(type,strength,duration,record=true){
  for(const w of worlds)perturbWorld(w,{type,strength,duration});
  if(record){events.push({tick:worlds[0].tick,type,strength,duration});if(events.length>40)shareable=false;}
  sampleLive(true);updateLive();
  if(record)$('live-status').textContent=`Même ${type==='heat'?'canicule':'sécheresse'} appliquée à la période ${worlds[0].tick}, pendant ${duration} périodes. ${type==='drought'?`Les nouveaux apports baissent de ${fmt(strength*100)} %. `:''}Les stocks déjà présents restent disponibles.`;
}
function drawLive(time){
  scenes.forEach((scene,i)=>scene.render(worlds[i],measurements[i],time,{static:!liveRunning||reduced,layer:'life'}));
  const{ctx,w,h}=fitCanvas($('live-history'));ctx.clearRect(0,0,w,h);
  const margin={left:40,right:12,top:15,bottom:29},cw=w-margin.left-margin.right,ch=h-margin.top-margin.bottom;
  const end=Math.max(360,history.at(-1)?.tick||0),start=Math.max(0,history[0]?.tick||0),range=Math.max(1,end-start);
  const ymax=Math.max(100,Math.ceil(Math.max(...history.flatMap(p=>[p.a,p.b]),100)/250)*250);
  const x=t=>margin.left+(t-start)/range*cw,y=n=>margin.top+(1-n/ymax)*ch;
  for(const e of events){if(e.tick+e.duration<start)continue;const a=x(Math.max(start,e.tick)),b=x(Math.min(end,e.tick+e.duration));ctx.fillStyle=e.type==='heat'?'#ca916b13':'#a2b0d411';ctx.fillRect(a,margin.top,Math.max(1,b-a),ch);ctx.strokeStyle='#b8c0af30';ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(a,margin.top);ctx.lineTo(a,h-margin.bottom);ctx.stroke();ctx.setLineDash([]);}
  ctx.font='9px ui-monospace, monospace';ctx.textAlign='right';ctx.fillStyle='#809e8c';
  for(const v of [0,.5,1]){const py=y(ymax*v);ctx.fillText(integer.format(ymax*v),margin.left-7,py+3);ctx.strokeStyle='#acc6ac1a';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(margin.left,py);ctx.lineTo(w-margin.right,py);ctx.stroke();}
  ctx.textAlign='center';for(let i=0;i<=4;i++){const tick=start+range*i/4;ctx.fillText(integer.format(tick),x(tick),h-9);}
  for(const [field,color]of [['a','#e8bc83'],['b','#97dfc3']]){ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.beginPath();history.forEach((p,i)=>i?ctx.lineTo(x(p.tick),y(p[field])):ctx.moveTo(x(p.tick),y(p[field])));ctx.stroke();const last=history.at(-1);if(last){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(last.tick),y(last[field]),3,0,Math.PI*2);ctx.fill();}}
  liveDirty=false;
}
$('live-play').addEventListener('click',()=>{liveRunning=!liveRunning;liveLast=0;updateLive();});
$('live-reset').addEventListener('click',()=>resetLive());
$('live-seed').addEventListener('change',()=>resetLive());
for(const letter of ['a','b'])for(const factor of ['d','c','t'])$(`live-${factor}-${letter}`).addEventListener('change',()=>resetLive());
$('live-variability').addEventListener('change',()=>resetLive());
$('live-drought').addEventListener('click',()=>applyLiveShock('drought',.85,80));$('live-heat').addEventListener('click',()=>applyLiveShock('heat',.9,65));$('live-cutoff').addEventListener('click',()=>applyLiveShock('drought',1,600));
$('live-mature').addEventListener('click',async()=>{
  if(maturing||worlds[0].tick>=360)return;maturing=true;liveRunning=false;updateLive();
  const controls=[...document.querySelectorAll('.live-instrument button,.live-instrument input,.live-instrument select')];controls.forEach(node=>{node.disabled=true;});
  try{
    while(worlds[0].tick<360){for(let i=0;i<30&&worlds[0].tick<360;i++)advanceLive();updateLive();await new Promise(resolve=>setTimeout(resolve,0));}
  }finally{maturing=false;controls.forEach(node=>{node.disabled=false;});updateLive();}
  $('live-status').textContent='Période 360 atteinte. Vous pouvez maintenant appliquer un choc aux deux mondes. Leurs états ont été calculés depuis les mêmes conditions initiales.';
});
function parseLiveLink(){
  const q=new URL(location.href).searchParams;if(!q.has('seed'))return {tick:0,events:[]};
  $('live-seed').value=String(bound(Math.round(Number(q.get('seed')))||42,1,4294967295));
  for(const letter of ['a','b'])for(const factor of ['d','c','t']){const node=$(`live-${factor}-${letter}`),value=q.get(`${factor}${letter}`);if([...node.options].some(o=>o.value===value))node.value=value;}
  if([...$('live-variability').options].some(o=>o.value===q.get('v')))$('live-variability').value=q.get('v');
  const tick=bound(Math.round(Number(q.get('tick')))||0,0,MAX_REPLAY);let actions=[];
  try{const raw=q.get('events')||'[]';if(raw.length<5500){const list=JSON.parse(raw);if(Array.isArray(list))actions=list.filter(e=>e&&Number.isInteger(e.tick)&&e.tick>=0&&e.tick<=tick&&['heat','drought'].includes(e.type)&&finite(e.strength)&&e.strength>=0&&e.strength<=1&&Number.isInteger(e.duration)&&e.duration>=1&&e.duration<=1000).slice(0,40).sort((a,b)=>a.tick-b.tick);}}catch{}
  return {tick,events:actions};
}
$('live-share').addEventListener('click',async()=>{
  const url=new URL(location.href);url.search='';url.hash='experience';url.searchParams.set('seed',String(liveSeed));
  for(const letter of ['a','b'])for(const factor of ['d','c','t'])url.searchParams.set(`${factor}${letter}`,$(`live-${factor}-${letter}`).value);
  url.searchParams.set('v',$('live-variability').value);if(shareable){url.searchParams.set('tick',String(worlds[0].tick));url.searchParams.set('events',JSON.stringify(events));}
  let copied=false;try{await navigator.clipboard.writeText(url.href);copied=true;}catch{}
  const root=$('live-status');root.replaceChildren(document.createTextNode(`${copied?'Lien copié.':'Lien de partage prêt.'} ${shareable?'Le lien rejoue la graine, les réglages et les chocs jusqu’à cette période, puis ouvre en pause.':'La limite de rejeu est dépassée; ce lien recommence avec les réglages actuels.'} `));
  const link=el('a','','Ouvrir cette expérience');link.href=url.href;root.append(link);
});
function initializeLive(){
  const replay=parseLiveLink();scenes=[new LivingScene($('world-a'),'yield'),new LivingScene($('world-b'),'robust')];resetLive(false);
  for(let tick=0;tick<=replay.tick;tick++){
    for(const action of replay.events.filter(e=>e.tick===tick)){applyLiveShock(action.type,action.strength,action.duration,false);events.push(action);}
    if(tick<replay.tick)advanceLive();
  }
  liveRunning=false;sampleLive(true);updateLive();
  if(replay.tick)$('live-status').textContent=`Expérience partagée rejouée jusqu’à la période ${replay.tick}, en pause. Graine ${liveSeed}.`;
}
let lastBodyWidth=0;
new ResizeObserver(()=>{mapDirty=true;liveDirty=true;const width=document.body.clientWidth;if(width!==lastBodyWidth){lastBodyWidth=width;renderTrajectory();}}).observe(document.body);
new IntersectionObserver(entries=>{liveVisible=entries[0].isIntersecting;liveLast=0;if(liveVisible)liveDirty=true;},{rootMargin:'100px'}).observe($('live-instrument')||document.querySelector('.live-instrument'));
document.addEventListener('visibilitychange',()=>{liveLast=0;});
function frame(time){
  if(!document.hidden){
    if(mapDirty){drawMap();mapDirty=false;}
    if(liveVisible&&liveRunning&&!maturing){
      const delta=liveLast?Math.min(time-liveLast,160):0;liveLast=time;liveAccumulator+=delta;
      let n=0;while(liveAccumulator>=60&&n<3){advanceLive();liveAccumulator-=60;n++;}if(n)updateLive();
    }else liveLast=0;
    if(liveVisible&&liveDirty)drawLive(time);
  }
  requestAnimationFrame(frame);
}
initializeLive();loadData();requestAnimationFrame(frame);
