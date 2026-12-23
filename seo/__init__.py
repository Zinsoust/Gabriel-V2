"""Module SEO de l'écosystème Gabriel.

``init_app(app)`` branche sur une application Flask :
  - /robots.txt et /sitemap.xml, générés depuis le registre (seo.pages) ;
  - ``seo_head()`` dans les gabarits : balise canonique, balises de partage
    et consigne d'indexation pour la page courante (gabarit _seo_head.html) ;
  - l'en-tête ``X-Robots-Tag: noindex`` sur toute page HTML absente du registre.

Le module ne dépend pas du reste de Gabriel : un autre outil de l'écosystème
peut le réutiliser tel quel, et l'agent SEO ajoutera ses pages au registre.
"""
from __future__ import annotations

from xml.sax.saxutils import escape

from flask import Blueprint, Response, request

from seo.pages import (
    DEFAULT_PAGES,
    PublicPage,
    all_pages,
    canonical_url,
    page_for,
    register_page,
    register_pages,
)

__all__ = ["init_app", "register_page", "register_pages", "PublicPage", "page_for", "all_pages"]

seo_bp = Blueprint("seo", __name__)

# Chemins jamais explorés : l'application connectée et les points techniques.
DISALLOW = [
    "/api/", "/analyze", "/status/", "/history", "/historique", "/mes-analyses",
    "/mes-strategies", "/strategies", "/dossiers", "/profil", "/account/", "/creator/",
    "/export/", "/voice/", "/usage", "/credits", "/upgrade", "/orchestrateur",
    "/psychologue", "/stratege", "/createur", "/studio/", "/m/", "/feedback",
]
_TECHNICAL = ("/static/", "/robots.txt", "/sitemap.xml", "/health")


def _base() -> str:
    return request.host_url.rstrip("/")


@seo_bp.route("/robots.txt")
def robots_txt():
    lines = ["User-agent: *", "Allow: /"]
    lines += [f"Disallow: {chemin}" for chemin in DISALLOW]
    lines += ["", f"Sitemap: {canonical_url('/sitemap.xml', _base())}", ""]
    return Response("\n".join(lines), mimetype="text/plain")


@seo_bp.route("/sitemap.xml")
def sitemap_xml():
    entrees = []
    for page in all_pages():
        morceaux = [f"<loc>{escape(canonical_url(page.path, _base()))}</loc>"]
        if page.lastmod:
            morceaux.append(f"<lastmod>{escape(page.lastmod)}</lastmod>")
        morceaux.append(f"<changefreq>{escape(page.changefreq)}</changefreq>")
        morceaux.append(f"<priority>{page.priority:.1f}</priority>")
        for langue, chemin in sorted(page.alternates.items()):
            morceaux.append(
                f'<xhtml:link rel="alternate" hreflang="{escape(langue)}" '
                f'href="{escape(canonical_url(chemin, _base()))}"/>'
            )
        entrees.append("<url>" + "".join(morceaux) + "</url>")
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:xhtml="http://www.w3.org/1999/xhtml">'
        + "".join(entrees)
        + "</urlset>"
    )
    return Response(xml, mimetype="application/xml")


def seo_head() -> dict:
    """Données SEO de la page courante, pour le gabarit _seo_head.html."""
    page = page_for(request.path)
    if page is None:
        return {"indexable": False}
    return {
        "indexable": True,
        "canonical": canonical_url(page.path, _base()),
        "title": page.title,
        "description": page.description,
        "lang": page.lang,
        "alternates": {
            langue: canonical_url(chemin, _base()) for langue, chemin in page.alternates.items()
        },
    }


def _noindex_hors_registre(response):
    if request.method != "GET" or request.path.startswith(_TECHNICAL):
        return response
    if not (response.mimetype or "").startswith("text/html"):
        return response
    if page_for(request.path) is None:
        response.headers.setdefault("X-Robots-Tag", "noindex, nofollow")
    return response


def init_app(app, pages=None) -> None:
    register_pages(DEFAULT_PAGES if pages is None else pages)
    app.register_blueprint(seo_bp)
    app.context_processor(lambda: {"seo_head": seo_head})
    app.after_request(_noindex_hors_registre)
