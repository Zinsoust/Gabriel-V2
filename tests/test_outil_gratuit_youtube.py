"""Outil gratuit : analyse de 50 commentaires YouTube, limites et garde-fous."""
import json
import os

os.environ.setdefault("FLASK_SECRET_KEY", "test-secret-seo-0123456789abcdef")
os.environ.setdefault("MISTRAL_API_KEY", "test-key")
os.environ.setdefault("NLP_PRELOAD", "false")

import pytest

from outils import stockage, youtube_gratuit as yg


@pytest.fixture(autouse=True)
def stockage_isole(tmp_path, monkeypatch):
    monkeypatch.setattr(stockage, "_FICHIER", str(tmp_path / "runs.json"))
    monkeypatch.setattr(stockage, "_FICHIER_CONTACTS", str(tmp_path / "leads.json"))
    monkeypatch.setattr(stockage, "_client", lambda: None)
    monkeypatch.delenv("GABRIEL_PROVIDER_COST_GUARD_ENABLED", raising=False)


def _commentaires(n=40):
    return [{"text": f"Commentaire {i} : trop cher pour moi mais super contenu", "likes": i} for i in range(n)]


def _llm_ok(prompt, **kw):
    assert kw["tier"] == "fast"
    return json.dumps({
        "synthese": "L'audience aime le contenu mais trouve l'offre chère.",
        "emotions": [{"emotion": "admiration", "part": "majoritaire"}, {"emotion": "frustration", "part": "fréquente"},
                     {"emotion": "espoir", "part": "présente"}, {"emotion": "en trop", "part": "présente"}],
        "attentes": ["Un prix plus accessible", "Plus de vidéos", "Des exemples"],
        "objection": "Le prix",
        "citations": ["trop cher pour moi mais super contenu", "phrase inventée par l'IA"],
    })


def _parse(texte, label=""):
    return json.loads(texte)


def test_analyse_rend_un_apercu_avec_des_citations_verifiees():
    vu = {}

    def collecter(url, max_comments):
        vu["max"] = max_comments
        return _commentaires(), {"title": "Ma vidéo", "canonical_url": "https://www.youtube.com/watch?v=abc"}

    r = yg.analyser("https://youtu.be/abc", collecter, _llm_ok, _parse)
    assert vu["max"] == 50
    assert len(r["emotions"]) == 3 and r["objection"] == "Le prix"
    assert r["citations"] == ["trop cher pour moi mais super contenu"]  # la citation inventée est écartée
    assert r["nb_commentaires_lus"] == 40


def test_trop_peu_de_commentaires_ne_consomme_pas_d_ia():
    def llm(*a, **k):
        raise AssertionError("aucun appel d'IA attendu")
    with pytest.raises(yg.RefusOutil) as refus:
        yg.analyser("u", lambda url, max_comments: (_commentaires(5), {}), llm, _parse)
    assert refus.value.code == "trop_peu_de_commentaires"


def test_une_analyse_par_jour_et_par_email(monkeypatch):
    jour = "2026-12-24"
    eh, ih = yg.verifier_limites("a@exemple.fr", "1.2.3.4", jour)
    stockage.enregistrer(yg.OUTIL, jour, email_hash=eh, ip_hash=ih, cible="x")
    with pytest.raises(yg.RefusOutil) as refus:
        yg.verifier_limites("A@Exemple.fr ", "5.6.7.8", jour)
    assert refus.value.code == "deja_utilise_aujourdhui"
    yg.verifier_limites("a@exemple.fr", "1.2.3.4", "2026-12-25")  # le lendemain, c'est reparti


def test_trois_analyses_par_jour_et_par_reseau_et_plafond_global(monkeypatch):
    jour = "2026-12-24"
    for i in range(3):
        stockage.enregistrer(yg.OUTIL, jour, email_hash=stockage.empreinte(f"p{i}@x.fr"),
                             ip_hash=stockage.empreinte("9.9.9.9"), cible="x")
    with pytest.raises(yg.RefusOutil):
        yg.verifier_limites("nouveau@x.fr", "9.9.9.9", jour)
    monkeypatch.setenv("GABRIEL_OUTIL_GRATUIT_MAX_JOUR", "3")
    with pytest.raises(yg.RefusOutil) as refus:
        yg.verifier_limites("autre@x.fr", "8.8.8.8", jour)
    assert refus.value.code == "victime_de_son_succes"


def test_les_adresses_ne_sont_stockees_qu_en_empreinte_sauf_consentement():
    jour = "2026-12-24"
    stockage.enregistrer(yg.OUTIL, jour, email_hash=stockage.empreinte("x@y.fr"),
                         ip_hash=stockage.empreinte("1.1.1.1"), cible="u")
    contenu = open(stockage._FICHIER, encoding="utf-8").read()
    assert "x@y.fr" not in contenu and "1.1.1.1" not in contenu
    stockage.enregistrer_contact(yg.OUTIL, "X@Y.fr")
    assert "x@y.fr" in open(stockage._FICHIER_CONTACTS, encoding="utf-8").read()


def test_sans_compte_interne_le_plafond_de_cout_refuse(monkeypatch):
    monkeypatch.setenv("GABRIEL_PROVIDER_COST_GUARD_ENABLED", "true")
    monkeypatch.delenv("GABRIEL_OUTIL_GRATUIT_USER_ID", raising=False)
    import core.provider_cost_guard as guard
    monkeypatch.setattr(guard, "provider_cost_guard_enabled", lambda *a, **k: True)
    with pytest.raises(yg.RefusOutil) as refus:
        yg._operation_financiere()
    assert refus.value.code == "outil_indisponible"


@pytest.fixture()
def client():
    import app as gabriel
    return gabriel.app.test_client()


def test_la_page_est_publique_indexable_et_dans_le_plan_du_site(client):
    r = client.get(yg.CHEMIN)
    assert r.status_code == 200 and "X-Robots-Tag" not in r.headers
    html = r.get_data(as_text=True)
    assert 'rel="canonical"' in html and "Que pense vraiment votre audience" in html
    assert yg.CHEMIN in client.get("/sitemap.xml").get_data(as_text=True)


def test_la_route_refuse_un_email_invalide_sans_rien_appeler(client):
    r = client.post(yg.CHEMIN + "/analyser", json={"url": "https://youtu.be/abc", "email": "pas-un-email"})
    assert r.status_code == 400 and r.get_json()["error_code"] == "email_invalide"


def test_la_route_complete(client, monkeypatch):
    import services.scraper as scraper
    from core import llm_client
    monkeypatch.setattr(scraper, "scrape_youtube",
                        lambda url, max_comments: (_commentaires(), {"title": "T", "canonical_url": url}))
    monkeypatch.setattr(llm_client, "complete_text", lambda prompt, **kw: _llm_ok(prompt, **kw))
    corps = {"url": "https://youtu.be/abc", "email": "test@exemple.fr", "consentement": True}
    r = client.post(yg.CHEMIN + "/analyser", json=corps)
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["resultat"]["objection"] == "Le prix"
    r2 = client.post(yg.CHEMIN + "/analyser", json=corps)
    assert r2.status_code == 429
