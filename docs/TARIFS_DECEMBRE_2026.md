# Nouveaux tarifs Gabriel (décision du 18 décembre 2026)

| Carte affichée | Identifiant interne (inchangé) | Prix | Quota mensuel | Paiement |
|---|---|---|---|---|
| Solo | `early_access` | 39 € TTC / mois | 4 800 crédits | Stripe, en ligne |
| Pro | `standard` | 89 € TTC / mois | 11 000 crédits | Stripe, en ligne |
| Entreprise | `pme` | Sur devis, dès 249 € TTC / mois | Défini au devis (30 000 par défaut) | Rendez-vous, puis abonnement créé pour le client |

Les identifiants internes restent ceux d'avant : aucune migration de base ni de compte existant.
Un parcours complet (analyse 90 + stratégie 90 + création 60 crédits) vaut 240 crédits : Solo en permet environ 20
par mois, Pro environ 45. Les crédits sont rechargés à chaque facture payée et ne se reportent pas.

Les quotas tiennent compte des prix TTC : sur 39 € TTC, il reste 32,50 € HT. Avec la TVA à 20 %, les frais Stripe
et une réserve de 10 %, ils gardent au moins 45 % de marge brute pour un client qui consomme tout son quota.

## À faire dans Stripe (mode test d'abord)

1. Créer deux prix mensuels récurrents en euros, **taxes incluses** (« Include tax in price ») : 39 € pour Solo
   et 89 € pour Pro. Les anciens prix 29 / 49 / 99 € restent pour les abonnés existants éventuels.
2. Sur Render, remplacer `STRIPE_EARLY_ACCESS_PRICE_ID` et `STRIPE_STANDARD_PRICE_ID` par les nouveaux identifiants.
   `STRIPE_PME_PRICE_ID` ne sert plus au paiement en ligne.
3. Poser `GABRIEL_PLAN_MONTHLY_CREDITS_JSON={"early_access":4800,"standard":11000,"pme":30000}`.
4. Prix fondateur : créer un code promo privé (par exemple 10 € de remise « pour toujours » sur Solo, soit 29 €),
   limité à 5 utilisations, et l'envoyer aux 5 premiers clients. Rien n'est affiché sur le site.
   Le champ « code promo » est activé sur la page de paiement par la branche `fix/stripe-recharge-mensuelle`.
5. Entreprise : après le rendez-vous, créer dans Stripe un prix propre au client et l'abonnement correspondant ;
   indiquer `user_id` et `plan_slug=pme` dans les métadonnées de l'abonnement pour que le webhook le reconnaisse.

## Écrans modifiés

`templates/tarifs.html` (page publique), `templates/upgrade.html`, l'écran Tarifs et le panneau Paramètres de
l'application web (`frontend-react`, puis `static/gabriel-v2/app.js` reconstruit) et l'écran Compte de l'application
mobile (`frontend-mobile`, puis `static/gabriel-mobile/app.js` reconstruit). Structure et styles inchangés.
