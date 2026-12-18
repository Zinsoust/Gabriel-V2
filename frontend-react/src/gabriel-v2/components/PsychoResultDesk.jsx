/* Résultats du Psychologue — ordinateur, design « Cinematic Bento Intelligence ».
   Markup et classes repris de la démo Lovable (gabriel-psychologue-demo, DesktopPsychologist.tsx) ;
   styles dans psy-v2/psy-cinematic.css. Les données sont celles du vrai résultat : rien d'inventé.
   Ajouts propres à Gabriel, intégrés dans ce design : objets 2.0 mesurés (sujets, douleurs, signaux
   faibles) cliquables vers l'explorateur, espace Stratégie, lecture audio, copie, export PDF. */
import React, { useEffect, useState } from 'react';
import { ListenButton } from './ListenButton.jsx';
import {
  esc, formatInline, itemText, libelle, citation, motLexical, enParagraphes,
  personaPhotoUrl, syntheseEnTexte, personaEnTexte, texteSynthese, CopyButton,
  ANCRAGE, LIVRABLES, GRILLE, TRANSFORMATION_PHASES, PSY_SENS, PSY_RAPPORTS, PREUVES_STATISTIQUES,
} from './PsychologueView.jsx';
import { portraitsDesPersonas, pickPortrait } from '../psy-v2/portraits.js';
import '../psy-v2/psy-desk.css';
import '../psy-v2/psy-cinematic.css';

// Lecture complète (19/12/2026) : l'IA lit tout le corpus, une partie en détail et le reste par paquets.
export function texteLectureIA(meta = {}) {
  const detail = meta.commentaires_lus_par_ia;
  const total = meta.commentaires_lus_par_ia_total;
  if (total != null && detail != null && total > detail) return `${total} lus par l'IA, dont ${detail} en détail`;
  return `${detail} lus en détail par l'IA`;
}

/* Icônes de la maquette (lucide), en SVG direct : Gabriel n'embarque pas lucide. */
const PATHS = {
  fileSearch: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /><circle cx="11.5" cy="14.5" r="2.5" /><path d="M13.3 16.3 15 18" /></>,
  arrowUpRight: <><path d="M7 7h10v10" /><path d="M7 17 17 7" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  arrowLeft: <><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>,
  book: <><path d="M12 7v14" /><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" /></>,
  chart: <><path d="M12 16v5" /><path d="M16 14v7" /><path d="M20 10v11" /><path d="m22 3-8.65 8.65a.5.5 0 0 1-.7 0L9.35 8.35a.5.5 0 0 0-.7 0L2 15" /><path d="M4 18v3" /><path d="M8 14v7" /></>,
  users: <><path d="M18 21a8 8 0 0 0-16 0" /><circle cx="10" cy="8" r="5" /><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" /></>,
  compass: <><circle cx="12" cy="12" r="10" /><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z" /></>,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  chevronRight: <><path d="m9 18 6-6-6-6" /></>,
  thumbsUp: <><path d="M7 10v12" /><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  download: <><path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /></>,
  message: <><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></>,
  shield: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="M12 8v4" /><path d="M12 16h.01" /></>,
  brain: <><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" /><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" /><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" /></>,
  heart: <><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></>,
  sparkles: <><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /></>,
  quote: <><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" /><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" /></>,
};
function Ico({ name, size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size > 18 ? 1.4 : 2}
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
}

const SPACES = [
  { id: 'synthese', label: 'Synthèse' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'psychologie', label: 'Psychologie' },
  { id: 'strategie', label: 'Stratégie' },
  { id: 'personas', label: 'Personas' },
];
const DASHBOARD_VIEWS = ['Vue générale', 'Émotions & opinions', 'Thématiques', 'Segments', 'Langage', 'Sources & qualité'];
const COMPARTMENTS = ['Identité', 'Psychologie', 'Douleurs et besoins', 'Comportements', 'Aspirations', 'Fondements'];
const TONES = [['positive', 'positif', 'Positif', 'positive'], ['neutral', 'neutre', 'Neutre', 'neutre'], ['negative', 'negatif', 'Négatif', 'négative']];
const TONALITE = { Positif: 'positive', Neutre: 'neutre', Négatif: 'négative' };

const arr = (v) => (Array.isArray(v) ? v.filter((x) => x != null && x !== '') : []);
const pad = (n) => String(n).padStart(2, '0');
const nombre = (v) => Number(v || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const pct = (v) => `${nombre(v)} %`;
const vide = (o) => !o || (typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === 0);
/** « 45 % de l'audience » → 45 ; rien de lisible → null (pas d'anneau inventé). */
const partDe = (v) => { const m = String(v ?? '').match(/(\d+(?:[.,]\d+)?)\s*%?/); const n = m ? parseFloat(m[1].replace(',', '.')) : NaN; return n > 0 && n <= 100 ? n : null; };
const youtubeId = (u) => (String(u || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || [])[1];

/* ── Petits blocs de la maquette ─────────────────────────────────────────── */
function Empty({ children }) {
  return <div className="psy-empty"><Ico name="fileSearch" size={20} /><p>{children}</p></div>;
}
function Nature({ children }) { return <span className="psy-nature">{children}</span>; }
function Section({ title, note, icon, className = 'psy-card', children }) {
  return <section className={`psy-section ${className}`}>
    <div className="psy-section-heading"><h2>{icon && <Ico name={icon} size={17} />}{title}</h2>{note && <span>{note}</span>}</div>
    {children}
  </section>;
}
function EvidenceButton({ onClick, inverse = false, label = 'Consulter les fondements' }) {
  return <button type="button" className={`pd-btn pd-btn--ghost psy-evidence${inverse ? ' is-inverse' : ''}`} onClick={onClick}><Ico name="fileSearch" />{label}<Ico name="arrowUpRight" /></button>;
}
function TextAction({ onClick, children }) {
  return <button type="button" className="pd-btn pd-btn--ghost psy-text-action" onClick={onClick}>{children}<Ico name="arrowRight" /></button>;
}
function TextList({ values }) {
  const list = arr(values);
  if (!list.length) return null;
  return <ul className="psy-text-list">{list.map((v, i) => <li key={i}>{formatInline(itemText(v))}</li>)}</ul>;
}
function PageTitle({ icon, title, text, action }) {
  return <div className="psy-page-title"><span><Ico name={icon} size={22} /></span><div><h2>{title}</h2><p>{text}</p></div>{action && <div className="psy-page-action">{action}</div>}</div>;
}
function SubNav({ label, items, active, onChange, role = 'group' }) {
  return <div className="psy-subnav" role={role} aria-label={label}>
    {items.map((item, i) => {
      const id = typeof item === 'string' ? item : item.id;
      const text = typeof item === 'string' ? item : item.label;
      const on = active === id;
      return <button type="button" key={id} className={`pd-btn pd-btn--ghost${on ? ' is-active' : ''}`}
        {...(role === 'tablist' ? { role: 'tab', 'aria-selected': on } : { 'aria-pressed': on })}
        onClick={() => onChange(id, i)}>{text}</button>;
    })}
  </div>;
}
/** Un énoncé : titre, puis paragraphe(s). Les objets du modèle sont mis à plat. */
function Statement({ title, text }) {
  const paragraphes = enParagraphes(text);
  if (!paragraphes.length) return null;
  return <div className="desktop-statement">
    <h3>{title}</h3>
    {paragraphes.map((p, i) => <p className="psy-prose" key={i}>
      {p.libelle && <span className="pd-key">{p.libelle}</span>}{formatInline(p.texte)}
    </p>)}
  </div>;
}
function ShareRing({ value, label = 'Part d’audience estimée' }) {
  return <div className="psy-share-ring" role="img" aria-label={`${label} : ${nombre(value)} %`}>
    <svg viewBox="0 0 72 72" aria-hidden="true">
      <circle className="psy-ring-track" cx="36" cy="36" r="29" pathLength="100" />
      <circle className="psy-ring-value" cx="36" cy="36" r="29" pathLength="100" strokeDasharray={`${value} ${100 - value}`} />
    </svg>
    <strong>{nombre(value)}<span> %</span></strong>
  </div>;
}
function DominantEmotion({ emotions, onExplore }) {
  const ordered = [...emotions].sort((a, b) => b.value - a.value);
  const dominant = ordered[0];
  if (!dominant) return null;
  let offset = 0;
  return <div className="psy-dominant-emotion">
    <div className="psy-emotion-orbit" role="img" aria-label={`Émotion dominante : ${dominant.label}, ${pct(dominant.value)}`}>
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle className="psy-emotion-track" cx="90" cy="90" r="71" pathLength="100" />
        {ordered.map((item, index) => {
          const current = offset; offset += item.value;
          return <circle key={item.label} className="psy-emotion-segment" cx="90" cy="90" r="71" pathLength="100"
            strokeDasharray={`${item.value} ${100 - item.value}`} strokeDashoffset={-current}
            style={{ stroke: index === 0 ? 'var(--psy-accent)' : 'var(--psy-on-dark)', opacity: index === 0 ? 1 : Math.max(0.16, 0.72 - index * 0.1) }} />;
        })}
      </svg>
      <div><strong>{nombre(dominant.value)}<span> %</span></strong><p>{dominant.label}</p></div>
    </div>
    <div className="psy-dominant-copy">
      <span>Émotion dominante</span>
      <p>Le signal le plus présent parmi les émotions mesurées.</p>
      <button type="button" onClick={onExplore}>Explorer les émotions<Ico name="arrowRight" size={14} /></button>
    </div>
  </div>;
}
function ToneSpectrum({ tones, onSelect }) {
  if (!tones.length) return <Empty>La tonalité n'a pas été mesurée pour cette analyse.</Empty>;
  return <div className="psy-tone">
    <div className="psy-tone-spectrum" role="img" aria-label={tones.map((t) => `${t.label} : ${pct(t.value)}`).join(', ')}>
      {tones.map((t) => <span key={t.id} className={`is-${t.id}`} style={{ width: `${t.value}%` }} />)}
    </div>
    <div className="psy-tone-values">
      {tones.map((t) => {
        const content = <><span><i className={`is-${t.id}`} />{t.label}</span><strong>{nombre(t.value)}<small> %</small></strong></>;
        return onSelect
          ? <button type="button" key={t.id} onClick={() => onSelect(t.label)} aria-label={`Consulter les fondements de la tonalité ${t.label}`}>{content}</button>
          : <div key={t.id}>{content}</div>;
      })}
    </div>
  </div>;
}
function Metrics({ items }) {
  const list = items.filter((m) => m && m.value != null && m.value !== '');
  if (!list.length) return null;
  return <div className="psy-metrics" style={{ gridTemplateColumns: `repeat(${Math.min(4, list.length)}, minmax(0, 1fr))` }}>
    {list.map((m) => {
      const text = String(m.value);
      const unit = text.endsWith(' %') ? ' %' : '';
      return <div key={m.label}><span>{m.label}</span><strong>{unit ? text.slice(0, -2) : text}{unit && <i>{unit}</i>}</strong>{m.detail && <small>{m.detail}</small>}</div>;
    })}
  </div>;
}
function Bars({ title, note = 'Mesure calculée', items, onPick, highlight = 'first' }) {
  const list = items.filter((x) => x && x.label);
  if (!list.length) return null;
  const ordered = [...list].sort((a, b) => b.value - a.value);
  return <Section title={title} note={note}><div className="psy-bars">
    {ordered.map((item, i) => {
      const dom = highlight === 'first' ? i === 0 : item.label === highlight;
      const inner = <><span title={item.label}><i className={dom ? 'is-dominant' : ''} />{item.label}</span>
        <span className="psy-bar-track"><span className={dom ? 'is-dominant' : ''} style={{ width: `${Math.max(0, Math.min(100, item.value))}%` }} /></span>
        <strong>{pct(item.value)}{item.count != null && <small> · {item.count} cmnt</small>}</strong></>;
      return onPick
        ? <button type="button" key={item.label} className="psy-bar-row" onClick={() => onPick(item.label)}>{inner}</button>
        : <div key={item.label} className="psy-bar-row">{inner}</div>;
    })}
  </div></Section>;
}
function Chips({ values }) {
  const list = arr(values);
  if (!list.length) return null;
  return <div className="desktop-chips">{list.map((v, i) => <span key={i}>{esc(itemText(v))}</span>)}</div>;
}
function Lists({ groups }) {
  const pleins = groups.filter(([, items]) => arr(items).length);
  if (!pleins.length) return null;
  return <div className="desktop-lists">{pleins.map(([titre, items]) => <div key={titre}><h3>{titre}</h3><TextList values={items} /></div>)}</div>;
}
function Card({ title, rows, children }) {
  const pleines = (rows || []).filter(([, v]) => v != null && String(itemText(v)).trim());
  if (!pleines.length && !children) return null;
  return <div className="desktop-card"><h3>{title}</h3>
    {pleines.length > 0 && <dl>{pleines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{formatInline(itemText(v))}</dd></div>)}</dl>}
    {children}
  </div>;
}
function Insight({ title, data }) {
  const d = data || {};
  const conclusion = String(d.conclusion || '').trim();
  if (!conclusion) return null;
  const conf = typeof d.score_confiance === 'number' ? d.score_confiance : null;
  return <Section title={title} className="psy-card psy-chapter-block">
    <Nature>Mesure + interprétation</Nature>
    <p className="psy-prose">{formatInline(conclusion)}</p>
    {d.indicateur_statistique && <Statement title="Données" text={d.indicateur_statistique} />}
    <Chips values={d.signaux} />
    {d.interpretation && <Statement title="Sens" text={d.interpretation} />}
    {conf != null && <div className="desktop-confidence"><span>Confiance</span><meter min={0} max={1} value={conf} aria-label={`Confiance ${title}`} /><span>{conf.toFixed(2)}</span></div>}
  </Section>;
}
function Interp({ title, data }) {
  const d = data || {};
  const meca = arr(d.detected_mechanisms).filter((m) => m && m.mechanism);
  const groups = [['Peurs', d.fears], ['Désirs', d.desires], ['Frustrations', d.frustrations], ['Croyances actives', d.beliefs],
    ['Facteurs de décision', d.decision_drivers], ['Dynamiques de groupe', d.group_dynamics], ['Codes culturels', d.cultural_codes],
    ['Tensions sociales', d.social_tensions], ['Croyances collectives', d.collective_beliefs], ['Marqueurs communautaires', d.community_markers]];
  if (!d.main_insight && !meca.length && !groups.some(([, v]) => arr(v).length)) return null;
  return <Section title={title} className="psy-card psy-chapter-block">
    <Nature>Interprétation</Nature>
    {d.main_insight && <p className="psy-prose">{formatInline(d.main_insight)}</p>}
    {meca.length > 0 && <ol className="psy-ranked-list">{meca.map((m, i) => <li key={i}><span>{pad(i + 1)}</span><p><strong>{esc(m.mechanism)}</strong>{m.evidence && <small className="psy-sub">{formatInline(m.evidence)}</small>}</p></li>)}</ol>}
    <Lists groups={groups} />
  </Section>;
}

/* ── Objets analytiques 2.0 (sujets, douleurs) ─────────────────────────────
   Chiffres calculés par le serveur (core/ontology.py) ; l'écran ne fait que les montrer.
   Ouvrir un objet relit le résultat déjà chargé : aucun nouvel appel, aucune nouvelle analyse. */
const ONTO_TYPES = { topic: 'Sujet', pain: 'Douleur' };
const EXPLORER_VIEWS = ['Aperçu', 'Données associées', 'Interprétation', 'Sources'];
const FORCES = { dominant: 'Tendance dominante', secondary: 'Phénomène secondaire', weak_signal: 'Signal faible' };
const forceDe = (o) => (o.evidence && o.evidence.strength) || (o.evidence && o.evidence.evidence_status === 'limited' ? 'weak_signal' : 'secondary');

/** Liste classée de la maquette (« 01 Libellé »), chaque ligne mesurée et cliquable vers l'explorateur. */
function ObjectList({ ids, objets, onExplore }) {
  const list = ids.map((id) => objets[id]).filter(Boolean);
  return <ol className="psy-ranked-list psy-object-list">{list.map((o, i) => <li key={o.object_id}>
    <button type="button" onClick={() => onExplore(o.object_id)} aria-label={`Explorer : ${o.canonical_label}`}>
      <span>{pad(i + 1)}</span>
      <p>{esc(o.canonical_label)}<span className="psy-bar-track" aria-hidden="true"><span className="is-dominant" style={{ width: `${Math.min(100, o.metrics.prevalence_pct)}%` }} /></span></p>
      <strong>{pct(o.metrics.prevalence_pct)} · {o.metrics.count} cmnt</strong>
      <Ico name="chevronRight" size={14} />
    </button></li>)}</ol>;
}

function ObjectExplorer({ onto, index, objectId, onClose, onExplore }) {
  const [vue, setVue] = useState(EXPLORER_VIEWS[0]);
  const [page, setPage] = useState(1);
  useEffect(() => { setVue(EXPLORER_VIEWS[0]); setPage(1); }, [objectId]);
  const objets = Object.fromEntries(arr(onto.objects).map((o) => [o.object_id, o]));
  const o = objets[objectId];
  const fermer = <button type="button" className="pd-btn pd-btn--ghost pd-btn--icon" aria-label="Fermer l’explorateur" onClick={onClose}><Ico name="x" /></button>;
  if (!o) return <aside className="psy-evidence-panel psy-explorer" aria-label="Explorateur d’objet">
    <div className="psy-evidence-top"><span className="psy-kicker">Explorateur</span>{fermer}</div>
    <Empty>Cet objet est introuvable dans ce résultat.</Empty></aside>;
  const m = o.metrics, ev = o.evidence, it = o.interpretation || {};
  const parId = Object.fromEntries(arr(index).map((c) => [c.id, c]));
  const ids = arr(ev.comment_ids);
  const PAR_PAGE = 8;
  const pages = Math.max(1, Math.ceil(ids.length / PAR_PAGE));
  const tranche = ids.slice((page - 1) * PAR_PAGE, page * PAR_PAGE);
  const explicites = new Set(arr(ev.explicit_comment_ids));
  const emotions = Object.entries(m.emotion_distribution || {}).map(([label, n]) => ({ label: libelle(label), value: Math.round(n / m.count * 100), count: n }));
  const force = forceDe(o);
  const suggere = ev.evidence_status === 'implicit_only';
  return <aside className="psy-evidence-panel psy-explorer" aria-label="Explorateur d’objet">
    <div className="psy-evidence-top"><span className="psy-kicker">{ONTO_TYPES[o.type]} · rang {m.rank_by_prevalence}</span>{fermer}</div>
    <h2>{o.canonical_label}</h2>
    <div className="psy-natures"><Nature>{FORCES[force]}</Nature>{suggere && <Nature>Suggérée, jamais dite</Nature>}</div>
    <SubNav label="Vues de l’explorateur" items={EXPLORER_VIEWS} active={vue} onChange={(v) => setVue(v)} />
    {force === 'weak_signal' && <p className="psy-prose psy-warning">Signal faible : très peu de commentaires portent cet objet. Lisez-le comme une piste, pas comme une tendance.</p>}
    {suggere && <p className="psy-prose psy-warning">Aucun commentaire ne dit cette douleur en toutes lettres : elle est lue entre les lignes, à vérifier dans les sources.</p>}

    {vue === 'Aperçu' && <>
      <Metrics items={[
        { label: 'Part des commentaires classés', value: pct(m.prevalence_pct), detail: `${m.count} sur ${m.classified_comments}` },
        o.type === 'pain' ? { label: 'Dite par l’auteur', value: `${m.explicit_count}`, detail: `${m.implicit_count} suggérée${m.implicit_count > 1 ? 's' : ''}` } : null,
      ]} />
      {it.observation && <Statement title="Ce qui est observé" text={it.observation} />}
      {it.plain_language_explanation && <Statement title="En clair" text={it.plain_language_explanation} />}
    </>}

    {vue === 'Données associées' && <>
      <Bars title="Émotions de ces commentaires" note={`Sur ${m.count} commentaires`} items={emotions} />
      <Section title="Souvent présent avec" note="Commentaires en commun">
        {arr(o.relations).length ? <ol className="psy-ranked-list psy-object-list">{o.relations.slice(0, 6).map((r, i) => { const cible = objets[r.target_id]; if (!cible) return null;
          return <li key={r.target_id}><button type="button" onClick={() => onExplore(r.target_id)}>
            <span>{pad(i + 1)}</span><p>{esc(cible.canonical_label)}<small className="psy-sub">{ONTO_TYPES[cible.type]}</small></p>
            <strong>{r.basis.shared_comments} cmnt<small>{pct(r.basis.pct_of_source)}</small></strong><Ico name="chevronRight" size={14} /></button></li>; })}</ol>
          : <Empty>Aucun autre objet ne partage au moins deux commentaires avec celui-ci.</Empty>}
      </Section>
    </>}

    {vue === 'Interprétation' && <>
      <Nature>Interprétation à vérifier</Nature>
      {it.psychological_hypothesis ? <Statement title="Hypothèse psychologique" text={it.psychological_hypothesis} /> : <Empty>Aucune hypothèse n'a été formulée pour cet objet.</Empty>}
      {arr(it.alternative_explanations).length > 0 && <div className="desktop-statement"><h3>Autres explications possibles</h3><TextList values={it.alternative_explanations} /></div>}
      <div className="desktop-statement"><h3>Limites</h3><TextList values={[...arr(it.limitations), ...arr(onto.limits)]} /></div>
      <p className="psy-prose">Hypothèse à confronter aux commentaires : ce n'est ni un diagnostic, ni un fait établi.</p>
    </>}

    {vue === 'Sources' && <>
      <p className="psy-prose">{ids.length} commentaire{ids.length > 1 ? 's' : ''} rattaché{ids.length > 1 ? 's' : ''} sur {m.classified_comments} classés.</p>
      {onto.collected_comments != null && <p className="psy-footnote psy-chain">Collectés {onto.collected_comments} · exclus (spam ou vides) {(onto.excluded_comments || 0) + (onto.empty_comments || 0)} · éligibles {onto.eligible_comments} · classés {onto.classified_comments}{onto.not_sent_comments ? ` (${onto.not_sent_comments} non lus, au-delà du plafond)` : ''} · rattachés à au moins un objet {onto.assigned_comments}</p>}
      <ol className="psy-comments">{tranche.map((id) => { const c = parId[id];
        return <li key={id}><Ico name="quote" />{c ? <p>{esc(c.text)}</p> : <p className="is-missing">Texte non conservé pour {id}.</p>}
          <div><span>{id}</span>{o.type === 'pain' && <span className="psy-tag">{explicites.has(id) ? 'explicite' : 'implicite'}</span>}{c && c.likes > 0 && <span><Ico name="thumbsUp" size={12} />{c.likes}</span>}</div></li>; })}</ol>
      {pages > 1 && <div className="psy-pages">
        <button type="button" className="pd-btn pd-btn--ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédents</button>
        <span>{page} / {pages}</span>
        <button type="button" className="pd-btn pd-btn--ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivants</button></div>}
    </>}
  </aside>;
}

/* ── Le résultat ─────────────────────────────────────────────────────────── */
export function PsychoResultDesk({ data, onReset, onGoToStratege, onGoToCreateur, partial = false }) {
  const [space, setSpace] = useState('');
  const [dashboard, setDashboard] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [dimension, setDimension] = useState('');
  const [selected, setSelected] = useState(null);
  const [compartment, setCompartment] = useState('Identité');
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState('Psychologie');
  const [evidence, setEvidence] = useState(null);
  const [explore, setExplore] = useState(null);
  const [emotionPick, setEmotionPick] = useState(null);
  const [query, setQuery] = useState('');

  // Polices de la maquette (Geist, Geist Mono, Doto pour les grands chiffres), absentes ailleurs dans Gabriel.
  useEffect(() => {
    if (typeof document === 'undefined' || document.getElementById('gv2-font-geist')) return;
    const link = document.createElement('link');
    link.id = 'gv2-font-geist'; link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&family=Doto:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  const db = data.dashboard || {};
  const meta = data.meta || {};
  const brief = data.brief || {};
  const emo = data.emotions || {};
  const psy = data.psychologie || {};
  const asp = data.aspirations || {};
  const mkt = data.marketing || {};
  const interp = data.interpretation || {};
  const kpis = data.kpis || {};
  const livr = data.livrables_statistiques || {};
  const grille = data.grille_psychologique || {};
  const recos = data.recommandations || {};
  const demo = data.demographique || {};
  const cult = data.culturel || {};
  const ident = data.identitaire || {};
  const transfo = data.transformation || {};
  const caches = data.marches_caches || {};
  const sf = db.signaux_frequents || {};
  const groupes = arr(db.groupes);
  const sujets = arr(db.sujets_recurrents);
  // Objets 2.0 : présents seulement pour les analyses faites après leur arrivée ; sinon, l'affichage d'avant.
  const onto = data.ontology && data.ontology.schema_version ? data.ontology : null;
  const ontoOk = Boolean(onto && onto.status === 'complete' && arr(onto.objects).length);
  const objets = Object.fromEntries(arr(onto && onto.objects).map((o) => [o.object_id, o]));
  const faibles = ontoOk ? arr(onto.objects).filter((o) => forceDe(o) === 'weak_signal') : [];
  const explorer = (id) => { setEvidence(null); setExplore(id); };
  useEffect(() => { if (evidence) setExplore(null); }, [evidence]);
  const lexique = db.lexique || {};
  const champs = arr(db.lexical_fields);
  const pol = db.polarisation_detail || {};
  const fib = db.fiabilite || {};
  const ws = db.weighted_sentiment || {};
  const wp = db.weighted_polarization || {};
  const res = db.resonance_by_stance || {};
  const likesResonance = Object.values(res).reduce((t, v) => t + ((v && v.likes) || 0), 0);
  const ard = db.argument_density || {};
  const mok = db.mockery_signals || {};
  const iry = db.irony_signals || {};
  const rt = db.resume_tendances || {};
  const tension = rt.tension_principale || db.tension_principale;
  const tendance = rt.tendance_dominante || db.tendance_dominante;
  const signalDominant = rt.signal_dominant || db.signal_dominant;
  const topComments = (Array.isArray(data.top_comments) ? data.top_comments : arr(db.top_comments))
    .map((c) => (typeof c === 'string' ? { text: c } : c || {})).map((c, i) => ({ ...c, id: i }))
    .filter((c) => String(c.text || '').trim());
  const pos = Object.fromEntries(Object.entries(db.positions || {}).filter(([, v]) => v && (v.count > 0 || v.pct > 0)));
  const emotions = (Array.isArray(db.emotion_distribution) ? db.emotion_distribution
    : Object.entries(db.emotion_distribution || {}).map(([emotion, pourcentage]) => ({ emotion, pourcentage })))
    .map((e) => ({ label: libelle(e.emotion), value: Math.round((e.pourcentage || e.pct || 0) * 10) / 10 })).filter((e) => e.value > 0);
  const dominant = [...emotions].sort((a, b) => b.value - a.value)[0];
  const tones = TONES.filter(([k]) => db.sentiment_distribution?.[k] != null).map(([k, id, label, fem]) => ({ id, label, fem, value: Number(db.sentiment_distribution[k]) || 0 }));
  const personas = arr(data.personas);
  const portraits = portraitsDesPersonas(personas);
  const verbatims = arr(emo.commentaires_revelateurs);
  const actionsPrio = arr(recos.actions_prioritaires);
  const etapes = arr(recos.prochaines_etapes);
  const courants = arr((data.courants_de_pensee || {}).courants).filter((c) => c && c.nom);
  const regles = [...arr((interp.psychologique || {}).rules_used), ...arr((interp.socio_culturelle || {}).rules_used)];

  // Moins de trois douleurs mesurées : la lecture psychologique, plus riche, prend le relais.
  const douleursMesurees = arr(sf.frustrations).length >= 3 || (arr(sf.frustrations).length > 0 && !arr(psy.frustrations).length);
  const qui = String(brief.qui || brief.synthese || '').trim();
  const insight = brief.insight || brief.insight_cle || '';
  const action = brief.action || brief.action_prioritaire || '';
  // Le grand titre de la maquette est une phrase : un texte long garde sa première phrase en titre, le reste en dessous.
  const [titreHero, ...suiteHero] = qui.length > 150 ? qui.split(/(?<=[.!?])\s+/) : [qui];

  const aPsychologie = Boolean(courants.length || interp.psychologique || interp.socio_culturelle || !vide(psy)
    || !vide(asp) || !vide(transfo) || !vide(cult) || GRILLE.some(([c]) => grille[c]) || LIVRABLES.some(([c]) => (livr[c] || {}).conclusion)
    || emo.dominante || emo.espoir_decu || emo.aspiration_nourrie);
  const aStrategie = Boolean(!vide(recos) || !vide(mkt) || !vide(caches) || !vide(ident));
  const spaces = SPACES.filter((s) => (s.id === 'psychologie' ? aPsychologie : s.id === 'strategie' ? aStrategie : s.id === 'personas' ? personas.length > 0 : true));
  const actif = spaces.some((s) => s.id === space) ? space : spaces[0].id;
  // Problème 18 : l'espace affiché reste affiché quand la suite de l'analyse arrive.
  useEffect(() => { if (!space) setSpace(actif); }, [space, actif]);
  const persona = selected != null ? personas[selected] : null;

  function open(id, opts = {}) {
    setSpace(id); setEvidence(null); setExplore(null); setEmotionPick(null);
    if (opts.dashboard != null) setDashboard(opts.dashboard);
    if (opts.chapter != null) setChapter(opts.chapter);
    try { document.querySelector('.gv2-pdesk .psy-navigation')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) { /* jsdom */ }
  }

  const source = [
    data.source_label,
    meta.total_commentaires != null ? `${meta.total_commentaires} commentaires collectés` : '',
    meta.commentaires_analyses != null ? `${meta.commentaires_analyses} analysés` : '',
    meta.commentaires_lus_par_ia != null ? texteLectureIA(meta) : '',
    fib.label_confiance ? `fiabilité : ${String(fib.label_confiance).toLowerCase()}` : '',
  ].filter(Boolean).join(' · ');
  const vid = youtubeId(data.video_url || data.url || data.source_url || meta.url || meta.video_url);

  const overviewMetrics = <Metrics items={[
    { label: 'Commentaires collectés', value: meta.total_commentaires ?? null, detail: meta.commentaires_analyses != null ? `${meta.commentaires_analyses} analysés` : 'Corpus collecté' },
    ...(tones.length
      ? tones.map((t) => ({ label: `Tonalité ${t.fem}`, value: pct(t.value), detail: 'Mesure calculée' }))
      : ['favorable', 'oppose', 'neutre'].filter((k) => pos[k]).map((k) => ({ label: `${libelle(k)}s`, value: pct(pos[k].pct), detail: `${pos[k].count || 0} commentaires` }))),
  ]} />;

  const pickEmotion = (label) => { setEmotionPick(label); setEvidence(label); };
  const emotionBars = (title) => <Bars title={title} items={emotions} note={typeof db.no_emotion_pct === 'number' && db.no_emotion_pct > 0 ? `${db.no_emotion_pct} % sans émotion` : 'Mesure calculée'} onPick={pickEmotion} />;
  const toneBars = (title) => <Bars title={title} items={tones} highlight="Négatif" onPick={(l) => pickEmotion(`Tonalité ${TONALITE[l] || l.toLowerCase()}`)} />;

  const commentLibrary = () => {
    const q = query.toLocaleLowerCase('fr');
    const list = topComments.filter((c) => `${c.author || ''} ${c.text}`.toLocaleLowerCase('fr').includes(q));
    return <Section title="Commentaires disponibles" note={`${topComments.length} extraits`} className="psy-comments-section">
      <label className="psy-search"><Ico name="search" /><input aria-label="Rechercher dans les commentaires" placeholder="Rechercher un mot ou un auteur" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <ol className="psy-comments">{list.map((c) => <li key={c.id}><Ico name="quote" /><p>{esc(c.text)}</p><div>
        {c.author && c.author !== 'inconnu' && <span>{esc(c.author)}</span>}
        {c.likes > 0 && <span><Ico name="thumbsUp" size={12} />{Number(c.likes).toLocaleString('fr-FR')}</span>}
      </div></li>)}</ol>
      {topComments.length > 0 && list.length === 0 && <Empty>Aucun commentaire ne correspond à cette recherche.</Empty>}
      {topComments.length === 0 && <Empty>Aucun commentaire n'est joint à ce résultat.</Empty>}
      <p className="psy-footnote">Classés par nombre de likes : ce que l'audience a elle-même mis en avant.</p>
    </Section>;
  };

  /* Chapitres de Psychologie : chaque bloc réel trouve sa place, rien n'est inventé. */
  const rapports = PSY_RAPPORTS.filter(([cle]) => psy[cle]);
  const dim = rapports.some(([, l]) => l === dimension) ? dimension : (rapports[0] || [])[1];
  const bloc = 'psy-card psy-chapter-block';
  const chapters = [
    { title: 'Découvertes centrales', question: 'Quelles tensions structurent cette audience ?', has: LIVRABLES.some(([c]) => (livr[c] || {}).conclusion), blocks: <>
      {LIVRABLES.map(([cle, titre]) => <Insight key={cle} title={titre} data={livr[cle]} />)}
    </> },
    { title: 'Émotions et douleurs', question: 'Quelle expérience émotionnelle est exprimée ?', has: Boolean(ontoOk || emo.dominante || emo.intensite || emo.espoir_decu || emo.aspiration_nourrie || emo.besoins_sous_jacents || arr(psy.frustrations).length || arr(psy.peurs_implicites).length || verbatims.length), blocks: <>
      {(emo.dominante || emo.intensite || emo.espoir_decu || emo.aspiration_nourrie || emo.besoins_sous_jacents) && <Section title="Lecture émotionnelle" className={bloc}>
        <Nature>Interprétation</Nature>
        {emo.dominante && <p className="psy-prose"><strong>{libelle(emo.dominante)}</strong>{emo.intensite ? <> — {formatInline(emo.intensite)}</> : null}</p>}
        <Statement title="Espoir déçu — derrière les critiques" text={emo.espoir_decu} />
        <Statement title="Aspiration nourrie — derrière l'enthousiasme" text={emo.aspiration_nourrie} />
        <Statement title="Besoin sous-jacent" text={emo.besoins_sous_jacents} />
      </Section>}
      {ontoOk && arr(onto.top_pains).length > 0 && <Section title="Douleurs mesurées" note={`Part des ${onto.classified_comments} commentaires classés`} className={bloc}>
        <Nature>Observation mesurée</Nature><ObjectList ids={arr(onto.top_pains)} objets={objets} onExplore={explorer} /></Section>}
      {(arr(psy.frustrations).length > 0 || arr(psy.peurs_implicites).length > 0) && <Section title="La réalité intérieure" className={bloc}><Nature>Interprétation</Nature>
        <Lists groups={[['Frustrations', psy.frustrations], ['Peurs implicites', psy.peurs_implicites]]} /></Section>}
      {verbatims.length > 0 && <Section title="Commentaires révélateurs" note="Extraits originaux" className={`${bloc} psy-quotes`}><div>
        {verbatims.map((v, i) => <figure key={i}><blockquote>{citation(itemText(v))}</blockquote></figure>)}</div></Section>}
    </> },
    { title: 'Besoins et aspirations', question: 'Que recherche cette audience ?', has: Boolean(arr(psy.desirs_caches).length || arr(psy.motivations_profondes).length || psy.besoins_identitaires || !vide(asp)), blocks: <>
      {(arr(psy.desirs_caches).length > 0 || arr(psy.motivations_profondes).length > 0 || psy.besoins_identitaires) && <Section title="Désirs et motivations" className={bloc}><Nature>Interprétation</Nature>
        <Lists groups={[['Désirs cachés', psy.desirs_caches], ['Motivations profondes', psy.motivations_profondes]]} />
        <Statement title="Besoins identitaires" text={psy.besoins_identitaires} /></Section>}
      {!vide(asp) && <Section title="Aspirations" className={bloc}><Nature>Interprétation</Nature>
        <Statement title="Ce qu'ils veulent devenir" text={asp.ce_qu_ils_veulent_devenir} />
        <Statement title="Ce qu'ils veulent construire" text={asp.ce_qu_ils_veulent_construire} />
        <Statement title="Ce qu'ils veulent transmettre" text={asp.ce_qu_ils_veulent_transmettre} />
        <Statement title="Ce qu'ils veulent protéger" text={asp.ce_qu_ils_veulent_proteger} />
        <Statement title="Ce qu'ils veulent éviter" text={asp.ce_qu_ils_veulent_eviter} />
        <Statement title="Appel intérieur" text={asp.appel_interieur} />
        <Statement title="Vision de leur meilleur moi" text={asp.vision_de_leur_meilleur_moi} />
        <Lists groups={[['Ambitions', asp.ambitions], ['Freins', asp.freins_aux_aspirations]]} /></Section>}
    </> },
    { title: 'Croyances et valeurs', question: 'À travers quelle vision du monde les événements sont-ils interprétés ?', has: Boolean(rapports.length || arr(psy.croyances_limitantes).length || arr(psy.croyances_mobilisatrices).length || arr(psy.valeurs_dominantes).length || psy.systeme_de_valeurs || !vide(cult)), blocks: <>
      {rapports.length > 0 && <Section title="Rapports au monde" className={bloc}>
        <SubNav role="group" label="Rapports au monde" items={rapports.map(([, l]) => l)} active={dim} onChange={(id) => setDimension(id)} />
        {rapports.filter(([, l]) => l === dim).map(([cle, l]) => <Statement key={cle} title={l} text={psy[cle]} />)}
      </Section>}
      {(arr(psy.croyances_limitantes).length > 0 || arr(psy.croyances_mobilisatrices).length > 0 || arr(psy.valeurs_dominantes).length > 0 || psy.systeme_de_valeurs) && <Section title="Croyances et valeurs" className={bloc}><Nature>Interprétation</Nature>
        <Lists groups={[['Croyances limitantes', psy.croyances_limitantes], ['Croyances mobilisatrices', psy.croyances_mobilisatrices], ['Valeurs dominantes', psy.valeurs_dominantes]]} />
        <Statement title="Système de valeurs" text={psy.systeme_de_valeurs} /></Section>}
      {!vide(cult) && <Section title="Codes & dynamiques culturelles" className={bloc}><Nature>Interprétation</Nature>
        <Statement title="Visions du monde" text={cult.visions_du_monde} />
        <Lists groups={[['Croyances dominantes', cult.croyances_dominantes], ['Références culturelles', cult.references_culturelles]]} /></Section>}
    </> },
    { title: 'Mécanismes psychologiques', question: 'Quels mécanismes pourraient expliquer les comportements ?', has: Boolean(interp.psychologique || psy.mecanismes_psychologiques || psy.tensions_internes || psy.maturite_emotionnelle || GRILLE.some(([c]) => grille[c]) || PSY_SENS.some(([c]) => psy[c])), blocks: <>
      <Interp title="Lecture psychologique" data={interp.psychologique} />
      {(psy.mecanismes_psychologiques || psy.tensions_internes || psy.maturite_emotionnelle) && <Section title="Mécanismes et tensions" className={bloc}><Nature>Interprétation</Nature>
        <Statement title="Mécanismes psychologiques" text={psy.mecanismes_psychologiques} />
        <Statement title="Tensions internes" text={psy.tensions_internes} />
        <Statement title="Maturité émotionnelle" text={psy.maturite_emotionnelle} /></Section>}
      {GRILLE.some(([c]) => grille[c]) && <Section title="Grille psychologique" note="Observation → sens → action" className={bloc}><div className="desktop-cards">
        {GRILLE.map(([cle, label]) => { const g = grille[cle] || {};
          return <Card key={cle} title={label} rows={[['Observation', g.observation], ['Sens', g.interpretation], ['Action', g.implication]]} />; })}
      </div></Section>}
      {PSY_SENS.some(([c]) => psy[c]) && <Section title="Sens & potentiel" note="Munroe, Frankl" className={bloc}><div className="desktop-cards">
        {PSY_SENS.filter(([c]) => psy[c]).map(([cle, label]) => <Card key={cle} title={label}><p className="psy-prose">{formatInline(psy[cle])}</p></Card>)}
      </div></Section>}
    </> },
    { title: 'Dynamiques collectives', question: 'Comment cette audience se structure-t-elle collectivement ?', has: Boolean(courants.length || interp.socio_culturelle || cult.tensions_culturelles || cult.recits_emergents || cult.dynamique_communautaire || arr(cult.signaux_faibles).length), blocks: <>
      {courants.length > 0 && <Bars title="Courants de pensée" note={(data.courants_de_pensee || {}).commentaires_lus ? `Sur ${data.courants_de_pensee.commentaires_lus} commentaires` : 'Comptes de commentaires'}
        items={courants.map((c) => ({ label: c.nom, value: c.pct || 0, count: c.nb_commentaires }))} />}
      {courants.some((c) => c.these || arr(c.exemples).length) && <Section title="Ce que pense chaque courant" className={bloc}>
        {courants.filter((c) => c.these || arr(c.exemples).length).map((c, i) => <Statement key={i} title={c.nom} text={[c.these, ...arr(c.exemples).slice(0, 2).map((e) => citation(e))].filter(Boolean)} />)}
        {typeof (data.courants_de_pensee || {}).pct_sans_opinion === 'number' && data.courants_de_pensee.pct_sans_opinion > 0 && <p className="psy-footnote">{data.courants_de_pensee.pct_sans_opinion} % des commentaires n'expriment pas d'opinion rattachable.</p>}
      </Section>}
      <Interp title="Lecture socio-culturelle" data={interp.socio_culturelle} />
      {(cult.tensions_culturelles || cult.recits_emergents || cult.dynamique_communautaire || arr(cult.signaux_faibles).length > 0) && <Section title="Dynamiques culturelles" className={bloc}><Nature>Interprétation</Nature>
        <Statement title="Tensions culturelles" text={cult.tensions_culturelles} />
        <Statement title="Récits émergents" text={cult.recits_emergents} />
        <Statement title="Dynamique communautaire" text={cult.dynamique_communautaire} />
        <Lists groups={[['Signaux faibles', cult.signaux_faibles]]} /></Section>}
    </> },
    { title: 'Trajectoires de transformation', question: 'Quelle évolution semble-t-elle rechercher ?', has: !vide(transfo), blocks: <>
      {TRANSFORMATION_PHASES.filter(([cle, , champsPhase]) => champsPhase.some(([c]) => (transfo[cle] || {})[c])).map(([cle, titre, champsPhase]) => <Section key={cle} title={titre} className={bloc}>
        <Nature>Hypothèse</Nature>
        {champsPhase.map(([c, l]) => <Statement key={c} title={l} text={(transfo[cle] || {})[c]} />)}
      </Section>)}
    </> },
  ];
  const chap = chapters[chapter] || chapters[0];

  function personaContent(p) {
    const achat = p.ce_qui_le_ferait_acheter || p.ce_qui_la_ferait_acheter;
    const fuite = p.ce_qui_le_ferait_fuir || p.ce_qui_la_ferait_fuir;
    const rien = (champs) => !champs.some((c) => (Array.isArray(p[c]) ? p[c].length : p[c]));
    if (compartment === 'Identité') return <>
      <Section title="Contexte supposé"><Nature>Hypothèse démographique</Nature>
        <p className="psy-prose">{[p.age ? `${p.age} ans` : '', p.genre, p.metier].filter(Boolean).map(esc).join(' · ') || 'Âge et profession non documentés.'}</p>
        <Statement title="Poids dans l'audience" text={p.poids} />
        <Statement title="Situation de vie" text={p.situation_vie} />
        <Statement title="Histoire intérieure" text={p.histoire_interieure} />
        <p className="psy-footnote">Âge et profession proposés par l'analyse, non vérifiés.</p></Section>
      {(arr(p.peurs)[0] || arr(p.desirs)[0] || arr(p.aspirations)[0]) && <div className="psy-persona-motives">
        <Section title="Peur principale">{arr(p.peurs)[0] ? <p className="psy-prose">{formatInline(itemText(p.peurs[0]))}</p> : <Empty>Non documentée.</Empty>}</Section>
        <Section title="Aspiration principale">{arr(p.desirs)[0] || arr(p.aspirations)[0] ? <p className="psy-prose">{formatInline(itemText(arr(p.desirs)[0] || p.aspirations[0]))}</p> : <Empty>Non documentée.</Empty>}</Section>
      </div>}
    </>;
    if (compartment === 'Psychologie' && rien(['archetype_jungien', 'emotion_dominante_mesuree', 'etat_esprit', 'vision_monde', 'tension_existentielle', 'quete_de_sens', 'biais_cognitifs', 'ombre_jungienne', 'rapport_autorite']))
      return <Empty>La lecture psychologique de ce profil n'est pas documentée.</Empty>;
    if (compartment === 'Aspirations' && rien(['aspirations', 'mission_cachee', 'potentiel_non_exprime', 'besoin_d_appartenance', 'desir_de_legacy', 'rapport_argent', 'messages_impactants', 'message_a_lui_dire']))
      return <Empty>Les aspirations de ce profil ne sont pas documentées.</Empty>;
    if (compartment === 'Psychologie') return <Section title="Lecture du profil"><Nature>Interprétation</Nature>
      {p.archetype_jungien && <p className="psy-prose"><strong>{esc(p.archetype_jungien)}</strong></p>}
      <Statement title="Émotion dominante" text={p.emotion_dominante_mesuree} />
      <Statement title="État d'esprit" text={p.etat_esprit} />
      <Statement title="Vision du monde" text={p.vision_monde} />
      <Statement title="Tension existentielle" text={p.tension_existentielle} />
      <Statement title="Quête · Frankl" text={p.quete_de_sens} />
      <Statement title="Biais · Kahneman" text={p.biais_cognitifs} />
      <Statement title="Ombre · Jung" text={p.ombre_jungienne} />
      <Statement title="Rapport à l'autorité" text={p.rapport_autorite} />
      {p.objection_principale && <><h3>Objection identifiée</h3><blockquote className="psy-objection">{formatInline(p.objection_principale)}</blockquote></>}</Section>;
    if (compartment === 'Douleurs et besoins') return <>
      <Section title="Frustrations">{arr(p.frustrations).length ? <TextList values={p.frustrations} /> : <Empty>Frustrations non documentées.</Empty>}</Section>
      {arr(p.peurs).length > 0 && <Section title="Inquiétudes possibles"><TextList values={p.peurs} /></Section>}
      {arr(p.desirs).length > 0 && <Section title="Désirs cachés"><TextList values={p.desirs} /></Section>}</>;
    if (compartment === 'Comportements') return <>
      {(arr(p.habitudes_digitales).length > 0 || arr(p.declencheurs_emotionnels).length > 0 || arr(p.objections_a_lever).length > 0 || p.langage_typique) && <Section title="Habitudes et déclencheurs">
        <Lists groups={[['Habitudes digitales', p.habitudes_digitales], ['Déclencheurs émotionnels', p.declencheurs_emotionnels], ['Objections à lever', p.objections_a_lever]]} />
        {p.langage_typique && <div className="desktop-message"><span>Ce qu'il écrirait en commentaire</span>{citation(p.langage_typique)}</div>}</Section>}
      <Section title="Freins à la décision">
        {(p.objection_principale || p.preuve_attendue || achat || fuite)
          ? <><Statement title="Objection principale" text={p.objection_principale} /><Statement title="Preuve attendue" text={p.preuve_attendue} />
              <Statement title="Déclencheur d'achat" text={achat} /><Statement title="Repoussoir principal" text={fuite} /></>
          : <Empty>Les comportements et freins spécifiques ne sont pas documentés.</Empty>}
      </Section></>;
    if (compartment === 'Aspirations') return <Section title="Aspirations proposées"><Nature>Interprétation</Nature>
      <TextList values={p.aspirations} />
      <Statement title="Mission cachée · Munroe" text={p.mission_cachee} />
      <Statement title="Potentiel bloqué · Munroe" text={p.potentiel_non_exprime} />
      <Statement title="Tribu aspirée" text={p.besoin_d_appartenance} />
      <Statement title="Désir de legacy" text={p.desir_de_legacy} />
      <Statement title="Rapport à l'argent" text={p.rapport_argent} />
      <Lists groups={[['Messages qui le toucheraient', p.messages_impactants]]} />
      {p.message_a_lui_dire && <div className="desktop-message"><span>Message à lui adresser</span>{citation(p.message_a_lui_dire)}</div>}</Section>;
    return <Section title="Fondements et limites">
      <Statement title="Groupe source" text={p.cluster_source} />
      <Statement title="Ancrage dans les données" text={ANCRAGE[p.cluster_grounding_reason] || p.cluster_grounding_reason} />
      {arr(p.signaux_mesures).length > 0 && <div className="desktop-statement"><h3>Signaux mesurés</h3><Chips values={p.signaux_mesures} /></div>}
      <p className="psy-prose">Profil composite construit à partir des commentaires lus : ce n'est pas une personne identifiée.</p></Section>;
  }

  const comparisonRows = {
    Psychologie: [['Émotion dominante', (p) => p.emotion_dominante_mesuree], ['Archétype', (p) => p.archetype_jungien], ['Tension existentielle', (p) => p.tension_existentielle], ['Objection', (p) => p.objection_principale]],
    Besoins: [['Frustrations', (p) => arr(p.frustrations).map(itemText).join(' · ')], ['Aspirations', (p) => arr(p.aspirations).map(itemText).join(' · ')], ['Peurs', (p) => arr(p.peurs).map(itemText).join(' · ')]],
    Comportements: [['Habitudes digitales', (p) => arr(p.habitudes_digitales).map(itemText).join(' · ')], ['Déclencheurs', (p) => arr(p.declencheurs_emotionnels).map(itemText).join(' · ')], ['Freins à la décision', (p) => p.ce_qui_le_ferait_fuir || p.ce_qui_la_ferait_fuir]],
  };

  const panelEvidence = () => <aside className="psy-evidence-panel" aria-label="Fondements de l’analyse">
    <div className="psy-evidence-top"><span className="psy-kicker">Fondements de l’analyse</span>
      <button type="button" className="pd-btn pd-btn--ghost pd-btn--icon" aria-label="Fermer les sources" onClick={() => setEvidence(null)}><Ico name="x" /></button></div>
    <h2>{evidence}</h2>
    <Nature>{actif === 'dashboard' ? 'Mesure calculée' : 'Interprétation à vérifier'}</Nature>
    {emotionPick && evidence === emotionPick && <p className="psy-prose">Catégorie sélectionnée : {emotionPick}. La part est mesurée sur les commentaires ; les commentaires ne sont pas rattachés un par un à une émotion dans ce résultat.</p>}
    <Section title="Corpus" className="">
      <TextList values={[
        meta.total_commentaires != null && `${meta.total_commentaires} commentaires collectés`,
        meta.commentaires_analyses != null && `${meta.commentaires_analyses} analysés`,
        meta.commentaires_lus_par_ia != null && texteLectureIA(meta),
        ontoOk && `${onto.classified_comments} classés en sujets et douleurs, ${onto.assigned_comments} rattachés à au moins un objet`,
        fib.label_confiance && `Fiabilité : ${String(fib.label_confiance).toLowerCase()}`,
        fib.pct_hors_sujet != null && `${fib.pct_hors_sujet} % hors sujet écartés`,
      ]} />
    </Section>
    <Section title="Références et méthode" className="">
      {regles.length > 0
        ? <><p className="psy-prose">Cartes de connaissance mobilisées par l'interprétation :</p><Chips values={[...new Set(regles)]} /></>
        : <p className="psy-prose">Aucune carte de connaissance n'est citée pour cette interprétation.</p>}
      <p className="psy-prose">Les chiffres sont calculés sur les commentaires, sans IA ; les lectures psychologiques sont des interprétations à confronter aux commentaires.</p>
    </Section>
    <button type="button" className="pd-btn pd-btn--outline" onClick={() => open('dashboard', { dashboard: 5 })}>Sources & qualité<Ico name="arrowRight" /></button>
    {commentLibrary()}
  </aside>;

  // Stratège et Créateur se proposent en fin de lecture : Stratégie, Personas, ou le dernier espace présent.
  const vers = (actif === 'personas' || actif === 'strategie' || actif === spaces[spaces.length - 1].id) && data.analysis_id && !partial;

  // Hero : portraits des deux premiers personas ; à défaut, ceux des émotions dominantes. Jamais un visage au hasard.
  const prisHero = new Set(portraits.filter(Boolean).map((u) => u.split('/').pop().replace(/\.webp$/, '')));
  const visages = portraits.filter(Boolean).slice(0, 2);
  for (const e of [...emotions].sort((a, b) => b.value - a.value)) { if (visages.length >= 2) break; const u = pickPortrait(e.label, prisHero); if (u) visages.push(u); }

  return <div className="gv2-pdesk desktop-psychologist">
    <div className="psy-analysis-header">
      <div className="psy-video">
        {vid ? <img src={`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`} alt="Miniature de la vidéo analysée" /> : <span className="psy-video-mark" aria-hidden="true">{esc(data.source_label || 'Source')}</span>}
        <div><span>Psychologue <i>/</i> Analyse d’audience</span>
          <h1>{data.video_context ? esc(String(data.video_context)) : 'Résultats'}</h1>
          {source && <span className="psy-video-source">{esc(source)}</span>}</div>
      </div>
      <div className="psy-header-actions">
        <button type="button" className="pd-btn pd-btn--outline pd-btn--pill" onClick={onReset}><Ico name="arrowLeft" />Nouvelle analyse</button>
        <CopyButton label="Copier la synthèse" className="pd-btn pd-btn--outline pd-btn--pill" getText={() => syntheseEnTexte(data)} />
        {data.analysis_id && <a className="pd-btn pd-btn--ghost pd-btn--icon" href={`/export/pdf/${encodeURIComponent(data.analysis_id)}`} download
          title="Exporter en PDF" aria-label="Exporter en PDF"><Ico name="download" /></a>}
      </div>
    </div>

    {partial && <div className="pd-banner" role="status" aria-live="polite"><i aria-hidden="true" /><div>
      <strong>Les premiers chiffres sont prêts.</strong> L'interprétation psychologique, les personas et la stratégie arrivent petit à petit — cette page se complète toute seule.</div></div>}
    {arr(meta.avertissements).length > 0 && <div className="pd-banner is-warning" role="alert"><i aria-hidden="true" /><div>
      <strong>Analyse faite en mode dégradé.</strong>{meta.avertissements.map((a, i) => <span key={i}> {esc(a)}</span>)}</div></div>}

    <div className="psy-navigation">
      <div role="tablist" aria-label="Espaces du Psychologue">
        {spaces.map((s) => <button type="button" key={s.id} role="tab" aria-selected={actif === s.id} aria-controls="desktop-content"
          className={`pd-btn pd-btn--ghost psy-tab${actif === s.id ? ' is-active' : ''}`} onClick={() => open(s.id)}>
          {s.id === 'personas' ? `Personas (${personas.length})` : s.label}</button>)}
      </div>
      <button type="button" className="pd-btn pd-btn--ghost psy-source-toggle" onClick={() => { setExplore(null); setEvidence('Sources, méthodologie et limites'); }}><Ico name="book" />Sources & méthode</button>
    </div>

    <div className={`psy-reading${evidence || (explore && onto) ? ' has-evidence' : ''}`}>
      <div id="desktop-content" role="tabpanel" aria-label={(spaces.find((s) => s.id === actif) || {}).label} className="psy-content">

        {actif === 'synthese' && <>
          <section className="psy-hero">
            <div className="psy-hero-copy">
              <div className="psy-hero-label"><span className="psy-kicker">Ce que dit cette audience</span><Nature>Interprétation</Nature></div>
              <h2 className={String(titreHero || '').length > 140 ? 'is-long' : undefined}>{titreHero ? formatInline(titreHero) : 'La lecture de l\'audience n\'est pas encore disponible.'}</h2>
              {suiteHero.length > 0 && <p>{formatInline(suiteHero.join(' '))}</p>}
              {insight && <p><strong>Insight · </strong>{formatInline(insight)}</p>}
              {action && <p className="psy-hero-action"><strong>Action · </strong>{formatInline(action)}</p>}
              <div className="psy-hero-tools">
                <EvidenceButton inverse onClick={() => setEvidence('Ce que dit cette audience')} />
                <ListenButton label="Écouter la synthèse" getText={() => texteSynthese(recos, emo, brief)} />
              </div>
              <div className="psy-hero-metrics">
                <div><strong>{meta.total_commentaires ?? '—'}</strong><span>commentaires collectés</span></div>
                <div><strong>{meta.commentaires_lus_par_ia_total ?? meta.commentaires_lus_par_ia ?? meta.commentaires_analyses ?? '—'}</strong><span>{meta.commentaires_lus_par_ia_total != null ? "lus par l'IA" : meta.commentaires_lus_par_ia != null ? 'lus en détail' : 'analysés'}</span></div>
                {ontoOk
                  ? <div><strong>{onto.assigned_comments}</strong><span>rattachés à un sujet ou une douleur</span></div>
                  : <div><strong>{topComments.length}</strong><span>extraits disponibles</span></div>}
              </div>
            </div>
            <div className="psy-hero-visual">
              <div className="psy-portrait-stack">{visages.map((u, i) => <img key={u} src={u} alt={personas[i] && portraits[i] === u ? `Portrait illustratif de ${personas[i].nom || `Persona ${i + 1}`}` : 'Portrait illustratif'} />)}</div>
              <div className="psy-visual-caption"><span>Human insight</span><p>{personas.length >= 2 ? 'Deux profils composites · portraits illustratifs' : 'Portraits illustratifs'}</p></div>
              <DominantEmotion emotions={emotions} onExplore={() => open('dashboard', { dashboard: 1 })} />
            </div>
          </section>

          <Section title="Baromètre de tonalité" note="Mesure calculée" className="psy-card psy-tone-card" icon="message">
            <ToneSpectrum tones={tones} onSelect={(l) => pickEmotion(`Tonalité ${TONALITE[l] || l.toLowerCase()}`)} />
          </Section>

          <div className="psy-synthesis-grid">
            <Section title="Ce qui fait mal" icon="shield" className="psy-card psy-pains"
              note={ontoOk ? `Mesuré · ${onto.classified_comments} commentaires classés` : douleursMesurees ? 'Fréquences mesurées' : arr(psy.frustrations).length ? `${Math.min(5, psy.frustrations.length)} observations · lecture interprétative` : undefined}>
              {ontoOk && arr(onto.top_pains).length
                ? <ObjectList ids={arr(onto.top_pains)} objets={objets} onExplore={explorer} />
                : douleursMesurees
                  ? <ol className="psy-ranked-list">{sf.frustrations.slice(0, 5).map((f, i) => <li key={i}><span>{pad(i + 1)}</span><p>{esc(f.signal || f.label || itemText(f))}</p>{f.pct != null && <strong className="psy-value">{pct(f.pct)}</strong>}</li>)}</ol>
                  : arr(psy.frustrations).length
                    ? <ol className="psy-ranked-list">{psy.frustrations.slice(0, 5).map((f, i) => <li key={i}><span>{pad(i + 1)}</span><p>{formatInline(itemText(f))}</p></li>)}</ol>
                    : <Empty>Aucune douleur n'a été relevée.</Empty>}
              <p className="psy-footnote">{ontoOk ? 'Part des commentaires classés · cliquez une douleur pour voir les commentaires qui la portent.' : douleursMesurees ? 'Fréquences mesurées sur les commentaires.' : 'Ordre du résultat · fréquences non disponibles.'}</p>
              <TextAction onClick={() => open(aPsychologie ? 'psychologie' : 'dashboard', { chapter: 1, dashboard: 2 })}>Approfondir les douleurs</TextAction>
            </Section>

            <Section title="Leur vision du monde" note="Lecture interprétative" icon="brain" className="psy-card psy-worldview">
              {cult.visions_du_monde || psy.systeme_de_valeurs || interp.socio_culturelle?.main_insight
                ? <p className="psy-prose">{formatInline(itemText(cult.visions_du_monde || psy.systeme_de_valeurs || interp.socio_culturelle.main_insight))}</p>
                : <Empty>La vision du monde n'est pas documentée pour cette analyse.</Empty>}
              {(emo.besoins_sous_jacents || psy.besoins_identitaires) && <div className="psy-need"><Ico name="heart" size={17} /><div><h3>Besoin profond</h3><p>{formatInline(itemText(emo.besoins_sous_jacents || psy.besoins_identitaires))}</p></div></div>}
              <EvidenceButton label="Consulter les fondements de la vision du monde" onClick={() => setEvidence('Vision du monde et besoin profond')} />
            </Section>

            <Section title="Ce qui les retient" note="Hypothèses" className="psy-card psy-fears">
              {arr(psy.peurs_implicites).length || arr(asp.freins_aux_aspirations).length
                ? <TextList values={(arr(psy.peurs_implicites).length ? psy.peurs_implicites : asp.freins_aux_aspirations).slice(0, 4)} />
                : <Empty>Aucune peur ni aucun frein n'est documenté.</Empty>}
            </Section>
            <Section title="Ce qu’ils aspirent à vivre" note="Interprétations" icon="sparkles" className="psy-card psy-aspirations">
              {arr(asp.ambitions).length || arr(psy.desirs_caches).length
                ? <TextList values={(arr(asp.ambitions).length ? asp.ambitions : psy.desirs_caches).slice(0, 4)} />
                : <Empty>Aucune aspiration n'est documentée.</Empty>}
            </Section>
          </div>

          <div className="psy-bottom-grid">
            <Section title="La parole de l’audience" note="Extraits originaux" icon="quote" className="psy-card psy-quotes">
              {topComments.length ? <div>{topComments.slice(0, 2).map((c) => <figure key={c.id}><blockquote>« {esc(c.text)} »</blockquote>
                <figcaption>{c.author && c.author !== 'inconnu' ? esc(c.author) : 'Commentaire'}{c.likes > 0 && <span><Ico name="thumbsUp" size={12} />{Number(c.likes).toLocaleString('fr-FR')}</span>}</figcaption></figure>)}</div>
                : <Empty>Aucun commentaire n'est joint à ce résultat.</Empty>}
              <TextAction onClick={() => setEvidence('Commentaires disponibles')}>Écouter l’audience</TextAction>
            </Section>
            <Section title="Sujets dominants" note={ontoOk ? 'Top 5 · mesuré' : 'Top 5'} className="psy-card psy-topics">
              {ontoOk && arr(onto.top_topics).length
                ? <ObjectList ids={arr(onto.top_topics)} objets={objets} onExplore={explorer} />
                : sujets.length
                  ? <ol className="psy-ranked-list">{sujets.slice(0, 5).map((s, i) => <li key={i}><span>{pad(i + 1)}</span><p>{esc(String(s.theme || s.mot || ''))}</p>{s.pct != null && <strong className="psy-value">{pct(s.pct)}</strong>}</li>)}</ol>
                  : <Empty>Aucun sujet récurrent n'a été mesuré pour cette analyse.</Empty>}
              {faibles.length > 0 && <p className="psy-footnote">{faibles.length} signal{faibles.length > 1 ? 'aux' : ''} faible{faibles.length > 1 ? 's' : ''} en plus, à voir dans l'analyse thématique.</p>}
              <TextAction onClick={() => open('dashboard', { dashboard: 2 })}>Analyse thématique</TextAction>
            </Section>
          </div>

          {onto && !ontoOk && <p className="psy-prose psy-warning" role="status" aria-live="polite">
            {onto.status === 'pending' ? 'Sujets et douleurs vérifiés : classement en cours. Ce bloc se mettra à jour seul ; en attendant, la lecture ci-dessus reste celle des mesures habituelles.'
              : `Sujets et douleurs vérifiés indisponibles : ${onto.reason || 'le classement n’a pas abouti.'} La lecture ci-dessus reste celle des mesures habituelles.`}</p>}
          <div className="psy-validity"><Ico name="info" size={15} /><span>{fib.label_confiance ? `Fiabilité : ${String(fib.label_confiance).toLowerCase()} · ` : ''}Analyse interprétative · couverture et limites à consulter.</span>
            <button type="button" className="pd-btn pd-btn--ghost" onClick={() => setEvidence('Couverture et limites')}>Voir les limites<Ico name="chevronRight" /></button></div>
        </>}

        {actif === 'dashboard' && <>
          <PageTitle icon="chart" title="Les données de l’audience." text="Ce qui a été mesuré sur les commentaires, sans IA." />
          <SubNav label="Vues du Dashboard" items={DASHBOARD_VIEWS} active={DASHBOARD_VIEWS[dashboard]} onChange={(_, i) => { setDashboard(i); setEmotionPick(null); }} />
          {dashboard === 0 && <>{overviewMetrics}<div className="psy-dashboard-grid">
            {emotionBars('Distribution émotionnelle')}
            <Section title="Tonalité des commentaires" note="Mesure calculée"><ToneSpectrum tones={tones} onSelect={(l) => pickEmotion(`Tonalité ${TONALITE[l] || l.toLowerCase()}`)} /></Section>
            {!vide(kpis) && <Section title="Indicateurs d’analyse" note="Scores calculés" className="psy-card psy-indicator-section"><div className="psy-indicators">
              {Object.entries(kpis).map(([nom, valeur]) => { const v = valeur && typeof valeur === 'object' ? valeur : { score: valeur };
                const mesure = typeof v.score === 'number';
                if (!mesure && !v.label) return null;
                const variables = v.variables && typeof v.variables === 'object' ? Object.entries(v.variables).map(([k, x]) => `${k} = ${x}`).join(' · ') : '';
                return <div key={nom}><div><span>{libelle(nom)}</span><strong>{mesure ? Math.round(v.score) : '—'}<small> / 100</small></strong></div>
                  {v.label && <p>{esc(String(v.label))}</p>}
                  {mesure && <meter min={0} max={100} value={v.score} aria-label={libelle(nom)} />}
                  {(v.description || v.lecture) && <p>{esc(String(v.description || v.lecture))}</p>}
                  {(v.formule || v.interpretation) && <details><summary>Méthode de calcul</summary>{v.interpretation && <p>{esc(String(v.interpretation))}</p>}{v.formule && <code>{String(v.formule)}</code>}{variables && <small>{esc(variables)}</small>}</details>}
                </div>; })}
            </div></Section>}
          </div></>}
          {dashboard === 1 && <>
            {dominant && <section className="psy-dashboard-emotion-hero"><div><span className="psy-kicker">Signal dominant</span><h3>{dominant.label}</h3>
              <p>{pct(dominant.value)} des émotions mesurées sur les commentaires.</p>
              <EvidenceButton inverse onClick={() => pickEmotion(dominant.label)} /></div>
              <DominantEmotion emotions={emotions} onExplore={() => setEvidence('Distribution émotionnelle')} /></section>}
            <div className="psy-dashboard-grid">
              {emotionBars('Émotions identifiées')}
              {toneBars('Tonalité exprimée')}
              {Object.keys(pos).length > 0 ? <Bars title="Positions" items={Object.entries(pos).map(([k, v]) => ({ label: libelle(k), value: v.pct || 0, count: v.count }))} />
                : <Section title="Positions" className="psy-card psy-wide"><Empty>Les positions favorables, opposées et neutres n'ont pas été mesurées. La tonalité ne doit pas être assimilée au positionnement.</Empty></Section>}
              {(tension || tendance || db.dominant_desire || signalDominant) && <Section title="Lecture d'ensemble">
                <Statement title="Tension principale" text={tension} />
                <Statement title="Tendance dominante" text={tendance && libelle(tendance)} />
                <Statement title="Désir dominant" text={db.dominant_desire} />
                <Statement title="Signal dominant" text={signalDominant && libelle(signalDominant)} /></Section>}
              {pol.phrase && <Section title="Polarisation de l'audience" note={pol.label ? `${esc(pol.label)}${pol.score != null ? ` · score ${pol.score}` : ''}` : undefined}><p className="psy-prose">{formatInline(String(pol.phrase))}</p></Section>}
              {(!vide(mok) || !vide(iry)) && <Section title="Signaux de moquerie & ironie" note="Un enthousiasme ironique n'est pas de l'adhésion" className="psy-card psy-wide">
                <Metrics items={[{ label: 'Moquerie', value: `${mok.count || 0} (${mok.pct || 0} %)`, detail: mok.level }, { label: 'Ironie', value: `${iry.count || 0} (${iry.pct || 0} %)`, detail: iry.level || (iry.count ? 'détectée' : 'absente') }]} />
                <div className="psy-quotes"><div>{[...arr(mok.examples), ...arr(iry.examples)].slice(0, 6).map((ex, i) => <figure key={i}><blockquote>{citation(itemText(ex))}</blockquote></figure>)}</div></div></Section>}
              {(emo.signaux_authenticite || emo.signaux_artificialite) && <Section title="Authenticité des réactions">
                <Statement title="Signaux d'authenticité" text={emo.signaux_authenticite} />
                <Statement title="Signaux d'artificialité" text={emo.signaux_artificialite} /></Section>}
            </div>
            {!emotions.length && vide(pos) && <Empty>Aucune émotion ni position n'a été mesurée pour cette analyse.</Empty>}</>}
          {dashboard === 2 && <>
            {ontoOk && <div className="psy-dashboard-grid">
              <Section title="Sujets" note={`Part des ${onto.classified_comments} commentaires classés`}>
                {arr(onto.objects).some((o) => o.type === 'topic' && forceDe(o) !== 'weak_signal') ? <ObjectList ids={arr(onto.objects).filter((o) => o.type === 'topic' && forceDe(o) !== 'weak_signal').map((o) => o.object_id)} objets={objets} onExplore={explorer} /> : <Empty>Aucun sujet au-delà des signaux faibles.</Empty>}</Section>
              <Section title="Douleurs" note="Dites ou suggérées · mesurées">
                {arr(onto.objects).some((o) => o.type === 'pain' && forceDe(o) !== 'weak_signal') ? <ObjectList ids={arr(onto.objects).filter((o) => o.type === 'pain' && forceDe(o) !== 'weak_signal').map((o) => o.object_id)} objets={objets} onExplore={explorer} /> : <Empty>Aucune douleur au-delà des signaux faibles.</Empty>}</Section>
              {faibles.length > 0 && <Section title="Signaux faibles" note="Un commentaire ou presque · à ne pas lire comme une tendance" className="psy-card psy-wide">
                <div className="desktop-chips psy-weak-signals">{faibles.map((o) =>
                  <button type="button" key={o.object_id} aria-label={`Explorer : ${o.canonical_label}`} onClick={() => explorer(o.object_id)}>{ONTO_TYPES[o.type]} · {esc(o.canonical_label)}</button>)}</div></Section>}
            </div>}
            {onto && !ontoOk && <p className="psy-prose psy-warning">{onto.status === 'pending' ? 'Sujets et douleurs vérifiés : classement en cours, ce bloc se mettra à jour seul.' : (onto.reason || 'Les sujets et douleurs n’ont pas pu être classés pour cette analyse.')} Les mesures ci-dessous restent valables.</p>}
            <div className="psy-dashboard-grid">
              {[['Frustrations identifiées', sf.frustrations], ['Attentes & désirs', sf.attentes], ['Objections', sf.objections]].filter(([, l]) => arr(l).length).map(([titre, l]) =>
                <Section key={titre} title={titre} note="Ce que l'audience exprime le plus souvent"><ol className="psy-ranked-list">{l.map((it, i) => <li key={i}><span>{pad(i + 1)}</span>
                  <p>{esc(it.signal || it.label || itemText(it))}{arr(it.examples)[0] && <small className="psy-sub">{esc(it.examples[0])}</small>}</p>
                  <strong className="psy-value">{it.pct != null ? pct(it.pct) : ''}{it.count != null && <small>{it.count} cmnt</small>}</strong></li>)}</ol>
                  <EvidenceButton onClick={() => setEvidence(titre)} /></Section>)}
              {sujets.length > 0 && <Section title="Sujets récurrents" note="Mots mesurés"><ol className="psy-ranked-list">{sujets.map((s, i) => <li key={i}><span>{pad(i + 1)}</span>
                <p>{esc(String(s.theme || s.mot || ''))}{s.exemple && <small className="psy-sub">{esc(String(s.exemple))}</small>}</p>
                <strong className="psy-value">{s.pct != null ? pct(s.pct) : ''}{s.count != null && <small>{s.count} occurrences</small>}</strong></li>)}</ol></Section>}
              {champs.length > 0 && <Section title="Champs lexicaux détectés" className="psy-card psy-wide"><div className="desktop-cards">{champs.map((c, i) => {
                const mots = arr(c.words).length ? c.words : arr(c.tokens);
                const exemple = c.exemple || arr(c.examples)[0];
                return <Card key={i} title={esc(String(c.field || c.nom || ''))} rows={[['Part', c.pct != null ? `${c.pct} % des commentaires${c.count != null ? ` · ${c.count} occurrences` : ''}` : null], ['Exemple', exemple]]}><Chips values={mots.slice(0, 5)} /></Card>; })}</div></Section>}
            </div>
            {!ontoOk && !sujets.length && !arr(sf.frustrations).length && !arr(sf.attentes).length && !arr(sf.objections).length && !champs.length && <Section title="Thèmes, attentes et cooccurrences"><Empty>Aucun thème n'a été mesuré pour cette analyse.</Empty></Section>}
          </>}
          {dashboard === 3 && <div className="psy-dashboard-grid">
            {!vide(demo) ? <Section title="Composition estimée" note="Estimation, pas un recensement">
              <Metrics items={[
                { label: 'Hommes', value: (demo.genre || {}).hommes != null ? `${demo.genre.hommes} %` : null },
                { label: 'Femmes', value: (demo.genre || {}).femmes != null ? `${demo.genre.femmes} %` : null },
              ]} />
              {arr(demo.tranches_age).length > 0 && <Bars title="Âge estimé" note="Estimation" items={demo.tranches_age.map((t) => ({ label: String(t.tranche), value: Math.round(t.pourcentage || 0) }))} />}
              <Lists groups={[['Métiers probables', demo.metiers_probables], ["Centres d'intérêt", demo.centres_interet], ['Comportements digitaux', demo.comportements_digitaux],
                ['Pays', (demo.localisation || {}).pays], ['Villes / régions', (demo.localisation || {}).villes_regions]]} />
              <Statement title="Niveau social probable" text={demo.niveau_social_probable} />
              <Statement title="Note (inférence)" text={(demo.localisation || {}).note} />
              <p className="psy-footnote">Ces caractéristiques ne sont pas vérifiées par des données démographiques individuelles.</p></Section>
              : <Section title="Composition estimée"><Empty>La composition de l'audience n'a pas été estimée pour cette analyse.</Empty></Section>}
            <Section title="Groupes comportementaux" note="Des sous-ensembles qui parlent de la même chose, avec les mêmes mots">
              {groupes.length ? <div className="desktop-cards">{groupes.map((g, i) => { const tokens = arr(g.mots_cles).length ? g.mots_cles : arr(g.top_tokens);
                const samples = arr(g.exemples).length ? g.exemples : arr(g.samples); const taille = g.taille ?? g.size;
                return <Card key={i} title={`Groupe ${i + 1}${g.pct != null ? ` · ${g.pct} %` : ''}`} rows={[['Taille', taille != null ? `${taille} commentaires` : null],
                  ['Position dominante', (g.stance_dominante || g.stance) && libelle(g.stance_dominante || g.stance)], ['Émotion dominante', (g.emotion_dominante || g.emotion) && libelle(g.emotion_dominante || g.emotion)],
                  ['Part des likes', g.likes_pct > 0 ? `${g.likes_pct} %` : null]]}><Chips values={tokens} />
                  {samples.slice(0, 2).map((s, j) => <p className="psy-prose" key={j}>{citation(String(s))}</p>)}</Card>; })}</div>
                : <Empty>Aucun groupe mesuré pour cette vidéo.</Empty>}
              {personas.length > 0 && <TextAction onClick={() => open('personas')}>Explorer les profils composites</TextAction>}
            </Section>
          </div>}
          {dashboard === 4 && <>
            <Section title="Mots, expressions et champs lexicaux">
              {arr(lexique.top_mots).length || arr(lexique.top_bigrams).length ? <div className="desktop-lists">
                {arr(lexique.top_mots).length > 0 && <div><h3>Mots les plus significatifs</h3><Chips values={lexique.top_mots.slice(0, 14).map(motLexical)} /></div>}
                {arr(lexique.top_bigrams).length > 0 && <div><h3>Expressions fréquentes</h3><Chips values={lexique.top_bigrams.slice(0, 12).map((b) => { const n = b && (b.count ?? b.freq); return `${motLexical(b)}${n > 1 ? ` · ${n}` : ''}`; })} /></div>}
              </div> : <Empty>Les fréquences lexicales ne sont pas disponibles pour cette analyse.</Empty>}
              {arr(mkt.mots_cles).length > 0 && <div className="desktop-statement"><h3>Mots-clés de l'audience</h3><Chips values={mkt.mots_cles} /></div>}
            </Section>
            {commentLibrary()}
          </>}
          {dashboard === 5 && <>
            <div className="psy-dashboard-grid">
              <Section title="Couverture du corpus"><Metrics items={[
                { label: 'Collectés', value: meta.total_commentaires ?? null },
                { label: 'Analysés', value: meta.commentaires_analyses ?? null },
                { label: "Lus en détail par l'IA", value: meta.commentaires_lus_par_ia ?? null },
                { label: "Lus par paquets par l'IA", value: meta.commentaires_lus_en_synthese || null },
                { label: 'Hors sujet', value: fib.pct_hors_sujet != null ? `${fib.pct_hors_sujet} %` : null, detail: `${fib.commentaires_hors_sujet || 0} écartés` },
              ]} />
                {ontoOk && <p className="psy-footnote psy-chain">Sujets et douleurs — collectés {onto.collected_comments} · exclus (spam ou vides) {(onto.excluded_comments || 0) + (onto.empty_comments || 0)} · éligibles {onto.eligible_comments} · classés {onto.classified_comments}{onto.not_sent_comments ? ` (${onto.not_sent_comments} non lus, au-delà du plafond)` : ''} · rattachés à au moins un objet {onto.assigned_comments}</p>}</Section>
              <Section title="Méthodologie et limites"><TextList values={[
                'Les chiffres sont calculés sur les commentaires collectés ; les lectures psychologiques sont produites ensuite par l’IA.',
                'Un commentaire ne représente pas nécessairement une personne distincte.',
                'Les personnes qui commentent ne représentent pas l’ensemble des spectateurs.',
                'Les interprétations et les profils composites ne sont pas des diagnostics individuels.',
                ...arr(ontoOk && onto.limits).map(String),
                ...arr(meta.avertissements).map(String),
              ]} /></Section>
              {(!vide(ws) || !vide(wp) || !vide(fib)) && <Section title="Métriques pondérées par engagement" note="Un commentaire très liké pèse plus qu'un commentaire isolé" className="psy-card psy-wide"><Metrics items={[
                { label: 'Sentiment pondéré', value: ws.score ?? null, detail: ws.interpretation },
                { label: 'Sentiment brut', value: ws.score_raw ?? null, detail: 'non pondéré (moyenne)' },
                { label: 'Polarisation pondérée', value: wp.score ?? null, detail: wp.label },
                { label: 'Likes analysés', value: ws.total_likes ?? null, detail: 'engagement total mesuré' },
                { label: 'Confiance', value: fib.label_confiance ?? null, detail: fib.commentaires_analyses != null ? `${fib.commentaires_analyses} commentaires analysés` : '' },
                { label: 'Scepticisme', value: db.skepticism_score ?? null, detail: 'part de doute exprimé' },
                { label: 'Opportunité', value: db.opportunity_score ?? null, detail: 'potentiel de conversion mesuré' },
              ]} /></Section>}
              {!vide(res) && <Section title={likesResonance > 0 ? 'Résonance par camp & densité argumentative' : 'Densité argumentative par camp'} className="psy-card psy-wide"
                note={likesResonance > 0 ? 'Qui fait réagir, et qui argumente' : "Ces commentaires n'ont pas de likes : seule la manière d'argumenter est mesurable"}>
                <ol className="psy-ranked-list">{Object.entries(res).map(([camp, v], i) => <li key={camp}><span>{pad(i + 1)}</span>
                  <p>{libelle(camp)}<small className="psy-sub">{(ard[camp] || {}).avg_words != null ? `${ard[camp].avg_words} mots · ${ard[camp].label || ''}` : ''}</small></p>
                  {likesResonance > 0 && <strong className="psy-value">{v.pct} %<small>{v.likes} ♥</small></strong>}</li>)}</ol></Section>}
            </div>
            {PREUVES_STATISTIQUES.filter(([c]) => (livr[c] || {}).conclusion).map(([cle, titre]) => <Insight key={cle} title={titre} data={livr[cle]} />)}
            {commentLibrary()}
          </>}
        </>}

        {actif === 'psychologie' && <>
          <PageTitle icon="book" title="Comprendre les comportements." text="Une lecture interprétative, distincte des données mesurées." />
          <div className="psy-chapter-layout">
            <nav aria-label="Chapitres de psychologie" className="psy-chapter-nav">
              <div className="psy-chapter-progress"><span>Votre lecture</span><strong>{pad(chapter + 1)}<small> / {pad(chapters.length)}</small></strong><div><span style={{ width: `${((chapter + 1) / chapters.length) * 100}%` }} /></div></div>
              {chapters.map((c, i) => <button type="button" key={c.title} aria-current={chapter === i ? 'page' : undefined}
                className={`pd-btn pd-btn--ghost${chapter === i ? ' is-active' : ''}`} onClick={() => setChapter(i)}>
                <span>{pad(i + 1)}</span>{c.title}<Ico name="chevronRight" /></button>)}
            </nav>
            <article className="psy-chapter"><span className="psy-kicker">Chapitre {pad(chapter + 1)} · {chap.title}</span><h2>{chap.question}</h2>
              {!chap.has ? <div className="psy-card"><Empty>Ce chapitre n'a pas de résultat documenté pour cette analyse. Rien n'a été inventé pour le remplir.</Empty></div> : chap.blocks}
              <EvidenceButton onClick={() => setEvidence(chap.title)} />
              <p className="psy-footnote">Ces lectures sont des interprétations à valider, pas des faits sur l’intériorité des personnes.</p>
            </article>
          </div>
        </>}

        {actif === 'strategie' && <>
          <PageTitle icon="compass" title="De la lecture à l’action." text="Ce que cette analyse recommande de dire, de faire et d’éviter." />
          <div className="psy-stack">
          {(recos.verite_de_l_audience || recos.message_central || recos.promesse_authentique || recos.insight_strategique_cle) && <Section title="Ce qu'il faut retenir" note="La lecture stratégique en quatre phrases">
            <Statement title="Vérité de l'audience" text={recos.verite_de_l_audience} />
            {enParagraphes(recos.message_central).length > 0 && (() => { const [first, ...rest] = enParagraphes(recos.message_central);
              return <div className="desktop-statement"><h3>Message central</h3><div className="desktop-message">{formatInline(first.texte)}</div>
                {rest.map((p, i) => <p className="psy-prose" key={i}>{p.libelle && <span className="pd-key">{p.libelle}</span>}{formatInline(p.texte)}</p>)}</div>; })()}
            <Statement title="Promesse authentique" text={recos.promesse_authentique} />
            <Statement title="Insight stratégique" text={recos.insight_strategique_cle} />
          </Section>}
          {actionsPrio.length > 0 && <Section title="Actions prioritaires" note="Dans l'ordre où les engager"><ol className="psy-ranked-list">
            {actionsPrio.map((a, i) => <li key={i}><span>{pad(i + 1)}</span><p>{formatInline(itemText(a))}</p></li>)}</ol></Section>}
          {etapes.length > 0 && <Section title="Feuille de route"><ol className="desktop-roadmap">{etapes.map((e, i) => {
            const texte = typeof e === 'string' ? e : [e.horizon, e.action].filter(Boolean).join(' : ');
            const [horizon, ...reste] = texte.split(' : ');
            return <li key={i}>{reste.length ? <><span>{esc(horizon)}</span><p>{formatInline(reste.join(' : '))}</p></> : <><span>{pad(i + 1)}</span><p>{formatInline(texte)}</p></>}</li>; })}</ol></Section>}
          {recos.ce_qu_ils_ne_disent_pas_mais_veulent_entendre && <Section title="Ce qu'ils ne disent pas, mais veulent entendre">
            <div className="desktop-message">{formatInline(recos.ce_qu_ils_ne_disent_pas_mais_veulent_entendre)}</div></Section>}
          {(recos.positionnement || recos.differenciation || recos.strategie_contenu) && <Section title="Positionnement & différenciation">
            <Statement title="Positionnement recommandé" text={recos.positionnement} />
            <Statement title="Différenciation" text={recos.differenciation} />
            <Statement title="Stratégie de contenu" text={recos.strategie_contenu} /></Section>}
          {(arr(recos.angles_narratifs).length > 0 || arr(recos.risques_strategiques).length > 0) && <Section title="Récits à porter & risques à éviter">
            <Lists groups={[['Angles narratifs', recos.angles_narratifs], ['Risques stratégiques', recos.risques_strategiques]]} /></Section>}
          {!vide(mkt) && <Section title="Signaux exploitables" note="Ce que cette lecture ouvre comme prises concrètes">
            <Statement title="Positionnement marketing" text={mkt.positionnement_recommande} />
            <Lists groups={[['Objections visibles', mkt.objections_visibles], ['Objections invisibles', mkt.objections_invisibles], ['Déclencheurs émotionnels', mkt.declencheurs_emotionnels],
              ['Leviers de conversion', mkt.leviers_de_conversion], ["Opportunités d'offre", mkt.opportunites_offre], ['Opportunités de contenu', mkt.opportunites_contenu],
              ['Angles de contenu', mkt.angles_de_contenu], ['Sujets qui attirent', mkt.sujets_qui_attirent], ['Sujets qui divisent', mkt.sujets_qui_divisent],
              ['Risques de communication', mkt.risques_communication], ['Accroches performantes', mkt.hooks_performants]]} /></Section>}
          {!vide(caches) && <Section title="Marchés cachés & opportunités" note="Segments et opportunités que les données rendent visibles">
            {arr(caches.segments_detectes).length > 0 && <div className="desktop-cards">{caches.segments_detectes.map((seg, i) => <Card key={i} title={esc(String(seg.segment || `Segment ${i + 1}`))}
              rows={[['Taille estimée', seg.taille_estimee], ['Valeur potentielle', seg.valeur_potentielle], ['Description', seg.description], ['Signaux', seg.signaux]]} />)}</div>}
            <Lists groups={[['Besoins sous-exprimés', caches.besoins_sous_exprimes], ['Opportunités de niche', caches.opportunites_niche], ['Audiences adjacentes', caches.audiences_adjacentes]]} />
            {caches.angle_differentiant && <div className="desktop-message"><span>Angle différentiant</span>{formatInline(caches.angle_differentiant)}</div>}</Section>}
          {!vide(ident) && <Section title="Cohérence & identité perçues" note="Ce que ce contenu projette">
            <Statement title="Cohérence perçue" text={ident.coherence_percue} />
            <Statement title="Authenticité perçue" text={ident.authenticite_percue} />
            <Statement title="Singularité" text={ident.singularite} />
            <Statement title="Crédibilité" text={ident.credibilite} />
            <Statement title="Confiance générée" text={ident.confiance_generee} />
            <Statement title="Incohérences détectées" text={ident.incaherences_detectees} />
            <Lists groups={[['Points de différenciation', ident.points_de_differenciation], ['Faiblesses narratives', ident.faiblesses_narratives]]} />
            <Statement title="Récit dominant" text={ident.recit_dominant} /></Section>}
          </div>
        </>}

        {actif === 'personas' && <>
          <PageTitle icon="users" title={persona ? esc(persona.nom || `Persona ${selected + 1}`) : 'Les profils de votre audience.'} text="Profils composites interprétatifs · non des individus identifiés."
            action={personas.length > 1 && <button type="button" className="pd-btn pd-btn--outline" onClick={() => { setComparing(!comparing); setSelected(null); }}>{comparing ? 'Retour aux profils' : 'Comparer les personas'}</button>} />
          {comparing ? <>
            <SubNav role="group" label="Dimensions de comparaison" items={Object.keys(comparisonRows)} active={comparison} onChange={(id) => setComparison(id)} />
            <div className="psy-comparison"><table><thead><tr><th>Dimension</th>{personas.map((p, i) => <th key={i}>{esc(p.nom || `Persona ${i + 1}`)}</th>)}</tr></thead>
              <tbody>{comparisonRows[comparison].map(([row, get]) => <tr key={row}><th>{row}</th>{personas.map((p, i) => <td key={i}>{get(p) ? formatInline(itemText(get(p))) : 'Non documenté'}</td>)}</tr>)}</tbody></table></div>
          </> : persona ? <>
            <button type="button" className="pd-btn pd-btn--ghost psy-back" onClick={() => setSelected(null)}><Ico name="arrowLeft" />Tous les profils</button>
            <div className="psy-persona-detail">
              <aside className="psy-persona-identity">
                <div className="psy-persona-detail-image"><Portrait p={persona} index={selected} src={portraits[selected]} /><span>Portrait illustratif</span></div>
                {partDe(persona.poids) != null && <div className="psy-persona-share"><ShareRing value={partDe(persona.poids)} /><div><strong>Poids estimé</strong><span>dans l’audience composite</span></div></div>}
                <h3>{esc(persona.nom || `Persona ${selected + 1}`)}</h3>
                <p>{[persona.age ? `${persona.age} ans` : '', persona.genre, persona.metier].filter(Boolean).map(esc).join(' · ') || 'Âge et contexte non documentés.'}</p>
                <Nature>Âge et contexte supposés</Nature>
                <div className="psy-persona-copy"><CopyButton label="Copier la fiche" className="pd-btn pd-btn--outline pd-btn--pill" getText={() => personaEnTexte(persona, persona.nom || `Persona ${selected + 1}`)} /></div>
              </aside>
              <article className="psy-persona-reading">
                <SubNav role="group" label="Compartiments du persona" items={COMPARTMENTS} active={compartment} onChange={(id) => setCompartment(id)} />
                {personaContent(persona)}
                <EvidenceButton onClick={() => setEvidence(`Fondements du persona : ${persona.nom || `Persona ${selected + 1}`}`)} />
              </article>
            </div>
          </> : <div className="psy-persona-catalog">{personas.map((p, i) => <article key={i} className="psy-persona-card">
            <div className="psy-persona-card-image"><Portrait p={p} index={i} src={portraits[i]} lazy />
              <span>Profil composite {pad(i + 1)} · portrait illustratif</span>
              {partDe(p.poids) != null && <div><ShareRing value={partDe(p.poids)} /><p>Poids estimé<br />de l’audience</p></div>}</div>
            <div className="psy-persona-card-body">
              <Nature>Interprétation</Nature>
              <h3>{esc(p.nom || `Persona ${i + 1}`)}</h3>
              <p className="psy-persona-emotion">{formatInline(itemText(p.emotion_dominante_mesuree || p.etat_esprit || p.tension_existentielle || '')) || 'Émotion dominante non documentée.'}</p>
              <div className="psy-persona-tensions">
                <div><span>Peur principale</span><p>{formatInline(itemText(arr(p.peurs)[0] || p.objection_principale || '')) || 'Non documentée.'}</p></div>
                <div><span>Désir principal</span><p>{formatInline(itemText(arr(p.desirs)[0] || arr(p.aspirations)[0] || '')) || 'Non documenté.'}</p></div>
              </div>
              <button type="button" className="pd-btn pd-btn--outline" onClick={() => { setSelected(i); setCompartment('Identité'); }}>Explorer le profil<Ico name="arrowUpRight" /></button>
            </div></article>)}</div>}
          <p className="psy-footnote">Les parts estimées et les contextes supposés ne constituent pas des statistiques de représentativité vérifiées.</p>
        </>}

        <footer className="psy-footer">
          <span><i className="is-complete">Psychologue</i><Ico name="chevronRight" size={13} /><i className={actif === 'personas' ? 'is-complete' : ''}>Personas</i><Ico name="chevronRight" size={13} /><i>Stratège</i></span>
          <div className="psy-footer-actions">
            {vers && onGoToCreateur && <button type="button" className="pd-btn pd-btn--outline" onClick={() => onGoToCreateur(data)}>Passer au Créateur<Ico name="arrowRight" /></button>}
            {vers
              ? <button type="button" className="pd-btn pd-btn--primary" onClick={() => onGoToStratege(data)}>Construire la stratégie<Ico name="arrowRight" /></button>
              : personas.length > 0 && actif !== 'personas'
                ? <button type="button" className="pd-btn pd-btn--primary" onClick={() => open('personas')}>Voir les personas<Ico name="arrowRight" /></button>
                : data.analysis_id && !partial && <button type="button" className="pd-btn pd-btn--primary" onClick={() => onGoToStratege(data)}>Construire la stratégie<Ico name="arrowRight" /></button>}
          </div>
        </footer>
      </div>
      {evidence && panelEvidence()}
      {!evidence && explore && onto && <ObjectExplorer onto={onto} index={data.comment_index} objectId={explore} onClose={() => setExplore(null)} onExplore={setExplore} />}
    </div>
  </div>;
}

/* Portrait en couleur : banque d'images de Gabriel (émotion du persona) ; à défaut, visage stable
   tiré du nom ; si la photo ne charge pas, les initiales. */
function Portrait({ p, index, src, lazy = false }) {
  const [echec, setEchec] = useState(false);
  const nom = p.nom || `Persona ${index + 1}`;
  if (echec) return <div className="psy-persona-fallback" aria-hidden="true">{nom.split(/\s+/).slice(0, 2).map((m) => m[0] || '').join('').toUpperCase()}</div>;
  return <img src={src || personaPhotoUrl(nom, index, p.genre)} alt={`Portrait illustratif de ${nom}`} loading={lazy ? 'lazy' : undefined} onError={() => setEchec(true)} />;
}
