/*
 * Maldoju · Automate spatial de ressources, croissance et réserves.
 * Les unités sont conventionnelles. Ce modèle n'est ni une mesure d'entropie
 * ni une simulation empirique d'un écosystème. Voir MODEL_INFO et model-notes.md.
 */

export const SPECIES = Object.freeze([
  Object.freeze({ id: 1, optimum: -0.8, label: 'Climat frais', color: '#78aef7' }),
  Object.freeze({ id: 2, optimum: -0.4, label: 'Climat tempéré frais', color: '#71d7e4' }),
  Object.freeze({ id: 3, optimum: 0, label: 'Climat central', color: '#9de3a1' }),
  Object.freeze({ id: 4, optimum: 0.4, label: 'Climat tempéré chaud', color: '#efd179' }),
  Object.freeze({ id: 5, optimum: 0.8, label: 'Climat chaud', color: '#d89ce4' }),
]);

export const STRATEGIES = Object.freeze({
  yield: Object.freeze({
    id: 'yield', name: 'Croissance rapide', uptake: 0.20, maintenance: 0.040,
    buildCost: 0.38, birthChance: 0.78, diversity: 1,
    capacityBase: 1.5, capacityReserve: 0.45, thresholdBase: 1.2, thresholdReserve: 0.2,
  }),
  robust: Object.freeze({
    id: 'robust', name: 'Réserves et diversité', uptake: 0.20, maintenance: 0.040,
    buildCost: 0.38, birthChance: 0.78, diversity: 5,
    capacityBase: 2.0, capacityReserve: 2.6, thresholdBase: 1.4, thresholdReserve: 1.4,
  }),
});

export const MODEL_INFO = Object.freeze({
  version: '1.1.0', dimensions: 'grille torique : les bords opposés se rejoignent',
  units: 'unités de ressources conventionnelles, sans équivalence en joules',
  step: 'une période abstraite, sans équivalence en jour ou en seconde',
  reserve: 'stock interne accumulé ; même stock initial par cellule dans les deux mondes',
  survival: 'minimum de population observé depuis le dernier épisode de choc, divisé par la population juste avant, borné à 100 %',
  connections: 'diffusion locale des ressources et dispersion des descendants ; ce paramètre ne représente pas un réseau économique',
  energyBalance: 'ressources + réserves + coût incorporé des cellules = état initial + apports − dissipation',
  comparison: 'les stratégies regroupent plusieurs traits ; leur écart ne peut être attribué à la seule diversité',
  independentTraits: 'capacity, threshold, speciesPool et mutationRate peuvent être réglés séparément ; les valeurs absentes conservent le comportement historique',
});

const INPUT = 0.028;
const ASSIMILATION = 0.8;
const RESOURCE_CAP = 2.6;
const LEAK_RATE = 0.012;
const BODY = 0.2;
const NEWBORN_RESERVE = 0.32;
const INITIAL_RESERVE = 0.8;
const RECYCLE = 0.55;
const CLIMATE_WIDTH = 0.48;
const OFFSETS = Object.freeze([[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]);

function finite(value, fallback, low, high) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback;
}
function seedNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0;
  let h = 2166136261;
  for (const c of String(value ?? 1)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function noise(seed, i, tick = 0, salt = 0) {
  let x = (seed ^ Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(tick + 1, 0x85ebca6b) ^ salt) >>> 0;
  x = Math.imul(x ^ x >>> 16, 0x7feb352d);
  x = Math.imul(x ^ x >>> 15, 0x846ca68b);
  return ((x ^ x >>> 16) >>> 0) / 4294967296;
}
function optionalFinite(value, previous, low, high) {
  const candidate = value === undefined ? previous : value;
  if (candidate == null) return null;
  return finite(candidate, null, low, high);
}
function validatedPool(pool) {
  if (!Array.isArray(pool)) return null;
  const valid = [...new Set(pool.filter(n => Number.isInteger(n) && n >= 1 && n <= 5))];
  return valid.length ? valid : null;
}
function settings(options = {}, previous = {}) {
  return {
    flux: finite(options.flux ?? previous.flux, 1, 0, 2.5),
    variability: finite(options.variability ?? previous.variability, 0.25, 0, 1),
    connections: finite(options.connections ?? previous.connections, 0.7, 0, 1),
    reserve: finite(options.reserve ?? previous.reserve, 1, 0, 2),
    diversity: Math.round(finite(options.diversity ?? previous.diversity, 5, 1, 5)),
    // Experimental overrides remain null on the historical interface.
    capacity: optionalFinite(options.capacity, previous.capacity, 0.8, 12),
    threshold: optionalFinite(options.threshold, previous.threshold, 0.9, 12),
    mutationRate: finite(options.mutationRate ?? previous.mutationRate, 0.018, 0, 1),
    speciesPool: validatedPool(options.speciesPool ?? previous.speciesPool),
  };
}
function traits(world) {
  const s = STRATEGIES[world.strategy], r = world.params.reserve;
  return {
    ...s,
    capacity: world.params.capacity ?? (s.capacityBase + s.capacityReserve * r),
    threshold: world.params.threshold ?? (s.thresholdBase + s.thresholdReserve * r),
    birthCost: BODY + NEWBORN_RESERVE + s.buildCost,
  };
}
function speciesList(world) {
  if (world.params.speciesPool) return world.params.speciesPool;
  if (world.strategy === 'yield') return [3];
  return [[3],[2,4],[1,3,5],[1,2,4,5],[1,2,3,4,5]][world.params.diversity - 1];
}
function totalEnergy(world) {
  let total = 0;
  for (let i=0;i<world.size;i++) total += world.resources[i] + world.energy[i] + (world.cells[i] ? BODY : 0);
  return total;
}
function count(world) {
  let n=0; for(let i=0;i<world.size;i++) if(world.cells[i]) n++;
  return n;
}
function beginEpisode(world) {
  if (!world.episode || world.tick - world.episode.lastShock > 200) {
    const population = count(world);
    world.episode = {start:world.tick, lastShock:world.tick, baseline:population, minimum:population};
  } else world.episode.lastShock = world.tick;
}

export function createWorld(options = {}) {
  const width = Math.round(finite(options.width,80,8,160));
  const height = Math.round(finite(options.height,48,8,120));
  const size=width*height, seed=seedNumber(options.seed ?? 1);
  const strategy = Object.hasOwn(STRATEGIES,options.strategy) ? options.strategy : 'yield';
  const world = {
    width,height,size,seed,strategy,tick:0,params:settings(options),
    cells:new Uint8Array(size), energy:new Float64Array(size), resources:new Float64Array(size),
    blocked:new Uint8Array(size), ages:new Uint16Array(size), terrain:new Float32Array(size),
    climate:new Float32Array(size), lastBirths:new Uint8Array(size),lastDeaths:new Uint8Array(size),
    _nextResources:new Float64Array(size),_birthTargets:new Int32Array(size),
    shocks:[], episode:null, cumulativeInput:0,cumulativeDissipation:0,
    last:{flow:0,activity:0,dissipation:0,births:0,deaths:0,temperature:0,shockRemaining:0},
  };
  const phase=noise(seed,10,0,71)*Math.PI*2;
  const species=speciesList(world);
  const centres=Array.from({length:7},(_,k)=>[noise(seed,k,0,173)*width,noise(seed,k,0,691)*height]);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=y*width+x, u=x/width*Math.PI*2,v=y/height*Math.PI*2;
    world.terrain[i]=1+0.30*Math.sin(u*2+phase)*Math.cos(v*2-phase)+0.12*Math.sin(u*3+v+phase);
    world.climate[i]=0.42*Math.sin(u+phase)*Math.cos(v-phase);
    world.resources[i]=0.32+0.30*world.terrain[i];
    let cluster=0;
    for(const [cx,cy] of centres) {
      const dx=Math.min(Math.abs(x-cx),width-Math.abs(x-cx));
      const dy=Math.min(Math.abs(y-cy),height-Math.abs(y-cy));
      cluster=Math.max(cluster,Math.exp(-(dx*dx+dy*dy)/(Math.min(width,height)*0.14)**2));
    }
    if(noise(seed,i,0,831)<0.035+cluster*0.56) {
      world.cells[i]=species[Math.floor(noise(seed,i,0,1193)*species.length)];
      world.energy[i]=INITIAL_RESERVE;
      world.ages[i]=Math.floor(noise(seed,i,0,281)*100);
    }
  }
  // Les petites grilles conservent au moins une cellule avec le même emplacement.
  if (!count(world)) {const i=Math.floor(size/2);world.cells[i]=world.params.speciesPool ? species[0] : 3;world.energy[i]=INITIAL_RESERVE;}
  world.initialEnergy=totalEnergy(world);
  world.initialPopulation=count(world);
  return world;
}

function dissolve(world,i) {
  if(!world.cells[i]) return 0;
  const released=world.energy[i]+BODY;
  const room=Math.max(0,RESOURCE_CAP-world.resources[i]);
  const recycled=Math.min(room,released*RECYCLE);
  world.resources[i]+=recycled;
  world.cells[i]=0;world.energy[i]=0;world.ages[i]=0;world.lastDeaths[i]=1;
  world.last.deaths++;
  return released-recycled;
}

export function stepWorld(world, overrides = {}) {
  world.params=settings(overrides,world.params);
  const profile=traits(world), p=world.params, n=world.size, w=world.width,h=world.height;
  world.tick++;
  world.lastBirths.fill(0);world.lastDeaths.fill(0);
  const last={flow:0,activity:0,dissipation:0,births:0,deaths:0,temperature:0,shockRemaining:0};
  world.last=last;
  let drought=1,heat=0;
  for(const shock of world.shocks) {
    if(shock.remaining<=0) continue;
    if(shock.type==='drought') drought*=1-shock.strength;
    if(shock.type==='heat') heat+=shock.strength*1.35;
    shock.remaining--;
    last.shockRemaining=Math.max(last.shockRemaining,shock.remaining);
  }
  world.shocks=world.shocks.filter(s=>s.remaining>0);
  const phase=noise(world.seed,10,0,71)*Math.PI*2;
  const temperature=p.variability*1.25*(0.7*Math.sin(world.tick/39+phase)+0.3*Math.sin(world.tick/17+2*phase))+heat;
  last.temperature=temperature;
  const seasonalFlux=1+p.variability*0.22*Math.sin(world.tick/31+phase*1.7);
  const flux=INPUT*p.flux*drought*seasonalFlux;
  // Chaque case reçoit le même forçage spatial dans les deux stratégies.
  for(let i=0;i<n;i++) {
    const incoming=flux*world.terrain[i];
    last.flow+=incoming;
    if(world.blocked[i]) {last.dissipation+=incoming;continue;}
    const next=world.resources[i]+incoming;
    const overflow=Math.max(0,next-RESOURCE_CAP);
    world.resources[i]=next-overflow;
    last.dissipation+=overflow;
  }
  // Diffusion conservative de von Neumann. Le coefficient reste <= 0,18.
  const diffusion=0.02+0.16*p.connections;
  const next=world._nextResources;
  next.set(world.resources);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const i=y*w+x;
    if(world.blocked[i])continue;
    const right=y*w+(x+1)%w, down=((y+1)%h)*w+x;
    for(const j of [right,down]) {
      if(world.blocked[j])continue;
      const delta=(world.resources[i]-world.resources[j])*diffusion;
      next[i]-=delta;next[j]+=delta;
    }
  }
  world._nextResources=world.resources;world.resources=next;
  for(let i=0;i<n;i++) {
    const leak=world.resources[i]*LEAK_RATE;
    world.resources[i]-=leak;last.dissipation+=leak;
    if(!world.cells[i])continue;
    // Changer le curseur de réserve n'offre pas d'énergie et dissipe l'excédent.
    if(world.energy[i]>profile.capacity){last.dissipation+=world.energy[i]-profile.capacity;world.energy[i]=profile.capacity;}
    const optimum=SPECIES[world.cells[i]-1].optimum;
    const mismatch=(temperature+world.climate[i]-optimum)/CLIMATE_WIDTH;
    const suitability=0.025+0.975*Math.exp(-0.5*mismatch*mismatch);
    const r=world.resources[i];
    const requested=profile.uptake*suitability*r/(0.18+r);
    const uptake=Math.min(r,requested,Math.max(0,profile.capacity-world.energy[i])/ASSIMILATION);
    world.resources[i]-=uptake;world.energy[i]+=uptake*ASSIMILATION;
    last.activity+=uptake;last.dissipation+=uptake*(1-ASSIMILATION);
    const maintenance=profile.maintenance+world.energy[i]*0.0015;
    const paid=Math.min(world.energy[i],maintenance);
    world.energy[i]-=paid;last.dissipation+=paid;
    world.ages[i]=Math.min(65535,world.ages[i]+1);
    const hazard=0.00055+Math.max(0,world.ages[i]-260)*0.000007;
    if(world.energy[i]<1e-10||noise(world.seed,i,world.tick,1789)<hazard)last.dissipation+=dissolve(world,i);
  }
  // Intentions de naissance calculées avant tout nouveau descendant.
  const targets=world._birthTargets;targets.fill(-1);
  const start=Math.floor(noise(world.seed,world.tick,0,2287)*n);
  for(let q=0;q<n;q++) {
    const i=(q+start)%n;
    if(!world.cells[i]||world.energy[i]<profile.threshold||noise(world.seed,i,world.tick,3011)>profile.birthChance)continue;
    const x=i%w,y=Math.floor(i/w), first=Math.floor(noise(world.seed,i,world.tick,3511)*8);
    let target=-1,best=-1;
    for(let k=0;k<3;k++) {
      const [dx,dy]=OFFSETS[(first+k*3)%8];
      const distance=noise(world.seed,i+k,world.tick,4211)<p.connections*0.12?2:1;
      const j=((y+dy*distance+h)%h)*w+(x+dx*distance+w)%w;
      if(world.cells[j]||world.blocked[j])continue;
      const score=world.resources[j]+noise(world.seed,j,world.tick,4783)*0.12;
      if(score>best){best=score;target=j;}
    }
    if(target>=0)targets[i]=target;
  }
  const allowed=speciesList(world);
  for(let q=0;q<n;q++) {
    const i=(q+start)%n,j=targets[i];
    if(j<0||world.cells[j]||world.energy[i]<profile.birthCost)continue;
    let type=world.cells[i];
    if(!allowed.includes(type)||noise(world.seed,i,world.tick,5279)<p.mutationRate)type=allowed[Math.floor(noise(world.seed,i,world.tick,5867)*allowed.length)];
    world.energy[i]-=profile.birthCost;
    world.cells[j]=type;world.energy[j]=NEWBORN_RESERVE;world.ages[j]=0;world.lastBirths[j]=1;
    last.births++;last.dissipation+=profile.buildCost;
  }
  world.cumulativeInput+=last.flow;world.cumulativeDissipation+=last.dissipation;
  if(world.episode)world.episode.minimum=Math.min(world.episode.minimum,count(world));
  return world;
}

export function perturbWorld(world, options = {}) {
  const type=['drought','heat','wipe','wall'].includes(options.type)?options.type:'wipe';
  const duration=Math.round(finite(options.duration,80,1,1000));
  const strength=finite(options.strength,0.75,0,1);
  beginEpisode(world);
  if(type==='drought'||type==='heat') {
    world.shocks.push({type,remaining:duration,strength});
    world.last.shockRemaining=Math.max(world.last.shockRemaining,duration);
    return world;
  }
  const cx=finite(options.x,world.width/2,0,world.width-1);
  const cy=finite(options.y,world.height/2,0,world.height-1);
  const radius=finite(options.radius,Math.min(world.width,world.height)*0.16,0.5,Math.max(world.width,world.height));
  let loss=0;
  for(let y=0;y<world.height;y++)for(let x=0;x<world.width;x++) {
    const dx=Math.min(Math.abs(x-cx),world.width-Math.abs(x-cx));
    const dy=Math.min(Math.abs(y-cy),world.height-Math.abs(y-cy));
    if(dx*dx+dy*dy>radius*radius)continue;
    const i=y*world.width+x;
    loss+=dissolve(world,i);
    if(type==='wall') {
      world.blocked[i]=1;
      loss+=world.resources[i];world.resources[i]=0;
    }
  }
  world.last.dissipation+=loss;world.cumulativeDissipation+=loss;
  world.episode.minimum=Math.min(world.episode.minimum,count(world));
  return world;
}

export function metrics(world) {
  let population=0,reserve=0,resource=0,maintenance=0;
  const species=new Uint32Array(5),profile=traits(world);
  for(let i=0;i<world.size;i++) {
    resource+=world.resources[i];
    if(!world.cells[i])continue;
    population++;reserve+=world.energy[i];species[world.cells[i]-1]++;
    maintenance+=profile.maintenance+world.energy[i]*0.0015;
  }
  const stored=resource+reserve+population*BODY;
  const initial=world.initialEnergy;
  const baseline=world.episode?.baseline??population;
  return {
    tick:world.tick,population,coverage:population/world.size,meanReserve:population?reserve/population:0,
    reserveCapacity:profile.capacity,reserveSteps:maintenance?reserve/maintenance:0,
    diversity:species.filter(n=>n>0).length,species:Array.from(species),
    activity:world.last.activity,flow:world.last.flow,dissipation:world.last.dissipation,
    cumulativeDissipation:world.cumulativeDissipation,cumulativeInput:world.cumulativeInput,
    temperature:world.last.temperature,shockRemaining:world.last.shockRemaining,
    survival:baseline?Math.min(1,(world.episode?.minimum??population)/baseline):0,
    recoveryRatio:baseline?population/baseline:0,shockBaseline:world.episode?.baseline??null,
    extinct:population===0,births:world.last.births,deaths:world.last.deaths,
    resourceMean:resource/world.size,storedEnergy:stored,initialEnergy:initial,
    balanceError:stored-(initial+world.cumulativeInput-world.cumulativeDissipation),
  };
}

export function runWorld(world, steps = 1, overrides = {}) {
  const n=Math.round(finite(steps,1,0,100000));
  for(let i=0;i<n;i++)stepWorld(world,overrides);
  return world;
}

export function reseedWorld(world, options = {}) {
  const replacement=createWorld({width:world.width,height:world.height,seed:options.seed??world.seed+1,strategy:world.strategy,...world.params,...options});
  Object.assign(world,replacement);
  return world;
}
