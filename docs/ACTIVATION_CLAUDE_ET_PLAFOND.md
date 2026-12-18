# Passer sur Claude et activer le plafond de coût

Préparé le 18 décembre 2026. Tout est désactivé tant que les variables ci-dessous ne sont pas posées :
le comportement actuel (Mistral, solde historique) ne change pas.

## Ce que fait le code

| Élément | Comportement avec `LLM_PROVIDER=anthropic` |
|---|---|
| Agents (Psychologue, Stratège, Créateur, entretien) | Claude via `core/llm_client.py` : Haiku pour le palier rapide, Sonnet pour le profond |
| Chat stratégique | Claude par la couche commune (Haiku par défaut, `STRATEGY_CHAT_TIER=deep` pour Sonnet) |
| Orchestrateur | Claude par la couche commune (Haiku par défaut, `ORCHESTRATOR_TIER=deep` pour Sonnet). OpenAI n'est plus appelé |
| Réessais | Seulement par la boucle commune, chacun précédé d'une réservation. Surcharge (529) et `Retry-After` respectés |
| Mode JSON | Consigne « objet JSON seul » et retrait d'un bloc ```json ; la réparation tolérante reste le filet |
| Débit | 6 appels simultanés et 0,2 s d'espacement par défaut (`LLM_MAX_CONCURRENCY`, `LLM_MIN_INTERVAL`) |

Recherche web de l'Orchestrateur : pas d'outil web hébergé côté Claude. La réponse le dit au lieu de présenter
une information récente comme vérifiée (même règle que l'ancien repli Mistral).

## Configuration de départ

`docs/config/plafond_cout_claude.json` contient les deux objets à copier, chacun sur une ligne, dans
`GABRIEL_PROVIDER_PRICING_JSON` et `GABRIEL_AI_OPERATION_BUDGETS_JSON`. Le test
`tests/test_config_plafond_claude.py` vérifie qu'ils sont acceptés et couvrent chaque opération payante.

| Opération | Crédits | Plafond fournisseur par opération |
|---|---:|---:|
| Analyse Psychologue | 90 | 2,50 $ |
| Prévisualisation | 5 | 0,20 $ |
| Cross Analyse | 360 | 8,00 $ |
| Stratégie | 90 | 1,00 $ |
| Création | 60 | 1,50 $ |
| Raffinement | 40 | 0,60 $ |
| Message de chat (stratégique ou Orchestrateur) | 2 | 0,15 à 0,30 $ |
| Réponse d'entretien | 1 | 0,10 $ |
| Transcription ou synthèse vocale | 35 | 0,20 $ |

Ces barèmes vont avec les quotas mensuels de `GABRIEL_PLAN_MONTHLY_CREDITS_JSON` (branche
`fix/stripe-recharge-mensuelle`) : environ 5 500 crédits pour Solo, 13 500 pour Pro, 35 000 pour Entreprise.
Tarifs ElevenLabs, RapidAPI et YouTube : à remplacer par les factures.

## Ordre d'activation (préproduction d'abord)

1. **Clé Claude** : créer une clé dans la console Claude, avec une limite de dépense mensuelle, puis poser
   `ANTHROPIC_API_KEY` et `LLM_PROVIDER=anthropic`. Vérifier une analyse complète et le temps de réponse.
2. **Base** : appliquer `05_credit_ledger.sql`, `06_provider_budget.sql`, `07_preprod_security.sql` et
   `08_stripe_billing.sql` s'ils ne le sont pas, puis `99_verify.sql`.
3. **Politiques de budget** : créer dans PostgreSQL, par l'opération d'administration prévue
   (`gabriel_provider_budget_admin_set_policy`), un plafond global mensuel et un plafond par utilisateur.
   L'application ne les fixe jamais elle-même.
4. **Soldes existants** : importer une fois les soldes historiques avec `gabriel_credit_import_legacy_balance`.
5. **Variables** : `GABRIEL_CREDIT_LEDGER_ENABLED=true`, `GABRIEL_PROVIDER_COST_GUARD_ENABLED=true`, les deux JSON
   ci-dessus, `GABRIEL_PLAN_MONTHLY_CREDITS_JSON`, puis `GABRIEL_PAID_AI_ENABLED=true` en dernier.
6. **Contrôles** : chaque action débite ses crédits ; un compte à zéro est bloqué avant tout appel payant ;
   une requête rejouée avec la même `Idempotency-Key` ne relance pas Claude ; le plafond global coupe bien.
7. **Mesure** : 10 exécutions de chaque action, puis ajuster crédits et plafonds sur les tokens réels.

## Limites connues

- La recherche Serper de l'Orchestrateur n'est pas encore comptée par le garde (cache de 10 minutes et
  20 recherches par heure et par utilisateur seulement).
- `strategy_session` ne fait aucun appel payant mais exige un barème : 1 crédit pour l'instant.
- Une Cross Analyse coûte 360 crédits quel que soit le nombre de sources ; son plafond fournisseur la borne.
