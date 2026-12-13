# Résultats de l’expérience factorielle Maldoju

## Résultat principal

Dans le sous-plan où tous les profils peuvent se reproduire, relever le seuil de 1,40 à 2,80 produit le plus grand contraste moyen de population en fin de sécheresse 90 % / 80. Le mélange de types et l’augmentation du plafond de stockage ont des effets différents, dépendants du régime. La comparaison historique les réunissait. Le plan complet permet maintenant de les distinguer.

La série comprend 9 056 observations profil × régime × graine. Le plan principal utilise 24 graines, douze profils et vingt-deux régimes. Les répétitions ne sont pas indépendantes à l’intérieur d’un bloc de graine ; les statistiques respectent cet appariement. Les intervalles à 95 % décrivent uniquement la variabilité entre graines du simulateur. Le [protocole complet](experience-factorielle-protocole.md) expose les définitions et les limites.

## Les trois facteurs séparés

Le tableau ci-dessous rapporte les différences haut moins bas dans le sous-plan où tous les profils peuvent se reproduire : diversité 1/5, capacité 3,00/4,60, seuil 1,40/2,80. Les deux autres facteurs sont moyennés à l’intérieur de chaque graine. Les valeurs sont des nombres de cellules à la fin de la fenêtre étudiée, suivis de leur intervalle ponctuel à 95 %.

| Régime et lot | Diversité D | Capacité C | Seuil T |
|---|---:|---:|---:|
| Stable, 24 graines | 5,47 [2,71 ; 8,45] | -0,05 [-1,77 ; 1,69] | -35,93 [-39,69 ; -32,05] |
| Stable, 32 nouvelles graines | 7,05 [4,40 ; 9,59] | -0,98 [-2,11 ; 0,20] | -36,90 [-40,01 ; -33,91] |
| Sécheresse 90 % / 80, 24 graines | -0,82 [-2,72 ; 0,95] | 0,32 [-0,88 ; 1,54] | 97,70 [93,14 ; 102,07] |
| Sécheresse 90 % / 80, 32 nouvelles graines | -0,39 [-1,70 ; 1,06] | -0,28 [-1,27 ; 0,78] | 97,14 [94,09 ; 100,28] |
| Canicule stable, 24 graines | 16,22 [6,70 ; 27,49] | -0,20 [-1,46 ; 0,98] | 157,57 [151,50 ; 163,81] |
| Canicule stable, 32 nouvelles graines | 25,20 [18,64 ; 31,87] | 0,62 [-0,70 ; 1,84] | 158,95 [155,45 ; 162,52] |
| Sécheresse 50 % / 80,exploration | -7,67 [-10,71 ; -4,56] | -0,02 [-1,11 ; 1,14] | 179,71 [171,59 ; 188,09] |
| Sécheresse 50 % / 80, 32 graines ciblées | -9,32 [-12,66 ; -6,04] | 0,71 [-0,12 ; 1,56] | 173,01 [165,24 ; 180,54] |

Pendant la sécheresse 90 % / 80, les profils au seuil 1,40 s’éteignent dans les 24 graines principales, quelle que soit leur diversité et leur capacité parmi les niveaux faisables. Un seuil 2,80 conserve une population capable de recoloniser, même en monoculture. Il oblige à conserver davantage de ressources avant de les engager dans une naissance. Cela ne démontre pas qu’un seuil élevé serait toujours souhaitable : en milieu stable, ce même délai diminue la population ; après des chocs moins sévères, il ralentit le repeuplement.

Avant ce choc, la monoculture à capacité 3,00 détient en moyenne 0,688 unité de réserve par cellule avec le seuil 1,40, contre 1,489 avec le seuil 2,80. Le changement du seuil modifie donc le stock effectivement accumulé, même lorsque le plafond de capacité reste identique.

À seuil 1,40, passer la capacité de 3,00 à 4,60 ne change pas les observations de population aux trois horizons, le stock moyen avant choc ou la captation pendant le choc dans les 1056 paires du plan principal. Cette saturation du bénéfice est limitée aux paramètres et mesures étudiés. Une capacité trop basse reste déterminante : avec C=1,95 et T=2,80, la reproduction est impossible, car l’entretien est prélevé avant le test du seuil. Les effets du sous-plan historique ne doivent pas être confondus avec ceux du sous-plan faisable.

Les interactions restent observables. Sous canicule stable, l’interaction diversité × seuil atteint 20,70 [14,38 ; 27,34] cellules dans le lot de 32 nouvelles graines. Ce nombre est une différence de différences : le bénéfice du mélange est plus élevé au seuil 2,80 qu’au seuil 1,40, en moyenne sur les deux capacités. Il ne s’agit pas d’une part de variance expliquée.

La frontière de survie reste sensible à la graine : lors de la sécheresse 90 % / 80, les mélanges au seuil 1,40 s’éteignent dans les 24 graines principales, mais la graine 1018 du lot indépendant conserve une cellule, puis 200 cellules à +160. Le profil historique central à croissance rapide s’éteint dans les 32 graines de ce lot. Les fréquences d’extinction doivent donc rester visibles à côté des moyennes.

Le régime dit stable conserve un microclimat spatial hétérogène. Le léger bénéfice de D dans ce régime est donc compatible avec un accès à des types adaptés à différents emplacements. Il ne faut pas attribuer automatiquement le désavantage du profil historique « réserves et diversité » à un coût de diversité.

## Inversions du classement

A désigne le profil historique à croissance rapide, D1/C1,95/T1,40. B désigne le profil à réserves et diversité, D5/C4,60/T2,80. Les écarts B−A sont appariés par graine. Le classement peut s’inverser lorsque l’horizon change.

| Régime et lot | Population A/B en fin de choc | Écart B−A en fin de choc | Population A/B à +160 | Écart B−A à +160 |
|---|---:|---:|---:|---:|
| Canicule stable, 24 graines | 49,75 / 223,04 | 173,29 [157,83 ; 190,04] | 1 249,71 / 1 148,17 | -101,54 [-128,46 ; -74,83] |
| Canicule stable, 32 nouvelles graines | 49,25 / 234,19 | 184,94 [176,41 ; 193,50] | 1 252,13 / 1 143,59 | -108,53 [-128,28 ; -88,03] |
| Sécheresse 75 % / 160, 24 graines | 130,21 / 154,46 | 24,25 [20,71 ; 27,75] | 1 171,42 / 1 083,21 | -88,21 [-97,50 ; -79,38] |
| Sécheresse 75 % / 160, 32 graines ciblées | 135,88 / 152,19 | 16,31 [11,50 ; 21,31] | 1 177,03 / 1 092,03 | -85,00 [-96,47 ; -73,91] |

L’inversion 75 % / 160 a été sélectionnée après lecture de la carte principale. Sa réplication et celle du contre-exemple de diversité utilisent les graines 3001 à 3032 ; elles sont indépendantes du plan principal, mais partagent leur panel de graines entre elles. Elles ne doivent pas être présentées comme des hypothèses préspécifiées avant l’exploration.

Le contre-exemple propre à la diversité est reproduit dans le lot ciblé de sécheresse 50 % / 80 : l’effet moyen D vaut -9,32 [-12,66 ; -6,04] cellules en fin de choc. À +160, l’effet est compatible avec zéro (0,08 [-3,48 ; 3,41] cellules), puis devient positif à +320 (+11,17 [7,29 ; 15,20] cellules). Son signe dépend donc de l’horizon observé. Ce résultat porte sur le passage du type central au pool de cinq optima, à capacité et seuil contrôlés. Il ne constitue pas un résultat universel sur la richesse biologique.

Une autre inversion concerne la mesure retenue. Sous une sécheresse 75 % / 320, A termine avec 206,38 cellules contre 145,75 pour B. Pourtant B présente une couverture moyenne pendant le choc plus élevée (13,65 % contre 10,78 %) et une meilleure rétention (11,46 % contre 9,85 %). Aucun score composite n’a été construit pour imposer un gagnant.

## Carte des sécheresses

Les valeurs suivantes sont les moyennes des 24 graines principales. Les extinctions sont comptées en fin de choc, afin de distinguer une population très faible d’une extinction complète. Les facettes de l’atlas relient les seize points calculés ; elles ne représentent pas des simulations supplémentaires.

| Réduction des apports / durée | Population A/B fin de choc | Population A/B à +160 | Extinctions A/B fin de choc |
|---|---:|---:|---:|
| 50 % / 40 | 697,67 / 863,96 | 1 143,25 / 1 063,96 | 0/24 / 0/24 |
| 50 % / 80 | 490,71 / 663,88 | 1 145,75 / 1 067,71 | 0/24 / 0/24 |
| 50 % / 160 | 461,08 / 481,75 | 1 121,71 / 1 052,13 | 0/24 / 0/24 |
| 50 % / 320 | 507,50 / 440,46 | 1 130,33 / 1 064,00 | 0/24 / 0/24 |
| 75 % / 40 | 350,75 / 728,25 | 1 172,92 / 1 066,71 | 0/24 / 0/24 |
| 75 % / 80 | 127,29 / 374,04 | 1 221,67 / 1 076,04 | 0/24 / 0/24 |
| 75 % / 160 | 130,21 / 154,46 | 1 171,42 / 1 083,21 | 0/24 / 0/24 |
| 75 % / 320 | 206,38 / 145,75 | 1 162,00 / 1 079,58 | 0/24 / 0/24 |
| 90 % / 40 | 144,67 / 638,54 | 1 240,04 / 1 069,33 | 0/24 / 0/24 |
| 90 % / 80 | 0,00 / 97,42 | 0,00 / 1 049,29 | 24/24 / 0/24 |
| 90 % / 160 | 0,00 / 0,04 | 0,00 / 2,25 | 24/24 / 23/24 |
| 90 % / 320 | 0,00 / 0,00 | 0,00 / 0,00 | 24/24 / 24/24 |
| 100 % / 40 | 20,88 / 571,33 | 877,67 / 1 068,79 | 0/24 / 0/24 |
| 100 % / 80 | 0,00 / 0,29 | 0,00 / 7,21 | 24/24 / 19/24 |
| 100 % / 160 | 0,00 / 0,00 | 0,00 / 0,00 | 24/24 / 24/24 |
| 100 % / 320 | 0,00 / 0,00 | 0,00 / 0,00 | 24/24 / 24/24 |
| 100 % / 600 | 0,00 / 0,00 | 0,00 / 0,00 | 24/24 / 24/24 |

L’avantage du profil B se concentre dans une zone où A s’éteint et où B conserve assez de cellules pour reprendre. Lorsque la réduction est modérée et prolongée, le délai de reproduction peut devenir pénalisant. Lorsque la coupure complète dure 600 périodes, les douze profils s’éteignent dans les 24 graines principales et restent éteints après le retour des ressources. Ces frontières sont celles du modèle et du maillage exploré.

## Composition et mutation

Les cinq monocultures séparées et le mélange sans mutation utilisent les mêmes C=4,60 et T=2,80. Le contraste mélange moins monoculture moyenne compare le mélange à un choix uniforme de type ; le contraste contre la meilleure monoculture par graine utilise un choix rétrospectif particulièrement exigeant. Le contraste de mutation compare le même mélange avec ou sans le taux historique de 1,8 %.

| Régime, population en fin de fenêtre | Mélange sans mutation − moyenne des monocultures | Mélange − meilleure monoculture par graine | Effet de mutation 1,8 % |
|---|---:|---:|---:|
| Milieu stable | 285,37 [282,16 ; 288,59] | 7,96 [4,38 ; 11,63] | 4,50 [0,96 ; 7,79] |
| Variabilité forte | 409,53 [372,19 ; 446,95] | -24,79 [-53,21 ; 2,38] | 3,25 [-1,42 ; 8,29] |
| Sécheresse 90 % · 80 périodes | -52,92 [-56,34 ; -49,57] | -93,42 [-97,63 ; -89,46] | 0,54 [-2,79 ; 3,79] |
| Canicule · climat stable | -97,06 [-110,18 ; -80,95] | -521,46 [-534,00 ; -505,88] | -0,88 [-4,67 ; 3,29] |

Ces contrôles montrent combien le résultat dépend du type choisi comme référence et de l’horizon. Sous canicule stable, le mélange sans mutation est inférieur à la meilleure monoculture de 521,46 cellules en fin de choc, mais supérieur de 116,50 [109,13 ; 124,00] à +160. À +320, l’écart redevient négatif : −12,75 [−16,88 ; −8,33]. Les populations des monocultures ont déjà divergé pendant les 360 périodes précédant le choc ; elles ne forment pas des cohortes de même taille juste avant celui-ci. La règle de mutation peut aussi changer la composition au fil du temps ; sa contribution reste distincte de celle du pool de départ.

## Sensibilité au nombre de cases

Le lot 80 × 48 utilise douze autres graines. Les résultats restent des sensibilités numériques, car la géométrie et le panel changent ensemble. Le tableau rapporte les deux profils historiques ; il ne remplace pas les contrastes factoriels disponibles dans les données.

La canicule stable présente une sensibilité majeure : à +160, l’écart B−A vaut -108,53 [-128,28 ; -88,03] sur 56 × 40, mais 332,75 [282,58 ; 380,08] sur 80 × 48. Le signe du classement change. L’inversion observée sur la grille principale ne se généralise donc pas à cette autre configuration. Le nombre de cases, le rapport largeur/hauteur et les graines changent simultanément ; cette comparaison ne permet pas de désigner une cause unique.

| Régime | Population A/B fin de choc | Population A/B à +160 |
|---|---:|---:|
| Sécheresse 90 % · 80 périodes | 0,00 / 168,58 | 0,00 / 1 799,42 |
| Canicule · climat stable | 84,75 / 436,33 | 1 628,92 / 1 961,67 |

## Vérifications et portée

La plus grande erreur absolue de bilan observée aux contrôles vaut 1.875605e-9 unité conventionnelle. Les contrôles ont lieu toutes les 40 périodes des branches et à leur fin ; ce nombre n’est pas une borne mathématique sur toutes les périodes.

Les cinq tests ajoutés vérifient la compatibilité exacte avec le moteur figé, l’équivalence des deux extrêmes historiques, l’indépendance des réglages et des budgets initiaux, le régime sans reproduction et la pureté des monocultures. Une revue indépendante a reproduit exactement dix-neuf champs d’une trajectoire principale à partir du moteur source, recalculé les 1232 estimations principales à partir du CSV et retrouvé deux intervalles bootstrap avec une implémentation Python séparée.

Les résultats dépendent de règles explicitement choisies. La capacité supplémentaire n’a pas de coût de construction dans ce moteur ; seul le stock détenu augmente l’entretien. Le climat n’est pas calibré sur une série empirique. Les organismes ne diffèrent que par leur optimum climatique. L’expérience mesure donc les conséquences de ces hypothèses, sans valider une théorie générale de la robustesse, une loi thermodynamique ou un écosystème réel.

La commande `node scripts/restore-experiment-data.mjs` reconstitue les données archivées dans `public/robustesse/data/factorial-results.json` et `factorial-raw.csv`, en contrôlant leurs empreintes. Les attestations de calcul sont dans `factorial-manifest.json`. La commande `node scripts/factorial-report.mjs` régénère cette note à partir des agrégats finaux.
