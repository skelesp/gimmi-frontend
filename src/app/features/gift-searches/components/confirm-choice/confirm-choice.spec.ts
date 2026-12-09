import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea } from '../../gift-search.testing';
import { ConfirmChoice } from './confirm-choice';

// "Dit wordt het cadeau" (sc-3652).
describe('ConfirmChoice', () => {
  let fixture: ComponentFixture<ConfirmChoice>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  async function show() {
    fixture = TestBed.createComponent(ConfirmChoice);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    await TestBed.configureTestingModule({
      imports: [ConfirmChoice],
      providers: [{ provide: GiftSearchSession, useValue: session }, { provide: NgbActiveModal, useValue: modal }]
    }).compileComponents();
  });

  it('the gift, its total against the budget, and that the wishes are reserved', async () => {
    session.ideas.set([
      giftIdea({ selected: true }),
      giftIdea({ id: 'gi2', title: 'Kookboek', price: { amount: 3500, currency: 'EUR' }, selected: true }),
      giftIdea({ id: 'gi3', title: 'Niet gekozen' })
    ]);
    await show();
    expect(text()).toContain('Wandelschoenen €89.00');
    expect(text()).not.toContain('Niet gekozen');
    expect(text()).toContain('Totaal €124.00 / €200');
    expect(text()).toContain('De 2 wensen worden gereserveerd voor deze zoektocht. Andere bezoekers van de lijst van Jan zien ze als gereserveerd; Jan zelf ziet niets.');
    button('Kies en reserveer').click();
    await fixture.whenStable();
    expect(session.choose).toHaveBeenCalled();
    expect(modal.close).toHaveBeenCalled();
  });

  it('without a budget: only the total', async () => {
    session.searchFake.value.set({ ...session.search()!, budget: null });
    session.ideas.set([giftIdea({ selected: true })]);
    await show();
    expect(text()).toContain('Totaal €89.00');
    expect(text()).not.toContain('/ €');
  });

  it('one wish, or only own ideas: the right words', async () => {
    session.ideas.set([giftIdea({ selected: true }), giftIdea({ id: 'own', kind: 'own', wishId: null, title: 'Etentje', price: null, selected: true })]);
    await show();
    expect(text()).toContain('De wens wordt gereserveerd voor deze zoektocht. Andere bezoekers van de lijst van Jan zien hem als gereserveerd');
    expect(text()).toContain('Eigen idee');
    session.ideas.set([giftIdea({ id: 'own', kind: 'own', wishId: null, title: 'Etentje', selected: true })]);
    await fixture.whenStable();
    expect(text()).toContain('er wordt niets gereserveerd');
    expect(button('Kies dit cadeau')).toBeTruthy();
  });

  it('"Nog niet" closes; a choice that fails closes too (the session told why)', async () => {
    session.ideas.set([giftIdea({ selected: true })]);
    await show();
    button('Nog niet').click();
    expect(modal.dismiss).toHaveBeenCalledTimes(1);
    session.choose.mockResolvedValue(false);
    button('Kies en reserveer').click();
    await fixture.whenStable();
    expect(modal.dismiss).toHaveBeenCalledTimes(2);
    expect(modal.close).not.toHaveBeenCalled();
  });
});
