import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { SelectionHelp } from './selection-help';

const euros = (amount: number) => ({ amount: amount * 100, currency: 'EUR' as const });

// The Selectiehulp (sc-3652).
describe('SelectionHelp', () => {
  let fixture: ComponentFixture<SelectionHelp>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function combinations(): string[] {
    return Array.from(el().querySelectorAll('.combination')).map(b =>
      Array.from(b.children).map(part => part.textContent.trim()).filter(Boolean).join(' | '));
  }

  async function show() {
    fixture = TestBed.createComponent(SelectionHelp);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    await TestBed.configureTestingModule({
      imports: [SelectionHelp],
      providers: [{ provide: GiftSearchSession, useValue: session }, { provide: NgbActiveModal, useValue: modal }]
    }).compileComponents();
  });

  it('the combinations closest to the budget, with what is over it and what is ticked now', async () => {
    session.ideas.set([
      giftIdea({ id: 'shoes', title: 'Wandelschoenen', price: euros(140), upvotes: 2, selected: true }),
      giftIdea({ id: 'book', title: 'Kookboek', price: euros(35), upvotes: 1, selected: true }),
      giftIdea({ id: 'dinner', title: 'Etentje', price: euros(90) }),
      giftIdea({ id: 'speaker', title: 'Speaker', price: euros(120), downvotes: 2 })
    ]);
    await show();
    expect(el().textContent).toContain('budget van €200');
    expect(combinations()).toEqual([
      'Etentje + Speaker | €10 boven het budget | €210',
      'Wandelschoenen + Kookboek | nu aangevinkt | €175',
      'Kookboek + Speaker | €155'
    ]);
  });

  it('a tap ticks that combination and closes', async () => {
    session.ideas.set([giftIdea({ id: 'a', title: 'A', price: euros(150) }), giftIdea({ id: 'b', title: 'B', price: euros(70) })]);
    await show();
    el().querySelector<HTMLButtonElement>('.combination').click();
    await fixture.whenStable();
    expect(session.selectOnly).toHaveBeenCalledWith(['a']);
    expect(modal.close).toHaveBeenCalled();
    session.selectOnly.mockResolvedValue(false);
    modal.close.mockClear();
    el().querySelector<HTMLButtonElement>('.combination').click();
    await fixture.whenStable();
    expect(modal.close).not.toHaveBeenCalled();
  });

  it('nothing fits: says so', async () => {
    session.ideas.set([giftIdea({ price: euros(500) })]);
    await show();
    expect(el().textContent).toContain('Geen combinatie past in het budget.');
  });

  it('without a budget: nothing to suggest', async () => {
    session.searchFake.value.set(giftSearch({ budget: null }));
    await show();
    expect(el().querySelector('.modal-body').textContent.trim()).toBe('');
  });
});
