import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { ConfirmChoice } from '../confirm-choice/confirm-choice';
import { SelectionHelp } from '../selection-help/selection-help';
import { GiftBar } from './gift-bar';

const euros = (amount: number) => ({ amount: amount * 100, currency: 'EUR' as const });

// The budget bar and "Kies dit cadeau" below the shortlist (sc-3652).
describe('GiftBar', () => {
  let fixture: ComponentFixture<GiftBar>;
  let session: ReturnType<typeof fakeSession>;
  let modals: { open: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  function canChoose(budget: ReturnType<typeof euros> | null = euros(200)) {
    const search = giftSearch({ budget });
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, choose: true } } });
  }

  async function show() {
    fixture = TestBed.createComponent(GiftBar);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    modals = { open: vi.fn().mockName('NgbModal.open') };
    await TestBed.configureTestingModule({
      imports: [GiftBar],
      providers: [{ provide: GiftSearchSession, useValue: session }, { provide: NgbModal, useValue: modals }]
    }).compileComponents();
  });

  it('nothing ticked: says what to do, and "Kies dit cadeau" is off', async () => {
    session.ideas.set([giftIdea()]);
    await show();
    expect(text()).toContain('0 ideeën');
    expect(text()).toContain('Vink aan wat het cadeau wordt.');
    expect(button('Kies dit cadeau').disabled).toBe(true);
    expect(el().querySelectorAll('.piece')).toHaveLength(0);
  });

  it('a piece per ticked idea against the budget, with what is left', async () => {
    canChoose();
    session.ideas.set([
      giftIdea({ id: 'a', title: 'Wandelschoenen', price: euros(140), selected: true }),
      giftIdea({ id: 'b', title: 'Kookboek', price: euros(35), selected: true }),
      giftIdea({ id: 'c', price: euros(90) })
    ]);
    await show();
    expect(text()).toContain('2 ideeën');
    expect(text()).toContain('€175 / €200 budget');
    expect(text()).toContain('Nog €25 tot het budget');
    const pieces = Array.from(el().querySelectorAll<HTMLElement>('.piece'));
    expect(pieces.map(piece => piece.style.width)).toEqual(['70%', '17.5%']);
    expect(el().querySelector<HTMLElement>('.mark').style.left).toBe('100%');
    expect(button('Kies dit cadeau').disabled).toBe(false);
  });

  it('over the budget: says by how much; the bar is as long as the total', async () => {
    canChoose(euros(100));
    session.ideas.set([giftIdea({ price: euros(120), selected: true }), giftIdea({ id: 'b', title: 'Boek', price: null, selected: true })]);
    await show();
    expect(text()).toContain('1 idee'.replace('1 idee', '2 ideeën'));
    expect(el().querySelector('.over').textContent).toContain('€20 boven het budget');
    expect(el().querySelector<HTMLElement>('.mark').style.left).toMatch(/^83\.3/);
  });

  it('one idea and no budget: no mark, no Selectiehulp, no text about the budget', async () => {
    canChoose(null);
    session.ideas.set([giftIdea({ selected: true })]);
    await show();
    expect(text()).toContain('1 idee');
    expect(el().querySelector('.mark')).toBeNull();
    expect(button('Selectiehulp')).toBeUndefined();
    expect(text()).not.toContain('budget');
  });

  it('a tap on a piece says which idea it is', async () => {
    canChoose();
    session.ideas.set([giftIdea({ selected: true })]);
    await show();
    el().querySelector<HTMLButtonElement>('.piece').click();
    await fixture.whenStable();
    expect(text()).toContain('Wandelschoenen · €89.00');
  });

  it('opens the Selectiehulp and the confirmation', async () => {
    canChoose();
    session.ideas.set([giftIdea({ selected: true })]);
    await show();
    button('Selectiehulp').click();
    button('Kies dit cadeau').click();
    expect(modals.open.mock.calls.map(call => call[0])).toEqual([SelectionHelp, ConfirmChoice]);
  });
});
