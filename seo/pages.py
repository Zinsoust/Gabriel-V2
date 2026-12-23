"""Registre des pages publiques de Gabriel : la source unique du référencement.

Le plan du site (/sitemap.xml), l'adresse officielle de chaque page (balise
canonique), les balises de partage et la règle « indexable ou non » lisent
toutes ce registre. Un nouvel outil de l'écosystème (outil gratuit, page
fonctionnalité, article écrit par l'agent SEO) s'y ajoute avec
``register_page`` : il entre alors dans le plan du site sans autre réglage.

Toute page absente du registre est servie avec ``X-Robots-Tag: noindex`` :
l'application connectée (analyses, dossiers, profil) ne doit jamais
apparaître dans Google.

Réglage : GABRIEL_SITE_URL, l'adresse publique officielle, par exemple
https://www.gabriel.ai. Tant qu'elle n'est pas posée, l'adresse de la requête
sert de base, ce qui convient aux tests mais pas au référencement.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from datetime import date
from typing import Iterable


@dataclass(frozen=True)
class PublicPage:
    path: str
    title: str
    description: str
    priority: float = 0.5
    changefreq: str = "monthly"
    lastmod: str | None = None  # AAAA-MM-JJ
    kind: str = "page"  # page | feature | tool | article | glossary | comparison
    lang: str = "fr"
    alternates: dict[str, str] = field(default_factory=dict)  # langue → chemin


_PAGES: dict[str, PublicPage] = {}


def normalise_path(path: str) -> str:
    """Forme unique d'un chemin : minuscules, un seul slash initial, pas de slash final (sauf « / »)."""
    path = "/" + (path or "").split("?", 1)[0].split("#", 1)[0].strip().lstrip("/")
    path = path.lower()
    return path.rstrip("/") or "/"


def register_page(page: PublicPage) -> PublicPage:
    if not page.title.strip() or not page.description.strip():
        raise ValueError(f"Page publique sans titre ou description : {page.path}")
    if not 0.0 <= page.priority <= 1.0:
        raise ValueError(f"Priorité hors de 0..1 : {page.path}")
    page = PublicPage(**{**page.__dict__, "path": normalise_path(page.path)})
    _PAGES[page.path] = page
    return page


def register_pages(pages: Iterable[PublicPage]) -> None:
    for page in pages:
        register_page(page)


def page_for(path: str) -> PublicPage | None:
    return _PAGES.get(normalise_path(path))


def all_pages() -> list[PublicPage]:
    return sorted(_PAGES.values(), key=lambda p: (-p.priority, p.path))


def site_url(fallback: str = "") -> str:
    return (os.environ.get("GABRIEL_SITE_URL") or fallback or "").strip().rstrip("/")


def canonical_url(path: str, fallback_base: str = "") -> str:
    base = site_url(fallback_base)
    path = normalise_path(path)
    return base + ("/" if path == "/" else path)


def clear_registry_for_tests() -> None:
    _PAGES.clear()


# ── Pages publiques existantes ────────────────────────────────────────────────
# Les pages fonctionnalités, outils gratuits, glossaire et articles viendront
# s'ajouter ici (ou depuis leur propre module) au fil du plan SEO.
DEFAULT_PAGES = [
    PublicPage(
        path="/",
        title="Gabriel · Comprendre son audience, décider, créer",
        description=(
            "Gabriel analyse les commentaires de votre audience (YouTube, TikTok, Instagram), "
            "en tire une stratégie et rédige le contenu qui y répond. En français."
        ),
        priority=1.0,
        changefreq="weekly",
        lastmod=str(date(2026, 12, 24)),
    ),
    PublicPage(
        path="/tarifs",
        title="Tarifs Gabriel · Solo, Pro et Entreprise",
        description=(
            "Les offres Gabriel : abonnement mensuel avec crédits rechargés chaque mois, "
            "et une offre Entreprise sur devis."
        ),
        priority=0.9,
        changefreq="monthly",
        lastmod=str(date(2026, 12, 24)),
    ),
    PublicPage(
        path="/en-savoir-plus",
        title="Comment fonctionne Gabriel · Analyse d'audience, stratégie et contenu",
        description=(
            "Le Psychologue analyse votre audience, Ariane construit la stratégie, Thomas rédige "
            "le contenu : découvrez la méthode Gabriel, de la preuve au livrable."
        ),
        priority=0.8,
        changefreq="monthly",
        lastmod=str(date(2026, 12, 24)),
    ),
]
