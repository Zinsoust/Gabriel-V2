"""Facturation Stripe : lecture des événements et quotas mensuels de crédits.

Règles (décembre 2026, avant le premier encaissement) :

* un plan payant n'est accordé qu'après une facture réellement payée
  (``invoice.paid`` avec un montant > 0) ; un essai gratuit ou un simple
  ``customer.subscription.created`` n'ouvre rien ;
* chaque facture payée recharge le quota mensuel du plan **une seule fois**
  (clé ``stripe_invoice:<id>``), et ce quota expire à la fin de la période
  facturée : les crédits mensuels ne se cumulent pas ;
* un abonnement impayé, annulé ou expiré ramène au plan gratuit ;
* un remboursement ou un litige est journalisé pour revue humaine, sans
  retrait automatique de crédits.

Ce module ne fait aucun appel réseau : il lit les objets Stripe sous leurs
formes anciennes et récentes (``subscription_details`` à la racine de la
facture ou sous ``parent``, prix sous ``price`` ou ``pricing.price_details``).
"""
from __future__ import annotations

import datetime as _dt
import json
import os
from typing import Any, Mapping, Optional

PLAN_ENV_KEY = 'GABRIEL_PLAN_MONTHLY_CREDITS_JSON'

# Statuts Stripe qui retirent l'accès payant. Les crédits déjà accordés
# expirent d'eux-mêmes à la fin de la période facturée.
LOST_ACCESS_STATUSES = frozenset({'canceled', 'unpaid', 'incomplete_expired', 'past_due'})

# Marge laissée après la fin de période pour que la facture de
# renouvellement arrive avant l'expiration de l'ancien quota.
EXPIRY_GRACE = _dt.timedelta(days=1)


class BillingConfigurationError(RuntimeError):
    """Quota mensuel absent ou invalide pour un plan payant."""


def monthly_credits_by_plan(env: Optional[Mapping[str, str]] = None) -> dict[str, int]:
    """Lit ``GABRIEL_PLAN_MONTHLY_CREDITS_JSON``, par ex. ``{"standard": 5500}``."""
    source = os.environ if env is None else env
    raw = str(source.get(PLAN_ENV_KEY, '') or '').strip()
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError as exc:
        raise BillingConfigurationError(f'{PLAN_ENV_KEY} n\'est pas un JSON valide') from exc
    if not isinstance(data, dict):
        raise BillingConfigurationError(f'{PLAN_ENV_KEY} doit être un objet plan → crédits')
    quotas: dict[str, int] = {}
    for plan, credits in data.items():
        if isinstance(credits, bool) or not isinstance(credits, int) or credits <= 0:
            raise BillingConfigurationError(f'quota mensuel invalide pour le plan {plan!r}')
        quotas[str(plan)] = credits
    return quotas


def _dig(obj: Any, *path: str) -> Any:
    for key in path:
        if not isinstance(obj, Mapping):
            return None
        obj = obj.get(key)
    return obj


def subscription_user_id(subscription: Mapping[str, Any]) -> str:
    return str(_dig(subscription, 'metadata', 'user_id') or subscription.get('client_reference_id') or '')


def subscription_price_id(subscription: Mapping[str, Any]) -> Optional[str]:
    items = _dig(subscription, 'items', 'data') or []
    if not items:
        return None
    return _dig(items[0], 'price', 'id') or _dig(items[0], 'plan', 'id')


def _invoice_lines(invoice: Mapping[str, Any]) -> list:
    lines = _dig(invoice, 'lines', 'data')
    return lines if isinstance(lines, list) else []


def invoice_user_id(invoice: Mapping[str, Any]) -> str:
    """L'utilisateur vient des métadonnées de l'abonnement, copiées sur la facture."""
    candidates = [
        _dig(invoice, 'parent', 'subscription_details', 'metadata', 'user_id'),
        _dig(invoice, 'subscription_details', 'metadata', 'user_id'),
    ]
    candidates += [_dig(line, 'metadata', 'user_id') for line in _invoice_lines(invoice)]
    return str(next((c for c in candidates if c), '') or '')


def invoice_plan_slug(invoice: Mapping[str, Any]) -> str:
    candidates = [
        _dig(invoice, 'parent', 'subscription_details', 'metadata', 'plan_slug'),
        _dig(invoice, 'subscription_details', 'metadata', 'plan_slug'),
    ]
    candidates += [_dig(line, 'metadata', 'plan_slug') for line in _invoice_lines(invoice)]
    return str(next((c for c in candidates if c), '') or '')


def invoice_price_id(invoice: Mapping[str, Any]) -> Optional[str]:
    for line in _invoice_lines(invoice):
        price = (
            _dig(line, 'pricing', 'price_details', 'price')
            or _dig(line, 'price', 'id')
            or _dig(line, 'plan', 'id')
        )
        if isinstance(price, Mapping):
            price = price.get('id')
        if price:
            return str(price)
    return None


def invoice_subscription_id(invoice: Mapping[str, Any]) -> Optional[str]:
    value = _dig(invoice, 'parent', 'subscription_details', 'subscription') or invoice.get('subscription')
    if isinstance(value, Mapping):
        value = value.get('id')
    return str(value) if value else None


def invoice_period_end(invoice: Mapping[str, Any]) -> Optional[_dt.datetime]:
    ends = [_dig(line, 'period', 'end') for line in _invoice_lines(invoice)]
    ends = [e for e in ends if isinstance(e, (int, float)) and not isinstance(e, bool)]
    if not ends:
        end = invoice.get('period_end')
        ends = [end] if isinstance(end, (int, float)) and not isinstance(end, bool) else []
    if not ends:
        return None
    return _dt.datetime.fromtimestamp(max(ends), tz=_dt.timezone.utc)


def credits_expiry(invoice: Mapping[str, Any]) -> Optional[_dt.datetime]:
    end = invoice_period_end(invoice)
    return end + EXPIRY_GRACE if end else None


def invoice_is_paid_subscription(invoice: Mapping[str, Any]) -> bool:
    """Une facture d'essai à 0 € n'ouvre ni plan ni crédits."""
    amount = invoice.get('amount_paid')
    if isinstance(amount, bool) or not isinstance(amount, (int, float)) or amount <= 0:
        return False
    return invoice.get('status') in (None, 'paid')
