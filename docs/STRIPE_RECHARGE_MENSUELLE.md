# Stripe : plan sur facture payée et recharge mensuelle des crédits

Mise en place le 18 décembre 2026, avant le premier encaissement.

## Ce qui change

| Avant | Maintenant |
|---|---|
| Plan ouvert dès `customer.subscription.created`, y compris en essai | Plan ouvert seulement sur `invoice.paid` d'un montant > 0 |
| Aucun crédit accordé par un paiement | Chaque facture payée recharge le quota mensuel du plan, une seule fois |
| Un événement renvoyé par Stripe était rejoué | Chaque événement est mémorisé (`gabriel_stripe_events`) et ignoré s'il revient |
| Un échec d'écriture répondait 200 et le paiement était perdu | Réponse 500 : Stripe renvoie l'événement, les écritures sont idempotentes |
| Un client pouvait ouvrir deux abonnements | Refus (409) si un abonnement est en cours ; un ancien client garde sa fiche Stripe |
| Double clic = deux sessions de paiement | Clé d'idempotence Stripe sur 10 minutes |
| Remboursement ou litige ignorés | Journalisés (`stripe_refund_review_required`) pour décision humaine |

Le quota ne se cumule pas : il expire à la fin de la période facturée, plus un jour de marge.
Avec le registre de crédits activé (`GABRIEL_CREDIT_LEDGER_ENABLED=true`), la recharge est un `gabriel_credit_grant`
de type `subscription`, idempotent par `stripe_invoice:<id>`. Sinon, l'ancien solde `gabriel_users.credits` est
remis au quota du mois.

## Avant d'encaisser

1. Exécuter `supabase/schema/08_stripe_billing.sql` (ou `supabase/20261218_stripe_billing.sql`) sur la base.
2. Poser `GABRIEL_PLAN_MONTHLY_CREDITS_JSON` sur Render avec les quotas décidés par les fondateurs.
3. Dans Stripe, activer les événements listés dans `.env.example` sur l'URL `/stripe/webhook`.
4. Tester en mode test Stripe : paiement, renouvellement (horloge de test), échec de paiement, annulation, remboursement.

## Non couvert ici

Changement de formule en cours de mois (prorata), recharges payantes ponctuelles, retrait automatique de crédits
après remboursement : décisions produit à prendre.
