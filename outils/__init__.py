"""Outils de l'écosystème Gabriel (outils gratuits et pages publiques associées).

Chaque outil est un module qui fournit un Blueprint Flask (``bp``) et sa page
SEO (``PAGE_SEO``). ``init_app`` les branche et les ajoute au registre SEO :
un nouvel outil s'ajoute à la liste ``OUTILS`` et rien d'autre.
"""
from __future__ import annotations

import seo


def _outils():
    from outils import youtube_gratuit
    return [youtube_gratuit]


def init_app(app) -> None:
    for module in _outils():
        app.register_blueprint(module.bp)
        seo.register_page(module.PAGE_SEO)
