import { useEffect, useState, type FormEvent } from "react";
import { Check, Coins, LoaderCircle, LogOut, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { BentoCard, CardLabel } from "@/components/dashboard/BentoCard";
import { useAnalysisStore } from "@/data/analysis-context";
import { createCheckout, deleteAccount, fetchProfile, fetchUsage, saveProfile, type BusinessProfile, type Usage } from "@/lib/api";
import { cn } from "@/lib/utils";

const PLAN_NAMES: Record<string, string> = { free: "Gratuit", early_access: "Solo", standard: "Pro", pme: "Entreprise" };
const RENDEZ_VOUS = "mailto:gabrielaigithub@gmail.com?subject=Rendez-vous%20Gabriel%20Entreprise";
type Offer = { id: string; name: string; price: string; note: string; cta: string; suffix?: string; href?: string };
const OFFERS: readonly Offer[] = [
  { id: "early_access", name: "Solo", price: "39 €", note: "4 800 crédits par mois", cta: "Choisir Solo" },
  { id: "standard", name: "Pro", price: "89 €", note: "11 000 crédits par mois", cta: "Passer en Pro" },
  { id: "pme", name: "Entreprise", price: "Sur devis", suffix: " dès 249 €/mois", note: "Volume défini avec vous", cta: "Prendre rendez-vous", href: RENDEZ_VOUS },
];

type Field = { key: string; label: string; placeholder: string; long?: boolean };
const REQUIRED: Field[] = [
  { key: "role_utilisateur", label: "Votre rôle", placeholder: "Coach business, fondateur SaaS, consultant marketing…" },
  { key: "activite", label: "Activité / entreprise", placeholder: "Ce que vous faites concrètement au quotidien" },
  { key: "offre", label: "Offre principale", placeholder: "Programme, formation, service, logiciel, produit…" },
  { key: "cible", label: "Cible idéale", placeholder: "Entrepreneurs, PME, indépendants, e-commerçants…" },
  { key: "modele_economique", label: "Modèle économique", placeholder: "Abonnement mensuel, vente unique, commission, freemium…" },
  { key: "resultats_actuels", label: "Résultats actuels", placeholder: "CA mensuel, nombre de clients, taux de conversion, audience…", long: true },
  { key: "objectif_principal", label: "Objectif prioritaire", placeholder: "Ce que vous voulez atteindre dans les 90 prochains jours", long: true },
];
const OPTIONAL: Field[] = [
  { key: "vision_strategique", label: "Vision stratégique", placeholder: "Où voulez-vous amener votre entreprise dans 3 ans ?", long: true },
  { key: "ton_de_marque", label: "Ton de marque", placeholder: "Expert, chaleureux, direct, premium, provocateur…" },
];

function ProfileForm() {
  const [values, setValues] = useState<BusinessProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<"idle" | "saving" | "done" | "error">("idle");

  useEffect(() => {
    let live = true;
    fetchProfile().then((v) => { if (live) setValues(v); }).catch(() => { if (live) { setValues({}); setFailed(true); } });
    return () => { live = false; };
  }, []);

  if (values === null) return <p role="status" className="text-sm text-muted-foreground">Chargement de votre profil…</p>;

  const filled = REQUIRED.filter((f) => (values[f.key] ?? "").trim().length > 0).length;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving("saving");
    const ok = await saveProfile(values);
    setSaving(ok ? "done" : "error");
    window.setTimeout(() => setSaving("idle"), 2200);
  };
  const input = "w-full rounded-2xl bg-muted px-4 py-3 text-[15px] outline-none placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-leaf";

  return (
    <form onSubmit={submit} className="space-y-4">
      {failed && <p role="alert" className="text-xs text-muted-foreground">Votre profil n’a pas pu être chargé : les champs sont vides.</p>}
      <div>
        <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{filled === REQUIRED.length ? "Profil complet" : "Profil à compléter"}</span><span>{filled} / {REQUIRED.length}</span></div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-leaf" style={{ width: `${(filled / REQUIRED.length) * 100}%` }} /></div>
      </div>
      {[...REQUIRED, ...OPTIONAL].map((field) => (
        <div key={field.key}>
          <label htmlFor={`profile-${field.key}`} className="mb-1.5 block text-xs font-medium">{field.label}{OPTIONAL.includes(field) && <span className="ml-1 font-normal text-muted-foreground">· facultatif</span>}</label>
          {field.long
            ? <textarea id={`profile-${field.key}`} rows={2} value={values[field.key] ?? ""} placeholder={field.placeholder} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })} className={input} />
            : <input id={`profile-${field.key}`} value={values[field.key] ?? ""} placeholder={field.placeholder} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })} className={input} />}
        </div>
      ))}
      <button type="submit" disabled={saving === "saving"} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
        {saving === "saving" ? <><LoaderCircle size={16} className="animate-spin" />Enregistrement…</> : saving === "done" ? <><Check size={16} />Enregistré</> : saving === "error" ? "Erreur — réessayer" : "Enregistrer"}
      </button>
    </form>
  );
}

function DeleteAccountBlock({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = email.length > 0 && typed.trim().toLowerCase() === email.toLowerCase();

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await deleteAccount(typed.trim());
      window.location.assign("/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de supprimer ce compte.");
      setBusy(false);
    }
  };

  if (!open) return <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline underline-offset-4"><Trash2 size={15} />Supprimer définitivement mon compte</button>;
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed">Tapez <strong>{email}</strong> pour confirmer. Cette action supprime toutes vos données et est irréversible.</p>
      <input type="email" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Confirmez votre email" placeholder={email} className="w-full rounded-2xl bg-muted px-4 py-3 text-[15px] outline-none" />
      {error && <p role="alert" className="text-xs text-muted-foreground">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => { setOpen(false); setTyped(""); setError(""); }} className="h-11 flex-1 rounded-full bg-muted text-sm">Annuler</button>
        <button type="button" disabled={!matches || busy} onClick={() => void confirm()} className="h-11 flex-1 rounded-full bg-primary text-sm text-primary-foreground disabled:opacity-40">{busy ? "Suppression…" : "Supprimer"}</button>
      </div>
    </div>
  );
}

/** Compte : crédits, offre, profil business, déconnexion, suppression. Tout vient du serveur. */
export function AccountScreen() {
  const { user, credits, refreshCredits, entries } = useAnalysisStore();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [pending, setPending] = useState("");
  const [payError, setPayError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const name = user?.name || user?.email?.split("@")[0] || "";
  const email = user?.email ?? "";
  const plan = usage?.plan ?? "free";

  useEffect(() => { void fetchUsage().then(setUsage); }, []);

  const refresh = async () => { setRefreshing(true); await refreshCredits(); setRefreshing(false); };
  const choose = async (planId: string) => {
    setPending(planId);
    setPayError("");
    try {
      window.location.assign(await createCheckout(planId));
    } catch (cause) {
      setPayError(cause instanceof Error ? cause.message : "Erreur lors du paiement. Réessayez.");
      setPending("");
    }
  };

  return (
    <div className="pb-6">
      <section className="animate-rise pb-4 pt-6">
        <h1 className="text-[26px] font-medium leading-tight tracking-[-0.03em]">{name ? `Bonjour, ${name}.` : "Bonjour."}</h1>
        {email && <p className="mt-2 text-sm text-muted-foreground">{email}</p>}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <BentoCard variant="neon" className="col-span-2 p-5">
          <CardLabel icon={<Coins size={13} />}>Crédits disponibles</CardLabel>
          <div className="mt-4 flex items-end justify-between">
            <p className="text-5xl font-light leading-none tracking-[-0.05em] tabular-nums" aria-label="Solde de crédits">{credits ?? "–"}</p>
            <button type="button" onClick={() => void refresh()} aria-label="Actualiser le solde de crédits" className="grid h-11 w-11 place-items-center rounded-full bg-card/70"><RefreshCw size={16} className={cn(refreshing && "animate-spin")} /></button>
          </div>
        </BentoCard>
        <BentoCard><p className="text-xs text-muted-foreground">Offre</p><p className="mt-3 text-xl font-medium">{PLAN_NAMES[plan] ?? plan}</p></BentoCard>
        <BentoCard variant="muted"><p className="text-xs text-muted-foreground">Analyses</p><p className="mt-3 text-xl font-medium tabular-nums">{usage ? (usage.limit ? `${usage.used} / ${usage.limit}` : usage.used) : entries.length}</p></BentoCard>
      </div>

      <h2 className="mb-3 mt-8 px-1 text-sm font-medium">Changer d’offre</h2>
      <div className="space-y-3">
        {OFFERS.map((offer) => (
          <BentoCard key={offer.id} className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-medium">{offer.name}</p>{offer.note && <p className="text-xs text-muted-foreground">{offer.note}</p>}</div>
              <p className="text-2xl font-light tabular-nums">{offer.price}<span className="text-xs text-muted-foreground">{offer.suffix ?? " TTC /mois"}</span></p>
            </div>
            {offer.id === plan
              ? <p className="mt-3 text-sm text-muted-foreground">Votre offre actuelle</p>
              : offer.href
                ? <a href={offer.href} className="mt-3 flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">{offer.cta}</a>
                : <button type="button" disabled={pending !== ""} onClick={() => void choose(offer.id)} className="mt-3 flex h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground disabled:opacity-60">{pending === offer.id ? "Redirection…" : offer.cta}</button>}
          </BentoCard>
        ))}
      </div>
      {payError && <p role="alert" className="mt-3 text-sm text-muted-foreground">{payError}</p>}
      <p className="mt-3 px-1 text-xs text-muted-foreground">Prix TTC · Crédits rechargés chaque mois · Paiement sécurisé par Stripe · Annulable à tout moment</p>

      <h2 id="profil-business" className="mb-3 mt-8 flex items-center gap-2 px-1 text-sm font-medium"><Sparkles size={14} />Votre profil business</h2>
      <BentoCard className="p-5"><ProfileForm /></BentoCard>

      <div className="mt-8 space-y-4 px-1">
        <a href="/logout" className="flex min-h-11 items-center gap-2 text-sm"><LogOut size={16} />Se déconnecter</a>
        {email && <DeleteAccountBlock email={email} />}
      </div>
    </div>
  );
}
