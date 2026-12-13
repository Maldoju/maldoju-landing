#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const d = JSON.parse(await readFile(resolve(root, 'public/robustesse/data/factorial-results.json'), 'utf8'));
if (d.metadata.rows !== 9056) throw new Error('The final scientific report requires all 9,056 observations.');
const f = (x, decimals = 2) => x == null ? 'indéfini' : x.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const allResults = [...d.results, ...d.validation.results], allEffects = [...d.effects, ...d.validation.effects], allComparisons = [...d.comparisons, ...d.validation.comparisons];
const result = (phase, regimeId, profileId) => allResults.find(x => x.phase === phase && x.regimeId === regimeId && x.profileId === profileId);
const effect = (phase, regimeId, metric, term) => allEffects.find(x => x.phase === phase && x.regimeId === regimeId && x.metric === metric && x.term === term && x.plan === 'feasible');
const comparison = (phase, regimeId, metric) => allComparisons.find(x => x.phase === phase && x.regimeId === regimeId && x.metric === metric);
const interval = x => `${f(x.estimate)} [${f(x.low)} ; ${f(x.high)}]`;
const lines = [
  '# Résultats de l’expérience factorielle Maldoju', '',
  '## Résultat principal', '',
  'Dans le sous-plan où tous les profils peuvent se reproduire, relever le seuil de1,40 à2,80 produit le plus grand contraste moyen de population en fin de sécheresse90%/80. Le mélange de types et l’augmentation du plafond de stockage ont des effets différents, dépendants du régime. La comparaison historique les réunissait. Le plan complet permet maintenant de les distinguer.', '',
  `La série comprend ${f(d.metadata.rows, 0)} observations profil × régime × graine. Le plan principal utilise 24 graines, douze profils et vingt-deux régimes. Les répétitions ne sont pas indépendantes à l’intérieur d’un bloc de graine ; les statistiques respectent cet appariement. Les intervalles à 95 % décrivent uniquement la variabilité entre graines du simulateur. Le [protocole complet](experience-factorielle-protocole.md) expose les définitions et les limites.`, '',
  '## Les trois facteurs séparés', '',
  'Le tableau ci-dessous rapporte les différences haut moins bas dans le sous-plan où tous les profils peuvent se reproduire : diversité 1/5, capacité 3,00/4,60, seuil 1,40/2,80. Les deux autres facteurs sont moyennés à l’intérieur de chaque graine. Les valeurs sont des nombres de cellules à la fin de la fenêtre étudiée, suivis de leur intervalle ponctuel à 95 %.', '',
  '| Régime et lot | Diversité D | Capacité C | Seuil T |', '|---|---:|---:|---:|',
];
for (const [phase, rid, label] of [
  ['main', 'stable', 'Stable,24 graines'], ['validation', 'stable', 'Stable,32 nouvelles graines'],
  ['main', 'drought-90-80', 'Sécheresse90%/80,24 graines'], ['validation', 'drought-90-80', 'Sécheresse90%/80,32 nouvelles graines'],
  ['main', 'heat-stable', 'Canicule stable,24 graines'], ['validation', 'heat-stable', 'Canicule stable,32 nouvelles graines'],
  ['main', 'drought-50-80', 'Sécheresse50%/80,exploration'], ['diversity-validation', 'drought-50-80', 'Sécheresse50%/80,32 graines ciblées'],
]) lines.push(`| ${label.replaceAll(/(\d)([a-zA-Zéèà])/g, '$1 $2')} | ${interval(effect(phase, rid, 'populationEnd', 'D'))} | ${interval(effect(phase, rid, 'populationEnd', 'C'))} | ${interval(effect(phase, rid, 'populationEnd', 'T'))} |`);
lines.push('',
  'Pendant la sécheresse 90%/80, les profils au seuil 1,40 s’éteignent dans les24 graines principales, quelle que soit leur diversité et leur capacité parmi les niveaux faisables. Un seuil 2,80 conserve une population capable de recoloniser, même en monoculture. Il oblige à conserver davantage de ressources avant de les engager dans une naissance. Cela ne démontre pas qu’un seuil élevé serait toujours souhaitable : en milieu stable, ce même délai diminue la population ; après des chocs moins sévères, il ralentit le repeuplement.', '',
  `Avant ce choc, la monoculture à capacité 3,00 détient en moyenne ${f(result('main','drought-90-80','d1-c300-t140').meanReservePre.mean,3)} unité de réserve par cellule avec le seuil 1,40, contre ${f(result('main','drought-90-80','d1-c300-t280').meanReservePre.mean,3)} avec le seuil 2,80. Le changement du seuil modifie donc le stock effectivement accumulé, même lorsque le plafond de capacité reste identique.`, '',
  'À seuil 1,40, passer la capacité de 3,00 à 4,60 ne change pas les observations de population aux trois horizons, le stock moyen avant choc ou la captation pendant le choc dans les1056paires du plan principal. Cette saturation du bénéfice est limitée aux paramètres et mesures étudiés. Une capacité trop basse reste déterminante : avec C=1,95 et T=2,80, la reproduction est impossible, car l’entretien est prélevé avant le test du seuil. Les effets du sous-plan historique ne doivent pas être confondus avec ceux du sous-plan faisable.', '',
  `Les interactions restent observables. Sous canicule stable, l’interaction diversité × seuil atteint ${interval(effect('validation','heat-stable','populationEnd','D:T'))} cellules dans le lot de32 nouvelles graines. Ce nombre est une différence de différences : le bénéfice du mélange est plus élevé au seuil2,80 qu’au seuil1,40, en moyenne sur les deux capacités. Il ne s’agit pas d’une part de variance expliquée.`, '',
  'La frontière de survie reste sensible à la graine : lors de la sécheresse90%/80, les mélanges au seuil1,40 s’éteignent dans les24graines principales, mais la graine1018 du lot indépendant conserve une cellule, puis200cellules à+160. Le profil historique central à croissance rapide s’éteint dans les32graines de ce lot. Les fréquences d’extinction doivent donc rester visibles à côté des moyennes.', '',
  'Le régime dit stable conserve un microclimat spatial hétérogène. Le léger bénéfice de D dans ce régime est donc compatible avec un accès à des types adaptés à différents emplacements. Il ne faut pas attribuer automatiquement le désavantage du profil historique «réserves et diversité» à un coût de diversité.', '',
  '## Inversions du classement', '',
  'A désigne le profil historique à croissance rapide, D1/C1,95/T1,40. B désigne le profil à réserves et diversité, D5/C4,60/T2,80. Les écarts B−A sont appariés par graine. Le classement peut s’inverser lorsque l’horizon change.', '',
  '| Régime et lot | Population A/B en fin de choc | Écart B−A en fin de choc | Population A/B à+160 | Écart B−A à+160 |', '|---|---:|---:|---:|---:|',
);
for (const [phase, rid, label] of [['main','heat-stable','Canicule stable,24 graines'],['validation','heat-stable','Canicule stable,32 nouvelles graines'],['main','drought-75-160','Sécheresse75%/160,24 graines'],['counterexample-validation','drought-75-160','Sécheresse75%/160,32 graines ciblées']]) {
  const a=result(phase,rid,'d1-c195-t140'),b=result(phase,rid,'d5-c460-t280');
  lines.push(`| ${label} | ${f(a.populationEnd.mean)} / ${f(b.populationEnd.mean)} | ${interval(comparison(phase,rid,'populationEnd'))} | ${f(a.population160.mean)} / ${f(b.population160.mean)} | ${interval(comparison(phase,rid,'population160'))} |`);
}
const dc=effect('diversity-validation','drought-50-80','populationEnd','D');
const dc160=effect('diversity-validation','drought-50-80','population160','D');
const dc320=effect('diversity-validation','drought-50-80','population320','D');
lines.push('',
  'L’inversion75%/160 a été sélectionnée après lecture de la carte principale. Sa réplication et celle du contre-exemple de diversité utilisent les graines 3001 à 3032 ; elles sont indépendantes du plan principal, mais partagent leur panel de graines entre elles. Elles ne doivent pas être présentées comme des hypothèses préspécifiées avant l’exploration.', '',
  `Le contre-exemple propre à la diversité est ${dc.high < 0 ? 'reproduit' : 'non confirmé au seuil de lecture ponctuel de 95 %'} dans le lot ciblé de sécheresse 50%/80 : l’effet moyen D vaut ${interval(dc)} cellules en fin de choc. À +160, l’effet est compatible avec zéro (${interval(dc160)} cellules), puis devient positif à +320 (+${interval(dc320)} cellules). Son signe dépend donc de l’horizon observé. Ce résultat porte sur le passage du type central au pool de cinq optima, à capacité et seuil contrôlés. Il ne constitue pas un résultat universel sur la richesse biologique.`, '',
  'Une autre inversion concerne la mesure retenue. Sous une sécheresse 75%/320, A termine avec206,38cellules contre145,75pourB. Pourtant B présente une couverture moyenne pendant le choc plus élevée (13,65%contre10,78%) et une meilleure rétention (11,46%contre9,85%). Aucun score composite n’a été construit pour imposer un gagnant.', '',
  '## Carte des sécheresses', '',
  'Les valeurs suivantes sont les moyennes des24 graines principales. Les extinctions sont comptées en fin de choc, afin de distinguer une population très faible d’une extinction complète. Les facettes de l’atlas relient les seize points calculés ; elles ne représentent pas des simulations supplémentaires.', '',
  '| Réduction des apports / durée | Population A/B fin de choc | Population A/B à+160 | Extinctions A/B fin de choc |', '|---|---:|---:|---:|',
);
for(const r of d.regimes.filter(r=>r.type==='drought')) {const a=result('main',r.id,'d1-c195-t140'),b=result('main',r.id,'d5-c460-t280');lines.push(`| ${f(r.strength*100,0)}% / ${r.duration} | ${f(a.populationEnd.mean)} / ${f(b.populationEnd.mean)} | ${f(a.population160.mean)} / ${f(b.population160.mean)} | ${f(a.extinctionEnd.mean*24,0)}/24 / ${f(b.extinctionEnd.mean*24,0)}/24 |`);}
lines.push('',
  'L’avantage du profil B se concentre dans une zone où A s’éteint et où B conserve assez de cellules pour reprendre. Lorsque la réduction est modérée et prolongée, le délai de reproduction peut devenir pénalisant. Lorsque la coupure complète dure600périodes, les douze profils s’éteignent dans les24 graines principales et restent éteints après le retour des ressources. Ces frontières sont celles du modèle et du maillage exploré.', '',
  '## Composition et mutation', '',
  'Les cinq monocultures séparées et le mélange sans mutation utilisent les mêmes C=4,60 et T=2,80. Le contraste mélange moins monoculture moyenne compare le mélange à un choix uniforme de type ; le contraste contre la meilleure monoculture par graine utilise un choix rétrospectif particulièrement exigeant. Le contraste de mutation compare le même mélange avec ou sans le taux historique de 1,8 %.', '',
  '| Régime, population en fin de fenêtre | Mélange sans mutation − moyenne des monocultures | Mélange − meilleure monoculture par graine | Effet de mutation 1,8 % |', '|---|---:|---:|---:|',
);
for(const rid of ['stable','variable','drought-90-80','heat-stable']) {
  const find=c=>d.validation.compositionContrasts.find(x=>x.regimeId===rid&&x.metric==='populationEnd'&&x.comparison===c);
  lines.push(`| ${d.regimes.find(r=>r.id===rid).label} | ${interval(find('mix-vs-mean-monoculture'))} | ${interval(find('mix-vs-best-monoculture-per-seed'))} | ${interval(find('mutation-effect'))} |`);
}
lines.push('',
  'Ces contrôles montrent combien le résultat dépend du type choisi comme référence et de l’horizon. Sous canicule stable, le mélange sans mutation est inférieur à la meilleure monoculture de521,46cellules en fin de choc, mais supérieur de116,50[109,13;124,00] à+160. À+320, l’écart redevient négatif :−12,75[−16,88;−8,33]. Les populations des monocultures ont déjà divergé pendant les360périodes précédant le choc ; elles ne forment pas des cohortes de même taille juste avant celui-ci. La règle de mutation peut aussi changer la composition au fil du temps ; sa contribution reste distincte de celle du pool de départ.', '',
  '## Sensibilité au nombre de cases', '',
  'Le lot 80×48 utilise douze autres graines. Les résultats restent des sensibilités numériques, car la géométrie et le panel changent ensemble. Le tableau rapporte les deux profils historiques ; il ne remplace pas les contrastes factoriels disponibles dans les données.', '',
  `La canicule stable présente une sensibilité majeure : à+160, l’écart B−A vaut ${interval(comparison('validation','heat-stable','population160'))} sur56×40, mais ${interval(comparison('size-sensitivity','heat-stable','population160'))} sur80×48. Le signe du classement change. L’inversion observée sur la grille principale ne se généralise donc pas à cette autre configuration. Le nombre de cases, le rapport largeur/hauteur et les graines changent simultanément ; cette comparaison ne permet pas de désigner une cause unique.`, '',
  '| Régime | Population A/B fin de choc | Population A/B à+160 |', '|---|---:|---:|',
);
for(const rid of ['drought-90-80','heat-stable']) {const a=result('size-sensitivity',rid,'d1-c195-t140'),b=result('size-sensitivity',rid,'d5-c460-t280');lines.push(`| ${d.regimes.find(r=>r.id===rid).label} | ${f(a.populationEnd.mean)} / ${f(b.populationEnd.mean)} | ${f(a.population160.mean)} / ${f(b.population160.mean)} |`);}
lines.push('',
  '## Vérifications et portée', '',
  `La plus grande erreur absolue de bilan observée aux contrôles vaut ${d.metadata.maxBalanceError.toExponential(6)} unité conventionnelle. Les contrôles ont lieu toutes les40périodes des branches et à leur fin ; ce nombre n’est pas une borne mathématique sur toutes les périodes.`, '',
  'Les cinq tests ajoutés vérifient la compatibilité exacte avec le moteur figé, l’équivalence des deux extrêmes historiques, l’indépendance des réglages et des budgets initiaux, le régime sans reproduction et la pureté des monocultures. Une revue indépendante a reproduit exactement dix-neuf champs d’une trajectoire principale à partir du moteur source, recalculé les1232estimations principales à partir duCSV et retrouvé deux intervalles bootstrap avec une implémentation Python séparée.', '',
  'Les résultats dépendent de règles explicitement choisies. La capacité supplémentaire n’a pas de coût de construction dans ce moteur ; seul le stock détenu augmente l’entretien. Le climat n’est pas calibré sur une série empirique. Les organismes ne diffèrent que par leur optimum climatique. L’expérience mesure donc les conséquences de ces hypothèses, sans valider une théorie générale de la robustesse, une loi thermodynamique ou un écosystème réel.', '',
  'La commande `node scripts/restore-experiment-data.mjs` reconstitue les données archivées dans `public/robustesse/data/factorial-results.json` et `factorial-raw.csv`, en contrôlant leurs empreintes. Les attestations de calcul sont dans `factorial-manifest.json`. La commande `node scripts/factorial-report.mjs` régénère cette note à partir des agrégats finaux.', '',
);
// Restore ordinary spaces between numerical values and French words in prose.
const text = lines.join('\n').replace(/(\d)(graines|cellules|périodes|paires|observations|nouvelles|pour|contre|estimations|à)/g, '$1 $2').replace(/(de|les|des|du|sur|dure|aux|avec|taux|durée|contre|puis)(\d)/g, '$1 $2').replace(/(Sécheresse|sécheresse|inversion|seuil|graine)(\d)/g,'$1 $2').replace(/(\d)%/g,'$1 %').replace(/,(?=\d+ (?:graines|nouvelles))/g,', ').replace(/([àÀ])\+/g,'$1 +').replace(/pourB/g,'pour B').replace(/%contre/g,'% contre').replace(/duCSV/g,'du CSV').replace('«réserves et diversité»','« réserves et diversité »').replace(/%\s*\/\s*(\d+)/g,'% / $1').replace(/(\d)\s*×\s*(\d)/g,'$1 × $2').replace(/à(?=\d)/g,'à ').replace(/(\d)\[/g,'$1 [').replace(/;(?=[\d−-])/g,'; ').replace(/:−/g,': −').replace(/([^\s]);/g,'$1 ;').trimEnd() + '\n';
await writeFile(resolve(root,'docs/experience-factorielle-resultats.md'),text);
