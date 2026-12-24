"""Compteurs d'usage des outils gratuits : une analyse par jour et par personne.

Supabase (table gabriel_free_tool_runs) quand elle est disponible, sinon un
fichier local data/free_tool_runs.json. Les adresses e-mail et IP ne sont
stockées que sous forme d'empreinte (SHA-256 salée) : elles servent à compter,
pas à identifier. Une adresse en clair n'est gardée que si la personne a coché
la case pour recevoir des conseils (table gabriel_free_tool_leads).
"""
from __future__ import annotations

import hashlib
import json
import os
import threading
from datetime import datetime, timezone

_BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_FICHIER = os.path.join(_BASE, "data", "free_tool_runs.json")
_FICHIER_CONTACTS = os.path.join(_BASE, "data", "free_tool_leads.json")
_VERROU = threading.Lock()
T_RUNS = "gabriel_free_tool_runs"
T_LEADS = "gabriel_free_tool_leads"


def empreinte(valeur: str) -> str:
    sel = os.environ.get("GABRIEL_OUTIL_GRATUIT_SEL") or os.environ.get("FLASK_SECRET_KEY", "")
    return hashlib.sha256(f"{sel}:{(valeur or '').strip().lower()}".encode("utf-8")).hexdigest()


def jour_utc(maintenant: datetime | None = None) -> str:
    return (maintenant or datetime.now(timezone.utc)).strftime("%Y-%m-%d")


def _client():
    try:
        from api import db
        return db._supabase
    except Exception:
        return None


def _lire_fichier(chemin: str) -> list:
    try:
        with open(chemin, "r", encoding="utf-8") as f:
            return json.load(f) or []
    except (OSError, ValueError):
        return []


def _ecrire_fichier(chemin: str, lignes: list) -> None:
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    tmp = chemin + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(lignes, f, ensure_ascii=False)
    os.replace(tmp, chemin)


def compter(outil: str, jour: str, *, email_hash: str | None = None, ip_hash: str | None = None) -> int:
    """Nombre d'analyses du jour pour cet outil (filtré par personne si demandé)."""
    sb = _client()
    if sb is not None:
        try:
            q = sb.table(T_RUNS).select("id", count="exact").eq("tool", outil).eq("day", jour)
            if email_hash:
                q = q.eq("email_hash", email_hash)
            if ip_hash:
                q = q.eq("ip_hash", ip_hash)
            res = q.execute()
            return int(res.count if res.count is not None else len(res.data or []))
        except Exception as exc:
            print(f"[OUTILS] compteur Supabase indisponible, repli fichier : {type(exc).__name__}")
    with _VERROU:
        lignes = _lire_fichier(_FICHIER)
    return sum(
        1 for l in lignes
        if l.get("tool") == outil and l.get("day") == jour
        and (not email_hash or l.get("email_hash") == email_hash)
        and (not ip_hash or l.get("ip_hash") == ip_hash)
    )


def enregistrer(outil: str, jour: str, *, email_hash: str, ip_hash: str, cible: str) -> None:
    ligne = {
        "tool": outil, "day": jour, "email_hash": email_hash, "ip_hash": ip_hash,
        "target": (cible or "")[:200], "created_at": datetime.now(timezone.utc).isoformat(),
    }
    sb = _client()
    if sb is not None:
        try:
            sb.table(T_RUNS).insert(ligne).execute()
            return
        except Exception as exc:
            print(f"[OUTILS] enregistrement Supabase indisponible, repli fichier : {type(exc).__name__}")
    with _VERROU:
        lignes = _lire_fichier(_FICHIER)
        lignes.append(ligne)
        _ecrire_fichier(_FICHIER, lignes[-5000:])


def enregistrer_contact(outil: str, email: str) -> None:
    """Seulement après consentement explicite (case cochée par la personne)."""
    ligne = {
        "tool": outil, "email": email.strip().lower()[:254],
        "consent_at": datetime.now(timezone.utc).isoformat(),
        "consent_text": "Recevoir des conseils de Gabriel par e-mail",
    }
    sb = _client()
    if sb is not None:
        try:
            sb.table(T_LEADS).upsert(ligne, on_conflict="email").execute()
            return
        except Exception as exc:
            print(f"[OUTILS] contact Supabase indisponible, repli fichier : {type(exc).__name__}")
    with _VERROU:
        lignes = [l for l in _lire_fichier(_FICHIER_CONTACTS) if l.get("email") != ligne["email"]]
        lignes.append(ligne)
        _ecrire_fichier(_FICHIER_CONTACTS, lignes)
