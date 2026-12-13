# Maldoju · Atlas de la robustesse

L’[atlas interactif](https://maldoju.com/robustesse/atlas) prolonge le laboratoire vivant de [maldoju.com](https://maldoju.com). Il fait varier séparément l’assortiment de types climatiques, la capacité de stockage et le seuil de reproduction. Les graphiques utilisent les observations du moteur, avec des comparaisons appariées par graine.

Le moteur de référence est celui du commit [`a9b0315`](https://github.com/Maldoju/maldoju-landing/commit/a9b0315980f39507a6ffd9891e65f4129b9d572b), daté du 12 décembre 2026. Sa copie exacte reste disponible dans `public/robustesse/data/original-engine.mjs`. L’extension conserve les trajectoires historiques lorsque les nouveaux paramètres ne sont pas utilisés.

## Lire l’expérience

- [Protocole, facteurs, calendrier et limites](docs/experience-factorielle-protocole.md)
- [Audit scientifique du moteur et des tests](docs/audit-scientifique-2026-12-13.md)
- [Résultats et contre-exemples](docs/experience-factorielle-resultats.md)
- [Agrégats JSON](https://maldoju.com/robustesse/data/factorial-results.json)
- [Observations par graine, CSV](https://maldoju.com/robustesse/data/factorial-raw.csv)
- [Empreintes du moteur, du script et des sorties](public/robustesse/data/factorial-manifest.json)

Les unités du modèle sont conventionnelles. Les observations ne valident pas empiriquement une loi du vivant. La carte porte sur un ensemble fini de perturbations ; ses facettes interpolent visuellement les points calculés. Les intervalles décrivent la variabilité entre graines du simulateur.

## Restaurer les données publiées

Quatre fichiers volumineux sont conservés dans le dépôt sous forme de fragments gzip ordonnés dans [`data-archive/manifest.json`](data-archive/manifest.json) : les checkpoints principal et de validation, les agrégats JSON et les observations CSV. Les autres fichiers de données restent directement disponibles. La restauration utilise uniquement les modules intégrés à Node.js.

```bash
node scripts/restore-experiment-data.mjs
```

Le script concatène les fragments dans l’ordre du manifeste, les décompresse et contrôle la taille ainsi que l’empreinte SHA-256 des octets restaurés. Il reconstruit exactement les fichiers publiés dans `public/robustesse/data/`. Ces quatre copies brutes sont ignorées par Git. Une copie déjà identique reste intacte ; une copie différente provoque un arrêt sans être écrasée. La restauration est donc exécutée avant les commandes ci-dessous, ainsi que dans le workflow de déploiement.

## Refaire les calculs

L’exécution de référence utilise Node.js 24.24.0, sur x86_64. Le calcul scientifique ne nécessite aucun paquet externe.

```bash
node scripts/restore-experiment-data.mjs
node --test tests/*.test.mjs
node scripts/factorial-experiment.mjs --workers 4
```

Le calcul complet comprend le plan principal, sa réplication sur de nouvelles graines, le contrôle d’une autre taille de grille et les essais de composition et de mutation. Il produit 9 056 observations, dont 6 336 dans le plan principal. Deux lots ciblés vérifient également des contre-exemples sélectionnés après cette exploration, sur 32 graines supplémentaires. Les 24 graines du plan principal sont les unités indépendantes de ce plan ; ses branches appariées ne sont pas des répétitions indépendantes supplémentaires. Le protocole décrit les autres lots et leurs graines.

Les fichiers de checkpoint permettent de reconstruire les agrégats sans refaire les trajectoires :

```bash
node scripts/restore-experiment-data.mjs
node scripts/factorial-experiment.mjs --aggregate-only
```

Le nombre de workers ne change pas les données numériques. Le manifeste permet de contrôler les versions du moteur et du protocole exécutable. Les tests vérifient également que les agrégats affichés correspondent au CSV et que les lots sont complets.

## Ouvrir le site localement

```bash
node scripts/restore-experiment-data.mjs
node scripts/serve.mjs
```

Ouvrir ensuite `http://127.0.0.1:8080/robustesse/atlas`. Le serveur reste lié à l’interface locale. Le navigateur importe les modules du moteur et charge les données calculées. Les deux mondes de la section interactive sont calculés dans le navigateur ; ils peuvent être partagés avec leurs paramètres et leurs interventions.

## Préparer une publication

La configuration `wrangler.toml` et le workflow GitHub déploient le service de repli `maldoju-landing`. Le domaine principal utilise le Worker `maldoju-odyssee-home`, dont la table de ressources est complétée avec des clés KV adressées par SHA-256. Ses autres routes et ses bindings sont conservés.

```bash
node scripts/restore-experiment-data.mjs
node scripts/build-atlas-manifest.mjs
node scripts/patch-odyssee.mjs worker-actuel.mjs worker-prepare.mjs edge/atlas-manifest.json
```

Ces deux commandes préparent des fichiers sans publier. Le Worker courant doit être relu avant une nouvelle publication pour conserver les évolutions du domaine qui seraient intervenues depuis la préparation. Les fichiers KV sont chargés avant la promotion de la nouvelle version du Worker. Une version antérieure reste disponible pour un retour arrière.
