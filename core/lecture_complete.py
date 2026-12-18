"""Lecture complète des commentaires par le palier rapide.

L'analyse principale lit en détail une sélection (LECTURE_IA_MAX, 80 commentaires).
Avant ce module, les autres commentaires collectés n'étaient vus que par les
mesures sans IA (sentiment, émotions, mots fréquents) : une objection exprimée
par 15 personnes hors sélection pouvait disparaître de l'analyse.

Ici, le palier rapide (Haiku avec LLM_PROVIDER=anthropic) lit tous les autres
commentaires valides par paquets, et en tire thèmes, besoins, objections et
citations. Le code fusionne les paquets ; l'analyse principale reçoit cette
synthèse en plus de sa sélection détaillée.

Réglages (variables d'environnement) :
  GABRIEL_LECTURE_COMPLETE      « false » pour désactiver (activé par défaut)
  GABRIEL_LECTURE_PAQUET        commentaires par paquet (défaut 200)
  GABRIEL_LECTURE_MAX_PAQUETS   plafond de paquets par analyse (défaut 25, soit 5 000)

Tout échec est non bloquant : l'analyse continue avec sa sélection habituelle.
"""
from __future__ import annotations

import os
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

from core.provider_cost_guard import FinancialGuardError, submit_with_financial_context
from core.security import wrap_untrusted_content

PAQUET_DEFAUT = 200
MAX_PAQUETS_DEFAUT = 25
PARALLELE_MAX = 4
_CATEGORIES = ("besoins", "objections", "desirs", "questions")


def _entier_env(nom: str, defaut: int, minimum: int = 1) -> int:
    try:
        return max(minimum, int(os.environ.get(nom, defaut)))
    except (TypeError, ValueError):
        return defaut


def est_active() -> bool:
    return os.environ.get("GABRIEL_LECTURE_COMPLETE", "true").strip().lower() not in {"0", "false", "non", "off"}


def commentaires_restants(comments: list[dict], layer1: list[dict], filtered: list[tuple]) -> list[dict]:
    """Commentaires valides (hors spam) que la sélection détaillée n'a pas retenus."""
    deja_lus = {id(c) for c, _ in filtered}
    paires = list(zip(comments, layer1))
    valides = [c for c, sig in paires if not sig.get("is_spam")] or [c for c, _ in paires]
    return [c for c in valides if id(c) not in deja_lus and str(c.get("text") or "").strip()]


def _nettoyer(texte: Any, limite: int = 300) -> str:
    texte = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(texte or ""))
    return re.sub(r"\s+", " ", texte.replace('"', "'")).strip()[:limite]


def _prompt_paquet(paquet: list[dict], sujet: str) -> str:
    lignes = "\n".join(f"- [likes:{c.get('likes', 0)}] {_nettoyer(c.get('text'))}" for c in paquet)
    return f"""Tu lis des commentaires d'audience sur : {_nettoyer(sujet, 200) or 'un contenu en ligne'}.
Relève ce que ces {len(paquet)} commentaires disent vraiment, sans interpréter au-delà du texte.

{wrap_untrusted_content(lignes)}

Réponds en JSON strict, en français :
{{"themes": [{{"theme": "intitulé court", "nb": nombre de commentaires concernés}}],
 "besoins": ["besoin exprimé"], "objections": ["objection ou frein exprimé"],
 "desirs": ["désir ou aspiration"], "questions": ["question posée par l'audience"],
 "citations": ["citation exacte, courte et représentative"]}}
Au plus 8 thèmes, 5 éléments par liste et 5 citations. Les citations sont recopiées mot pour mot.
Une liste vide vaut mieux qu'un élément inventé."""


def _lire_paquet(paquet: list[dict], sujet: str, llm: Callable, parse: Callable) -> dict | None:
    try:
        brut = llm(_prompt_paquet(paquet, sujet), max_tokens=1500, fast=True, label="lecture_complete")
        donnees = parse(brut, label="lecture_complete")
        return donnees if isinstance(donnees, dict) else None
    except FinancialGuardError:
        raise
    except Exception as exc:  # non bloquant : un paquet perdu n'arrête pas l'analyse
        print(f"[GABRIEL] Lecture complète : paquet ignoré ({type(exc).__name__})")
        return None


def _normaliser(texte: Any) -> str:
    return re.sub(r"\s+", " ", str(texte or "").strip().lower())


def fusionner(resultats: list[dict], textes_source: set[str]) -> dict:
    """Fusionne les paquets : thèmes additionnés, listes dédoublonnées par fréquence."""
    themes: Counter = Counter()
    libelles: dict[str, str] = {}
    for res in resultats:
        for t in res.get("themes") or []:
            if not isinstance(t, dict):
                continue
            libelle = _nettoyer(t.get("theme"), 80)
            if not libelle:
                continue
            cle = _normaliser(libelle)
            libelles.setdefault(cle, libelle)
            try:
                themes[cle] += max(0, int(t.get("nb") or 0))
            except (TypeError, ValueError):
                themes[cle] += 0
    fusion: dict[str, Any] = {
        "themes": [{"theme": libelles[k], "nb": n} for k, n in themes.most_common(12)],
    }
    for cat in _CATEGORIES:
        compte: Counter = Counter()
        premier: dict[str, str] = {}
        for res in resultats:
            for item in res.get(cat) or []:
                texte = _nettoyer(item, 160)
                if texte:
                    cle = _normaliser(texte)
                    premier.setdefault(cle, texte)
                    compte[cle] += 1
        fusion[cat] = [premier[k] for k, _ in compte.most_common(8)]
    # Une citation n'est gardée que si elle figure vraiment dans un commentaire lu.
    citations = []
    for res in resultats:
        for cit in res.get("citations") or []:
            texte = _nettoyer(cit, 200)
            if texte and any(_normaliser(texte) in source for source in textes_source) and texte not in citations:
                citations.append(texte)
    fusion["citations"] = citations[:8]
    return fusion


def lire_le_reste(comments: list[dict], layer1: list[dict], filtered: list[tuple], sujet: str,
                  llm: Callable, parse: Callable) -> tuple[str, int]:
    """Lit les commentaires hors sélection. Retourne (section de prompt, nombre lu)."""
    if not est_active():
        return "", 0
    reste = commentaires_restants(comments, layer1, filtered)
    if not reste:
        return "", 0
    taille = _entier_env("GABRIEL_LECTURE_PAQUET", PAQUET_DEFAUT, minimum=20)
    max_paquets = _entier_env("GABRIEL_LECTURE_MAX_PAQUETS", MAX_PAQUETS_DEFAUT)
    reste = sorted(reste, key=lambda c: c.get("likes", 0) or 0, reverse=True)[: taille * max_paquets]
    paquets = [reste[i:i + taille] for i in range(0, len(reste), taille)]
    with ThreadPoolExecutor(max_workers=min(PARALLELE_MAX, len(paquets))) as pool:
        futures = [submit_with_financial_context(pool, _lire_paquet, p, sujet, llm, parse) for p in paquets]
        lus = [(p, f.result()) for p, f in zip(paquets, futures)]
    reussis = [(p, r) for p, r in lus if r]
    if not reussis:
        return "", 0
    nb_lus = sum(len(p) for p, _ in reussis)
    sources = {_normaliser(c.get("text")) for p, _ in reussis for c in p}
    fusion = fusionner([r for _, r in reussis], sources)
    return formater_section(fusion, nb_lus), nb_lus


def formater_section(fusion: dict, nb_lus: int) -> str:
    def liste(cat: str) -> str:
        return " | ".join(fusion.get(cat) or []) or "—"

    themes = " | ".join(f"{t['theme']} ({t['nb']})" for t in fusion.get("themes") or []) or "—"
    citations = "\n".join(f"  « {c} »" for c in fusion.get("citations") or []) or "  —"
    return f"""
LECTURE COMPLÈTE DES AUTRES COMMENTAIRES ({nb_lus} commentaires hors sélection, lus par paquets) :
Thèmes récurrents (nombre de commentaires) : {themes}
Besoins exprimés : {liste('besoins')}
Objections et freins : {liste('objections')}
Désirs et aspirations : {liste('desirs')}
Questions de l'audience : {liste('questions')}
Citations représentatives :
{citations}
→ Croise cette lecture avec les commentaires sélectionnés ci-dessous : un thème présent dans les deux est
un signal fort ; un thème présent seulement ici montre une partie de l'audience que la sélection ne couvre pas.
"""
