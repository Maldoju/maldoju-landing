# Automate de ressources, diversité et réserves

## Objet du modèle

Ce moteur JavaScript constitue un automate spatial pédagogique. Il examine les conséquences de règles explicites de captation, d’entretien et de reproduction dans un milieu alimenté en ressources. Il n’est pas calibré sur un écosystème réel. Il ne calcule pas l’entropie thermodynamique et ne vérifie pas une loi de production maximale d’entropie.

Les unités représentent des ressources conventionnelles. Une période ne représente ni un jour ni une seconde. Les cellules représentent des unités capables de capter des ressources, d’accumuler des réserves et de produire un descendant. Le nombre de cellules et la captation constituent des observations distinctes ; aucun score ne fusionne artificiellement diversité et robustesse.

Les deux stratégies partent des mêmes emplacements, des mêmes réserves, des mêmes ressources et des mêmes microclimats. Les forçages externes dépendent exclusivement de la graine et de la période. Les tirages de naissance et de mortalité utilisent la position, la période et la graine, sans générateur séquentiel dont le calendrier pourrait diverger entre les stratégies.

## Les deux différences entre les stratégies

Les coûts physiologiques de base sont identiques. La captation maximale vaut 0,20 ; le coût d’entretien de base vaut 0,040 par période ; le travail de construction d’un descendant dissipe 0,38 ; la probabilité d’essayer une naissance lorsque les conditions sont réunies vaut 0,78. La mortalité liée à l’âge suit la même règle.

| Paramètre, avec réserve réglée à 1 | Croissance rapide | Réserves et diversité |
|---|---:|---:|
| Types au départ | Un type, optimum climatique 0 | Cinq types, optima −0,8 ; −0,4 ; 0 ; 0,4 ; 0,8 |
| Réserve initiale par cellule | 0,8 | 0,8 |
| Capacité maximale de réserve | 1,95 | 4,6 |
| Réserve requise avant une tentative de naissance | 1,4 | 2,8 |
| Réserve du descendant | 0,32 | 0,32 |

La réserve supplémentaire est acquise par captation. Elle diffère la reproduction, immobilise des ressources et entraîne un coût d’entretien supplémentaire identique pour tous les types, égal à 0,0015 multiplié par le stock détenu. Il n’existe aucun bonus de survie attribué à la stratégie diversifiée.

Le curseur de réserve, borné de 0 à 2, modifie le seuil de reproduction et la capacité de stockage. Pour « Croissance rapide », les formules sont respectivement 1,2 + 0,2r et 1,5 + 0,45r. Pour « Réserves et diversité », elles valent 1,4 + 1,4r et 2 + 2,6r. Diminuer une capacité sous le stock déjà détenu dissipe l’excédent. L’augmenter ne remplit rien gratuitement.

Le nombre de types est borné de 1 à 5. Les ensembles proposés sont [0], [−0,4 ; 0,4], [−0,8 ; 0 ; 0,8], [−0,8 ; −0,4 ; 0,4 ; 0,8] et l’ensemble des cinq optima. Le choix de deux ou quatre types exclut donc le type central ; le curseur ne constitue pas un essai causal pur de diversité à traits constants. Lors d’une naissance, le descendant conserve normalement le type du parent ; dans 1,8 % des cas, son type est tiré dans l’ensemble autorisé. Cette hypothèse soutient une diversité qui pourrait sinon disparaître. Elle ne recrée pas de cellules après une extinction totale.

Changer le réglage de diversité pendant l’évolution agit sur les descendants à venir ; les cellules déjà présentes ne changent pas immédiatement de type. Pour comparer des profils dès leur origine, recommencer avec la même graine.

## Milieu et règles locales

La grille est torique : les bords opposés se rejoignent. Le terrain et le microclimat sont des champs spatiaux lisses, identiques dans les deux mondes. Le terrain modifie l’apport local autour d’une moyenne de 1. Le microclimat ajoute une variation locale comprise entre −0,42 et 0,42.

L’apport à la case i est égal à 0,028 × flux × terrain(i), modulé par une fluctuation saisonnière commune d’amplitude au plus 22 % et par les éventuelles sécheresses. Le réglage de variabilité contrôle également un climat composé de deux sinusoïdes, avec des périodes différentes. Le climat n’est pas un tirage météo empirique.

Les ressources diffusent entre voisins de von Neumann. Le coefficient de diffusion est 0,02 + 0,16 × connexions. Les flux échangés entre cases sont comptés avec des signes opposés. Les ressources d’une case sont bornées à 2,6 ; l’excédent est dissipé. À chaque période, 1,2 % des ressources disponibles se dissipent spontanément.

La captation demandée par une cellule vaut 0,20 × adéquation au climat × R / (0,18 + R). Elle reste limitée par les ressources présentes et par la capacité disponible de sa réserve. L’adéquation suit la même courbe gaussienne pour chaque type, centrée sur son optimum, avec une largeur de 0,48 et un plancher de 0,025. La cellule conserve 80 % des ressources captées ; les 20 % restants sont dissipés.

L’entretien intervient après la captation. Une cellule qui ne peut plus le financer disparaît. La probabilité commune de mortalité liée à l’âge vaut 0,00055, augmentée de 0,000007 par période au-delà de l’âge 260. Les ressources internes et le coût incorporé de la cellule morte sont recyclés à 55 %, sous réserve de place disponible ; le reste est dissipé.

Une naissance nécessite un emplacement libre parmi trois voisins examinés, en privilégiant une case riche en ressources. Les descendants apparaissent principalement à distance d’une case, et parfois à deux cases selon le paramètre de connexions. Le parent fournit 0,32 de réserve, 0,20 de coût incorporé et 0,38 de travail dissipé, soit un prélèvement total de 0,90. Le descendant ne peut pas se reproduire immédiatement pendant la même période.

## Comptabilité et chocs

Le stock comptabilisé est la somme des ressources du milieu, des réserves internes et de 0,20 par cellule présente. À toute étape, il est égal au stock initial, augmenté des apports cumulés et diminué des dissipations cumulées. Les tests incluent naissances, décès, diffusion, barrières, réduction des capacités et perturbations.

La sécheresse réduit les nouveaux apports pendant un nombre de périodes donné. Elle ne vide pas instantanément le sol. La canicule décale le climat commun, sans tuer directement un type désigné. L’effacement local détruit les cellules d’un disque et recycle une partie de leurs ressources. Une barrière retire les cellules et les ressources du disque, puis bloque diffusion et reproduction sur ces cases. Les apports théoriques de ces cases sont dissipés afin que le budget externe reste comparable.

Le bouton « Resemer » crée explicitement un nouveau monde. Une extinction totale reste irréversible au sein de la trajectoire, même si les ressources reviennent. Aucun germe invisible ne vient sauver une stratégie.

## Métriques et API

`createWorld(options)` crée un monde. `stepWorld(world, overrides)` le modifie d’une période et retourne ce même objet. `runWorld(world, steps, overrides)` répète cette opération. `perturbWorld(world, options)` ajoute un choc global ou applique un choc local. `reseedWorld(world, options)` réinitialise l’objet, avec la graine suivante par défaut. `metrics(world)` calcule les observations.

Les tableaux publics sont `cells` (0 : vide ; 1 à 5 : type), `energy`, `resources`, `blocked`, `ages`, `terrain`, `climate`, `lastBirths` et `lastDeaths`. Les stocks utilisent Float64 pour rendre la vérification du bilan précise. Les coordonnées transmises à un choc local sont des coordonnées de cellules, pas des pixels d’écran.

`population` est le nombre de cellules présentes. `coverage` est cette population divisée par le nombre de cases, barrières incluses. `activity` est la quantité de ressources captées durant la dernière période ; elle ne mesure ni un PIB ni une performance fonctionnelle universelle. `flow` et `dissipation` portent sur cette même période.

`meanReserve` représente le stock interne moyen par cellule. `reserveSteps` est le rapport entre le stock total des cellules et leur coût d’entretien courant. Il se lit « pas d’entretien couverts par les réserves actuelles ». Il ne prédit pas une durée de survie : la captation, la reproduction, la mortalité et les ressources du sol continuent d’évoluer.

`survival` est le minimum de population observé depuis le début de l’épisode de choc, divisé par la population au début de cet épisode et borné à 100 %. Il inclut les naissances et ne compte pas les individus initialement présents qui auraient survécu. Les chocs espacés de 200 périodes ou moins appartiennent au même épisode. `shockBaseline` expose la référence. `recoveryRatio` compare la population courante à cette référence, sans borne supérieure.

## Vérification de scénarios sur vingt graines

Version finale, grille 80 × 48, graines 1 à 20, flux 1, réserve 1, connexions 0,7 et cinq types dans la stratégie diversifiée. Les tableaux rapportent des moyennes de populations simulées, sans valeur statistique externe. Les scénarios ont été observés à la période 360 ; lorsqu’un choc existe, il intervient ensuite. La récupération est observée 160 périodes après la fin du choc. Pour les scénarios sans choc, la deuxième observation est à la période 520.

| Scénario | Population à la fin du choc ou à 360 : rapide / diversifiée | Population après 160 périodes supplémentaires : rapide / diversifiée | Nombre de graines où la diversifiée compte davantage de cellules à la première observation |
|---|---:|---:|---:|
| Milieu stable, variabilité 0 | 1 930,9 / 1 900,6 | 1 907,6 / 1 842,1 | 1 / 20 |
| Variabilité 0,25, sans choc | 1 931,8 / 1 891,25 | 1 889,55 / 1 823,05 | 5 / 20 |
| Variabilité 0,85, sans choc | 1 442,15 / 1 678,7 | 1 307,6 / 1 605,95 | 17 / 20 |
| Variabilité 0,25 ; apports réduits de 85 % pendant 80 périodes | 11,3 / 314,25 | 1 177,3 / 1 869,3 | 20 / 20 |
| Variabilité 0,25 ; canicule de force 0,9 pendant 65 périodes | 76,85 / 527,95 | 878,9 / 1 964,1 | 20 / 20 |
| Variabilité 0,25 ; arrêt des apports pendant 600 périodes | 0 / 0 | 0 / 0 | 0 / 20 |

Les différences dépendent des conditions et de l’horizon. Dans un contrôle sur vingt graines avec grille 56 × 40, milieu initialement stable et canicule de force 0,85 durant 80 périodes, les moyennes sont de 50,45 contre 217,3 à la fin du choc, puis de 1 252,5 contre 1 146,55 après 160 périodes supplémentaires. La stratégie rapide repasse devant dans 19 graines sur 20. Ce résultat est conservé comme contre-exemple à une supériorité universelle.

Le modèle montre aussi le coût du délai initial. Les cellules diversifiées consacrent davantage de ressources à atteindre leur réserve de reproduction, tandis que certaines ne conviennent pas au climat initial. Une partie peut disparaître avant la formation de colonies adaptées. Aucun résultat n’est corrigé après simulation pour attribuer un avantage à la stratégie nommée « robuste ».

Quatorze tests Node vérifient les budgets identiques au départ, le déterminisme, le forçage commun, la fermeture du bilan, les bornes, l’absence de réserve offerte, l’extinction sous coupure longue, son caractère absorbant, la remise à zéro, les barrières, les chocs nuls, leur durée exacte et la définition du minimum de population. Ils passent en moins d’une seconde dans l’environnement de développement. Sur une grille 80 × 48, 500 périodes prennent environ 100 à 125 ms par monde dans Node, hors rendu graphique. Ce temps ne préjuge pas des performances sur tous les téléphones.

Le bilan présente une erreur absolue maximale inférieure à 10⁻⁹ unité dans les six séries de scénarios. Cette précision atteste la cohérence comptable de l’implémentation, pas la validité empirique des hypothèses.
