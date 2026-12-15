import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { fakeResource } from 'src/app/core/api/resource.testing';
import type { Schema } from 'src/app/core/api/api-types';
import { GiftSearchesData } from '../../gift-searches-data';
import { giftSearchSummary } from '../../gift-search.testing';
import { GiftSearchEntry } from './gift-search-entry';

// The way into a gift search from someone else's list (sc-3639).
describe('GiftSearchEntry', () => {
  let fixture: ComponentFixture<GiftSearchEntry>;
  let page: ReturnType<typeof fakeResource<Schema<'GiftSearchPage'>>>;
  let forRecipient: ReturnType<typeof vi.fn>;

  function el(): HTMLElement { return fixture.nativeElement; }
  function links(): HTMLAnchorElement[] { return Array.from(el().querySelectorAll('a')); }

  async function show(receiver: { id: string; firstName: string } | null) {
    fixture = TestBed.createComponent(GiftSearchEntry);
    fixture.componentRef.setInput('receiver', receiver);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    page = fakeResource<Schema<'GiftSearchPage'>>();
    forRecipient = vi.fn().mockName('GiftSearchesData.forRecipient').mockReturnValue(page.ref);
    await TestBed.configureTestingModule({
      imports: [GiftSearchEntry],
      providers: [provideRouter([]), { provide: GiftSearchesData, useValue: { forRecipient } }]
    }).compileComponents();
  });

  it('asks for the searches of the receiver, and for nothing without a receiver', async () => {
    await show({ id: 'jan', firstName: 'Jan' });
    const personId = forRecipient.mock.calls[0][0] as () => string | undefined;
    expect(personId()).toBe('jan');

    fixture.componentRef.setInput('receiver', null);
    await fixture.whenStable();
    expect(personId()).toBeUndefined();
    expect(el().textContent.trim()).toBe('');
  });

  it('no running search: a short explanation, the privacy note and "Nieuwe zoektocht" to /gifts/new?for=jan', async () => {
    page.value.set({ items: [giftSearchSummary({ phase: 'handed-over' })], nextCursor: null });
    await show({ id: 'jan', firstName: 'Jan' });
    expect(el().querySelector('h2').textContent).toContain('Cadeauzoektocht voor Jan');
    expect(el().textContent).toContain('Jan ziet dit niet');
    expect(el().textContent).toContain('Verzamel ideeën, stem en kies samen met familie of vrienden.');
    expect(el().querySelectorAll('gimmi-gift-search-tile')).toHaveLength(0);
    const [start] = links();
    expect(start.textContent.trim()).toBe('Nieuwe zoektocht');
    expect(start.getAttribute('href')).toBe('/gifts/new?for=jan');
  });

  it('running searches: a tile per search without the name of the recipient, the finished ones left out', async () => {
    page.value.set({
      items: [
        giftSearchSummary({ id: 'gs7', phase: 'buying' }),
        giftSearchSummary({ id: 'gs6', phase: 'handed-over' }),
        giftSearchSummary({ id: 'gs8' })
      ],
      nextCursor: null
    });
    await show({ id: 'jan', firstName: 'Jan' });
    const tiles: HTMLAnchorElement[] = Array.from(el().querySelectorAll('gimmi-gift-search-tile a'));
    expect(tiles.map(tile => tile.getAttribute('href'))).toEqual(['/gifts/gs7', '/gifts/gs8']);
    expect(tiles[0].textContent).toContain('Kopen');
    expect(tiles[0].querySelector('.tile-title').textContent.trim()).toBe('Verjaardag');
    expect(el().textContent).not.toContain('Verzamel ideeën');
    const start = links().at(-1);
    expect(start.textContent.trim()).toBe('Nieuwe zoektocht');
    expect(start.getAttribute('href')).toBe('/gifts/new?for=jan');
  });

  it('while loading: a spinner, and the button is there already', async () => {
    page.loading.set(true);
    await show({ id: 'jan', firstName: 'Jan' });
    expect(el().querySelector('.spinner-border')).not.toBeNull();
    expect(links().at(-1).textContent.trim()).toBe('Nieuwe zoektocht');
  });
});
