# Audit scientifique du moteur et de l'expérience factorielle

Audit du 13 décembre 2026. Le point de départ est le commit [`a9b0315980f39507a6ffd9891e65f4129b9d572b`](https://github.com/Maldoju/maldoju-landing/commit/a9b0315980f39507a6ffd9891e65f4129b9d572b), enregistré le 12 décembre 2026 à 17 h 30 min 17 s, heure de Paris. Les contrôles décrits ici ont été exécutés indépendamment du programme principal de production des résultats.

## Conclusion de l'audit initial

Le moteur offre une base cohérente pour une expérience informatique. Les budgets initiaux et les forçages sont comparables, les tirages restent appariés lorsque les populations divergent et les ressources sont comptabilisées. Les quatorze tests du moteur historique passent, ainsi que les dix-huit tests de l'autre modèle du dépôt. Ces tests vérifient l'implémentation et des invariants; ils ne démontrent ni la supériorité d'une stratégie, ni la validité empirique des règles.

La comparaison historique réunit trois changements. Au réglage de réserve égal à 1, elle oppose un type climatique, une capacité de 1,95 et un seuil de reproduction de 1,40 à cinq types, une capacité de 4,60 et un seuil de 2,80. Elle ne permet donc pas d'attribuer un écart observé à la diversité seule. La documentation d'origine reconnaît déjà cette limite.

## Sources examinées

| Source dans le dépôt | Objet de la lecture |
|---|---|
| `public/robustesse/data/original-engine.mjs` | Copie exacte du moteur du commit source, conservée pour la réplication. |
| `public/robustesse/engine.mjs` | Paramètres, comptabilité, reproduction, mortalité, chocs et extension des réglages indépendants. |
| `tests/robustesse.engine.test.mjs` | Quatorze tests du moteur historique. |
| `docs/robustesse-modele.md` | Hypothèses explicites, définition des observations et résultats historiques. |
| `public/robustesse/factorial-model.mjs` | Définition commune des profils et des régimes pour le calcul et le navigateur. |
| `scripts/factorial-experiment.mjs` | Blocage par graine, branches avec et sans choc, observations et contrastes. |

La copie historique a pour SHA-256 `30bc2a913bd23c4f4261dafe9f43a6eadd095b450521df51a32a8360abd9d170`. Son identifiant de blob Git, `db2aad3e443bdad7a57dbb0ed4872cd9f45df802`, est identique à celui de `public/robustesse/engine.mjs` dans le commit source.

## Propriétés du moteur qui rendent la comparaison interprétable

La fonction `noise` adresse un tirage par graine, case, période et usage. Elle n'utilise pas un flux séquentiel dont le décalage serait provoqué par un nombre différent de naissances. Le terrain, le microclimat et les apports sont communs aux traitements d'une même graine. Les emplacements occupés, les âges initiaux et la réserve initiale de 0,8 sont également communs. Les changements de capacité ne fournissent aucune ressource initiale supplémentaire.

Les échanges de diffusion sont conservatifs. L'assimilation, l'entretien, le travail de construction, les pertes du milieu et la part non recyclée des décès sont comptabilisés. L'extinction totale est absorbante. Ces propriétés permettent de rechercher un mécanisme sans bonus de survie attribué au nom d'une stratégie.

L'extension introduit des réglages optionnels de capacité, de seuil, de pool de types et de mutation. Sur deux graines, 1 et 42, les deux profils historiques et leurs équivalents factoriels ont été comparés jusqu'à la période 600, avec une canicule déclenchée à 140 puis une sécheresse à 280. Les comparaisons ont porté sur les périodes 1, 101, 201, 301, 401, 501 et 600. Les tableaux de cellules, de réserves, de ressources, d'âges, de barrières, de naissances et de décès, ainsi que toutes les métriques, sont exactement égaux. Cela représente 56 comparaisons d'états entre le moteur figé et l'extension ou son profil factoriel équivalent.

## Une contrainte structurelle déterminante

La capacité limite le stock avant l'entretien. L'entretien retire ensuite `0,04 + 0,0015 × stock`. Le seuil de reproduction est testé après ce retrait. Une condition nécessaire pour qu'il soit accessible est donc

\[
T \leq 0{,}9985\,C - 0{,}04.
\]

À capacité 1,95, le stock maximal au moment de ce test vaut 1,907075. Le seuil 2,80 est inaccessible, indépendamment de l'abondance des ressources. Un contrôle sur 800 périodes, à apport maximal 2,5 et variabilité nulle, produit bien zéro naissance. Il reste 35 cellules à la fin de ce contrôle: la conservation temporaire d'individus ne garantit pas le renouvellement de leur population.

Le plan `2 × 3 × 2` conserve cette combinaison pour rendre la frontière visible. Les capacités sont 1,95, 3,00 et 4,60; les seuils sont 1,40 et 2,80. Le sous-plan utilisant les capacités 3,00 et 4,60 permet d'examiner les interactions lorsque toutes les combinaisons peuvent se reproduire. Le cas inaccessible doit être identifié sur les cartes et dans toute interprétation des moyennes marginales.

## Observations et contrastes

Une même graine constitue un bloc expérimental. Les douze profils partagent le même environnement. Chaque branche soumise à un choc possède un témoin sans choc, issu du même état à la fin des 360 périodes d'installation. Le témoin permet de comparer le choc à une trajectoire qui continue à vieillir et à varier.

Les populations absolues à la fin du choc, puis après 160 et 320 périodes, restent distinctes du minimum relatif. Ce dernier mesure un effectif net, naissances comprises, et non la survie des individus présents avant le choc. Une petite population peut obtenir un taux de conservation élevé; ce dénominateur ne doit pas masquer sa faible occupation du terrain. Les minima pendant le choc et sur l'ensemble de la période d'observation permettent aussi de distinguer un creux immédiat d'une dégradation retardée.

Les effets principaux sont des différences entre niveaux, moyennées sur les autres facteurs au sein de chaque graine. Les interactions d'ordre deux sont des différences de différences moyennées sur le troisième facteur. Celle d'ordre trois est une triple différence. Cette convention est explicite: les interactions ne sont ni les coefficients d'une régression codée en −1/+1, ni toutes les interactions factorielles calculées avec le même diviseur 4.

Un contrôle synthétique de la fonction effectivement utilisée par le programme a été exécuté sur la réponse

\[
Y=100+s+2D+3C+5T+7DC+11DT+13CT+17DCT,
\]

avec les facteurs codés −1/+1 et deux blocs de graine `s`. Il retrouve exactement les effets principaux 4, 6 et 10; les doubles différences 28, 44 et 52; et la triple différence 136. Pour les intervalles des contrastes, le rééchantillonnage porte sur les contrastes calculés par graine, afin de conserver l'appariement.

La structure d'un plan complet et les colonnes d'interaction sont décrites par le [NIST/SEMATECH e-Handbook, section 5.3.3.3.1](https://www.itl.nist.gov/div898/handbook/pri/section3/pri3331.htm). Le choix de la normalisation des doubles et triples différences ci-dessus est propre à la présentation de cette expérience.

## Contre-exemple historique reproduit

Le scénario documentaire a été réexécuté sans utiliser son tableau comme résultat de calcul. Il utilise les graines 1 à 20, une grille de 56 × 40, un apport de 1, une variabilité nulle et les deux profils historiques. À la période 360 commence une canicule de force 0,85, pendant 80 périodes.

| Observation | Croissance rapide | Réserves et diversité | Profil ayant le plus de cellules selon les graines |
|---|---:|---:|---|
| Juste avant le choc | 1 127,10 | 1 108,90 | Croissance rapide dans 18 cas sur 20 |
| Fin du choc | 50,45 | 217,30 | Réserves et diversité dans 20 cas sur 20 |
| Minimum pendant le choc et les 160 périodes suivantes | 49,50 | 215,60 | Réserves et diversité dans 20 cas sur 20 |
| Après 160 périodes de récupération | 1 252,50 | 1 146,55 | Croissance rapide dans 19 cas sur 20 |

Les résultats reproduisent exactement les moyennes documentées. Le maximum de l'erreur absolue de bilan mesurée à la dernière observation est inférieur à `7,06 × 10⁻¹⁰`. Le meilleur amortissement du choc et la plus forte population à une échéance ultérieure désignent ici des profils différents.

Un contrôle exploratoire supplémentaire utilise vingt graines, une grille de 40 × 28, une capacité commune de 4,60 et un seuil commun de 2,80. Sous une sécheresse de 85 % pendant 80 périodes, après 360 périodes à variabilité 0,25, le minimum moyen sur le choc et les 160 périodes suivantes vaut 87,85 cellules avec le type central et 87,35 avec cinq types. Le mélange conserve davantage de cellules au creux dans seulement neuf graines sur vingt. L'écart est faible et ne démontre pas une pénalité générale de diversité. Il interdit en revanche d'attribuer directement le fort écart entre les profils historiques à ce seul facteur.

## Audit indépendant des résultats principaux

Les 6 336 observations du plan principal ont fait l'objet de vérifications supplémentaires après leur production. Pour la graine 1, le profil D5/C4,60/T2,80 et la sécheresse de 90 % pendant 80 périodes, le moteur historique figé a été réexécuté sans appeler le programme factoriel. Dix-neuf champs concordent exactement avec le CSV, notamment les populations avant, à la fin, à +160 et à +320, les deux minima, la couverture moyenne et les observations du témoin sans choc. Les populations sont respectivement 1 068, 104, 1 083 et 1 098. Le minimum durant le choc est 104; celui sur l'ensemble de l'horizon descend à 91. Le retour des apports ne coïncide donc pas nécessairement avec le point bas.

Les 1 232 estimations de contrastes du plan principal ont été recalculées depuis les lignes du CSV par un programme Python indépendant. Elles concordent toutes à moins de `10⁻¹⁰`. Une réimplémentation Python du rééchantillonnage, avec le même générateur et la même graine, retrouve exactement les bornes des intervalles de l'effet du seuil sous sécheresse 90 %/80 et de l'effet de diversité sous canicule en milieu stable.

Dans le sous-plan où tous les profils peuvent se reproduire, les différences moyennes de population en fin de choc sont les suivantes. Les intervalles sont ponctuels, issus des 24 graines principales.

| Régime | Cinq types moins un type | Capacité 4,60 moins 3,00 | Seuil 2,80 moins 1,40 |
|---|---:|---:|---:|
| Sécheresse 90 %, 80 périodes | −0,82 [−2,72 ; 0,95] | +0,32 [−0,88 ; 1,54] | +97,70 [93,14 ; 102,07] |
| Canicule stable, force 0,85, 80 périodes | +16,22 [6,70 ; 27,49] | −0,20 [−1,46 ; 0,98] | +157,57 [151,50 ; 163,81] |

Le supplément de plafond au-delà de 3,00 a peu d'effet sur ces critères et ces régimes, tandis que le seuil de reproduction change fortement le résultat. Cette observation est conditionnelle aux niveaux testés. À seuil 1,40, les capacités 3,00 et 4,60 donnent exactement les mêmes sept observations contrôlées dans les 1 056 paires du plan principal: populations avant, en fin, à +160 et à +320, couverture moyenne, captation relative et réserve moyenne initiale du choc. Cette égalité ne démontre pas l'inutilité générale d'une capacité de stockage.

Une comparaison à facteurs fixés éclaire ce mécanisme. Avec cinq types et une capacité de 4,60, le passage du seuil 1,40 au seuil 2,80 fait passer la réserve moyenne avant sécheresse de 0,685 à 1,467. Sous la sécheresse de 90 % pendant 80 périodes, les 24 mondes au seuil précoce s'éteignent, tandis que ceux au seuil tardif conservent 97,417 cellules en moyenne. La capacité autorisée et le stock effectivement constitué sont deux quantités différentes. L'effet estimé porte sur toute la stratégie depuis l'ensemencement, y compris les 360 périodes d'installation; il ne représente pas une intervention instantanée sur deux populations devenues identiques juste avant le choc.

Une sécheresse plus longue fournit un autre contre-exemple. À réduction de 75 % pendant 320 périodes, les deux profils historiques finissent avec 206,375 cellules pour la croissance rapide et 145,750 pour le profil diversifié à stockage élevé. Ce dernier reste derrière dans les 24 graines, avec un écart moyen de −60,625 cellules et un intervalle [−65,583 ; −55,333]. Pourtant, sa couverture moyenne pendant tout le choc atteint 13,650 %, contre 10,777 % pour le profil rapide; son minimum relatif atteint 11,462 %, contre 9,847 %. L'occupation cumulée, le creux relatif et la population finale ne répondent pas à la même question. Ce régime a été repéré dans la carte exploratoire; il ne fait pas partie des quatre régimes du lot de réplication prévu avant calcul.

## Audit final des réplications et des contrôles

Le jeu final contient 9 056 observations, sans doublon de clé `(phase, régime, profil, graine)`: 6 336 dans le plan principal, 1 536 dans la réplication prévue, 288 dans le lot de sensibilité, 576 dans les contrôles de composition, 64 dans la confirmation ciblée d'une inversion et 256 dans celle d'un contre-exemple de diversité. Les deux confirmations ciblées utilisent les graines 3001 à 3032, distinctes des lots antérieurs mais communes entre elles. Le choix de leurs régimes est postérieur à l'exploration initiale.

La réplication sur les graines 1001 à 1032 confirme le résultat central. En fin de sécheresse de 90 % pendant 80 périodes, l'effet du seuil dans le sous-plan faisable vaut +97,14 cellules [94,09 ; 100,28]. Les effets de diversité et du supplément de capacité sont respectivement −0,39 [−1,70 ; 1,06] et −0,28 [−1,27 ; 0,78]. Leurs intervalles incluent zéro; cela ne constitue pas une preuve d'absence d'effet dans d'autres conditions.

La frontière d'extinction n'est pas absolue. La graine 1018 du lot indépendant conserve une cellule dans les mélanges au seuil 1,40, aux trois capacités, puis 200 à +160 et 876 à +320. Le profil central historique reste éteint dans les 32 graines. La disparition des 24 mélanges précoces du lot principal ne doit donc pas être généralisée à toutes les graines étudiées.

La confirmation ciblée de sécheresse de 75 % pendant 160 périodes reproduit l'inversion des profils historiques. L'écart B−A vaut +16,3125 cellules [11,5000 ; 21,3125] en fin de choc, puis −85,0000 [−96,46875 ; −73,90625] après 160 périodes de récupération. À cette dernière échéance, B reste derrière dans les 32 graines. Pendant le choc, sa couverture moyenne demeure supérieure de 7,8026 points [7,5714 ; 8,0182]. Les moyennes et les intervalles ont été recalculés indépendamment depuis le checkpoint de ce lot, sans nouvelle simulation.

Les 28 contrastes du lot ciblé de diversité, avec leurs intervalles, ont également été recalculés séparément. Sous sécheresse de 50 % pendant 80 périodes, le passage du type central au mélange de cinq types diminue la population de fin de choc de 9,32 cellules en moyenne [−12,66 ; −6,04], à capacité et seuil contrôlés. L'effet vaut ensuite +0,08 [−3,48 ; 3,41] à +160, puis +11,17 [7,29 ; 15,20] à +320. Le contre-exemple dépend lui-même de l'horizon. Il ne justifie pas une conclusion générale selon laquelle le mélange serait nuisible.

### Une inversion ne se retrouve pas sur l'autre grille

La canicule en milieu temporellement stable fournit une limite substantielle. Sur 56 × 40, les 32 nouvelles graines donnent un écart historique B−A à +160 de −108,53 cellules [−128,28 ; −88,03], avec B derrière dans 30 graines. Sur 80 × 48, l'écart vaut au contraire +332,75 [282,58 ; 380,08], avec B devant dans les douze graines du lot. L'inversion observée sur la grille principale ne se généralise donc pas à cette autre configuration. Le nombre de cases, le rapport largeur/hauteur et les graines changent simultanément; ces données ne permettent pas d'identifier une cause unique du changement.

### Composition et mutation

Les 96 contrastes de composition et de mutation, ainsi que leurs 192 bornes d'intervalle, ont été recalculés par une implémentation Python indépendante. Tous concordent avec les agrégats publiés. Les comparaisons portent sur une capacité de 4,60 et un seuil de 2,80; elles ne couvrent pas les autres couples de paramètres.

En canicule stable, le mélange sans mutation compte 521,46 cellules de moins que la meilleure monoculture de chaque graine en fin de choc [−534,00 ; −505,88]. Après 160 périodes, il la dépasse de 116,50 [109,125 ; 124,00], puis reste 12,75 cellules en dessous à +320 [−16,875 ; −8,333]. Le meilleur type est choisi rétrospectivement pour chaque graine et chaque horizon. Cette référence ne constitue pas une stratégie disponible à l'avance et ne démontre pas à elle seule une décomposition des mécanismes de complémentarité et de sélection.

Le contraste avec et sans mutation est faible ou incertain dans plusieurs conditions: en fin de sécheresse 90 %/80, il vaut +0,54 [−2,79 ; 3,79], et en fin de canicule stable −0,88 [−4,67 ; 3,29]. En milieu stable sans choc, il atteint +4,50 [0,96 ; 7,79] à la fin de la fenêtre étudiée. L'ensemble ne permet de qualifier la mutation ni d'indispensable ni d'inutile. Ces intervalles restent ponctuels et les contrôles utilisent les mêmes 24 graines que le plan exploratoire.

La note `docs/experience-factorielle-resultats.md` a été relue pour la portée de ses conclusions. Elle distingue le sous-plan faisable du plan historique, la sélection après exploration des deux confirmations ciblées, le changement de classement selon l'horizon et la sensibilité à une autre grille. Aucun écart numérique n'a été trouvé dans les résultats contrôlés.

## Limites à conserver dans la restitution

- La diversité désigne l'accès à plusieurs optima climatiques. Le contraste entre un type central et cinq types change la composition ainsi que le nombre de types. Les monocultures séparées et le mélange sans mutation sont des contrôles utiles, sans transformer ce contraste en loi générale de biodiversité.
- Lors de 1,8 % des naissances, un type est tiré dans le pool autorisé, avec la possibilité de retrouver le type du parent. Cette règle entretient la diversité potentielle, mais ne réensemence pas une grille éteinte. Les résultats doivent préciser si elle est active.
- La capacité ne coûte rien à construire. Le coût supplémentaire concerne le stock effectivement détenu. Toute interprétation économique ou biologique d'un investissement dans le stockage demanderait d'autres hypothèses.
- Le réglage de variabilité modifie le climat et la saisonnalité des apports. L'intitulé « variabilité du milieu » correspond à ce qui est manipulé. À variabilité nulle, le milieu est stable dans le temps, mais le microclimat reste spatialement hétérogène. Ce régime ne constitue pas un contrôle de milieu uniforme.
- Les graines échantillonnent les terrains et les tirages du simulateur. Les intervalles ne couvrent pas l'incertitude sur ses règles ou sur une application réelle. La recherche d'extrema dans la carte est exploratoire et comporte plusieurs comparaisons.
- La réplication sur de nouvelles graines et une autre taille de grille vérifie la sensibilité de certains constats. Elle ne valide pas tous les régimes, ni un écosystème réel.
- Les ressources sont exprimées en unités conventionnelles. Le bilan ne mesure ni l'entropie ni une production maximale d'entropie. Le modèle ne démontre pas les thèses de Roddier ou de Hamant dans leur généralité.
