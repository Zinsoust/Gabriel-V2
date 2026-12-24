"""Outil gratuit : aperçu de ce que pense l'audience d'une vidéo YouTube.

Le visiteur colle un lien et son e-mail ; Gabriel lit 50 commentaires et rend
les émotions dominantes, les attentes, la principale objection et deux
citations vérifiées, puis invite à découvrir l'analyse complète.

Garde-fous :
  - 1 analyse par jour et par e-mail, 3 par jour et par adresse IP ;
  - un plafond global par jour (GABRIEL_OUTIL_GRATUIT_MAX_JOUR, défaut 100) ;
  - avec le plafond de coût activé, l'analyse est débitée sur un compte interne
    (GABRIEL_OUTIL_GRATUIT_USER_ID, opération « outil_gratuit ») : sans ce
    compte, l'outil refuse plutôt que de dépenser sans contrôle ;
  - palier rapide (Haiku avec LLM_PROVIDER=anthropic), une seule requête d'IA.
"""
from __future__ import annotations

import os
import re
import uuid

from flask import Blueprint, jsonify, render_template, request

from core.security import rate_limit, wrap_untrusted_content
from outils import stockage
from seo import PublicPage

OUTIL = "youtube_commentaires"
CHEMIN = "/outils/analyse-commentaires-youtube"
NB_COMMENTAIRES = 50
MIN_COMMENTAIRES = 10
_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[a-z]{2,24}$", re.I)

PAGE_SEO = PublicPage(
    path=CHEMIN,
    kind="tool",
    title="Analyse gratuite des commentaires YouTube · Gabriel",
    description=(
        "Collez le lien d'une vidéo YouTube : Gabriel lit les commentaires et vous montre "
        "les émotions, les attentes et les objections de votre audience. Gratuit, en français."
    ),
    priority=0.9,
    changefreq="weekly",
    lastmod="2026-12-24",
)

bp = Blueprint("outil_youtube_gratuit", __name__)


class RefusOutil(Exception):
    def __init__(self, code: str, message: str, statut: int = 400):
        super().__init__(message)
        self.code, self.message, self.statut = code, message, statut


def _max_jour() -> int:
    try:
        return max(0, int(os.environ.get("GABRIEL_OUTIL_GRATUIT_MAX_JOUR", "100")))
    except ValueError:
        return 100


def _ip() -> str:
    # ProxyFix renseigne remote_addr en production (Render).
    return request.remote_addr or "inconnue"


def verifier_limites(email: str, ip: str, jour: str) -> tuple[str, str]:
    email_hash, ip_hash = stockage.empreinte(email), stockage.empreinte(ip)
    if stockage.compter(OUTIL, jour) >= _max_jour():
        raise RefusOutil("victime_de_son_succes",
                         "L'outil gratuit a atteint sa limite du jour. Revenez demain, ou découvrez l'analyse complète.", 429)
    if stockage.compter(OUTIL, jour, email_hash=email_hash) >= 1:
        raise RefusOutil("deja_utilise_aujourdhui",
                         "Vous avez déjà utilisé votre analyse gratuite aujourd'hui. Revenez demain, ou passez à l'analyse complète.", 429)
    if stockage.compter(OUTIL, jour, ip_hash=ip_hash) >= 3:
        raise RefusOutil("deja_utilise_aujourdhui",
                         "Plusieurs analyses gratuites ont déjà été faites depuis ce réseau aujourd'hui. Revenez demain.", 429)
    return email_hash, ip_hash


def _nettoyer(texte, limite=200) -> str:
    texte = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(texte or ""))
    return re.sub(r"\s+", " ", texte).strip()[:limite]


def _prompt(commentaires: list[dict], titre: str) -> str:
    lignes = "\n".join(f"- {_nettoyer(c.get('text'), 300)}" for c in commentaires)
    return f"""Tu es le Psychologue de Gabriel. Voici {len(commentaires)} commentaires publiés sous une vidéo YouTube{f' intitulée « {_nettoyer(titre, 150)} »' if titre else ''}.

{wrap_untrusted_content(lignes)}

Décris l'audience telle que ces commentaires la montrent, sans rien inventer. Réponds en JSON strict, en français :
{{"synthese": "deux phrases simples sur ce que ressent et attend cette audience",
 "emotions": [{{"emotion": "nom", "part": "majoritaire | fréquente | présente"}}],
 "attentes": ["ce que l'audience attend ou demande"],
 "objection": "le principal frein ou désaccord exprimé, ou une chaîne vide",
 "citations": ["citation exacte et courte, recopiée mot pour mot"]}}
Exactement 3 émotions, 3 attentes et 2 citations quand les commentaires le permettent, moins sinon."""


def _normaliser(texte: str) -> str:
    return re.sub(r"\s+", " ", str(texte or "").strip().lower())


def construire_resultat(brut: dict, commentaires: list[dict], info: dict) -> dict:
    sources = [_normaliser(c.get("text")) for c in commentaires]
    citations = []
    for cit in brut.get("citations") or []:
        texte = _nettoyer(cit, 220)
        if texte and any(_normaliser(texte) in s for s in sources) and texte not in citations:
            citations.append(texte)
    emotions = []
    for e in brut.get("emotions") or []:
        if isinstance(e, dict) and _nettoyer(e.get("emotion"), 40):
            emotions.append({"emotion": _nettoyer(e.get("emotion"), 40), "part": _nettoyer(e.get("part"), 20)})
    return {
        "video": {"titre": _nettoyer(info.get("title"), 160), "chaine": _nettoyer(info.get("channel"), 80),
                  "url": info.get("canonical_url", "")},
        "nb_commentaires_lus": len(commentaires),
        "synthese": _nettoyer(brut.get("synthese"), 400),
        "emotions": emotions[:3],
        "attentes": [_nettoyer(a, 160) for a in (brut.get("attentes") or []) if _nettoyer(a, 160)][:3],
        "objection": _nettoyer(brut.get("objection"), 200),
        "citations": citations[:2],
    }


def _operation_financiere():
    from core.provider_cost_guard import create_financial_operation, provider_cost_guard_enabled
    user_id = (os.environ.get("GABRIEL_OUTIL_GRATUIT_USER_ID") or "").strip()
    if provider_cost_guard_enabled() and not user_id:
        raise RefusOutil("outil_indisponible", "L'outil gratuit n'est pas encore ouvert. Revenez bientôt.", 503)
    return create_financial_operation(
        user_id=user_id or "outil-gratuit", operation_type="outil_gratuit",
        idempotency_key=str(uuid.uuid4()), request_hash=f"{OUTIL}:{uuid.uuid4().hex}",
    )


def analyser(url: str, collecter, llm, parse) -> dict:
    """Collecte puis lit les commentaires. ``collecter``, ``llm`` et ``parse`` sont injectés (tests)."""
    commentaires, info = collecter(url, max_comments=NB_COMMENTAIRES)
    commentaires = [c for c in (commentaires or []) if _nettoyer(c.get("text"))]
    if len(commentaires) < MIN_COMMENTAIRES:
        raise RefusOutil("trop_peu_de_commentaires",
                         f"Cette vidéo a moins de {MIN_COMMENTAIRES} commentaires lisibles : l'aperçu ne serait pas fiable.")
    brut = parse(llm(_prompt(commentaires, info.get("title", "")), tier="fast", max_tokens=900,
                     label="outil_gratuit_youtube", json_mode=True), label="outil_gratuit_youtube")
    if not isinstance(brut, dict):
        raise RefusOutil("analyse_impossible", "L'analyse n'a pas abouti. Réessayez dans un instant.", 502)
    return construire_resultat(brut, commentaires, info)


@bp.route(CHEMIN)
def page():
    from api.auth import current_user
    return render_template("outils/analyse_commentaires_youtube.html", current_user=current_user(),
                           nb_commentaires=NB_COMMENTAIRES)


@bp.route(CHEMIN + "/analyser", methods=["POST"])
@rate_limit("10 per hour")
def analyser_route():
    from core import llm_client
    from core.ai_json import parse_ai_json
    from services.scraper import YouTubeCollectionError, scrape_youtube

    corps = request.get_json(silent=True) or {}
    url = str(corps.get("url") or "").strip()[:500]
    email = str(corps.get("email") or "").strip()[:254]
    try:
        if not url:
            raise RefusOutil("lien_manquant", "Collez le lien d'une vidéo YouTube.")
        if not _EMAIL.match(email):
            raise RefusOutil("email_invalide", "Indiquez une adresse e-mail valide.")
        jour = stockage.jour_utc()
        email_hash, ip_hash = verifier_limites(email, _ip(), jour)
        operation = _operation_financiere()
        with operation.bind():
            try:
                resultat = analyser(
                    url, scrape_youtube,
                    lambda prompt, **kw: llm_client.complete_text(prompt, throttled=True, **kw),
                    lambda texte, label="": parse_ai_json(texte, on_error="sentinel", label=label),
                )
            except Exception:
                operation.finalize_failure()
                raise
            operation.finalize_success()
        stockage.enregistrer(OUTIL, jour, email_hash=email_hash, ip_hash=ip_hash, cible=url)
        if corps.get("consentement") is True:
            stockage.enregistrer_contact(OUTIL, email)
        return jsonify({"success": True, "resultat": resultat})
    except RefusOutil as refus:
        return jsonify({"success": False, "error_code": refus.code, "error": refus.message}), refus.statut
    except ValueError as exc:  # lien de chaîne, playlist ou lien invalide
        return jsonify({"success": False, "error_code": "lien_invalide", "error": str(exc)[:300]}), 400
    except YouTubeCollectionError as exc:
        return jsonify({"success": False, "error_code": f"youtube_{exc.reason}", "error": str(exc)[:300]}), 422
    except Exception as exc:
        from core.provider_cost_guard import FinancialGuardError
        if isinstance(exc, FinancialGuardError):
            return jsonify({"success": False, "error_code": "outil_indisponible",
                            "error": "L'outil gratuit est momentanément indisponible. Revenez plus tard."}), 503
        print(f"[OUTILS] analyse gratuite en échec : {type(exc).__name__}")
        return jsonify({"success": False, "error_code": "analyse_impossible",
                        "error": "L'analyse n'a pas abouti. Réessayez dans un instant."}), 502
