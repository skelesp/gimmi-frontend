import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { GiftSearch } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { GiftPurchases } from './gift-purchases';

const els = { id: 'els', firstName: 'Els', lastName: 'Maes' };
const me = { id: 'sofie', firstName: 'Sofie', lastName: 'Gever' };

// The phases Kopen and Afgeven (sc-3652).
describe('GiftPurchases', () => {
  let fixture: ComponentFixture<GiftPurchases>;
  let session: ReturnType<typeof fakeSession>;

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }
  function buttons(name: string): HTMLButtonElement[] {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).filter(b => b.textContent.trim() === name);
  }

  function inPhase(phase: GiftSearch['phase'], can: Partial<GiftSearch['viewer']['can']> = {}) {
    const search = giftSearch({ phase });
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, addIdea: false, ...can } } });
  }

  const free = giftIdea({ id: 'free', title: 'Wandelschoenen', selected: true });
  const takenOn = giftIdea({ id: 'taken', title: 'Kookboek', selected: true, purchase: { buyer: els, bought: false, boughtAt: null } });
  const bought = giftIdea({ id: 'bought', title: 'Sjaal', selected: true, purchase: { buyer: me, bought: true, boughtAt: '2026-12-09T10:00:00Z' } });

  async function show() {
    fixture = TestBed.createComponent(GiftPurchases);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    await TestBed.configureTestingModule({
      imports: [GiftPurchases],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: AuthStore, useValue: fakeAuthStore(testUser({ id: 'sofie', firstName: 'Sofie' })) }
      ]
    }).compileComponents();
  });

  it('buying: per part who buys it, the count and "Keuze wijzigen"', async () => {
    inPhase('buying', { reopenChoice: true });
    session.ideas.set([free, takenOn, bought, giftIdea({ id: 'out', title: 'Niet in het cadeau' })]);
    await show();
    expect(text()).toContain('Het cadeau is gekozen. Spreek af wie wat koopt.');
    expect(text()).toContain('Kopen · 1 van 3');
    expect(text()).toContain('Els koopt het');
    expect(text()).toContain('Gekocht door jou');
    expect(text()).not.toContain('Niet in het cadeau');
    expect(text()).toContain('vanzelf naar Afgeven');

    buttons('Ik koop het')[0].click();
    buttons('Gekocht')[0].click();
    buttons('Annuleren')[0].click();
    buttons('Aankoop annuleren')[0].click();
    buttons('Keuze wijzigen')[0].click();
    expect(session.purchase.mock.calls).toEqual([[free, false], [takenOn, true]]);
    expect(session.cancelPurchase.mock.calls).toEqual([[takenOn], [bought]]);
    expect(session.reopenChoice).toHaveBeenCalled();
  });

  it('"Jij koopt het" for a part the viewer took on; no "Keuze wijzigen" without the right', async () => {
    inPhase('buying');
    session.ideas.set([{ ...takenOn, purchase: { buyer: me, bought: false, boughtAt: null } }]);
    await show();
    expect(text()).toContain('Jij koopt het');
    expect(buttons('Keuze wijzigen')).toHaveLength(0);
  });

  it('handing over: the date in Dutch and "Het cadeau is afgegeven"', async () => {
    inPhase('handing-over', { handOver: true, reopenChoice: true });
    session.ideas.set([{ ...free, purchase: { buyer: els, bought: true, boughtAt: null } }, bought]);
    await show();
    expect(text()).toContain('Alles is gekocht. Nu nog afgeven op 14 februari.');
    expect(text()).toContain('Gekocht door Els');
    expect(text()).toContain('Afgifte op zondag 14 februari');
    expect(Array.from(el().querySelectorAll('.calendar span')).map(part => part.textContent.trim())).toEqual(['feb', '14']);
    buttons('Het cadeau is afgegeven')[0].click();
    expect(session.handOver).toHaveBeenCalled();
    expect(buttons('Aankoop annuleren')).toHaveLength(2);
  });

  it('handed over: the gift, without actions', async () => {
    inPhase('handed-over');
    session.ideas.set([bought]);
    await show();
    expect(text()).toContain('Het cadeau is afgegeven. De wensen staan op ontvangen.');
    expect(el().querySelectorAll('button')).toHaveLength(0);
  });

  it('without a search: nothing', async () => {
    session.searchFake.value.set(undefined);
    await show();
    expect(el().textContent.trim()).toBe('');
  });
});
