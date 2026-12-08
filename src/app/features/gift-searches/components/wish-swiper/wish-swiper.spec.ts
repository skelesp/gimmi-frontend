import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { apiWish } from 'src/app/features/wishes/wish.testing';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea } from '../../gift-search.testing';
import { WishSwiper } from './wish-swiper';

// Swiping through the wish list (sc-3644).
describe('WishSwiper', () => {
  let fixture: ComponentFixture<WishSwiper>;
  let session: ReturnType<typeof fakeSession>;
  const shoes = apiWish({ id: 'w1', title: 'Wandelschoenen', viewer: { giftSearchCount: 1 } });
  const coat = apiWish({ id: 'w2', title: 'Regenjas' });

  function el(): HTMLElement { return fixture.nativeElement; }
  function card(): HTMLElement { return el().querySelector('.card-wish.top'); }
  function button(label: string): HTMLButtonElement { return el().querySelector(`button[aria-label="${label}"]`); }
  function pointer(type: string, clientX: number, target: Element = card()) {
    target.dispatchEvent(new PointerEvent(type, { clientX, bubbles: true, pointerId: 1 }));
  }

  beforeEach(async () => {
    session = fakeSession();
    session.toReview.set([shoes, coat]);
    await TestBed.configureTestingModule({
      imports: [WishSwiper],
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: GiftSearchSession, useValue: session }]
    }).compileComponents();
    fixture = TestBed.createComponent(WishSwiper);
    await fixture.whenStable();
  });

  it('shows the first wish on top of the next one, with how many other searches consider it', () => {
    expect(card().querySelector('.title').textContent).toBe('Wandelschoenen');
    expect(card().textContent).toContain('€20.00');
    expect(card().textContent).toContain('ook op de shortlist van 1 andere zoektocht');
    expect(el().querySelector('.card-wish.below')).toBeTruthy();
    expect(card().querySelector('a').getAttribute('href')).toBe('/wishes/w1');
  });

  it('"Meer over deze wens" leaves the panel', () => {
    const left = vi.fn();
    fixture.componentInstance.leave.subscribe(left);
    card().querySelector('a').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(left).toHaveBeenCalled();
  });

  it('the buttons: on the shortlist, not now, and back (only after a step)', async () => {
    expect(button('Terug').disabled).toBe(true);
    button('Op de shortlist').click();
    expect(session.addWish).toHaveBeenCalledWith(shoes);
    button('Niet nu').click();
    expect(session.hide).toHaveBeenCalledWith(shoes);

    session.lastStep.set({ kind: 'added', idea: giftIdea(), wish: shoes });
    await fixture.whenStable();
    button('Terug').click();
    expect(session.undo).toHaveBeenCalled();
  });

  it('dragged far to the right: on the shortlist, with the stamp on the way', async () => {
    pointer('pointerdown', 100);
    pointer('pointermove', 160);
    await fixture.whenStable();
    expect(card().querySelector('.stamp.add').textContent).toBe('Shortlist');
    expect(card().style.transform).toContain('translateX(60px)');
    pointer('pointermove', 220);
    pointer('pointerup', 220);
    await fixture.whenStable();
    expect(session.addWish).toHaveBeenCalledWith(shoes);
    expect(card().style.transform).toContain('translateX(0px)');
  });

  it('dragged far to the left: not now', async () => {
    pointer('pointerdown', 300);
    pointer('pointermove', 240);
    await fixture.whenStable();
    expect(card().querySelector('.stamp.hide').textContent).toBe('Niet nu');
    pointer('pointermove', 150);
    pointer('pointercancel', 150);
    expect(session.hide).toHaveBeenCalledWith(shoes);
  });

  it('a short drag does nothing; moving without pressing does nothing', async () => {
    pointer('pointermove', 400);
    pointer('pointerup', 400);
    pointer('pointerdown', 100);
    pointer('pointermove', 140);
    pointer('pointerup', 140);
    expect(session.addWish).not.toHaveBeenCalled();
    expect(session.hide).not.toHaveBeenCalled();
  });

  it('no drag from the link, or while busy', async () => {
    pointer('pointerdown', 100, card().querySelector('a'));
    pointer('pointermove', 300);
    pointer('pointerup', 300);
    session.busy.set(true);
    await fixture.whenStable();
    pointer('pointerdown', 100);
    pointer('pointermove', 300);
    pointer('pointerup', 300);
    expect(session.addWish).not.toHaveBeenCalled();
  });

  it('everything reviewed: says so, and the buttons do nothing', async () => {
    session.toReview.set([]);
    await fixture.whenStable();
    expect(el().querySelector('.done').textContent).toBe('Je bekeek alle wensen van Jan.');
    expect(button('Op de shortlist').disabled).toBe(true);
    await (fixture.componentInstance as unknown as { add(): Promise<void>; hide(): Promise<void> }).add();
    await (fixture.componentInstance as unknown as { hide(): Promise<void> }).hide();
    expect(session.addWish).not.toHaveBeenCalled();
    expect(session.hide).not.toHaveBeenCalled();
  });

  it('while the wishes load: a spinner', async () => {
    session.toReview.set([]);
    session.wishesLoading.set(true);
    await fixture.whenStable();
    expect(el().querySelector('.spinner-border')).toBeTruthy();
  });
});
