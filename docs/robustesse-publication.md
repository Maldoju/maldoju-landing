# Accueil · Le laboratoire du vivant

L’accueil de Maldoju repose sur un automate spatial interactif, publié le 12 décembre 2026 à la demande de Julien Maldonato. L’expérience est personnelle, gratuite et accessible sans inscription. Elle ne contient aucun dispositif de paiement ou de collecte d’adresses électroniques.

## Organisation des fichiers

La page de référence est `public/robustesse/home.html`, recopiée dans `public/index.html`. Les modules `engine.mjs`, `scene.mjs` et `app.mjs` séparent les règles, le rendu et l’interaction. Aucun framework, CDN ou script tiers n’est nécessaire. `home.css` gère les deux présentations, ordinateur et mobile.

L’ancien accueil contemporain reste accessible à `/observatoire`. Le numéro 01, les anciens essais, les expériences et les ressources audio conservent leurs adresses. L’ancien `public/index.html`, antérieur à cet accueil, est remplacé par la nouvelle page pour que le service de repli soit cohérent.

`docs/robustesse-modele.md` décrit les équations, le bilan de ressources, les paramètres, les limites et les résultats des contrôles sur vingt graines. Les sources intellectuelles sont François et Mireille Roddier, *Annales des Mines* (2023), ainsi qu’Olivier Hamant, *Quantitative Plant Biology* (2024), et une présentation INRAE (2026). Le rapprochement constitue un choix pédagogique ; les résultats du programme ne sont pas une validation empirique de leurs thèses.

## Comportement

Les deux grilles de 80 × 48 partagent leur terrain, leurs emplacements occupés et leur budget initial. Les coûts de base sont identiques. La stratégie B diffère par les types présents, la capacité de stockage et le seuil de réserve avant reproduction. Une réserve supplémentaire est acquise, immobilise des ressources et accroît l’entretien.

Les boutons appliquent la même sécheresse, canicule ou brèche locale aux deux grilles. Le pointeur applique la brèche aux mêmes coordonnées. Les flèches du clavier déplacent le repère sur un canvas ; Entrée provoque une brèche et Espace commande la lecture. Les curseurs avancés réensemencent les deux grilles à partir de la même graine.

L’affichage alterne entre organismes et ressources locales. L’historique conserve les 600 dernières périodes. La réserve exprimée en tours est un équivalent d’entretien au coût courant, pas une autonomie prédite. Les résultats restent distincts : occupation, captation et stock disponible. Aucun score n’impose un gagnant.

Le lien de partage encode la graine, les réglages initiaux, le journal des interventions et la période observée. Le rejeu est borné à 2 400 périodes et 100 interventions ; au-delà, le lien relance les réglages actuels, et le message l’indique. Les paramètres reçus sont validés et bornés. Le résultat partagé s’ouvre en pause.

L’animation se suspend hors champ et lorsque l’onglet est masqué. Une préférence de mouvement réduit ouvre le laboratoire en pause. Aucun calcul biologique ne dépend de la cadence d’affichage ou des dimensions du téléphone. La couverture de partage représente les états calculés au tour 180 sur le terrain 241212.

## Vérification

`node --test tests/robustesse.engine.test.mjs` exécute quatorze tests portant sur l’état initial commun, le déterminisme, le forçage, la fermeture du bilan, les stocks, les chocs, leur durée, les extinctions et la réinitialisation.

Le contrôle en navigateur couvre le démarrage, la pause, les curseurs, les couches de rendu, les chocs, le changement de terrain, les scénarios, le guide, le partage et l’absence de débordement à 320 pixels. Les rendus ordinateur et téléphone sont examinés séparément. Le modèle autorise un avantage à la stratégie rapide en milieu stable et l’extinction des deux mondes en l’absence prolongée d’apport.

## Mise en ligne

Le domaine utilise toujours `maldoju-odyssee-home` et ses bindings existants. `edge/robustesse-manifest.json` décrit les ressources stockées sous de nouvelles clés KV contenant leur SHA-256. Les anciennes clés sont conservées.

Pour préparer le Worker sans publier : `node scripts/patch-odyssee.mjs worker-actuel.mjs worker-prepare.mjs edge/robustesse-manifest.json`. Le script applique la table des ressources et les alias au Worker téléchargé, sans remplacer le reste de sa logique. Après chargement des clés, une nouvelle version est créée puis promue à 100 %.

La version du Worker avant cette refonte est `46e8d587-4b6f-4fa2-9a1a-7a07931af33e`. Elle reste une cible de retour arrière. Le déploiement GitHub du service `maldoju-landing` conserve son rôle de repli ; il ne remplace pas le Worker principal du domaine.
