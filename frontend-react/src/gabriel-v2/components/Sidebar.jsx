import { lireDate } from '../dates.js';
import React, { useEffect, useMemo, useState } from 'react';
import { GabrielMark, Icon } from '../icons.jsx';
import { workspaceInitial } from '../data-adapters.js';
import { agents } from '../agent-registry.js';
import { fetchV2, isLoginResponse, readApiPayload } from '../api-client.js';

/* Le rail range ce que l'on possède (espaces, sources, agents, stratégies).
   Là où l'on travaille — Psychologue, le Stratège, Créateur, Conversation,
   Activité, Mémoire — reste dans les onglets du haut : aucun doublon. */
/* Menu organisé (2026-12-07) : l'accueil, puis l'historique de chaque agent — analyses (Psychologue),
   stratégies (Stratège), scripts (Créateur) — puis les comparaisons et les agents. Les anciennes
   sections Espaces et Bibliothèque restent joignables par lien (?section=) mais ne sont plus au menu. */
// shortcut: adresse de contact encore à fournir — tant qu'elle est vide, le mail s'ouvre sans destinataire.
const CONTACT_EMAIL = '';

// Barre d'icônes rondes (ordinateur) : 5 entrées. « Historique » ouvre le panneau des historiques par agent.
const pastilles = [
  { id: 'home', icon: 'home', label: 'Accueil' },
  { id: 'historique', icon: 'folder', label: 'Historique' },
  { id: 'scripts', icon: 'file', label: 'Scripts' },
  { id: 'conversation', icon: 'message', label: 'Conversation' },
  { id: 'settings', icon: 'settings', label: 'Réglages' },
];
// Sous-menu du panneau « Historique » : un historique par agent.
const railItems = [
  { id: 'analyses', icon: 'activity', label: 'Analyses', hint: 'Psychologue' },
  { id: 'strategies', icon: 'briefcase', label: 'Stratégies', hint: 'Stratège' },
  { id: 'scripts', icon: 'file', label: 'Scripts', hint: 'Créateur' },
  { id: 'cross', icon: 'split', label: 'Cross Analyses', hint: 'Comparaisons' },
];
const HISTORIQUE = railItems.map(item => item.id);

const sectionCopy = {
  home: { eyebrow: 'Gabriel.ai · Système multi-agents', title: 'Accueil', search: 'Rechercher dans Gabriel' },
  analyses: { eyebrow: 'Historique · Psychologue', title: 'Analyses', search: 'Rechercher une analyse' },
  scripts: { eyebrow: 'Historique · Créateur', title: 'Scripts', search: 'Rechercher un script' },
  cross: { eyebrow: 'Historique · Comparaisons', title: 'Cross Analyses', search: 'Rechercher une comparaison' },
  workspaces: { eyebrow: 'Organisation', title: 'Espaces', search: 'Rechercher un espace' },
  library: { eyebrow: 'Contexte', title: 'Bibliothèque', search: 'Rechercher une source' },
  team: { eyebrow: 'Spécialistes', title: 'Agents', search: 'Rechercher un agent' },
  strategies: { eyebrow: 'Historique · Stratège', title: 'Stratégies', search: 'Rechercher une stratégie' },
  settings: { eyebrow: 'Préférences', title: 'Paramètres', search: 'Rechercher un réglage' },
};

function RailButton({ item, active, onClick }) {
  return <button type="button" className={`gv2-rail-button${active ? ' is-active' : ''}`} onClick={onClick} title={item.label} aria-label={item.label}>
    <Icon name={item.icon} size={18} />
  </button>;
}

function AgentRow({ agent, active, onClick, badge }) {
  return <button type="button" className={`gv2-agent-nav-row${active ? ' is-active' : ''}`} onClick={onClick}>
    <img src={agent.portrait} alt="" />
    <span><strong>{agent.shortName}{badge && <em className="gv2-agent-badge">{badge}</em>}</strong><small>{agent.contextLabel}</small></span>
    <Icon name="chevronRight" size={15} />
  </button>;
}

function WorkspaceList({ workspaces, activeWorkspaceId, query, onSelectWorkspace, onDeleteWorkspace, deletingWorkspaceId }) {
  const filtered = useMemo(() => workspaces.filter(workspace => (workspace.title || '').toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))), [workspaces, query]);
  return <div className="gv2-workspace-list">
    {filtered.map(workspace => <div className="gv2-workspace-row" key={workspace.folder_id}>
      <button type="button" className={`gv2-workspace-select${workspace.folder_id === activeWorkspaceId ? ' is-current' : ''}`} onClick={() => onSelectWorkspace(workspace.folder_id)}>
        <span className="gv2-workspace-avatar">{workspaceInitial(workspace.title)}</span>
        <span>{workspace.title || 'Workspace'}</span>
        {workspace.folder_id === activeWorkspaceId && <Icon name="check" size={14} />}
      </button>
      <button type="button" className="gv2-workspace-delete" disabled={deletingWorkspaceId === workspace.folder_id} onClick={() => onDeleteWorkspace(workspace)} aria-label={`Supprimer ${workspace.title || 'ce workspace'}`} title="Supprimer ce workspace"><Icon name="close" size={13} /></button>
    </div>)}
    {!filtered.length && <p className="gv2-nav-empty">Aucun espace ne correspond à cette recherche.</p>}
  </div>;
}

function HomePanel({ activeWorkspace, activeTab, onStartNewConversation, onStartAnalysis, onSelectAgent, onOpenAnalysis }) {
  const recentes = useAnalyses().slice(0, 3);
  return <div className="gv2-nav-content">
    <button type="button" className="gv2-nav-primary-action" onClick={onStartAnalysis}><Icon name="activity" size={17} /><span>Nouvelle analyse</span></button>
    <button type="button" className="gv2-nav-text-action" onClick={onStartNewConversation}><Icon name="message" size={15} /> Nouvelle conversation</button>
    <p className="gv2-nav-section-label">VOS AGENTS</p>
    <div className="gv2-agent-nav-list">
      {['psychologue', 'stratege', 'createur'].map(id => agents[id] && <AgentRow key={id} agent={agents[id]} active={activeTab === id}
        badge={id === 'psychologue' ? 'Principal' : ''} onClick={() => onSelectAgent(id)} />)}
    </div>
    {recentes.length > 0 && onOpenAnalysis && <>
      <p className="gv2-nav-section-label">ANALYSES RÉCENTES</p>
      <AnalysisList items={recentes} onOpen={onOpenAnalysis} />
    </>}
    <section className="gv2-nav-note">
      <span className="gv2-nav-note-mark">G</span>
      <div><strong>{activeWorkspace?.title || 'Aucun espace ouvert'}</strong><p>{activeWorkspace?.objective || 'Commencez par analyser une audience : la stratégie et le contenu s’appuieront ensuite sur cette compréhension.'}</p></div>
    </section>
  </div>;
}

function LibraryPanel({ activeWorkspace }) {
  return <div className="gv2-nav-content">
    <section className="gv2-nav-note">
      <span className="gv2-nav-note-mark"><Icon name="library" size={16} /></span>
      <div><strong>Sources du workspace</strong><p>{activeWorkspace?.source_type ? `Source active : ${activeWorkspace.source_type}.` : 'Les liens, fichiers et données utiles apparaîtront ici dès leur ajout dans la conversation.'}</p></div>
    </section>
    <p className="gv2-nav-section-label">ÉTAT DU DOSSIER</p>
    <div className="gv2-nav-status-list">
      <span><Icon name={activeWorkspace?.analysis_id ? 'check' : 'more'} size={14} />Analyse d’audience</span>
      <span><Icon name={activeWorkspace?.strategy_id ? 'check' : 'more'} size={14} />Décision stratégique</span>
      <span><Icon name={activeWorkspace?.creator_output_id ? 'check' : 'more'} size={14} />Créations</span>
    </div>
  </div>;
}

/* Analyses enregistrées : partagées par l'accueil du menu et le panneau Analyses. */
function useAnalyses() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let vivant = true;
    const requete = fetchV2('/history');
    if (!requete || typeof requete.then !== 'function') return undefined;
    requete.then(async response => {
      if (!response || !response.ok || isLoginResponse(response)) return;
      const payload = JSON.parse(await response.text());
      const liste = Array.isArray(payload) ? payload : Array.isArray(payload?.history) ? payload.history : [];
      if (vivant) setItems(liste.filter(item => item && item.analysis_id));
    }).catch(() => { /* le menu reste utilisable sans historique */ });
    return () => { vivant = false; };
  }, []);
  return items;
}

function dateCourte(iso) {
  const d = lireDate(iso);
  if (!d) return '';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function AnalysisList({ items, onOpen }) {
  return <div className="gv2-analysis-list">
    {items.map(item => <button type="button" key={item.analysis_id} className="gv2-analysis-row" onClick={() => onOpen(item.analysis_id)}>
      <strong>{item.title || item.source || 'Analyse'}</strong>
      <small>{[item.source && item.source !== item.title ? item.source : '', item.nb_commentaires ? `${item.nb_commentaires} commentaires` : '', dateCourte(item.created_at)].filter(Boolean).join(' · ')}</small>
    </button>)}
  </div>;
}

function AnalysesPanel({ query, onOpenAnalysis, onStartAnalysis }) {
  const items = useAnalyses();
  const q = query.toLocaleLowerCase('fr');
  const filtres = items.filter(item => `${item.title || ''} ${item.source || ''}`.toLocaleLowerCase('fr').includes(q));
  return <div className="gv2-nav-content">
    <button type="button" className="gv2-nav-primary-action" onClick={onStartAnalysis}><Icon name="plus" size={16} /><span>Nouvelle analyse</span></button>
    <p className="gv2-nav-section-label">VOS ANALYSES</p>
    {filtres.length ? <AnalysisList items={filtres} onOpen={onOpenAnalysis} />
      : <p className="gv2-nav-empty">{items.length ? 'Aucune analyse ne correspond à cette recherche.' : 'Vos analyses apparaîtront ici après votre première lecture d’audience.'}</p>}
  </div>;
}

/* Scripts sauvegardés depuis le Créateur (bouton « Sauvegarder ») : on les relit, on les copie ou on les rouvre dans le Créateur. */
const FORMATS_CREATEUR = { script: 'Script', youtube: 'Script YouTube', tiktok: 'TikTok / Reels', linkedin: 'Post LinkedIn', post: 'Thread', email: 'Séquence email', sales_page: 'Page de vente' };
function ScriptsPanel({ query, onStartCreator, onOpenScript }) {
  const [items, setItems] = useState(null);
  const [copie, setCopie] = useState('');
  useEffect(() => {
    let vivant = true;
    const requete = fetchV2('/api/v2/agents/createur/history');
    if (!requete || typeof requete.then !== 'function') return undefined;
    requete.then(async response => {
      if (!response || isLoginResponse(response)) return;
      const payload = response.ok ? JSON.parse(await response.text()) : {};
      if (vivant) setItems(Array.isArray(payload?.items) ? payload.items : []);
    }).catch(() => { if (vivant) setItems([]); });
    return () => { vivant = false; };
  }, []);
  const q = query.toLocaleLowerCase('fr');
  const liste = (items || []).filter(item => `${FORMATS_CREATEUR[item.content_type] || item.content_type || ''} ${item.channel || ''} ${item.full_text || ''}`.toLocaleLowerCase('fr').includes(q));
  async function copier(item, cle) {
    try { await navigator.clipboard.writeText(item.full_text || ''); setCopie(cle); setTimeout(() => setCopie(''), 1600); } catch (_) { /* presse-papiers refusé : le texte reste lisible */ }
  }
  return <div className="gv2-nav-content">
    <button type="button" className="gv2-nav-primary-action" onClick={onStartCreator}><Icon name="plus" size={16} /><span>Nouveau script</span></button>
    <p className="gv2-nav-section-label">VOS SCRIPTS</p>
    {items === null ? <p className="gv2-nav-empty">Chargement…</p>
      : liste.length ? <div className="gv2-analysis-list">{liste.map((item, i) => {
        const cle = item.export_id || item.id || `${item.created_at}-${i}`;
        const texte = String(item.full_text || '').trim();
        return <details key={cle} className="gv2-script-row">
          <summary className="gv2-analysis-row"><strong>{FORMATS_CREATEUR[item.content_type] || item.content_type || 'Contenu'}</strong>
            <small>{[item.channel, item.tone, dateCourte(item.created_at)].filter(Boolean).join(' · ')}</small>
            {texte && <span className="gv2-script-preview">{texte.slice(0, 110)}{texte.length > 110 ? '…' : ''}</span>}</summary>
          {texte && <div className="gv2-script-body"><p>{texte}</p><div className="gv2-script-actions">{onOpenScript && <button type="button" onClick={() => onOpenScript(item)}><Icon name="sparkle" size={14} />Rouvrir dans le Créateur</button>}<button type="button" onClick={() => copier(item, cle)}><Icon name="copy" size={14} />{copie === cle ? 'Copié' : 'Copier'}</button></div></div>}
        </details>;
      })}</div>
      : <p className="gv2-nav-empty">{items.length ? 'Aucun script ne correspond à cette recherche.' : 'Les scripts que vous sauvegardez dans le Créateur apparaîtront ici.'}</p>}
  </div>;
}

/* Comparaisons d'audiences enregistrées : chacune s'ouvre dans la Salle Cross. */
function CrossPanel({ query, onOpenCross, onStartCross }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let vivant = true;
    const requete = fetchV2('/api/v2/agents/psychologue/cross-analyses');
    if (!requete || typeof requete.then !== 'function') return undefined;
    requete.then(async response => {
      if (!response || isLoginResponse(response)) return;
      const payload = response.ok ? JSON.parse(await response.text()) : {};
      if (vivant) setItems(Array.isArray(payload?.cross_analyses) ? payload.cross_analyses : []);
    }).catch(() => { if (vivant) setItems([]); });
    return () => { vivant = false; };
  }, []);
  const q = query.toLocaleLowerCase('fr');
  const liste = (items || []).filter(item => (item.sources || []).map(s => s.title).join(' ').toLocaleLowerCase('fr').includes(q));
  const statut = { completed: '', partial_success: 'Partielle', running: 'En cours', failed: 'Échec', error: 'Échec', interrupted: 'Interrompue', prepared: 'En préparation' };
  return <div className="gv2-nav-content">
    <button type="button" className="gv2-nav-primary-action" onClick={onStartCross}><Icon name="plus" size={16} /><span>Nouvelle Cross Analyse</span></button>
    <p className="gv2-nav-section-label">VOS COMPARAISONS</p>
    {items === null ? <p className="gv2-nav-empty">Chargement…</p>
      : liste.length ? <div className="gv2-analysis-list">{liste.map(item => {
        const titres = (item.sources || []).map(s => s.title).filter(Boolean);
        const disponible = ['completed', 'partial_success'].includes(item.status);
        return <button type="button" key={item.cross_analysis_id} className="gv2-analysis-row" disabled={!disponible}
          onClick={() => onOpenCross(item.cross_analysis_id)}>
          <strong>{titres.length ? titres.join(' × ') : 'Cross Analyse'}</strong>
          <small>{[`${(item.sources || []).length} audiences`, dateCourte(item.created_at), statut[item.status]].filter(Boolean).join(' · ')}</small>
        </button>;
      })}</div>
      : <p className="gv2-nav-empty">{items.length ? 'Aucune comparaison ne correspond à cette recherche.' : 'Comparez 2 à 5 audiences pour voir ce qui les rassemble et ce qui les sépare.'}</p>}
  </div>;
}

/* Même hiérarchie que les onglets : le Psychologue d'abord, ses prolongements ensuite. */
const AGENT_GROUPS = [
  { label: 'PORTE D’ENTRÉE', ids: ['psychologue'] },
  { label: 'PROLONGEMENTS', ids: ['stratege', 'createur'] },
];

function TeamPanel({ activeTab, query, onSelectAgent }) {
  const correspond = agent => `${agent.name} ${agent.contextLabel}`.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'));
  const groupes = AGENT_GROUPS.map(groupe => ({ ...groupe, agents: groupe.ids.map(id => agents[id]).filter(Boolean).filter(correspond) })).filter(groupe => groupe.agents.length);
  return <div className="gv2-nav-content">
    {groupes.map(groupe => <React.Fragment key={groupe.label}>
      <p className="gv2-nav-section-label">{groupe.label}</p>
      <div className="gv2-agent-nav-list">
        {groupe.agents.map(agent => <AgentRow key={agent.id} agent={agent} active={activeTab === agent.id} onClick={() => onSelectAgent(agent.id)} />)}
      </div>
    </React.Fragment>)}
    {!groupes.length && <p className="gv2-nav-empty">Aucun agent ne correspond à cette recherche.</p>}
  </div>;
}

const RESULTAT_LABEL = {
  fonctionne:    { classe: 'worked',   texte: 'A fonctionné' },
  sans_resultat: { classe: 'noresult', texte: 'Sans résultat' },
};

function fmtDateStrategie(iso) {
  if (!iso) return '';
  try {
    const d = lireDate(iso);
    if (!d) return '';
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (_) { return ''; }
}

/* Le retour terrain — « cette stratégie a-t-elle fonctionné ? » — est la
   seule chose que l'ancienne page « Mes stratégies » offrait et qu'on ne
   retrouvait nulle part dans la V2. Le reste (ouvrir, lire l'avancement)
   est déjà couvert par la liste des workspaces. */
function StrategyCard({ strategie, onMarquer, onSupprimer, suppression }) {
  const resultat = RESULTAT_LABEL[strategie.resultat];
  return <article className="gv2-strategy-card">
    <div className="gv2-strategy-card-top">
      <div>
        <div className="gv2-strategy-card-title">{strategie.title || 'Stratégie'}</div>
        <div className="gv2-strategy-card-meta">
          <span>{fmtDateStrategie(strategie.created_at)}</span>
          {resultat && <span className={`gv2-strategy-badge is-${resultat.classe}`}>{resultat.texte}</span>}
        </div>
      </div>
      <div className="gv2-strategy-card-actions">
        <a className="gv2-strategy-open" href={`/strategies/${encodeURIComponent(strategie.strategy_id)}/open`}>Ouvrir</a>
        <button type="button" className="gv2-strategy-delete" disabled={suppression} onClick={() => onSupprimer(strategie.strategy_id)} aria-label="Supprimer cette stratégie" title="Supprimer"><Icon name="close" size={13} /></button>
      </div>
    </div>
    <div className="gv2-strategy-track">
      <p>Cette stratégie a-t-elle fonctionné sur le terrain ?</p>
      <div className="gv2-strategy-track-options">
        <button type="button" className={strategie.resultat === 'fonctionne' ? 'is-selected' : ''} onClick={() => onMarquer(strategie.strategy_id, 'fonctionne')}>Oui, elle a marché</button>
        <button type="button" className={strategie.resultat === 'sans_resultat' ? 'is-selected' : ''} onClick={() => onMarquer(strategie.strategy_id, 'sans_resultat')}>Appliquée, sans résultat</button>
        <button type="button" className={!strategie.resultat ? 'is-selected' : ''} onClick={() => onMarquer(strategie.strategy_id, '')}>Pas encore testée</button>
      </div>
    </div>
  </article>;
}

function StrategiesPanel() {
  const [strategies, setStrategies] = useState(null);
  const [suppression, setSuppression] = useState('');

  useEffect(() => {
    let vivant = true;
    fetchV2('/strategies').then(async response => {
      if (isLoginResponse(response)) return;
      const payload = await readApiPayload(response, 'Vos stratégies').catch(() => null);
      if (vivant) setStrategies(Array.isArray(payload) ? payload : []);
    }).catch(() => { if (vivant) setStrategies([]); });
    return () => { vivant = false; };
  }, []);

  async function marquer(strategyId, resultat) {
    setStrategies(current => current.map(item => item.strategy_id === strategyId ? { ...item, resultat } : item));
    const strategie = (strategies || []).find(item => item.strategy_id === strategyId);
    try {
      await fetchV2('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategy_id: strategyId, analysis_id: strategie?.analysis_id || '', resultat }),
      });
    } catch (_) { /* Le retour terrain reste affiché ; il se resynchronisera au prochain chargement. */ }
  }

  async function supprimer(strategyId) {
    if (!window.confirm('Supprimer définitivement cette stratégie ?')) return;
    setSuppression(strategyId);
    try {
      await fetchV2(`/strategies/${encodeURIComponent(strategyId)}`, { method: 'DELETE' });
      setStrategies(current => current.filter(item => item.strategy_id !== strategyId));
    } finally {
      setSuppression('');
    }
  }

  if (strategies === null) {
    return <div className="gv2-nav-content"><p className="gv2-nav-loading">Chargement de vos stratégies…</p></div>;
  }

  if (!strategies.length) {
    return <div className="gv2-nav-content">
      <section className="gv2-nav-note">
        <span className="gv2-nav-note-mark"><Icon name="archive" size={16} /></span>
        <div><strong>Aucune stratégie sauvegardée</strong><p>Chaque stratégie générée par le Stratège est conservée ici. Vous pourrez suivre si elle a fonctionné sur le terrain.</p></div>
      </section>
    </div>;
  }

  const total  = strategies.length;
  const marche = strategies.filter(s => s.resultat === 'fonctionne').length;

  return <div className="gv2-nav-content gv2-nav-content--strategies">
    <div className="gv2-strategy-stats">
      <div><strong>{total}</strong><span>Créées</span></div>
      <div><strong>{marche}</strong><span>Ont fonctionné</span></div>
    </div>
    <div className="gv2-strategy-list">
      {strategies.map(strategie => <StrategyCard key={strategie.strategy_id} strategie={strategie}
        onMarquer={marquer} onSupprimer={supprimer} suppression={suppression === strategie.strategy_id} />)}
    </div>
  </div>;
}

/* Les champs requis alimentent le contexte business dès qu'aucune source
   plus précise (entretien stratégique) n'existe — voir la cascade dans
   core/business_context.py. Les rendre facultatifs les laisserait vides
   par défaut, et Gabriel perdrait ce filet. */
const CHAMPS_REQUIS = [
  { cle: 'role_utilisateur',    label: 'Votre rôle',            placeholder: 'Coach business, fondateur SaaS, consultant marketing…' },
  { cle: 'activite',            label: 'Activité / entreprise',  placeholder: 'Ce que vous faites concrètement au quotidien' },
  { cle: 'offre',               label: 'Offre principale',       placeholder: 'Programme, formation, service, logiciel, produit…' },
  { cle: 'cible',               label: 'Cible idéale',           placeholder: 'Entrepreneurs, PME, indépendants, e-commerçants…' },
  { cle: 'modele_economique',   label: 'Modèle économique',      placeholder: 'Abonnement mensuel, vente unique, commission, freemium…' },
  { cle: 'resultats_actuels',   label: 'Résultats actuels',      placeholder: 'CA mensuel, nombre de clients, taux de conversion, audience…', long: true },
  { cle: 'objectif_principal',  label: 'Objectif prioritaire',   placeholder: 'Ce que vous voulez atteindre dans les 90 prochains jours', long: true },
];
const CHAMPS_OPTIONNELS = [
  { cle: 'vision_strategique', label: 'Vision stratégique', placeholder: 'Où voulez-vous amener votre entreprise dans 3 ans ?', long: true },
  { cle: 'ton_de_marque',      label: 'Ton de marque',      placeholder: 'Expert, chaleureux, direct, premium, provocateur…' },
];

function ProfileField({ champ, valeur, onChange }) {
  const props = { id: champ.cle, value: valeur, onChange: event => onChange(champ.cle, event.target.value), placeholder: champ.placeholder };
  return <div className="gv2-profile-row">
    <label htmlFor={champ.cle}>{champ.label}</label>
    {champ.long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
  </div>;
}

/* Le profil est la mémoire la plus ancienne de Gabriel — dernier recours de
   la cascade business_context quand ni la requête ni l'entretien stratégique
   ne fournissent le contexte. L'ancienne page V1 n'avait pas d'équivalent V2 :
   sans ce port, cette mémoire resterait à jamais vide pour tout nouveau
   compte. */
function ProfileForm() {
  const [valeurs, setValeurs] = useState(null);
  const [enregistrement, setEnregistrement] = useState('repos');

  useEffect(() => {
    let vivant = true;
    fetchV2('/profil/data').then(async response => {
      if (isLoginResponse(response)) return;
      const payload = await readApiPayload(response, 'Votre profil').catch(() => ({}));
      if (vivant) setValeurs(payload && typeof payload === 'object' ? payload : {});
    }).catch(() => { if (vivant) setValeurs({}); });
    return () => { vivant = false; };
  }, []);

  function changer(cle, valeur) {
    setValeurs(current => ({ ...(current || {}), [cle]: valeur }));
  }

  async function enregistrer(event) {
    event.preventDefault();
    setEnregistrement('en_cours');
    try {
      const response = await fetchV2('/profil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(valeurs || {}),
      });
      const payload = await readApiPayload(response, 'Votre profil').catch(() => null);
      setEnregistrement(response.ok && payload?.success ? 'reussi' : 'echec');
    } catch (_) {
      setEnregistrement('echec');
    }
    setTimeout(() => setEnregistrement('repos'), 2200);
  }

  if (valeurs === null) return <p className="gv2-nav-loading">Chargement de votre profil…</p>;

  const remplis = CHAMPS_REQUIS.filter(c => (valeurs[c.cle] || '').trim().length > 0).length;
  const total = CHAMPS_REQUIS.length;
  const etat = remplis === total ? 'complet' : remplis >= 3 ? 'partiel' : 'vide';
  const etatTexte = {
    complet: 'Profil complet — Gabriel a tout ce qu’il lui faut',
    partiel: 'Profil partiel — complétez pour de meilleurs résultats',
    vide: 'Profil vide — commencez par renseigner votre rôle',
  }[etat];

  return <form className="gv2-profile-form" onSubmit={enregistrer}>
    <div className={`gv2-profile-status is-${etat}`}>
      <div className="gv2-profile-status-track"><div className="gv2-profile-status-fill" style={{ width: `${Math.round(remplis / total * 100)}%` }} /></div>
      <div className="gv2-profile-status-row"><span>{etatTexte}</span><span>{remplis} / {total}</span></div>
    </div>
    <p className="gv2-nav-section-label">L’ESSENTIEL</p>
    {CHAMPS_REQUIS.map(champ => <ProfileField key={champ.cle} champ={champ} valeur={valeurs[champ.cle] || ''} onChange={changer} />)}
    <p className="gv2-nav-section-label">FACULTATIF</p>
    {CHAMPS_OPTIONNELS.map(champ => <ProfileField key={champ.cle} champ={champ} valeur={valeurs[champ.cle] || ''} onChange={changer} />)}
    <button type="submit" className={`gv2-profile-save is-${enregistrement}`} disabled={enregistrement === 'en_cours'}>
      {enregistrement === 'en_cours' ? 'Enregistrement…' : enregistrement === 'reussi' ? '✓ Enregistré' : enregistrement === 'echec' ? 'Erreur — réessayer' : 'Enregistrer'}
    </button>
  </form>;
}

const PLANS = { free: 'Gratuit', early_access: 'Solo', standard: 'Pro', pme: 'Entreprise' };

/* Les trois offres payantes, reprises telles quelles de l'ancienne page
   /upgrade (mêmes plans, mêmes prix, même contrat Stripe côté serveur —
   _STRIPE_PLANS dans app.py). Le plan actif est marqué plutôt que masqué :
   on garde la vue d'ensemble, comme sur l'ancienne page. */
const OFFRES = [
  { id: 'early_access', badge: '🚀 Pour démarrer', nom: 'Solo', prix: '39 €', accent: 'featured',
    cta: 'Choisir Solo' },
  { id: 'standard', nom: 'Pro', prix: '89 €', cta: 'Passer en Pro' },
  { id: 'pme', badge: '🏢 Équipe & besoins avancés', nom: 'Entreprise', prix: 'Sur devis', suffixe: 'dès 249 €/mois',
    accent: 'premium', cta: 'Prendre rendez-vous', lien: 'mailto:gabrielaigithub@gmail.com?subject=Rendez-vous%20Gabriel%20Entreprise' },
];

function PlanCard({ offre, actif, enCours, onChoisir }) {
  return <div className={`gv2-plan-card${offre.accent ? ` is-${offre.accent}` : ''}${actif ? ' is-active' : ''}`}>
    {offre.badge && <div className="gv2-plan-card-badge">{offre.badge}</div>}
    <div className="gv2-plan-card-name">{offre.nom}</div>
    <div className="gv2-plan-card-price">{offre.prix}<span>{offre.suffixe || 'TTC /mois'}</span></div>
    {actif
      ? <div className="gv2-plan-card-current">Votre plan actuel</div>
      : offre.lien
        ? <a href={offre.lien}>{offre.cta}</a>
        : <button type="button" disabled={enCours} onClick={() => onChoisir(offre.id)}>{enCours ? 'Redirection…' : offre.cta}</button>}
  </div>;
}

/* Le plan et la consommation ne changent quasiment jamais dans la session :
   un chargement silencieux à l'ouverture du panneau suffit, pas de polling. */
function PlanUsage({ workspaces }) {
  const [usage, setUsage] = useState(null);
  const [enCours, setEnCours] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let vivant = true;
    fetchV2('/usage').then(async response => {
      const payload = await readApiPayload(response, 'Votre consommation').catch(() => null);
      if (vivant) setUsage(payload || {});
    }).catch(() => { if (vivant) setUsage({}); });
    return () => { vivant = false; };
  }, []);

  const plan = usage?.plan || 'free';

  /* Un clic ouvre une session de paiement Stripe réelle : c'est la personne
     qui clique qui déclenche l'ouverture, exactement comme sur l'ancienne
     page. Aucune confirmation supplémentaire n'est ajoutée ni retirée. */
  async function choisir(offreId) {
    setEnCours(offreId);
    setErreur('');
    try {
      const response = await fetchV2('/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: offreId }),
      });
      const payload = await readApiPayload(response, 'Le paiement').catch(() => null);
      if (response.ok && payload?.url) { window.location.assign(payload.url); return; }
      setErreur(payload?.error || 'Erreur lors du paiement. Réessayez.');
    } catch (_) {
      setErreur('Erreur réseau. Réessayez.');
    }
    setEnCours('');
  }

  return <div className="gv2-plan-section">
    <div className="gv2-plan-usage">
      <div className={`gv2-plan-badge${plan === 'free' ? ' is-free' : ''}`}>{PLANS[plan] || plan}</div>
      <div className="gv2-plan-stats">
        <div><strong>{usage ? (usage.limit ? `${usage.used || 0} / ${usage.limit}` : `${usage.used || 0}`) : '…'}</strong><span>Analyses</span></div>
        <div><strong>{workspaces?.length ?? '—'}</strong><span>Dossiers</span></div>
      </div>
    </div>
    <p className="gv2-nav-section-label">CHANGER D’OFFRE</p>
    <div className="gv2-plan-grid">
      {OFFRES.map(offre => <PlanCard key={offre.id} offre={offre} actif={offre.id === plan}
        enCours={enCours === offre.id} onChoisir={choisir} />)}
    </div>
    {erreur && <p className="gv2-plan-error" role="alert">{erreur}</p>}
    <p className="gv2-plan-note">Paiement sécurisé par Stripe · Annulable à tout moment</p>
  </div>;
}

/* La suppression est irréversible : taper l'email exact du compte est la
   seule confirmation, comme sur l'ancienne page — le serveur revalide de
   toute façon cette correspondance avant d'agir. */
function DeleteAccount({ user }) {
  const [ouvert, setOuvert] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [suppression, setSuppression] = useState(false);
  const [erreur, setErreur] = useState('');
  const email = (user?.email || '').trim().toLowerCase();
  const correspond = saisie.trim().toLowerCase() === email && email.length > 0;

  async function confirmer() {
    setSuppression(true);
    setErreur('');
    try {
      const response = await fetchV2('/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_email: saisie.trim() }),
      });
      const payload = await readApiPayload(response, 'La suppression du compte').catch(() => null);
      if (response.ok && payload?.success) { window.location.assign('/'); return; }
      setErreur(payload?.error || 'Impossible de supprimer ce compte.');
    } catch (_) {
      setErreur('Erreur réseau.');
    }
    setSuppression(false);
  }

  if (!ouvert) {
    return <button type="button" className="gv2-account-delete-open" onClick={() => setOuvert(true)}>Supprimer définitivement mon compte</button>;
  }
  return <div className="gv2-account-delete-confirm">
    <p>Tapez <strong>{user?.email}</strong> pour confirmer. Cette action supprime toutes vos données et est irréversible.</p>
    <input type="email" value={saisie} onChange={event => setSaisie(event.target.value)} placeholder={user?.email} aria-label="Confirmez votre email" />
    {erreur && <p className="gv2-account-delete-error" role="alert">{erreur}</p>}
    <div className="gv2-account-delete-actions">
      <button type="button" onClick={() => { setOuvert(false); setSaisie(''); setErreur(''); }}>Annuler</button>
      <button type="button" className="is-danger" disabled={!correspond || suppression} onClick={confirmer}>{suppression ? 'Suppression…' : 'Supprimer définitivement'}</button>
    </div>
  </div>;
}

function SettingsPanel({ user, workspaces, darkMode, onToggleDarkMode, onStartGuide }) {
  return <div className="gv2-nav-content">
    <section className="gv2-nav-note"><span className="gv2-user-avatar">{workspaceInitial(user?.name || user?.email || 'G')}</span><div><strong>{user?.name || user?.email?.split('@')[0] || 'Votre compte'}</strong><p>{user?.email}</p></div></section>
    <PlanUsage workspaces={workspaces} />
    <section className="gv2-nav-theme" aria-label="Apparence">
      <span><Icon name={darkMode ? 'moon' : 'sun'} size={16} /></span>
      <div><strong>Mode sombre</strong><p>{darkMode ? 'Activé' : 'Désactivé'}</p></div>
      <button type="button" role="switch" aria-checked={darkMode} aria-label="Activer le mode sombre" className={darkMode ? 'is-active' : ''} onClick={onToggleDarkMode}><i /></button>
    </section>
    <button className="gv2-nav-guide" type="button" onClick={onStartGuide}><Icon name="sparkle" size={15} /><span>Relancer le guide</span><Icon name="chevronRight" size={14} /></button>
    <p className="gv2-nav-section-label">VOTRE PROFIL BUSINESS</p>
    <ProfileForm />
    <div className="gv2-account-danger">
      <p className="gv2-nav-section-label">ZONE DE DANGER</p>
      <DeleteAccount user={user} />
    </div>
  </div>;
}

export function Sidebar({ menuOpen, accountCredits, onRefreshCredits, workspaces, activeWorkspaceId, activeWorkspace, activeTab, mission, onSelectWorkspace, onCreateWorkspace, onDeleteWorkspace, deletingWorkspaceId, onSelectConversation, onStartNewConversation, onStartAnalysis, onOpenAnalysis, onOpenCross, onStartCross, onSelectAgent, onOpenScript, user, collapsed, onToggleCollapsed, darkMode, onToggleDarkMode, onStartGuide, initialSection }) {
  const [creating, setCreating] = useState(false);
  const [mview, setMview] = useState('root');
  useEffect(() => { if (!menuOpen) { setMview('root'); setQuery(''); } }, [menuOpen]);
  const [workspaceName, setWorkspaceName] = useState('');
  const [creatingPending, setCreatingPending] = useState(false);
  // « activity » a quitté le rail (doublon de l'onglet Activité) : un ancien
  // lien ?section=activity ouvre les espaces plutôt qu'un panneau vide.
  const [activeSection, setActiveSection] = useState(initialSection && sectionCopy[initialSection] ? initialSection : 'analyses');
  const [query, setQuery] = useState('');
  const content = sectionCopy[activeSection] || sectionCopy.workspaces;

  function selectSection(section) {
    setQuery('');
    // L'accueil de Gabriel est le Psychologue, pas une conversation vide : on y va sans ouvrir de panneau.
    if (section === 'home') { setActiveSection('home'); (onStartAnalysis || onStartNewConversation)(); return; }
    if (section === 'conversation') { onSelectAgent('conversation'); if (!collapsed) onToggleCollapsed(); return; }
    const cible = section === 'historique' ? (HISTORIQUE.includes(activeSection) && activeSection !== 'scripts' ? activeSection : 'analyses') : section;
    const dejaOuvert = !collapsed && (section === 'historique' ? HISTORIQUE.includes(activeSection) && activeSection !== 'scripts' : activeSection === section);
    setActiveSection(cible);
    // Recliquer la pastille active referme le panneau ; une autre pastille l'ouvre.
    if (dejaOuvert || collapsed) onToggleCollapsed();
  }

  // Une seule pastille noire : le panneau ouvert, sinon la Conversation, sinon l'Accueil.
  function pastilleActive(id) {
    if (!collapsed && activeSection !== 'home') return id === 'historique' ? ['analyses', 'strategies', 'cross'].includes(activeSection) : activeSection === id;
    return id === (activeTab === 'conversation' ? 'conversation' : 'home');
  }

  function expandNavigation() {
    if (collapsed) onToggleCollapsed();
  }

  async function submit(event) {
    event.preventDefault();
    const title = workspaceName.trim();
    if (!title || creatingPending) return;
    setCreatingPending(true);
    try {
      await onCreateWorkspace(title);
      setWorkspaceName('');
      setCreating(false);
    } finally {
      setCreatingPending(false);
    }
  }

  return <aside className={`gv2-sidebar${collapsed ? ' is-collapsed' : ''}${mview !== 'root' ? ' is-mm-full' : ''}`} aria-label="Navigation principale">
    <nav className="gv2-rail" aria-label="Navigation globale">
      <button type="button" className="gv2-rail-brand" onClick={expandNavigation} aria-label="Ouvrir le menu Gabriel"><GabrielMark size={18} /></button>
      <div className="gv2-rail-items">{pastilles.map(item => <RailButton key={item.id} item={item} active={pastilleActive(item.id)} onClick={() => selectSection(item.id)} />)}</div>
      <div className="gv2-rail-foot">
        <button type="button" className="gv2-rail-button" onClick={onToggleDarkMode} title={darkMode ? 'Passer en clair' : 'Passer en sombre'} aria-label="Changer le thème" aria-pressed={Boolean(darkMode)}><Icon name={darkMode ? 'sun' : 'moon'} size={18} /></button>
        <a className="gv2-rail-button" href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Contact Gabriel')}`} title="Nous contacter" aria-label="Nous contacter"><Icon name="mail" size={18} /></a>
      </div>
      <div className="gv2-rail-bottom">
        <button type="button" className={`gv2-rail-tarifs${activeTab === 'tarifs' ? ' is-active' : ''}`} title="Voir les tarifs" aria-label="Voir les tarifs" aria-pressed={activeTab === 'tarifs'} onClick={() => onSelectAgent('tarifs')}><Icon name="coin" size={17} /></button>
        <button type="button" className="gv2-rail-user" title={user?.name || user?.email || 'Votre compte'} aria-label="Votre compte" onClick={() => selectSection('settings')}><Icon name="settings" size={17} /></button>
      </div>
    </nav>
    <button type="button" className={`gv2-sidebar-toggle${collapsed ? ' is-collapsed' : ''}`} onClick={onToggleCollapsed} aria-label={collapsed ? 'Agrandir le menu' : 'Réduire le menu'} title={collapsed ? 'Agrandir le menu' : 'Réduire le menu'}>
      <Icon name="panelLeft" size={18} />
    </button>

    {/* Téléphone : menu façon liste (masqué sur ordinateur). Même données et mêmes actions que le rail. */}
    <div className="gv2-mm" role="navigation" aria-label="Menu">
      {mview === 'root' && <>
        <header className="gv2-mm-head"><h2>Gabriel</h2><button type="button" className="gv2-mm-round" aria-label="Rechercher une analyse" onClick={() => { setQuery(''); setMview('analyses'); }}><Icon name="search" size={22} /></button></header>
        <div className="gv2-mm-scroll">
          <div className="gv2-mm-list">
            {[['conversation', 'message', 'Conversation'], ['activity', 'activity', 'Activité'], ['memory', 'archive', 'Mémoire']].map(([id, icon, label]) => <button key={id} type="button" className={activeTab === id ? 'is-active' : ''} onClick={() => onSelectAgent(id)}><Icon name={icon} size={24} /><span>{label}</span></button>)}
            {[['analyses', 'file', 'Analyses'], ['cross', 'split', 'Cross Analyses'], ['strategies', 'briefcase', 'Stratégies'], ['library', 'library', 'Bibliothèque']].map(([id, icon, label]) => <button key={id} type="button" onClick={() => { setQuery(''); setMview(id); }}><Icon name={icon} size={24} /><span>{label}</span></button>)}
          </div>
          <p className="gv2-mm-label">Espaces de travail</p>
          <div className="gv2-mm-list is-small">
            {workspaces.slice(0, 5).map(workspace => <button key={workspace.folder_id} type="button" className={workspace.folder_id === activeWorkspaceId ? 'is-active' : ''} onClick={() => onSelectWorkspace(workspace.folder_id)}><Icon name="folder" size={22} /><span>{workspace.title || 'Espace de travail'}</span></button>)}
            <button type="button" className="is-more" onClick={() => { setQuery(''); setMview('workspaces'); }}><span>Tout voir</span></button>
          </div>
        </div>
        <div className="gv2-mm-foot">
          <button type="button" className="gv2-mm-new" onClick={onStartAnalysis || onStartNewConversation}><Icon name="plus" size={22} /><span>Analyse</span></button>
          <button type="button" className="gv2-mm-round" aria-label="Paramètres" onClick={() => setMview('settings')}><Icon name="settings" size={24} /></button>
        </div>
      </>}

      {mview !== 'root' && <>
        <header className="gv2-mm-head is-sub">
          <button type="button" className="gv2-mm-round" aria-label={mview === 'settings' ? 'Fermer' : 'Retour'} onClick={() => { setQuery(''); setMview(['profile', 'plan', 'danger'].includes(mview) ? 'settings' : 'root'); }}>{mview === 'settings' ? <Icon name="close" size={22} /> : <span className="gv2-mm-back"><Icon name="chevronRight" size={22} /></span>}</button>
          <h2>{({ analyses: 'Analyses', cross: 'Cross Analyses', strategies: 'Stratégies', library: 'Bibliothèque', workspaces: 'Espaces de travail', settings: 'Paramètres', profile: 'Profil business', plan: 'Utilisation et plan', danger: 'Supprimer le compte' })[mview]}</h2>
          <span className="gv2-mm-spacer" />
        </header>
        <div className="gv2-mm-scroll is-sub">
          {['analyses', 'cross', 'workspaces'].includes(mview) && <label className="gv2-nav-search"><Icon name="search" size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={mview === 'cross' ? 'Rechercher une comparaison' : mview === 'workspaces' ? 'Rechercher un espace' : 'Rechercher une analyse'} aria-label="Rechercher" /></label>}
          {mview === 'analyses' && <AnalysesPanel query={query} onOpenAnalysis={onOpenAnalysis || (() => {})} onStartAnalysis={onStartAnalysis || onStartNewConversation} />}
          {mview === 'cross' && <CrossPanel query={query} onOpenCross={onOpenCross || (() => {})} onStartCross={onStartCross || onStartAnalysis || onStartNewConversation} />}
          {mview === 'strategies' && <StrategiesPanel />}
          {mview === 'library' && <LibraryPanel activeWorkspace={activeWorkspace} />}
          {mview === 'workspaces' && <div className="gv2-nav-content gv2-nav-content--workspaces"><div className="gv2-create-wrap"><button className="gv2-new-workspace" type="button" onClick={() => setCreating(value => !value)} aria-expanded={creating}><Icon name="plus" size={17} /><span>Nouvel espace</span></button>{creating && <form className="gv2-workspace-form" onSubmit={submit}><label htmlFor="mm-workspace-name">Nom de l’espace</label><div><input id="mm-workspace-name" value={workspaceName} onChange={event => setWorkspaceName(event.target.value)} placeholder="Ex. Golden Dove" maxLength="200" /><button type="submit" disabled={!workspaceName.trim() || creatingPending}>{creatingPending ? '…' : 'Créer'}</button></div></form>}</div><WorkspaceList workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} query={query} onSelectWorkspace={onSelectWorkspace} onDeleteWorkspace={onDeleteWorkspace} deletingWorkspaceId={deletingWorkspaceId} /></div>}
          {mview === 'profile' && <ProfileForm />}
          {mview === 'plan' && <PlanUsage workspaces={workspaces} />}
          {mview === 'danger' && <DeleteAccount user={user} />}

          {mview === 'settings' && <>
            <div className="gv2-mm-card"><div className="gv2-mm-row is-static"><span className="gv2-mm-avatar">{workspaceInitial(user?.name || user?.email || 'G')}</span><b>Compte</b><em>{user?.name || user?.email?.split('@')[0] || ''}</em></div></div>
            <div className="gv2-mm-card gv2-mm-credits">
              <div className="gv2-mm-credits-top"><div><small>Crédits disponibles</small><strong>{accountCredits ?? '–'}</strong></div>{onRefreshCredits && <button type="button" onClick={onRefreshCredits} aria-label="Actualiser le solde de crédits"><Icon name="refresh" size={17} /></button>}</div>
              <div className="gv2-mm-credits-actions"><button type="button" onClick={() => onSelectAgent('tarifs')}>Voir les tarifs</button><a href="/upgrade">Mettre à niveau</a></div>
            </div>
            <div className="gv2-mm-card">
              <button type="button" className="gv2-mm-row" onClick={() => setMview('profile')}><Icon name="briefcase" size={22} /><b>Profil business</b><Icon name="chevronRight" size={16} /></button>
              <button type="button" className="gv2-mm-row" onClick={() => setMview('plan')}><Icon name="activity" size={22} /><b>Utilisation et plan</b><Icon name="chevronRight" size={16} /></button>
              <button type="button" className="gv2-mm-row" onClick={onStartGuide}><Icon name="sparkle" size={22} /><b>Relancer le guide</b><Icon name="chevronRight" size={16} /></button>
              <button type="button" className="gv2-mm-row" onClick={() => setMview('danger')}><Icon name="close" size={22} /><b>Supprimer le compte</b><Icon name="chevronRight" size={16} /></button>
            </div>
            <div className="gv2-mm-card"><a className="gv2-mm-row is-danger" href="/logout"><Icon name="send" size={22} /><b>Se déconnecter</b></a></div>
          </>}
        </div>
      </>}
    </div>

    {!collapsed && <section className="gv2-nav-detail" aria-label={content.title}>
      <header className="gv2-nav-detail-header"><div><p>{content.eyebrow}</p><h2>{content.title}</h2></div></header>
      {HISTORIQUE.includes(activeSection) && <nav className="gv2-nav-menu" aria-label="Sections du menu">{railItems.map(item =>
        <button key={item.id} type="button" className={activeSection === item.id ? 'is-active' : ''} aria-current={activeSection === item.id ? 'page' : undefined} onClick={() => { setActiveSection(item.id); setQuery(''); }}>
          <Icon name={item.icon} size={16} /><span>{item.label}</span>{item.hint && <small>{item.hint}</small>}
        </button>)}</nav>}
      <label className="gv2-nav-search"><Icon name="search" size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={content.search} aria-label={content.search} /></label>

      {activeSection === 'home' && <HomePanel activeWorkspace={activeWorkspace} activeTab={activeTab} onStartNewConversation={onStartNewConversation} onStartAnalysis={onStartAnalysis || onStartNewConversation} onSelectAgent={onSelectAgent} onOpenAnalysis={onOpenAnalysis} />}
      {activeSection === 'cross' && <CrossPanel query={query} onOpenCross={onOpenCross || (() => {})} onStartCross={onStartCross || onStartAnalysis || onStartNewConversation} />}
      {activeSection === 'analyses' && <AnalysesPanel query={query} onOpenAnalysis={onOpenAnalysis || (() => {})} onStartAnalysis={onStartAnalysis || onStartNewConversation} />}
      {activeSection === 'workspaces' && <div className="gv2-nav-content gv2-nav-content--workspaces"><div className="gv2-create-wrap"><button className="gv2-new-workspace" type="button" onClick={() => setCreating(value => !value)} aria-expanded={creating}><Icon name="plus" size={17} /><span>Nouvel espace</span><kbd>⌘ K</kbd></button>{creating && <form className="gv2-workspace-form" onSubmit={submit}><label htmlFor="workspace-name">Nom de l’espace</label><div><input id="workspace-name" autoFocus value={workspaceName} onChange={event => setWorkspaceName(event.target.value)} placeholder="Ex. Golden Dove" maxLength="200" /><button type="submit" disabled={!workspaceName.trim() || creatingPending}>{creatingPending ? '…' : 'Créer'}</button></div></form>}</div><p className="gv2-nav-section-label">VOS ESPACES</p><WorkspaceList workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} query={query} onSelectWorkspace={onSelectWorkspace} onDeleteWorkspace={onDeleteWorkspace} deletingWorkspaceId={deletingWorkspaceId} /></div>}
      {activeSection === 'library' && <LibraryPanel activeWorkspace={activeWorkspace} />}
      {activeSection === 'team' && <TeamPanel activeTab={activeTab} query={query} onSelectAgent={onSelectAgent} />}
      {activeSection === 'strategies' && <StrategiesPanel />}
      {activeSection === 'scripts' && <ScriptsPanel query={query} onStartCreator={() => onSelectAgent('createur')} onOpenScript={onOpenScript} />}
      {activeSection === 'settings' && <SettingsPanel user={user} workspaces={workspaces} darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} onStartGuide={onStartGuide} />}
    </section>}
  </aside>;
}
