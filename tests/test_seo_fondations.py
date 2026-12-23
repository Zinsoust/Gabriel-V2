"""Fondations SEO : plan du site, robots.txt, canonique, noindex hors registre."""
import os

os.environ.setdefault("FLASK_SECRET_KEY", "test-secret-seo-0123456789abcdef")
os.environ.setdefault("MISTRAL_API_KEY", "test-key")
os.environ.setdefault("NLP_PRELOAD", "false")
import pytest
from flask import Flask, render_template_string

import seo
from seo import pages as registre


@pytest.fixture()
def client(monkeypatch):
    import app as gabriel
    monkeypatch.setenv("GABRIEL_SITE_URL", "https://www.gabriel.example")
    return gabriel.app.test_client()


def test_sitemap_liste_les_pages_publiques_avec_l_adresse_officielle(client):
    r = client.get("/sitemap.xml")
    assert r.status_code == 200 and r.mimetype == "application/xml"
    xml = r.get_data(as_text=True)
    assert "<loc>https://www.gabriel.example/</loc>" in xml
    assert "<loc>https://www.gabriel.example/tarifs</loc>" in xml
    assert "/orchestrateur" not in xml and "/profil" not in xml


def test_robots_bloque_l_application_et_annonce_le_plan_du_site(client):
    txt = client.get("/robots.txt").get_data(as_text=True)
    assert "Sitemap: https://www.gabriel.example/sitemap.xml" in txt
    assert "Disallow: /api/" in txt and "Disallow: /dossiers" in txt


@pytest.mark.parametrize("chemin", ["/", "/tarifs", "/en-savoir-plus"])
def test_pages_publiques_indexables_avec_canonique(client, chemin):
    r = client.get(chemin)
    html = r.get_data(as_text=True)
    assert r.status_code == 200
    attendu = "https://www.gabriel.example" + ("/" if chemin == "/" else chemin)
    assert f'<link rel="canonical" href="{attendu}">' in html
    assert "X-Robots-Tag" not in r.headers


def test_la_canonique_ignore_les_parametres_de_suivi(client):
    html = client.get("/tarifs?utm_source=x&ref=y").get_data(as_text=True)
    assert '<link rel="canonical" href="https://www.gabriel.example/tarifs">' in html


def test_une_page_hors_registre_est_noindex(client):
    r = client.get("/login")
    if r.status_code == 200 and r.mimetype == "text/html":
        assert "noindex" in r.headers.get("X-Robots-Tag", "")


def test_un_nouvel_outil_s_ajoute_au_plan_du_site_sans_autre_reglage():
    app = Flask(__name__)
    registre.clear_registry_for_tests()
    try:
        seo.init_app(app, pages=[])

        @app.route("/outils/analyse-commentaires-youtube")
        def outil():
            return render_template_string("{% include '_seo_head.html' %}")

        app.jinja_loader = __import__("jinja2").FileSystemLoader("templates")
        c = app.test_client()
        assert "noindex" in c.get("/outils/analyse-commentaires-youtube").headers["X-Robots-Tag"]
        seo.register_page(seo.PublicPage(
            path="/outils/analyse-commentaires-youtube/", kind="tool",
            title="Analyse gratuite de commentaires YouTube",
            description="Découvrez ce que pense votre audience.", priority=0.9))
        r = c.get("/outils/analyse-commentaires-youtube")
        assert "X-Robots-Tag" not in r.headers
        assert 'rel="canonical" href="http://localhost/outils/analyse-commentaires-youtube"' in r.get_data(as_text=True)
        assert "analyse-commentaires-youtube" in c.get("/sitemap.xml").get_data(as_text=True)
    finally:
        registre.clear_registry_for_tests()
        registre.register_pages(registre.DEFAULT_PAGES)


def test_une_page_sans_description_est_refusee():
    with pytest.raises(ValueError):
        registre.register_page(registre.PublicPage(path="/x", title="X", description=" "))
