import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { apiWish } from 'src/app/features/wishes/wish.testing';
import { GiftSearchSession } from '../../gift-search-session';
import { wishDragType } from '../../gift-search';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { IdeaDetails } from '../idea-details/idea-details';
import { OwnIdeaForm } from '../own-idea-form/own-idea-form';
import { Shortlist } from './shortlist';

function withRights(can: Partial<ReturnType<typeof giftSearch>['viewer']['can']>) {
  const search = giftSearch();
  return { ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, ...can } } };
}

/** A drag event with the given data, as the browser gives it on dragover and drop. */
function dragEvent(type: string, data: Record<string, string>): DragEvent {
  const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(event, 'dataTransfer', {
    value: { types: Object.keys(data), getData: (key: string) => data[key] ?? '', dropEffect: 'none' }
  });
  return event;
}

// The shortlist of the phase Kiezen (sc-3644).
describe('Shortlist', () => {
  let fixture: ComponentFixture<Shortlist>;
  let session: ReturnType<typeof fakeSession>;
  let modals: { open: ReturnType<typeof vi.fn> };
  let ideaId: { set: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function buttons(): HTMLButtonElement[] { return Array.from(el().querySelectorAll('button')); }
  function button(name: string): HTMLButtonElement | undefined {
    return buttons().find(b => b.textContent.trim() === name || b.getAttribute('aria-label') === name);
  }

  async function show() {
    fixture = TestBed.createComponent(Shortlist);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession();
    ideaId = { set: vi.fn().mockName('ideaId.set') };
    modals = { open: vi.fn().mockName('NgbModal.open').mockReturnValue({ componentInstance: { ideaId } }) };
    await TestBed.configureTestingModule({
      imports: [Shortlist],
      providers: [{ provide: GiftSearchSession, useValue: session }, { provide: NgbModal, useValue: modals }]
    }).compileComponents();
  });

  it('empty: says how to start, with the name of the recipient', async () => {
    await show();
    expect(el().querySelector('.empty').textContent).toContain('Nog niets op de shortlist.');
    expect(el().querySelector('.empty').textContent).toContain('Kies uit de wenslijst van Jan');
    expect(el().querySelector('h2').textContent.replace(/\s+/g, ' ')).toContain('Shortlist · 0');
  });

  it('empty while loading: no empty text yet', async () => {
    session.ideasLoading.set(true);
    await show();
    expect(el().querySelector('.empty')).toBeNull();
  });

  it('one line per idea with price, "Eigen idee" and "Niet meer beschikbaar", and the total', async () => {
    session.ideas.set([
      giftIdea(),
      giftIdea({ id: 'gi2', kind: 'own', wishId: null, title: 'Workshop', price: { amount: 4500, currency: 'EUR' } }),
      giftIdea({ id: 'gi3', title: 'Regenjas', price: null, availability: 'reserved-elsewhere' })
    ]);
    await show();
    const tiles = Array.from(el().querySelectorAll('.tile')).map(tile => tile.textContent.replace(/\s+/g, ' ').trim());
    expect(tiles[0]).toContain('Wandelschoenen €89.00');
    expect(tiles[1]).toContain('Workshop €45.00 Eigen idee');
    expect(tiles[2]).toMatch(/Regenjas\s*Niet meer beschikbaar/);
    expect(el().querySelector('.tile.unavailable')).toBeTruthy();
    expect(el().textContent).toContain('samen €134');
  });

  it('thumbs only from two participants on (`can.vote`)', async () => {
    session.ideas.set([giftIdea()]);
    await show();
    expect(el().querySelector('.thumb')).toBeNull();

    session.searchFake.value.set(withRights({ vote: true }));
    await fixture.whenStable();
    expect(el().querySelectorAll('.thumb')).toHaveLength(2);
  });

  it('a thumb votes; the own vote is pressed and the label gives the count', async () => {
    session.searchFake.value.set(withRights({ vote: true }));
    const idea = giftIdea({ upvotes: 2, downvotes: 1, ownVote: 1 });
    session.ideas.set([idea]);
    await show();
    const up = button('Duim omhoog voor Wandelschoenen: 2')!;
    const down = button('Duim omlaag voor Wandelschoenen: 1')!;
    expect(up.getAttribute('aria-pressed')).toBe('true');
    expect(up.classList).toContain('mine');
    expect(down.getAttribute('aria-pressed')).toBe('false');
    down.click();
    expect(session.vote).toHaveBeenCalledWith(idea, -1);
    up.click();
    expect(session.vote).toHaveBeenCalledWith(idea, 1);
  });

  it('a tap on the idea opens "Idee bekijken" for that idea', async () => {
    session.ideas.set([giftIdea()]);
    await show();
    button('Wandelschoenen bekijken')!.click();
    expect(modals.open).toHaveBeenCalledWith(IdeaDetails, expect.objectContaining({ scrollable: true }));
    expect(ideaId.set).toHaveBeenCalledWith('gi1');
  });

  it('✕ takes the idea off; "Eigen idee" opens the window; "Uit de wenslijst" asks the page for the panel', async () => {
    const idea = giftIdea();
    session.ideas.set([idea]);
    await show();
    const opened = vi.fn();
    fixture.componentInstance.openWishes.subscribe(opened);

    button('Wandelschoenen van de shortlist')!.click();
    expect(session.removeIdea).toHaveBeenCalledWith(idea);
    button('Eigen idee')!.click();
    expect(modals.open).toHaveBeenCalledWith(OwnIdeaForm, expect.anything());
    button('Uit de wenslijst')!.click();
    expect(opened).toHaveBeenCalled();
  });

  it('without `can.addIdea`: no buttons to add or remove', async () => {
    session.searchFake.value.set(withRights({ addIdea: false }));
    session.ideas.set([giftIdea()]);
    await show();
    expect(button('Eigen idee')).toBeUndefined();
    expect(button('Wandelschoenen van de shortlist')).toBeUndefined();
  });

  it('the counter pops on every addition', async () => {
    await show();
    const count = () => el().querySelector('.count')!;
    expect(count().classList).not.toContain('bump');
    session.added.set(1);
    await fixture.whenStable();
    expect(count().classList).toContain('bump');
    session.added.set(2);
    await fixture.whenStable();
    expect(count().classList).toContain('bump-again');
  });

  it('a wish dropped on the shortlist is added (desktop)', async () => {
    const wish = apiWish({ id: 'w9', title: 'Boek' });
    session.toReview.set([wish]);
    await show();
    const section = el().querySelector('section')!;

    const over = dragEvent('dragover', { [wishDragType]: 'w9' });
    section.dispatchEvent(over);
    await fixture.whenStable();
    expect(over.defaultPrevented).toBe(true);
    expect(section.classList).toContain('dropping');

    section.dispatchEvent(dragEvent('drop', { [wishDragType]: 'w9' }));
    await fixture.whenStable();
    expect(section.classList).not.toContain('dropping');
    expect(session.addWishWithUndo).toHaveBeenCalledWith(wish);
  });

  it('something else dragged over the shortlist is ignored', async () => {
    await show();
    const section = el().querySelector('section')!;
    const over = dragEvent('dragover', { 'text/plain': 'x' });
    section.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(false);
    section.dispatchEvent(dragEvent('drop', { [wishDragType]: 'unknown' }));
    expect(session.addWishWithUndo).not.toHaveBeenCalled();
  });

  describe('ticking (sc-3652)', () => {
    const bought = { buyer: { id: 'els', firstName: 'Els', lastName: 'Maes' }, bought: true, boughtAt: '2026-12-09T10:00:00Z' };
    function box(title: string): HTMLInputElement {
      return el().querySelector<HTMLInputElement>(`input[aria-label="${title} in het cadeau"]`);
    }

    it('a tick per idea puts it in the gift; a ticked idea is pink; the budget bar is below the list', async () => {
      session.ideas.set([giftIdea(), giftIdea({ id: 'gi2', title: 'Boek', selected: true })]);
      await show();
      expect(box('Boek').checked).toBe(true);
      expect(el().querySelector('.tile.selected').textContent).toContain('Boek');
      expect(el().querySelector('gimmi-gift-bar')).toBeTruthy();
      box('Wandelschoenen').click();
      await fixture.whenStable();
      expect(session.select).toHaveBeenCalledWith(session.ideas()[0], true);
    });

    it('a tick that fails goes back', async () => {
      session.ideas.set([giftIdea()]);
      session.select.mockResolvedValue(false);
      await show();
      box('Wandelschoenen').click();
      await fixture.whenStable();
      expect(box('Wandelschoenen').checked).toBe(false);
    });

    it('a bought part is locked; an idea that is no longer available cannot be ticked, but can be unticked', async () => {
      session.ideas.set([
        giftIdea({ selected: true, purchase: bought }),
        giftIdea({ id: 'gi2', title: 'Weg', availability: 'removed' }),
        giftIdea({ id: 'gi3', title: 'Weg maar aangevinkt', availability: 'removed', selected: true })
      ]);
      await show();
      expect(box('Wandelschoenen').disabled).toBe(true);
      expect(el().querySelector('.tick').getAttribute('title')).toBe('Gekocht: annuleer eerst de aankoop');
      expect(el().querySelector('.tile').textContent).toContain('Gekocht');
      expect(box('Weg').disabled).toBe(true);
      expect(box('Weg maar aangevinkt').disabled).toBe(false);
    });

    it('without the right to add (not choosing): no ticks and no budget bar', async () => {
      session.searchFake.value.set(withRights({ addIdea: false }));
      session.ideas.set([giftIdea()]);
      await show();
      expect(el().querySelector('.tick')).toBeNull();
      expect(el().querySelector('gimmi-gift-bar')).toBeNull();
    });
  });
});

