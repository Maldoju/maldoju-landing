import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, runWorld, perturbWorld, reseedWorld, metrics } from '../public/robustesse/engine.mjs';

const options={width:40,height:28,seed:42,flux:1,variability:0.25,connections:0.7};
const almost=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} et ${b} diffèrent`);

test('les deux stratégies partent des mêmes emplacements, ressources et réserves',()=>{
  const a=createWorld({...options,strategy:'yield'}),b=createWorld({...options,strategy:'robust'});
  assert.deepEqual(a.cells.map(v=>v?1:0),b.cells.map(v=>v?1:0));
  assert.deepEqual(a.energy,b.energy);assert.deepEqual(a.resources,b.resources);
  assert.deepEqual(a.terrain,b.terrain);assert.deepEqual(a.climate,b.climate);
  almost(a.initialEnergy,b.initialEnergy);assert.equal(a.initialPopulation,b.initialPopulation);
  assert.equal(metrics(a).diversity,1);assert.equal(metrics(b).diversity,5);
});

test('la même graine et les mêmes événements donnent exactement le même monde',()=>{
  const a=createWorld({...options,strategy:'robust'}),b=createWorld({...options,strategy:'robust'});
  for(const w of [a,b]) {
    runWorld(w,90);perturbWorld(w,{type:'heat',strength:.8,duration:44});runWorld(w,55);
    perturbWorld(w,{type:'wipe',x:8,y:4,radius:5});runWorld(w,90,{variability:.8});
  }
  assert.deepEqual(a.cells,b.cells);assert.deepEqual(a.energy,b.energy);assert.deepEqual(a.resources,b.resources);
  assert.deepEqual(metrics(a),metrics(b));
});

test('le climat et les apports restent communs lorsque les populations divergent',()=>{
  const a=createWorld({...options,strategy:'yield'}),b=createWorld({...options,strategy:'robust'});
  for(let t=0;t<240;t++) {
    if(t===90)for(const w of [a,b])perturbWorld(w,{type:'drought',duration:70,strength:.8});
    stepWorld(a);stepWorld(b);
    assert.equal(a.last.temperature,b.last.temperature);almost(a.last.flow,b.last.flow);
    assert.equal(a.last.shockRemaining,b.last.shockRemaining);
  }
  assert.notEqual(metrics(a).population,metrics(b).population);
  almost(a.cumulativeInput,b.cumulativeInput);
});

test('le bilan des ressources ferme avec naissances, décès, diffusion et perturbations',()=>{
  for(const strategy of ['yield','robust']) {
    const w=createWorld({...options,strategy});
    for(let t=0;t<700;t++) {
      if(t===80)perturbWorld(w,{type:'heat',duration:80,strength:.8});
      if(t===180)perturbWorld(w,{type:'wipe',x:6,y:6,radius:5});
      if(t===260)perturbWorld(w,{type:'wall',x:24,y:12,radius:4});
      if(t===330)perturbWorld(w,{type:'drought',duration:80,strength:.85});
      stepWorld(w,{reserve:t<450?2:0});
      almost(metrics(w).balanceError,0,1e-6);
    }
  }
});

test('les stocks ne deviennent jamais négatifs et respectent les capacités',()=>{
  const w=createWorld({...options,strategy:'robust',flux:2.5,variability:1,reserve:2});
  runWorld(w,220);perturbWorld(w,{type:'drought',duration:100,strength:1});
  for(let t=0;t<180;t++) {
    stepWorld(w,{reserve:t<100?2:0});const cap=metrics(w).reserveCapacity;
    for(let i=0;i<w.size;i++) {
      assert.ok(Number.isFinite(w.energy[i])&&w.energy[i]>=-1e-12&&w.energy[i]<=cap+1e-12);
      assert.ok(Number.isFinite(w.resources[i])&&w.resources[i]>=-1e-12&&w.resources[i]<=2.6+1e-12);
      if(!w.cells[i])assert.equal(w.energy[i],0);
    }
  }
});

test('agrandir les réserves ne les remplit pas gratuitement',()=>{
  const a=createWorld({...options,strategy:'robust',reserve:0});
  const b=createWorld({...options,strategy:'robust',reserve:2});
  almost(metrics(a).storedEnergy,metrics(b).storedEnergy);
  assert.deepEqual(a.energy,b.energy);
  stepWorld(a);stepWorld(b);
  assert.deepEqual(a.energy,b.energy);
  assert.ok(metrics(a).reserveCapacity<metrics(b).reserveCapacity);
});

test('un arrêt suffisamment long des apports éteint les deux stratégies',()=>{
  for(const strategy of ['yield','robust']) {
    const w=createWorld({...options,strategy});runWorld(w,240);
    runWorld(w,1600,{flux:0});const m=metrics(w);
    assert.equal(m.flow,0);assert.equal(m.population,0);assert.equal(m.extinct,true);
    almost(m.balanceError,0,1e-6);
  }
});

test('une extinction totale reste absorbante même si les ressources reviennent',()=>{
  const w=createWorld({...options,strategy:'robust'});
  perturbWorld(w,{type:'wipe',radius:Math.max(w.width,w.height)});
  assert.equal(metrics(w).population,0);
  runWorld(w,300,{flux:2.5});assert.equal(metrics(w).population,0);
  assert.ok(metrics(w).resourceMean>1);almost(metrics(w).balanceError,0,1e-6);
});

test('resemer recommence explicitement un nouveau monde, avec une graine reproductible',()=>{
  const w=createWorld({...options,strategy:'robust'});runWorld(w,40);reseedWorld(w,{seed:77});
  const expected=createWorld({...options,strategy:'robust',seed:77});
  assert.equal(w.tick,0);assert.deepEqual(w.cells,expected.cells);assert.deepEqual(w.energy,expected.energy);
  assert.equal(w.cumulativeInput,0);assert.equal(w.cumulativeDissipation,0);assert.ok(metrics(w).population>0);
});

test('les barrières retirent le stock local et ne reçoivent pas de descendants',()=>{
  const w=createWorld({...options,strategy:'robust'});
  perturbWorld(w,{type:'wall',x:0,y:0,radius:4});
  assert.equal(w.blocked[0],1);assert.equal(w.blocked[w.width-1],1); // bords toriques
  runWorld(w,200);
  for(let i=0;i<w.size;i++)if(w.blocked[i]){assert.equal(w.cells[i],0);assert.equal(w.energy[i],0);assert.equal(w.resources[i],0);}
  almost(metrics(w).balanceError,0,1e-6);
});

test('un choc de force nulle ne change pas la physique ni les tirages',()=>{
  const a=createWorld({...options,strategy:'robust'}),b=createWorld({...options,strategy:'robust'});
  perturbWorld(a,{type:'heat',strength:0,duration:80});
  perturbWorld(a,{type:'drought',strength:0,duration:80});
  runWorld(a,140);runWorld(b,140);
  assert.deepEqual(a.cells,b.cells);assert.deepEqual(a.energy,b.energy);assert.deepEqual(a.resources,b.resources);
});

test('un choc dure exactement le nombre de périodes demandé',()=>{
  const w=createWorld({...options,variability:0});
  perturbWorld(w,{type:'heat',strength:1,duration:3});
  assert.equal(metrics(w).shockRemaining,3);
  stepWorld(w);assert.equal(metrics(w).shockRemaining,2);almost(metrics(w).temperature,1.35);
  stepWorld(w);assert.equal(metrics(w).shockRemaining,1);
  stepWorld(w);assert.equal(metrics(w).shockRemaining,0);almost(metrics(w).temperature,1.35);
  stepWorld(w);almost(metrics(w).temperature,0);
});

test('les paramètres et dimensions extrêmes sont bornés sans NaN',()=>{
  const w=createWorld({width:-2,height:Infinity,seed:'maldoju',flux:-5,reserve:9,variability:NaN,connections:-1,strategy:'inconnue'});
  assert.equal(w.width,8);assert.equal(w.height,48);assert.equal(w.params.flux,0);assert.equal(w.params.reserve,2);
  runWorld(w,10,{flux:Infinity,variability:Infinity,reserve:-Infinity});
  for(const value of Object.values(metrics(w)))if(typeof value==='number')assert.ok(Number.isFinite(value));
});

test('le minimum après choc mesure une population relative et reste dans son domaine',()=>{
  const w=createWorld({...options,strategy:'yield'});runWorld(w,100);
  const before=metrics(w).population;perturbWorld(w,{type:'wipe',x:10,y:12,radius:8});
  const m=metrics(w);assert.equal(m.shockBaseline,before);almost(m.survival,m.population/before);
  runWorld(w,140);const after=metrics(w);assert.ok(after.survival>=0&&after.survival<=1);
  assert.ok(after.survival<=m.survival);
});
