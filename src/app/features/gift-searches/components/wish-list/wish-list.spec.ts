import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { apiWish } from 'src/app/features/wishes/wish.testing';
import { GiftSearchSession } from '../../gift-search-session';
import { wishDragType } from '../../gift-search';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { WishList } from './wish-list';

// The wish list within a gift search (sc-3644): rows in the phone panel, a grid with tabs on desktop.
describe('WishList', () => {
  let fixture: ComponentFixture<WishList>;
  let session: ReturnType<typeof fakeSession>;
  const shoes = apiWish({ id: 'w1', title: 'Wandelschoenen', viewer: { giftSearchCount: 2 } });
  const coat = apiWish({ id: 'w2', title: 'Regenjas', price: null });
  const book = apiWish({ id: 'w3', title: 'Boek', status: 'reserved' });
  const lamp = apiWish({ id: 'w4', title: 'Lamp' });

  function el(): HTMLElement { return fixture.nativeElement; }
  function button(label: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button'))
      .find(b => b.getAttribute('aria-label') === label || b.textContent.trim() === label);
  }

  async function show(grid: boolean) {
    fixture = TestBed.createComponent(WishList);
    fixture.componentRef.setInput('grid', grid);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    session.toReview.set([shoes, coat]);
    session.reserved.set([book]);
    session.hidden.set([lamp]);
    await TestBed.configureTestingModule({
      imports: [WishList],
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: GiftSearchSession, useValue: session }]
    }).compileComponents();
  });

  describe('rows (phone)', () => {
    beforeEach(() => show(false));

    it('to review with price and other searches, then "Niet nu", then reserved in a section of its own', () => {
      const rows = Array.from(el().querySelectorAll('.row-wish')).map(row => row.textContent.replace(/\s+/g, ' ').trim());
      expect(rows).toHaveLength(4);
      expect(rows[0]).toContain('Wandelschoenen €20.00 · ook op de shortlist van 2 andere zoektochten');
      expect(rows[1]).toContain('Regenjas');
      expect(rows[2]).toContain('Lamp Terugzetten');
      expect(rows[3]).toBe('Boek');
      const sections = Array.from(el().querySelectorAll('h3')).map(h => h.textContent.trim());
      expect(sections).toEqual(['Niet nu · 1', 'Gereserveerd · 1']);
      expect(button('Boek op de shortlist')).toBeUndefined();
    });

    it('+ adds with undo, ✕ is not now, "Terugzetten" puts back', () => {
      button('Wandelschoenen op de shortlist')!.click();
      expect(session.addWishWithUndo).toHaveBeenCalledWith(shoes);
      button('Regenjas: niet nu')!.click();
      expect(session.hide).toHaveBeenCalledWith(coat);
      button('Terugzetten')!.click();
      expect(session.unhide).toHaveBeenCalledWith(lamp);
    });

    it('a link to a wish leaves the panel', () => {
      const left = vi.fn();
      fixture.componentInstance.leave.subscribe(left);
      const link = el().querySelector<HTMLAnchorElement>('a.row-open');
      expect(link.getAttribute('href')).toBe('/wishes/w1');
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      expect(left).toHaveBeenCalled();
    });

    it('all reviewed, nothing aside and nothing reserved: says so, no sections', async () => {
      session.toReview.set([]);
      session.hidden.set([]);
      session.reserved.set([]);
      await fixture.whenStable();
      expect(el().textContent).toContain('Je bekeek alle wensen van Jan.');
      expect(el().querySelector('h3')).toBeNull();
    });

    it('without `can.addIdea`: no + and no ✕', async () => {
      const search = giftSearch();
      session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, addIdea: false } } });
      await fixture.whenStable();
      expect(button('Wandelschoenen op de shortlist')).toBeUndefined();
      expect(button('Wandelschoenen: niet nu')).toBeUndefined();
    });
  });

  describe('grid with tabs (desktop)', () => {
    beforeEach(() => show(true));

    it('the tab "Nog te bekijken" with the counts, without the reserved wishes', () => {
      const tabs = Array.from(el().querySelectorAll('[role="tab"]')).map(tab => tab.textContent.trim());
      expect(tabs).toEqual(['Nog te bekijken · 2', 'Niet nu · 1', 'Gereserveerd · 1']);
      expect(el().querySelector('[role="tab"]').getAttribute('aria-selected')).toBe('true');
      const cards = Array.from(el().querySelectorAll('.wish-card')).map(c => c.textContent.replace(/\s+/g, ' ').trim());
      expect(cards).toHaveLength(2);
      expect(cards[0]).toContain('ook op de shortlist van 2 andere zoektochten');
      expect(cards.join(' ')).not.toContain('Boek');
    });

    it('the tab "Gereserveerd" without actions; empty, it says so', async () => {
      button('Gereserveerd · 1')!.click();
      await fixture.whenStable();
      const cards = Array.from(el().querySelectorAll('.wish-card'));
      expect(cards).toHaveLength(1);
      expect(cards[0].textContent).toContain('Boek');
      expect(cards[0].querySelector('button')).toBeNull();
      expect(cards[0].getAttribute('draggable')).toBeNull();

      session.reserved.set([]);
      await fixture.whenStable();
      expect(el().textContent).toContain('Niemand reserveerde al een wens van Jan.');
    });

    it('"+ Shortlist" and ✕ on a card', () => {
      button('Wandelschoenen op de shortlist')!.click();
      expect(session.addWishWithUndo).toHaveBeenCalledWith(shoes);
      button('Regenjas: niet nu')!.click();
      expect(session.hide).toHaveBeenCalledWith(coat);
    });

    it('a card can be dragged to the shortlist', () => {
      const card = el().querySelector('.wish-card');
      expect(card.getAttribute('draggable')).toBe('true');
      const setData = vi.fn();
      const event = new Event('dragstart', { bubbles: true }) as DragEvent;
      const transfer = { setData, effectAllowed: 'none' };
      Object.defineProperty(event, 'dataTransfer', { value: transfer });
      card.dispatchEvent(event);
      expect(setData).toHaveBeenCalledWith(wishDragType, 'w1');
      expect(transfer.effectAllowed).toBe('copy');
    });

    it('the tab "Niet nu" with "Terugzetten"; empty, it says so', async () => {
      button('Niet nu · 1')!.click();
      await fixture.whenStable();
      expect(el().querySelector('.wish-card').textContent).toContain('Lamp');
      button('Terugzetten')!.click();
      expect(session.unhide).toHaveBeenCalledWith(lamp);

      session.hidden.set([]);
      await fixture.whenStable();
      expect(el().textContent).toContain('Je zette niets opzij.');
    });

    it('all reviewed: says so', async () => {
      session.toReview.set([]);
      await fixture.whenStable();
      expect(el().textContent).toContain('Je bekeek alle wensen van Jan.');
    });
  });
});
