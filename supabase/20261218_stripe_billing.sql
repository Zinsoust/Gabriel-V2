-- Gabriel — facturation Stripe (18 décembre 2026).
--
-- * gabriel_stripe_events : chaque événement Stripe traité, pour ne jamais
--   appliquer deux fois le même (Stripe renvoie souvent un événement).
-- * gabriel_subscriptions : client et abonnement Stripe de chaque compte,
--   pour reprendre le même client et refuser un second abonnement.
--
-- Accès réservé au serveur, comme 07 : RLS activé sans politique, aucun droit
-- pour les rôles du navigateur. Rejouable sans risque.

BEGIN;

CREATE TABLE IF NOT EXISTS public.gabriel_stripe_events (
    event_id      text        PRIMARY KEY,
    event_type    text        NOT NULL DEFAULT '',
    processed_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gabriel_subscriptions (
    user_id                 text        PRIMARY KEY REFERENCES public.gabriel_users (user_id) ON DELETE CASCADE,
    stripe_customer_id      text,
    stripe_subscription_id  text,
    plan                    text,
    status                  text,
    updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS gabriel_subscriptions_customer_idx
    ON public.gabriel_subscriptions (stripe_customer_id);

ALTER TABLE public.gabriel_stripe_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gabriel_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.gabriel_stripe_events FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE public.gabriel_subscriptions FROM PUBLIC, anon, authenticated;

COMMIT;
