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

  it('no running search: "Samen een cadeau zoeken" to /gifts/new?for=jan, with a hint that Jan does not see it', async () => {
    page.value.set({ items: [giftSearchSummary({ phase: 'handed-over' })], nextCursor: null });
    await show({ id: 'jan', firstName: 'Jan' });
    const [start] = links();
    expect(start.textContent).toContain('Samen een cadeau zoeken');
    expect(start.getAttribute('aria-describedby')).toBe('gift-search-hint');
    expect(start.getAttribute('href')).toBe('/gifts/new?for=jan');
    expect(el().querySelector('#gift-search-hint').textContent).toContain('Jan ziet je zoektocht niet');
  });

  it('a running search: "Naar je zoektocht" with the phase, and a link to start another one', async () => {
    page.value.set({
      items: [giftSearchSummary({ id: 'gs7', phase: 'buying' }), giftSearchSummary({ id: 'gs8' })],
      nextCursor: null
    });
    await show({ id: 'jan', firstName: 'Jan' });
    const [toSearch, another] = links();
    expect(toSearch.textContent).toContain('Naar je zoektocht');
    expect(toSearch.textContent).toContain('Kopen');
    expect(toSearch.getAttribute('href')).toBe('/gifts/gs7');
    expect(another.textContent.trim()).toBe('Nog een zoektocht starten');
    expect(another.getAttribute('href')).toBe('/gifts/new?for=jan');
  });
});
