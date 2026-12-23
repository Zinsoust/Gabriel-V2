# Agent SEO de Gabriel — architecture (24 décembre 2026)

L'agent SEO fait le travail répétitif du référencement ; l'équipe garde les décisions et la relecture.
Il est construit comme un outil de l'écosystème Gabriel : mêmes comptes, même facturation, même plafond
de coût, et réutilisable plus tard comme offre pour les clients.

## Principe : l'IA exécute, l'humain décide

Google sanctionne les contenus produits en masse sans valeur ajoutée (« scaled content abuse »).
L'agent ne publie donc rien seul : il prépare, l'équipe valide en un clic, puis il publie.
C'est aussi la leçon de la méthode Trendtrack (JotaroSEO) : analyser chaque jour, écrire vite,
relire toujours.

## Les briques

| Brique | Rôle | État |
|---|---|---|
| `seo/` (registre) | Source unique des pages publiques : plan du site, robots.txt, canonique, noindex hors registre | **Fait** (branche `feat/seo-fondations`) |
| Veille | Chaque jour : positions sur les requêtes cibles (Google Search Console), nouveaux concurrents, recherches qui montent | À faire |
| Planificateur | Choisit le sujet du jour : une intention de recherche par page, pas de doublon avec une page existante (anti-cannibalisation) | À faire |
| Lecture des résultats Google | Avant chaque contenu, regarde le type des 10 premiers résultats et en déduit le format (article, page outil, comparatif) | À faire, avec un fournisseur de résultats Google autorisé |
| Rédacteur | Brouillon avec Claude (Sonnet), appuyé sur les données de Gabriel et le glossaire | À faire |
| Contrôles | Chiffres sourcés, comparatifs factuels (publicité comparative encadrée en France), pas de copie, maillage vers le glossaire | À faire |
| File de validation | L'équipe lit, corrige, approuve ou rejette | À faire |
| Publication | Page ajoutée au registre `seo/`, donc au plan du site ; indexation demandée | À faire |
| Rapport | Chaque semaine : positions, trafic hors marque, inscriptions venues du SEO | À faire |

## Les contenus produits, dans l'ordre

1. Pages fonctionnalités : une par recherche réelle (analyse de commentaires YouTube, TikTok, Instagram,
   générateur de persona, analyse d'audience concurrente, stratégie de contenu).
2. Outils gratuits, branchés sur le moteur du Psychologue (aperçu limité, une analyse par jour et par e-mail).
3. Glossaire du marketing d'audience et de la psychologie, nourri par la base de connaissances de Gabriel.
4. Pages « alternative à… » et avis sur les concurrents, mises à jour chaque semaine.
5. Un article par jour, relu.
6. Plus tard : baromètres tirés d'analyses faites par l'équipe sur des vidéos publiques, jamais avec les données des clients.

## Intégration à l'écosystème

- Une page publique = une entrée `seo.register_page(PublicPage(...))` ; un nouvel outil n'a rien d'autre à régler.
- Les appels d'IA passent par `core.llm_client` et le plafond de coût (`core.provider_cost_guard`),
  avec une opération dédiée (`seo_agent`) et son budget.
- Les capacités de l'agent s'exposent dans `tools/registry`, comme celles du Psychologue,
  pour que l'Orchestrateur puisse les appeler.

## À régler par l'équipe

- Acheter le nom de domaine définitif et poser `GABRIEL_SITE_URL` sur Render : le référencement construit sur
  `gabriel-mvp-y4x8.onrender.com` serait perdu au changement d'adresse.
- Déclarer le site dans Google Search Console et Bing Webmaster Tools, puis y soumettre `/sitemap.xml`.
- Désigner le cofondateur qui relit chaque jour.
