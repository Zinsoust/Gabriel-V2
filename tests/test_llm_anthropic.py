"""Fournisseur Claude (décembre 2026) : paliers, format de l'API Messages,
usage remonté au garde de coût, réessais pilotés par la seule boucle commune."""
import os

os.environ.setdefault('FLASK_SECRET_KEY', 'test-secret-claude-0123456789abcdefghij')
os.environ.setdefault('MISTRAL_API_KEY', 'test-key')
os.environ['AUTH_ENABLED'] = 'false'
os.environ['NLP_PRELOAD'] = 'false'
os.environ['RATE_LIMIT_ENABLED'] = 'false'

import pytest

from core import llm_client


class FausseReponse:
    def __init__(self, status=200, data=None, headers=None, text=''):
        self.status_code = status
        self._data = data or {}
        self.headers = headers or {}
        self.text = text

    def json(self):
        return self._data


def _reponse_claude(texte='Bonjour', stop='end_turn', model='claude-haiku-5-5'):
    return FausseReponse(data={
        'model': model, 'stop_reason': stop,
        'content': [{'type': 'text', 'text': texte}],
        'usage': {'input_tokens': 100, 'cache_read_input_tokens': 20, 'output_tokens': 7},
    })


@pytest.fixture
def requetes(monkeypatch):
    envoyees, reponses = [], []
    import requests

    def post(url, headers=None, json=None, timeout=None):
        envoyees.append({'url': url, 'headers': headers, 'json': json, 'timeout': timeout})
        return reponses.pop(0)

    monkeypatch.setattr(requests, 'post', post)
    monkeypatch.setenv('ANTHROPIC_API_KEY', 'sk-ant-test')
    monkeypatch.delenv('ANTHROPIC_MODEL_FAST', raising=False)
    monkeypatch.delenv('ANTHROPIC_MODEL_DEEP', raising=False)
    monkeypatch.delenv('ANTHROPIC_PROMPT_CACHE', raising=False)
    monkeypatch.setattr(llm_client.time, 'sleep', lambda s: None)
    return envoyees, reponses


def test_les_paliers_rapide_et_profond_vont_vers_haiku_et_sonnet():
    claude = llm_client.AnthropicProvider()
    assert claude.billing_model(llm_client.model_for_tier('fast')) == 'claude-haiku-5-5'
    assert claude.billing_model(llm_client.model_for_tier('deep')) == 'claude-sonnet-5-5'


def test_un_appel_simple_respecte_l_api_messages_et_remonte_l_usage(requetes):
    envoyees, reponses = requetes
    reponses.append(_reponse_claude())
    reponse = llm_client.complete('Analyse ceci', tier='fast', max_tokens=300, system='Tu es Gabriel.',
                                  provider=llm_client.AnthropicProvider(), throttled=False, label='test')
    (appel,) = envoyees
    assert appel['url'] == 'https://api.anthropic.com/v1/messages'
    assert appel['headers']['x-api-key'] == 'sk-ant-test' and appel['headers']['anthropic-version'] == '2023-06-01'
    corps = appel['json']
    assert corps['model'] == 'claude-haiku-5-5' and corps['max_tokens'] == 300
    assert corps['messages'] == [{'role': 'user', 'content': 'Analyse ceci'}]
    assert corps['system'] == [{'type': 'text', 'text': 'Tu es Gabriel.'}]
    assert reponse.text == 'Bonjour' and reponse.model == 'claude-haiku-5-5'
    assert reponse.prompt_tokens == 120 and reponse.completion_tokens == 7  # le cache compte comme entrée


def test_le_mode_json_demande_un_objet_seul_et_retire_le_bloc_de_code(requetes):
    envoyees, reponses = requetes
    reponses.append(_reponse_claude('```json\n{"ok": true}\n```'))
    reponse = llm_client.complete('JSON svp', tier='deep', json_mode=True,
                                  provider=llm_client.AnthropicProvider(), throttled=False)
    assert 'objet JSON valide' in envoyees[0]['json']['system'][0]['text']
    assert envoyees[0]['json']['model'] == 'claude-sonnet-5-5'
    assert reponse.text == '{"ok": true}'


def test_une_reponse_coupee_est_reconnue_comme_tronquee(requetes):
    _, reponses = requetes
    reponses.append(_reponse_claude(stop='max_tokens'))
    reponse = llm_client.complete('x', provider=llm_client.AnthropicProvider(), throttled=False)
    assert reponse.truncated


def test_une_surcharge_est_reessayee_par_la_boucle_commune_seulement(requetes):
    envoyees, reponses = requetes
    reponses += [FausseReponse(529, text='overloaded', headers={'retry-after': '2'}), _reponse_claude()]
    reponse = llm_client.complete('x', provider=llm_client.AnthropicProvider(), throttled=False,
                                  retry=llm_client.RetryPolicy(max_attempts=2))
    assert reponse.text == 'Bonjour' and len(envoyees) == 2


def test_une_erreur_definitive_n_est_pas_reessayee(requetes):
    envoyees, reponses = requetes
    reponses.append(FausseReponse(400, text='bad request'))
    with pytest.raises(llm_client.ProviderHTTPError) as erreur:
        llm_client.complete('x', provider=llm_client.AnthropicProvider(), throttled=False)
    assert erreur.value.status_code == 400 and len(envoyees) == 1


def test_une_conversation_est_convertie_pour_claude(requetes):
    envoyees, reponses = requetes
    reponses.append(_reponse_claude())
    historique = [
        {'role': 'system', 'content': 'Règle maison.'},
        {'role': 'assistant', 'content': 'Message orphelin avant tout utilisateur.'},
        {'role': 'user', 'content': 'Bonjour'},
        {'role': 'user', 'content': 'Encore moi'},
        {'role': 'assistant', 'content': 'Oui ?'},
        {'role': 'user', 'content': 'Ma question'},
    ]
    llm_client.complete('', messages=historique, provider=llm_client.AnthropicProvider(), throttled=False)
    corps = envoyees[0]['json']
    assert corps['system'] == [{'type': 'text', 'text': 'Règle maison.'}]
    assert corps['messages'] == [
        {'role': 'user', 'content': 'Bonjour\n\nEncore moi'},
        {'role': 'assistant', 'content': 'Oui ?'},
        {'role': 'user', 'content': 'Ma question'},
    ]


def test_une_conversation_est_refusee_par_un_fournisseur_qui_ne_sait_pas_la_gerer():
    with pytest.raises(ValueError):
        llm_client.complete('', messages=[{'role': 'user', 'content': 'x'}],
                            provider=llm_client.MistralProvider(), throttled=False)


def test_le_cache_de_prompt_est_optionnel(requetes, monkeypatch):
    envoyees, reponses = requetes
    monkeypatch.setenv('ANTHROPIC_PROMPT_CACHE', 'true')
    reponses.append(_reponse_claude())
    llm_client.complete('x', system='Longue consigne', provider=llm_client.AnthropicProvider(), throttled=False)
    assert envoyees[0]['json']['system'][0]['cache_control'] == {'type': 'ephemeral'}


def test_sans_cle_claude_l_appel_echoue_avant_le_reseau(requetes, monkeypatch):
    envoyees, _ = requetes
    monkeypatch.delenv('ANTHROPIC_API_KEY')
    with pytest.raises(RuntimeError):
        llm_client.complete('x', provider=llm_client.AnthropicProvider(), throttled=False,
                            retry=llm_client.RETRY_NONE)
    assert envoyees == []


# ─── Routage des chats quand Claude est actif ──────────────────────────────

class FauxClaude(llm_client.LLMProvider):
    name = 'anthropic'

    def __init__(self):
        self.appels = []

    def billing_model(self, requested_model):
        return 'claude-haiku-5-5' if llm_client._tier_of_model(requested_model) == 'fast' else 'claude-sonnet-5-5'

    def complete(self, prompt, **kwargs):  # pragma: no cover - non utilisé ici
        raise AssertionError('les chats doivent passer par complete_messages')

    def complete_messages(self, messages, *, model, max_tokens, **kwargs):
        self.appels.append({'messages': messages, 'model': self.billing_model(model), 'max_tokens': max_tokens})
        return llm_client.LLMResponse(text='Réponse Claude', model=self.billing_model(model),
                                      prompt_tokens=50, completion_tokens=5, finish_reason='end_turn')


@pytest.fixture
def faux_claude():
    ancien = llm_client.get_provider()
    faux = FauxClaude()
    llm_client.set_provider(faux)
    yield faux
    llm_client.set_provider(ancien)


def test_l_orchestrateur_passe_par_claude_en_haiku_sans_appeler_openai(faux_claude, monkeypatch):
    import app as application
    monkeypatch.setenv('OPENAI_API_KEY', 'sk-openai-ne-doit-pas-servir')
    monkeypatch.delenv('ORCHESTRATOR_TIER', raising=False)
    import requests
    monkeypatch.setattr(requests, 'post', lambda *a, **k: (_ for _ in ()).throw(AssertionError('OpenAI appelé')))
    resultat = application._call_openai_orchestrator(
        [{'role': 'developer', 'content': 'Consigne'}, {'role': 'user', 'content': 'Question'}],
        600, 'low', user_id='u1', use_web=True, return_metadata=True)
    assert resultat['reply'] == 'Réponse Claude' and resultat['provider'] == 'anthropic'
    assert resultat['usage'] == {'input_tokens': 50, 'output_tokens': 5, 'total_tokens': 55}
    (appel,) = faux_claude.appels
    assert appel['model'] == 'claude-haiku-5-5' and appel['max_tokens'] == 600
    assert "recherche web n'est pas disponible" in appel['messages'][0]['content']


def test_l_orchestrateur_peut_passer_en_sonnet_par_configuration(faux_claude, monkeypatch):
    import app as application
    monkeypatch.setenv('ORCHESTRATOR_TIER', 'deep')
    application._call_openai_orchestrator([{'role': 'user', 'content': 'Q'}], 1500, 'medium')
    assert faux_claude.appels[0]['model'] == 'claude-sonnet-5-5'


def test_le_chat_strategique_passe_par_claude(faux_claude):
    import app as application
    client = application.app.test_client()
    with client.session_transaction() as session:
        session['user_id'] = 'user-42'
    reponse = client.post('/strategy_chat', json={'message': 'Que faire ?', 'history': []})
    assert reponse.status_code == 200 and reponse.get_json()['reply'] == 'Réponse Claude'
    (appel,) = faux_claude.appels
    assert appel['model'] == 'claude-haiku-5-5'
    assert appel['messages'][-1]['role'] == 'user'
