# Expérience factorielle de robustesse

## Objet et provenance

L'expérience utilise le moteur du commit [`a9b0315980f39507a6ffd9891e65f4129b9d572b`](https://github.com/Maldoju/maldoju-landing/commit/a9b0315980f39507a6ffd9891e65f4129b9d572b), publié le 12 décembre 2026. La copie `public/robustesse/data/original-engine.mjs` conserve exactement ce moteur. L'extension permet d'intervenir séparément sur la capacité, le seuil de reproduction, l'assortiment de types et la probabilité de mutation. Les autres équations et tirages restent identiques. Les tests comparent les tableaux d'état et les métriques du moteur étendu avec la copie figée, à paramètres historiques et avec plusieurs graines et interventions.

Le comparatif historique fait varier trois mécanismes simultanément. Un écart entre les deux stratégies ne permet donc pas d'attribuer le résultat à la diversité. Les quatorze tests d'origine établissent une cohérence du programme et de sa comptabilité. Ils ne constituent pas une identification causale des mécanismes ni une validation empirique des hypothèses.

## Plan complet

| Facteur | Niveaux | Intervention |
|---|---|---|
| Assortiment de types D | 1 et 5 | Type central seul, optimum 0 ; ou pool des cinq optima −0,8, −0,4, 0, 0,4, 0,8 |
| Capacité interne C | 1,95 ; 3,00 ; 4,60 | Plafond du stock d'une cellule, sans ressource initiale offerte |
| Seuil de reproduction T | 1,40 ; 2,80 | Stock requis avant une tentative de naissance |

Les douze combinaisons sont exécutées pour chaque graine et chaque régime. Chaque cellule démarre avec un stock de 0,8. Les positions occupées, les âges initiaux, le terrain, les ressources et le microclimat sont identiques au sein du bloc. Les coûts d'entretien, de captation et de naissance sont inchangés. Le flux vaut 1 et le paramètre de connexions vaut 0,7. Le paramètre de réserve historique est fixé à 1, mais ses effets sur C et T sont remplacés par leurs valeurs indépendantes.

La diversité est une intervention sur l'accès à plusieurs réponses climatiques. Le contraste D=1/D=5 comprend une différence de composition. Il ne prouve pas qu'une richesse accrue à traits constants serait bénéfique. Le pool contient les types autorisés au départ et lors des mutations ; il n'impose pas qu'ils survivent tous. La diversité effectivement présente au début du choc est enregistrée.

Une combinaison est structurellement incapable de se reproduire. L'entretien précède la naissance et prélève `0,040 + 0,0015 × stock`. Même avec un stock saturé, le maximum disponible pour la reproduction est donc `0,9985 × C − 0,040`. Pour C=1,95, ce maximum vaut 1,907075 et reste inférieur à T=2,80. Le plan conserve cette combinaison afin d'exposer la frontière. Les effets sont calculés séparément dans le sous-plan historique C=1,95/4,60 et le sous-plan entièrement faisable C=3,00/4,60. Les effets du premier sous-plan ne doivent pas être lus comme une réponse régulière d'organismes tous reproducteurs.

## Régimes et calendrier

Le monde évolue pendant 360 périodes avant l'intervention. Cet état est cloné pour les différentes branches du même régime de variabilité. Une trajectoire sans choc est calculée avec les mêmes paramètres et la même graine, jusqu'au même horizon. Le clone n'est pas une nouvelle réplication indépendante.

| Groupe | Réglage | Nombre de régimes |
|---|---|---:|
| Sans choc | Variabilité 0 ; 0,25 ; 0,85, fenêtre d'observation de 80 périodes | 3 |
| Carte de sécheresse | Réduction des apports de 50 %, 75 %, 90 %, 100 % ; durée de 40, 80, 160, 320 périodes | 16 |
| Coupure prolongée | Réduction de 100 % pendant 600 périodes, variabilité 0,25 | 1 |
| Canicule en milieu variable | Force 0,90 pendant 65 périodes, variabilité 0,25 | 1 |
| Canicule en milieu stable | Force 0,85 pendant 80 périodes, variabilité 0 | 1 |

Après la fenêtre du choc, les populations sont relevées à +160 et +320 périodes. Pour les régimes sans choc, ces mêmes horizons suivent la fenêtre témoin de 80 périodes. La sécheresse réduit les nouveaux apports sans retirer les ressources déjà présentes. La force d'une canicule multiplie un décalage climatique de 1,35. Le paramètre de variabilité affecte à la fois le climat et la saisonnalité des apports. Il ne représente donc pas une intervention sur le seul climat.

## Graines et étapes de réplication

| Étape | Grille | Graines | Profils × régimes | Observations |
|---|---|---|---:|---:|
| Carte principale exploratoire | 56 × 40 | 1 à 24 | 12 × 22 | 6 336 |
| Réplication sur graines indépendantes | 56 × 40 | 1001 à 1032 | 12 × 4 | 1 536 |
| Sensibilité à une autre taille de grille | 80 × 48 | 2001 à 2012 | 12 × 2 | 288 |
| Contrôles de composition et mutation | 56 × 40 | 1 à 24 | 6 × 4 | 576 |
| Réplication de l’inversion sélectionnée après exploration | 56 × 40 | 3001 à 3032 | 2 × 1 | 64 |
| Réplication du contre-exemple de diversité sélectionné après exploration | 56 × 40 | 3001 à 3032 | 8 × 1 | 256 |
| Total | | | | 9 056 |

Les quatre régimes de réplication sont le milieu stable, la forte variabilité, la sécheresse de 90 % pendant 80 périodes et la canicule en milieu stable. Leurs paramètres ont été fixés dans le script avant lecture des résultats principaux. L'étude de taille conserve les deux derniers régimes. Les graines de cette étude étant distinctes, elle ne permet pas à elle seule d'attribuer un changement au seul nombre de cases.

La carte principale a révélé une inversion du classement après une sécheresse de 75 % pendant 160 périodes, ainsi qu’un effet négatif de la diversité lors d’une sécheresse de 50 % pendant 80 périodes. Ces cas ont ensuite été retenus pour deux lots ciblés, de 64 et 256 observations, avec les graines 3001 à 3032. La sélection des régimes est postérieure à la lecture des résultats principaux. Ces graines sont indépendantes de la carte principale et du lot de réplication prévu, mais communes aux deux lots ciblés ; ces deux lots ne sont donc pas des échantillons indépendants l’un de l’autre. Aucune autre recherche de contre-exemples n’a été ajoutée après ces vérifications.

Les contrôles utilisent C=4,60 et T=2,80. Les cinq monocultures sont exécutées séparément, ainsi qu'un mélange de cinq types sans mutation. Ils portent sur les quatre régimes de réplication et les graines 1 à 24. Le mélange sans mutation est comparé à chaque monoculture, à leur moyenne et à la meilleure monoculture de chaque graine. Ce dernier contraste est un contrôle exigeant avec choix rétrospectif du meilleur type. Il ne représente pas une stratégie réalisable sans connaître le résultat. La différence entre mélange avec mutation historique de 1,8 % et mélange sans mutation est calculée par graine.

## Observations

| Mesure | Définition et portée |
|---|---|
| Population avant choc | Nombre de cellules à la période 360 |
| Population en fin de choc | Nombre de cellules après exactement la durée annoncée |
| Populations à +160 et +320 | Nombre de cellules après retour au régime d'apport habituel |
| Minimum pendant le choc | Minimum de la population, période initiale comprise, durant la fenêtre du choc |
| Rétention | Minimum pendant le choc divisé par la population initiale du choc ; inclut les naissances |
| Minimum sur tout l'horizon | Minimum du début du choc à +320 après sa fin |
| Couverture moyenne pendant le choc | Somme des populations après chaque pas divisée par la durée et le nombre de cases |
| Captation relative | Captation cumulée pendant le choc divisée par celle du témoin non choqué apparié |
| Population relative au témoin | Population du monde choqué divisée par celle du témoin non choqué à la même période |
| Extinction | Population nulle à l'horizon indiqué ; l'extinction totale est absorbante |

Les rapports avec un dénominateur nul sont absents, jamais remplacés par zéro. La taille d'échantillon de chaque agrégat est donnée dans son champ `n`. La rétention ne suit pas le destin des individus initiaux. Un monde peu peuplé avant le choc peut conserver une fraction élevée d'une petite population ; la lecture de la population absolue reste nécessaire. La captation mesure des ressources du modèle, sans unité physique empirique et sans équivalence économique.

## Contrastes et incertitude

La graine constitue l'unité d'appariement. Pour chaque facteur, les différences haut moins bas sont moyennées sur les autres facteurs à l'intérieur de chaque graine, puis résumées entre graines. Les interactions à deux facteurs sont des différences de différences, moyennées sur le troisième facteur ; l'interaction à trois facteurs est une triple différence. Cette convention diffère des coefficients d'une régression à facteurs codés −1/+1 et des effets factoriels conventionnels pour les interactions. Aucune part de variance expliquée n'est déduite des amplitudes affichées.

Par exemple, dans le sous-plan faisable, l'effet C est la moyenne des quatre différences `Y(D,4,60,T) − Y(D,3,00,T)`. L'interaction D×C est la moyenne sur T de `[Y(5,4,60,T) − Y(1,4,60,T)] − [Y(5,3,00,T) − Y(1,3,00,T)]`. Les différences historiques « réserves et diversité » moins « croissance rapide » comparent D5/C4,60/T2,80 à D1/C1,95/T1,40 et restent des contrastes groupés.

Les intervalles à 95 % utilisent 2 000 rééchantillonnages avec remise des blocs de graines. Les tirages du bootstrap utilisent la graine fixe 20261213. Les fréquences d'extinction portent un intervalle de Wilson, qui ne se réduit pas à [0,0] lorsqu'aucune extinction n'a été observée. Ces intervalles décrivent la variabilité entre graines du simulateur. Ils ne quantifient ni les erreurs de modélisation, ni l'incertitude d'un écosystème réel.

La carte et les comparaisons entre ses régimes sont exploratoires. Les intervalles sont ponctuels, sans correction de multiplicité. Un intervalle excluant zéro dans une recherche étendue ne suffit pas à établir une loi générale. Les lots supplémentaires testent la stabilité numérique de contrastes spécifiés. Ils ne valident pas empiriquement le modèle.

La structure d'un plan complet à deux niveaux et la distinction entre effets et interactions sont exposées dans le [manuel du NIST sur les plans factoriels](https://www.itl.nist.gov/div898/handbook/pri/section3/pri3331.htm). Le présent plan ajoute un troisième niveau de capacité afin de séparer la frontière stérile d'un sous-plan où tous les seuils sont accessibles.

## Reproduction

Node.js 20 ou plus récent suffit à exécuter le programme. Les résultats publiés ont été calculés sous Node.js 24.24.0 sur x86_64 ; cette version est la référence pour reproduire les trajectoires et les agrégats numériques. Aucun téléchargement de paquet n'est nécessaire pour le calcul scientifique.

Les quatre fichiers de données les plus volumineux sont versionnés sous forme de fragments gzip dans `data-archive/`. La commande de restauration les reconstitue à l'octet près, contrôle leur taille et leur SHA-256, et refuse d'écraser un fichier existant différent. Ce conditionnement ne change ni le moteur, ni les observations.

```bash
node scripts/restore-experiment-data.mjs
node --test tests/*.test.mjs
node scripts/factorial-experiment.mjs --workers 4
```

Le nombre de workers ne change ni les trajectoires ni les agrégats. Les résultats sont triés avant écriture. Le chronométrage n'entre pas dans les données scientifiques. Les fichiers `factorial-results.json`, `factorial-raw.csv` et `factorial-manifest.json` contiennent les agrégats, les observations par graine et les empreintes SHA-256 du moteur, du protocole exécutable et des sorties.

Les fichiers `factorial-checkpoint-*.json` permettent de reconstruire les agrégats sans refaire les trajectoires :

```bash
node scripts/restore-experiment-data.mjs
node scripts/factorial-experiment.mjs --aggregate-only
```

Un lot peut être recalculé par `--phase main`, `--phase validation`, `--phase size-sensitivity`, `--phase controls`, `--phase counterexample-validation` ou `--phase diversity-validation`. Le recalcul isolé d'un lot secondaire ne remplace pas l'atlas principal. Après ces lots, `--aggregate-only` reconstruit les fichiers de synthèse. Les checkpoints portent les empreintes du moteur, du modèle et du runner ; l'agrégation refuse leur mélange si une empreinte diffère des sources courantes. Une modification des sources au cours d'un lot est également refusée. Pour une réplication complète depuis un dépôt propre, la commande sans `--phase` reste la référence.

La première série publiée a commencé avant l'ajout de ce contrôle automatique. Ses checkpoints comportent donc une attestation explicite de compatibilité physique. Pendant le calcul, les métadonnées descriptives du moteur et le code d'agrégation ont évolué ; les équations, le déroulement des trajectoires, les niveaux et les graines sont restés identiques. Les empreintes des deux variantes de métadonnées sont conservées dans cette attestation. Les checkpoints et leurs attestations sont eux-mêmes couverts par le manifeste. Une nouvelle exécution complète utilise directement le scellement automatique.

## Limites du modèle

Le temps, les ressources et les organismes ont des unités conventionnelles. Les organismes sont représentés par une cellule au plus par case. Le climat repose sur des sinusoïdes et un champ spatial, pas sur une série empirique. Les types ne diffèrent que par leur optimum climatique. Leur diversité peut être réintroduite par mutation lorsqu'elle est autorisée. La capacité supplémentaire a un coût lié au stock détenu, mais aucun coût de construction de cette capacité ; cette hypothèse peut favoriser le stockage. La dispersion et la diffusion restent locales. Aucun apprentissage ni mémoire adaptative n'a été ajouté.

L'ordre des opérations, la règle de résolution des conflits de naissance et le maillage peuvent influencer les résultats. Les simulations n'explorent pas tous ces choix. La fermeture du bilan de ressources est contrôlée toutes les quarante périodes et à la fin de chaque branche. La valeur publiée est le maximum observé à ces contrôles, non une borne démontrée pour toutes les périodes. Elle vérifie la comptabilité de l'implémentation, pas la pertinence empirique des règles.
