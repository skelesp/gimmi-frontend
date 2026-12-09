import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { fakeResource } from 'src/app/core/api/resource.testing';
import type { Schema } from 'src/app/core/api/api-types';
import { GiftSearchesData } from '../../gift-searches-data';
import { giftSearchSummary } from '../../gift-search.testing';
import { GiftPlanner } from './gift-planner';

// The Cadeau planner on /gifts (sc-3592).
describe('GiftPlanner', () => {
  let fixture: ComponentFixture<GiftPlanner>;
  let running: ReturnType<typeof fakeResource<Schema<'GiftSearchPage'>>>;
  let finished: ReturnType<typeof fakeResource<Schema<'GiftSearchPage'>>>;
  let inPhases: ReturnType<typeof vi.fn>;

  function el(): HTMLElement { return fixture.nativeElement; }
  function tiles(): HTMLAnchorElement[] { return Array.from(el().querySelectorAll('a.tile')); }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }

  async function show() {
    fixture = TestBed.createComponent(GiftPlanner);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    running = fakeResource<Schema<'GiftSearchPage'>>();
    finished = fakeResource<Schema<'GiftSearchPage'>>({ items: [], nextCursor: null });
    inPhases = vi.fn().mockName('GiftSearchesData.inPhases')
      .mockImplementation((phases: string[]) => (phases.includes('handed-over') ? finished.ref : running.ref));
    await TestBed.configureTestingModule({
      imports: [GiftPlanner],
      providers: [provideRouter([]), { provide: GiftSearchesData, useValue: { inPhases } }]
    }).compileComponents();
  });

  it('asks for the running and the finished searches', async () => {
    await show();
    expect(inPhases).toHaveBeenCalledWith(['choosing', 'buying', 'handing-over']);
    expect(inPhases).toHaveBeenCalledWith(['handed-over']);
  });

  it('shows a spinner while loading and a warning when it fails', async () => {
    running.loading.set(true);
    await show();
    expect(el().querySelector('[role="status"]')).not.toBeNull();

    running.loading.set(false);
    running.error.set(new Error('down'));
    await fixture.whenStable();
    expect(text()).toContain('We konden je zoektochten niet ophalen');
  });

  it('without running searches: a short explanation and "Nieuwe zoektocht"', async () => {
    running.value.set({ items: [], nextCursor: null });
    await show();
    expect(text()).toContain('Lopend · 0');
    expect(text()).toContain('Je hebt geen lopende zoektochten');
    expect(tiles()).toHaveLength(0);
    const start = Array.from(el().querySelectorAll('a')).find(link => link.textContent.includes('Nieuwe zoektocht'));
    expect(start?.getAttribute('href')).toBe('/gifts/new');
  });

  it('a tile per running search: date, occasion · recipient, phase, price, link to the search; the total on top', async () => {
    running.value.set({
      items: [
        giftSearchSummary({
          id: 'gs2', occasion: 'christmas', handoverDate: '2026-12-25', phase: 'buying',
          recipient: { person: null, name: 'Lies', email: 'lies@example.com' }, totalPrice: { amount: 2999, currency: 'EUR' }
        }),
        giftSearchSummary({ id: 'gs1', handoverDate: '2027-02-14', totalPrice: { amount: 15000, currency: 'EUR' } }),
        giftSearchSummary({ id: 'gs3', occasion: 'parents-day', handoverDate: '2027-05-09' })
      ],
      nextCursor: null
    });
    await show();

    expect(text()).toContain('Lopend · 3');
    expect(text()).toMatch(/Samen: €\s?179[.,]99/);
    const [first, second, third] = tiles();
    expect(first.getAttribute('href')).toBe('/gifts/gs2');
    expect(first.textContent).toContain('Kerstmis · Lies');
    expect(first.textContent).toContain('Kopen');
    expect(first.textContent).toContain('dec');
    expect(first.textContent).toContain('25');
    expect(first.textContent).toMatch(/€\s?29[.,]99/);
    expect(first.querySelector('.badge')?.classList).toContain('phase-buying');
    expect(second.textContent).toContain('Verjaardag · Jan Peeters');
    expect(second.textContent).toContain('Kiezen');
    expect(third.textContent).not.toContain('€');
  });

  it('no total while no running search has a price', async () => {
    running.value.set({ items: [giftSearchSummary()], nextCursor: null });
    await show();
    expect(text()).not.toContain('Samen');
  });

  it('the finished searches are folded away, last handed over first', async () => {
    running.value.set({ items: [], nextCursor: null });
    finished.value.set({
      items: [
        giftSearchSummary({ id: 'old', phase: 'handed-over', handoverDate: '2026-05-01' }),
        giftSearchSummary({ id: 'recent', phase: 'handed-over', handoverDate: '2026-11-01' })
      ],
      nextCursor: null
    });
    await show();
    const fold = el().querySelector<HTMLButtonElement>('button.fold')!;
    expect(fold.textContent).toContain('Afgerond (2)');
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(tiles()).toHaveLength(0);

    fold.click();
    await fixture.whenStable();
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    expect(tiles().map(tile => tile.getAttribute('href'))).toEqual(['/gifts/recent', '/gifts/old']);
    expect(tiles()[0].textContent).toContain('Afgegeven');
  });

  it('no "Afgerond" without finished searches', async () => {
    running.value.set({ items: [], nextCursor: null });
    await show();
    expect(el().querySelector('button.fold')).toBeNull();
  });
});
