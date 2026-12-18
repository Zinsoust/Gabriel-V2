"""Lecture complète : l'IA lit aussi les commentaires hors sélection détaillée."""
import json

import pytest

from core import analyzer, lecture_complete as lc


def _commentaires(n):
    return [{"text": f"Commentaire {i} : je cherche un prix plus bas", "likes": i} for i in range(n)]


def _faux_llm(appels):
    def llm(prompt, max_tokens=0, fast=False, label=""):
        appels.append({"fast": fast, "label": label, "prompt": prompt})
        return json.dumps({
            "themes": [{"theme": "Prix trop élevé", "nb": 10}],
            "besoins": ["Un prix plus bas"],
            "objections": ["Trop cher"],
            "desirs": [],
            "questions": ["Y a-t-il une réduction ?"],
            "citations": ["je cherche un prix plus bas", "citation inventée qui n'existe pas"],
        })
    return llm


def _parse(texte, label=""):
    return json.loads(texte)


def test_lit_tout_le_reste_par_paquets_avec_le_palier_rapide(monkeypatch):
    monkeypatch.setenv("GABRIEL_LECTURE_PAQUET", "50")
    comments = _commentaires(180)
    layer1 = [{"is_spam": False}] * 180
    filtered = [(c, 0.0) for c in comments[:30]]
    appels = []
    section, nb = lc.lire_le_reste(comments, layer1, filtered, "Une vidéo", _faux_llm(appels), _parse)
    assert nb == 150  # 180 - 30 déjà lus en détail
    assert len(appels) == 3 and all(a["fast"] for a in appels)
    assert "Prix trop élevé (30)" in section  # 10 par paquet, additionnés
    assert "Trop cher" in section
    # une citation absente des commentaires est écartée
    assert "je cherche un prix plus bas" in section and "inventée" not in section


def test_exclut_le_spam_et_la_selection():
    comments = _commentaires(5)
    layer1 = [{"is_spam": i == 0} for i in range(5)]
    reste = lc.commentaires_restants(comments, layer1, [(comments[1], 0.2)])
    assert reste == comments[2:]


def test_plafond_de_paquets(monkeypatch):
    monkeypatch.setenv("GABRIEL_LECTURE_PAQUET", "20")
    monkeypatch.setenv("GABRIEL_LECTURE_MAX_PAQUETS", "2")
    comments = _commentaires(500)
    appels = []
    _, nb = lc.lire_le_reste(comments, [{}] * 500, [], "", _faux_llm(appels), _parse)
    assert nb == 40 and len(appels) == 2


def test_desactivable_et_non_bloquant(monkeypatch):
    comments = _commentaires(50)
    monkeypatch.setenv("GABRIEL_LECTURE_COMPLETE", "false")
    assert lc.lire_le_reste(comments, [{}] * 50, [], "", _faux_llm([]), _parse) == ("", 0)
    monkeypatch.setenv("GABRIEL_LECTURE_COMPLETE", "true")

    def en_panne(*a, **k):
        raise RuntimeError("fournisseur indisponible")
    assert lc.lire_le_reste(comments, [{}] * 50, [], "", en_panne, _parse) == ("", 0)


def test_le_plafond_de_cout_n_est_pas_avale():
    from core.provider_cost_guard import FinancialGuardError

    def bloque(*a, **k):
        raise FinancialGuardError("budget atteint")
    with pytest.raises(FinancialGuardError):
        lc.lire_le_reste(_commentaires(30), [{}] * 30, [], "", bloque, _parse)


def test_l_analyse_principale_recoit_la_lecture_et_le_compteur_total(monkeypatch, deterministic_vader):
    prompts = []

    def llm(prompt, max_tokens=5000, fast=False, label="", json_mode=True):
        prompts.append((label, prompt))
        if label == "lecture_complete":
            return json.dumps({"themes": [{"theme": "Livraison lente", "nb": 4}], "besoins": [],
                               "objections": [], "desirs": [], "questions": [], "citations": []})
        return '{"placeholder": true}'

    monkeypatch.setattr(analyzer, "call_llm", llm)
    monkeypatch.setattr(analyzer, "_NLP_AVAILABLE", False)
    monkeypatch.setattr(analyzer, "LECTURE_IA_MAX", 80)
    comments = [{"text": f"Avis numéro {i}, la livraison est lente", "likes": i % 7} for i in range(130)]
    res = analyzer.analyze_comments(comments, title="Sujet")
    meta = res["meta"]
    assert meta["commentaires_lus_en_synthese"] > 0
    assert meta["commentaires_lus_par_ia_total"] == meta["commentaires_lus_par_ia"] + meta["commentaires_lus_en_synthese"]
    assert meta["commentaires_lus_par_ia_total"] <= meta["commentaires_analyses"]
    assert any("Livraison lente (4)" in p for label, p in prompts if label != "lecture_complete")
