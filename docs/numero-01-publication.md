# Le coût de la complexité · Numéro 01

Publication personnelle gratuite de Julien Maldonato, datée du 12 décembre 2026.

URL canonique : https://maldoju.com/complexite/01-ia-limites-abondance

## Contenu

L’essai « L’IA et les limites de l’abondance » et les deux expériences sont entièrement accessibles sans inscription. Aucun paiement, abonnement, don ni collecte d’adresse électronique n’est intégré à ce numéro. Le code de paiement test préparé séparément ne fait pas partie de cette publication.

Le texte éditorial est conservé dans `editorial/numero-01.md`. La page, les styles, les modèles, le script interactif et la couverture sont dans `public/complexite/01-ia-limites-abondance/`.

Les sources primaires sont citées sur la page. Les paramètres des expériences sont pédagogiques et ne décrivent pas une prévision. Le premier calcul distingue une variation de volume d’un effet rebond causal. Le second modèle porte sur une organisation fictive et utilise des unités d’effort, sans équivalence en euros ou en joules.

## Vérification

Exécuter `node --test tests/complexite.models.test.mjs` avec Node 20 ou plus récent. Les tests vérifient les identités énergétiques, le bilan du stock, le respect du budget et les cas limites. Les modules utilisent uniquement les API natives du navigateur et de Node.

Vérifications effectuées en navigateur avant publication : rendus ordinateur et mobile, absence de débordement à 320 pixels, mise à jour des résultats par curseurs, préréglages, réinitialisations et production des deux CSV. Les formules et hypothèses demeurent lisibles sans JavaScript. Le partage encode les paramètres du scénario dans l’URL. Les téléchargements sont générés dans le navigateur.

## Architecture actuellement en production

Le domaine `maldoju.com` est servi par le Worker `maldoju-odyssee-home`. Le Worker `maldoju-landing`, déployé par le workflow GitHub existant, constitue son service de repli `LEGACY`. La page `public/index.html` de ce dépôt est plus ancienne que l’accueil réellement en ligne ; elle n’a pas été substituée à cet accueil.

Le Worker principal sert une table `pages` à partir de clés KV contenant l’empreinte SHA-256 de chaque ressource. L’accueil actualisé et le sitemap sont versionnés dans `edge/editorial/`. Le manifeste `edge/numero-01-manifest.json` décrit les huit ressources de cette publication. Les clés existantes ne sont pas écrasées.

Le script `scripts/patch-odyssee.mjs` applique uniquement ces entrées et la redirection de l’URL avec barre oblique finale à une copie du Worker actuellement déployé. Il conserve le reste du code. Son exécution prépare un fichier local et ne publie rien.

Procédure d’édition ultérieure : récupérer le Worker actif, vérifier sa version et ses bindings, recalculer les empreintes du manifeste après modification des fichiers, charger les nouvelles clés KV, puis créer une version du Worker préparé. La promotion d’une version à 100 % rend le changement public. Ne pas utiliser le seul workflow `maldoju-landing` pour remplacer l’accueil du domaine.

Avant la publication du numéro 01, la version du Worker principal était `d3930979-f7ac-45bd-9960-b967d2523bc9`. Les anciennes clés KV étant conservées, cette version demeure une cible de retour arrière. Les liaisons existantes `GROWTH_STATS`, `LEGACY` et `NARRATION_AUDIO`, les routes et les paramètres de compatibilité sont conservés.
