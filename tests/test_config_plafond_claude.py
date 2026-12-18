"""La configuration de départ du plafond de coût Claude est acceptée telle quelle
par le garde, et couvre chaque opération payante et chaque modèle appelé."""
import json
from pathlib import Path

from core import llm_client
from core.provider_cost_guard import load_financial_config

CONFIG = Path(__file__).resolve().parents[1] / 'docs' / 'config' / 'plafond_cout_claude.json'


def _env():
    data = json.loads(CONFIG.read_text(encoding='utf-8'))
    return {
        'GABRIEL_PROVIDER_COST_GUARD_ENABLED': 'true',
        'GABRIEL_CREDIT_LEDGER_ENABLED': 'true',
        'GABRIEL_PROVIDER_PRICING_JSON': json.dumps(data['GABRIEL_PROVIDER_PRICING_JSON']),
        'GABRIEL_AI_OPERATION_BUDGETS_JSON': json.dumps(data['GABRIEL_AI_OPERATION_BUDGETS_JSON']),
    }


def test_la_configuration_claude_est_valide_pour_le_garde():
    config = load_financial_config(_env())
    assert config is not None


def test_chaque_operation_payante_de_l_application_a_un_bareme(monkeypatch):
    import os
    if not os.environ.get('FLASK_SECRET_KEY'):
        monkeypatch.setenv('FLASK_SECRET_KEY', 'test-secret-config-0123456789abcdefghij')
    if not os.environ.get('MISTRAL_API_KEY'):
        monkeypatch.setenv('MISTRAL_API_KEY', 'test-key')
    monkeypatch.setenv('NLP_PRELOAD', 'false')
    import app as application
    operations = set(application._FINANCIAL_ENDPOINTS.values()) | {'psychologue_preview'}
    assert operations <= set(load_financial_config(_env()).operations)


def test_les_deux_modeles_claude_appeles_ont_un_tarif():
    claude = llm_client.AnthropicProvider()
    prix = load_financial_config(_env()).prices['anthropic']
    for tier in ('fast', 'deep'):
        assert claude.billing_model(llm_client.model_for_tier(tier)) in prix
