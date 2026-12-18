import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "@/App";
import { LiveAnalysisProvider } from "@/data/analysis-context";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("Compte connecté", () => {
  let calls: Array<{ url: string; method: string; body: unknown }> = [];
  let assign: ReturnType<typeof vi.fn>;
  let checkout: () => Response;
  let deleteReply: () => Response;

  beforeEach(() => {
    calls = [];
    assign = vi.fn();
    checkout = () => json({ url: "https://checkout.stripe.com/c/pay/test" });
    deleteReply = () => json({ success: true });
    (window as unknown as { __GABRIEL_V2__: unknown }).__GABRIEL_V2__ = { user: { name: "Camille", email: "camille@example.test" } };
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign, origin: "http://localhost", pathname: "/" } });
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, method: String(init?.method ?? "GET"), body: init?.body ? JSON.parse(String(init.body)) : null });
      if (url === "/history") return json([]);
      if (url === "/credits") return json({ credits: 480 });
      if (url === "/usage") return json({ plan: "standard", used: 3, limit: 20 });
      if (url === "/profil/data") return json({ role_utilisateur: "Fondatrice", activite: "Ateliers" });
      if (url === "/profil") return json({ success: true });
      if (url === "/stripe/checkout") return checkout();
      if (url === "/account/delete") return deleteReply();
      return json({ error: "inconnu" }, 404);
    }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); delete (window as unknown as { __GABRIEL_V2__?: unknown }).__GABRIEL_V2__; });


  it("affiche le solde, l’offre et la consommation réels", async () => {
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /Mon profil|profil/i }));
    expect(await screen.findByText("Bonjour, Camille.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Solde de crédits")).toHaveTextContent("480"));
    expect(await screen.findByText("3 / 20")).toBeInTheDocument();
    expect(screen.getByText("Votre offre actuelle")).toBeInTheDocument(); // offre Standard marquée
    expect(screen.getByRole("link", { name: "Se déconnecter" })).toHaveAttribute("href", "/logout");
  });

  it("charge le profil business, le modifie et l’enregistre", async () => {
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /profil/i }));
    const offre = await screen.findByLabelText(/Offre principale/);
    expect(await screen.findByDisplayValue("Fondatrice")).toBeInTheDocument();
    expect(screen.getByText("2 / 7")).toBeInTheDocument();
    fireEvent.change(offre, { target: { value: "Programme de 6 semaines" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Enregistré")).toBeInTheDocument();
    const save = calls.find((c) => c.url === "/profil" && c.method === "POST");
    expect(save?.body).toMatchObject({ role_utilisateur: "Fondatrice", offre: "Programme de 6 semaines" });
  });

  it("ouvre le paiement Stripe pour l’offre choisie", async () => {
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /profil/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Choisir Solo" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/test"));
    expect(calls.find((c) => c.url === "/stripe/checkout")?.body).toEqual({ plan: "early_access" });
  });

  it("explique l’échec du paiement sans rediriger", async () => {
    checkout = () => json({ error: "Paiement non encore configuré pour ce plan." }, 503);
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /profil/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Choisir Solo" }));
    expect(await screen.findByText("Paiement non encore configuré pour ce plan.")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("propose un rendez-vous pour l’offre Entreprise au lieu d’un paiement", async () => {
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /profil/i }));
    const lien = await screen.findByRole("link", { name: "Prendre rendez-vous" });
    expect(lien.getAttribute("href")).toMatch(/^mailto:gabrielaigithub@gmail\.com\?subject=Rendez-vous/);
  });

  it("n’autorise la suppression du compte qu’avec l’email exact", async () => {
    render(<LiveAnalysisProvider pollMs={10}><App /></LiveAnalysisProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le menu" }));
    fireEvent.click(await screen.findByRole("button", { name: /profil/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Supprimer définitivement mon compte/ }));
    const confirm = screen.getByRole("button", { name: "Supprimer" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Confirmez votre email"), { target: { value: "autre@example.test" } });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Confirmez votre email"), { target: { value: "camille@example.test" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
    expect(calls.find((c) => c.url === "/account/delete")?.body).toEqual({ confirm_email: "camille@example.test" });
  });
});
