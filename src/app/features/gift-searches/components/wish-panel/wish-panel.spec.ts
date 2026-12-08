import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap/offcanvas';

import { apiWish } from 'src/app/features/wishes/wish.testing';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { WishPanel } from './wish-panel';

// "Wenslijst van Jan" over the full screen (sc-3644).
describe('WishPanel', () => {
  let fixture: ComponentFixture<WishPanel>;
  let session: ReturnType<typeof fakeSession>;
  let panel: { close: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }
  function dock(): string { return el().querySelector('.dock').textContent.replace(/\s+/g, ' ').trim(); }

  beforeEach(async () => {
    session = fakeSession();
    session.toReview.set([apiWish()]);
    panel = { close: vi.fn().mockName('close') };
    await TestBed.configureTestingModule({
      imports: [WishPanel],
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: GiftSearchSession, useValue: session }, { provide: NgbActiveOffcanvas, useValue: panel }]
    }).compileComponents();
    fixture = TestBed.createComponent(WishPanel);
    await fixture.whenStable();
  });

  it('starts with swiping; "Lijst" shows the rows', async () => {
    expect(el().querySelector('h2').textContent).toBe('Wenslijst van Jan');
    expect(el().querySelector('gimmi-wish-swiper')).toBeTruthy();
    expect(button('Swipen').getAttribute('aria-pressed')).toBe('true');
    button('Lijst').click();
    await fixture.whenStable();
    expect(el().querySelector('gimmi-wish-list')).toBeTruthy();
    expect(el().querySelector('gimmi-wish-swiper')).toBeNull();
    button('Swipen').click();
    await fixture.whenStable();
    expect(el().querySelector('gimmi-wish-swiper')).toBeTruthy();
  });

  it('the dock: how many, together, the budget; "Niet nu" opens the list', async () => {
    expect(dock()).toBe('Shortlist: 0 · budget €200');
    session.ideas.set([giftIdea()]);
    session.hidden.set([apiWish({ id: 'w2' })]);
    await fixture.whenStable();
    expect(dock()).toContain('Shortlist: 1 · samen €89 · budget €200');
    button('Niet nu (1)').click();
    await fixture.whenStable();
    expect(el().querySelector('gimmi-wish-list')).toBeTruthy();
  });

  it('without a budget: no budget in the dock', async () => {
    session.searchFake.value.set(giftSearch({ budget: null }));
    await fixture.whenStable();
    expect(dock()).toBe('Shortlist: 0');
  });

  it('"Klaar" and leaving through a wish close the panel', async () => {
    button('Klaar').click();
    expect(panel.close).toHaveBeenCalledTimes(1);
    el().querySelector('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(panel.close).toHaveBeenCalledTimes(2);
  });

  it('leaving from the list closes the panel too', async () => {
    button('Lijst').click();
    await fixture.whenStable();
    el().querySelector('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(panel.close).toHaveBeenCalled();
  });
});
