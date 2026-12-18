"""Circuit de paiement Stripe : l'utilisateur doit être retrouvé par le webhook après un paiement.

Constaté le 13/11/2026 en relisant le code : la session de paiement portait l'utilisateur dans ses métadonnées, mais le
webhook (événements customer.subscription.*) le lit sur l'ABONNEMENT, où Stripe ne copie pas les métadonnées de la
session. Résultat : un client qui payait restait au plan gratuit.
"""
import json
import os
import sys
import types

os.environ.setdefault('FLASK_SECRET_KEY', 'test-secret-stripe-0123456789abcdefghij')
os.environ.setdefault('MISTRAL_API_KEY', 'test-key')
os.environ['AUTH_ENABLED'] = 'false'
os.environ['NLP_PRELOAD'] = 'false'
os.environ['RATE_LIMIT_ENABLED'] = 'false'

import pytest
import app as application


@pytest.fixture
def faux_stripe(monkeypatch):
    appels = {'session': None, 'evenement': None}

    class Session:
        @staticmethod
        def create(**kwargs):
            appels['session'] = kwargs
            return types.SimpleNamespace(url='https://checkout.stripe.test/s/abc')

    class Webhook:
        @staticmethod
        def construct_event(payload, signature, secret):
            if signature != 'signature-valide':
                raise ValueError('signature invalide')
            return object()

    module = types.SimpleNamespace(api_key=None, checkout=types.SimpleNamespace(Session=Session), Webhook=Webhook)
    monkeypatch.setitem(sys.modules, 'stripe', module)
    monkeypatch.setattr(application, '_STRIPE_SECRET', 'sk_test_x')
    monkeypatch.setattr(application, '_STRIPE_WEBHOOK_SECRET', 'whsec_x')
    monkeypatch.setattr(application, '_STRIPE_PLANS', {'standard': 'price_standard', 'early_access': 'price_early'})
    monkeypatch.setattr(application, '_STRIPE_PLAN_BY_PRICE_ID', {'price_standard': 'standard', 'price_early': 'early_access'})
    return appels


@pytest.fixture(autouse=True)
def stockage_isole(tmp_path, monkeypatch):
    """Événements et abonnements Stripe écrits dans un dossier temporaire, jamais dans data/."""
    monkeypatch.setattr(application._db, '_DATA_DIR', str(tmp_path))
    monkeypatch.setattr(application._db, '_supabase', None)
    monkeypatch.setenv('GABRIEL_PLAN_MONTHLY_CREDITS_JSON', '{"standard": 5500, "early_access": 2500}')
    monkeypatch.delenv('GABRIEL_CREDIT_LEDGER_ENABLED', raising=False)
    return tmp_path


def _client():
    client = application.app.test_client()
    with client.session_transaction() as session:
        session['user_id'] = 'user-42'
        session['user_email'] = 'client@example.test'
    return client


def test_la_session_de_paiement_transmet_l_utilisateur_a_l_abonnement(faux_stripe):
    reponse = _client().post('/stripe/checkout', json={'plan': 'standard'})
    assert reponse.status_code == 200 and reponse.get_json()['url'].startswith('https://checkout.stripe.test')
    session = faux_stripe['session']
    assert session['mode'] == 'subscription' and session['line_items'] == [{'price': 'price_standard', 'quantity': 1}]
    # sans subscription_data.metadata, le webhook ne retrouve jamais l'utilisateur
    assert session['subscription_data'] == {'metadata': {'user_id': 'user-42', 'plan_slug': 'standard'}}
    # le prix fondateur passe par un code promo privé saisi sur la page Stripe
    assert session['allow_promotion_codes'] is True


def _webhook(client, evenement, signature='signature-valide'):
    return client.post('/stripe/webhook', data=json.dumps(evenement), headers={'Stripe-Signature': signature},
                       content_type='application/json')


def _abonnement(statut='active', price='price_standard', metadata=None):
    return {'type': 'customer.subscription.created', 'data': {'object': {
        'status': statut, 'metadata': metadata if metadata is not None else {'user_id': 'user-42', 'plan_slug': 'standard'},
        'items': {'data': [{'price': {'id': price}}]}}}}


def test_la_creation_d_un_abonnement_n_ouvre_rien_avant_la_facture_payee(faux_stripe, monkeypatch):
    """Décembre 2026 : le plan s'ouvre sur invoice.paid, jamais sur un abonnement créé ou en essai."""
    plans = []
    monkeypatch.setattr(application._db, 'upgrade_user_plan', lambda uid, plan: plans.append((uid, plan)) or True)
    client = application.app.test_client()
    assert _webhook(client, _abonnement()).status_code == 200
    assert _webhook(client, _abonnement(statut='trialing')).status_code == 200
    assert plans == []


def test_un_abonnement_impaye_ou_supprime_ramene_au_plan_gratuit(faux_stripe, monkeypatch):
    plans = []
    monkeypatch.setattr(application._db, 'upgrade_user_plan', lambda uid, plan: plans.append((uid, plan)) or True)
    client = application.app.test_client()
    _webhook(client, _abonnement(statut='past_due'))
    _webhook(client, {'type': 'customer.subscription.deleted', 'data': {'object': {'metadata': {'user_id': 'user-42'}}}})
    assert plans == [('user-42', 'free'), ('user-42', 'free')]


def test_une_signature_invalide_est_refusee_et_ne_change_aucun_plan(faux_stripe, monkeypatch):
    plans = []
    monkeypatch.setattr(application._db, 'upgrade_user_plan', lambda uid, plan: plans.append((uid, plan)) or True)
    assert _webhook(application.app.test_client(), _abonnement(), signature='fausse').status_code == 400
    assert plans == []


def test_un_plan_inconnu_ou_non_configure_est_refuse_proprement(faux_stripe):
    reponse = _client().post('/stripe/checkout', json={'plan': 'inexistant'})
    assert reponse.status_code == 503


# ─── Facture payée : plan + quota mensuel, une seule fois ───────────────────

def _facture(id_facture='in_1', montant=3900, user_id='user-42', price='price_standard', fin=1_800_000_000,
             evenement='evt_1'):
    return {'id': evenement, 'type': 'invoice.paid', 'data': {'object': {
        'id': id_facture, 'status': 'paid', 'amount_paid': montant, 'customer': 'cus_1',
        'parent': {'subscription_details': {'subscription': 'sub_1',
                                            'metadata': {'user_id': user_id, 'plan_slug': 'standard'}}},
        'lines': {'data': [{'period': {'end': fin}, 'pricing': {'price_details': {'price': price}}}]}}}}


def _espions(monkeypatch):
    journal = {'plans': [], 'credits': []}
    monkeypatch.setattr(application._db, 'upgrade_user_plan',
                        lambda uid, plan: journal['plans'].append((uid, plan)) or True)
    monkeypatch.setattr(application._db, 'set_monthly_credits',
                        lambda uid, credits, reason='': journal['credits'].append((uid, credits, reason)) or credits)
    return journal


def test_une_facture_payee_ouvre_le_plan_et_recharge_le_quota_une_seule_fois(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    client = application.app.test_client()
    assert _webhook(client, _facture()).status_code == 200
    renvoi = _webhook(client, _facture())  # Stripe renvoie souvent le même événement
    assert renvoi.status_code == 200 and renvoi.get_json().get('duplicate') is True
    assert journal['plans'] == [('user-42', 'standard')]
    assert journal['credits'] == [('user-42', 5500, 'stripe_invoice:in_1')]


def test_chaque_nouvelle_facture_recharge_le_mois_suivant(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    client = application.app.test_client()
    _webhook(client, _facture('in_1', evenement='evt_1'))
    _webhook(client, _facture('in_2', evenement='evt_2', fin=1_802_600_000))
    assert [c[2] for c in journal['credits']] == ['stripe_invoice:in_1', 'stripe_invoice:in_2']


def test_une_facture_d_essai_a_zero_euro_n_ouvre_ni_plan_ni_credits(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    assert _webhook(application.app.test_client(), _facture(montant=0)).status_code == 200
    assert journal == {'plans': [], 'credits': []}


def test_sans_quota_configure_l_evenement_est_refuse_pour_etre_renvoye(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    monkeypatch.setenv('GABRIEL_PLAN_MONTHLY_CREDITS_JSON', '{"pme": 35000}')
    client = application.app.test_client()
    assert _webhook(client, _facture()).status_code == 500
    assert journal == {'plans': [], 'credits': []}
    # une fois le quota configuré, le renvoi de Stripe passe : l'échec n'a pas été marqué comme traité
    monkeypatch.setenv('GABRIEL_PLAN_MONTHLY_CREDITS_JSON', '{"standard": 5500}')
    assert _webhook(client, _facture()).status_code == 200
    assert journal['credits'] == [('user-42', 5500, 'stripe_invoice:in_1')]


def test_avec_le_registre_de_credits_la_recharge_passe_par_un_grant_idempotent(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    monkeypatch.setenv('GABRIEL_CREDIT_LEDGER_ENABLED', 'true')
    appels = []

    class Registre:
        def grant(self, **params):
            appels.append(params)
            return {'idempotent': False}

    import core.provider_cost_guard as garde
    monkeypatch.setattr(garde.SupabaseFinancialBackend, 'from_env', classmethod(lambda cls, env=None: Registre()))
    assert _webhook(application.app.test_client(), _facture()).status_code == 200
    assert journal['credits'] == []  # l'ancien solde n'est pas touché
    (grant,) = appels
    assert grant['p_user_id'] == 'user-42' and grant['p_credits'] == 5500
    assert grant['p_source_type'] == 'subscription' and grant['p_source_key'] == 'stripe_invoice:in_1'
    assert grant['p_expires_at'].startswith('2027-01-16')  # fin de période + 1 jour


def test_un_remboursement_est_journalise_sans_retirer_de_credits(faux_stripe, monkeypatch):
    journal = _espions(monkeypatch)
    evenement = {'id': 'evt_r', 'type': 'charge.refunded', 'data': {'object': {'id': 'ch_1'}}}
    assert _webhook(application.app.test_client(), evenement).status_code == 200
    assert journal == {'plans': [], 'credits': []}


def test_un_client_deja_abonne_ne_peut_pas_ouvrir_un_second_abonnement(faux_stripe):
    application._db.save_subscription('user-42', stripe_customer_id='cus_1', stripe_subscription_id='sub_1',
                                      status='active', plan='standard')
    reponse = _client().post('/stripe/checkout', json={'plan': 'early_access'})
    assert reponse.status_code == 409 and faux_stripe['session'] is None


def test_un_ancien_client_est_repris_sans_creer_de_doublon(faux_stripe):
    application._db.save_subscription('user-42', stripe_customer_id='cus_1', status='canceled')
    assert _client().post('/stripe/checkout', json={'plan': 'standard'}).status_code == 200
    session = faux_stripe['session']
    assert session['customer'] == 'cus_1' and 'customer_email' not in session
    assert session['idempotency_key'].startswith('gabriel-checkout-user-42-standard-')
