/* TarifsView — portage natif de templates/tarifs.html pour un utilisateur
   déjà connecté. Contenu (offres, prix, fonctionnalités) recopié tel quel
   de l'ancienne page ; le contrat Stripe (POST /stripe/checkout) est le
   même déjà vérifié pour le panneau Paramètres — ces tests couvrent
   spécifiquement cet écran : les trois offres s'affichent, le plan actif
   est marqué sans bouton pour le reprendre, et le clic ouvre une vraie
   session de paiement. */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TarifsView } from '../TarifsView.jsx';

function routeFetch(routes) {
  return vi.fn((url, options = {}) => {
    for (const [pattern, handler] of routes) {
      if (typeof pattern === 'string' ? url === pattern : pattern.test(url)) {
        const body = handler(url, options);
        return Promise.resolve({ status: body.status || 200, ok: (body.status || 200) < 400, redirected: false, url,
          text: () => Promise.resolve(JSON.stringify(body.json)) });
      }
    }
    throw new Error(`Route non simulée : ${url}`);
  });
}

beforeEach(() => cleanup());
afterEach(() => { delete global.fetch; vi.restoreAllMocks(); });

describe('Les trois offres', () => {
  it('affiche les trois plans avec leurs fonctionnalités', async () => {
    global.fetch = routeFetch([['/usage', () => ({ json: { plan: 'free', used: 0, limit: 0 } })]]);
    render(<TarifsView />);
    await waitFor(() => screen.getByText('Solo'));
    expect(screen.getByText('Pro')).toBeInTheDocument();
    expect(screen.getByText('Entreprise')).toBeInTheDocument();
    expect(screen.queryByText('Analyses illimitées')).toBeNull();
    expect(screen.getByText(/4 800 crédits par mois/)).toBeInTheDocument();
    expect(screen.getByText("Volume de crédits défini avec vous, pour toute l'équipe")).toBeInTheDocument();
  });

  it("propose un rendez-vous pour l'offre Entreprise au lieu d'un paiement direct", async () => {
    global.fetch = routeFetch([['/usage', () => ({ json: { plan: 'free' } })]]);
    render(<TarifsView />);
    const lien = await screen.findByRole('link', { name: 'Prendre rendez-vous' });
    expect(lien.getAttribute('href')).toMatch(/^mailto:gabrielaigithub@gmail\.com\?subject=Rendez-vous/);
    expect(screen.queryByRole('button', { name: /Prendre rendez-vous/ })).toBeNull();
  });

  it('marque le plan actif sans lui proposer de bouton de paiement', async () => {
    global.fetch = routeFetch([['/usage', () => ({ json: { plan: 'standard', used: 4, limit: 0 } })]]);
    render(<TarifsView />);
    await waitFor(() => screen.getByText('Votre plan actuel'));
    expect(screen.queryByRole('button', { name: 'Choisir Pro — 89 €/mois' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Choisir Solo — 39 €/mois' })).toBeInTheDocument();
  });
});

describe('Paiement', () => {
  it('ouvre une session Stripe réelle au clic', async () => {
    global.fetch = routeFetch([
      ['/usage', () => ({ json: { plan: 'free' } })],
      ['/stripe/checkout', () => ({ json: { url: 'https://checkout.stripe.com/session-abc' } })],
    ]);
    const assignSpy = vi.fn();
    const ancienLocation = window.location;
    Object.defineProperty(window, 'location', { value: { ...ancienLocation, assign: assignSpy }, writable: true, configurable: true });
    const user = userEvent.setup();
    render(<TarifsView />);
    await waitFor(() => screen.getByText('Solo'));
    await user.click(screen.getByRole('button', { name: 'Choisir Solo — 39 €/mois' }));
    await waitFor(() => expect(assignSpy).toHaveBeenCalledWith('https://checkout.stripe.com/session-abc'));
    const appel = global.fetch.mock.calls.find(([url]) => url === '/stripe/checkout');
    expect(JSON.parse(appel[1].body)).toEqual({ plan: 'early_access' });
    Object.defineProperty(window, 'location', { value: ancienLocation, writable: true, configurable: true });
  });

  it('affiche l’erreur du serveur sans planter si Stripe refuse', async () => {
    global.fetch = routeFetch([
      ['/usage', () => ({ json: { plan: 'free' } })],
      ['/stripe/checkout', () => ({ status: 503, json: { error: 'Paiement non encore configuré.' } })],
    ]);
    const user = userEvent.setup();
    render(<TarifsView />);
    await waitFor(() => screen.getByText('Solo'));
    await user.click(screen.getByRole('button', { name: 'Choisir Solo — 39 €/mois' }));
    await waitFor(() => expect(screen.getByText('Paiement non encore configuré.')).toBeInTheDocument());
  });
});
