import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from 'src/environments/environment';
import { GiftSearchesData } from './gift-searches-data';
import { giftSearch } from './gift-search.testing';

describe('GiftSearchesData', () => {
  let data: GiftSearchesData;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withXhr()), provideHttpClientTesting()] });
    data = TestBed.inject(GiftSearchesData);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('create: POST /gift-searches with the budget in cents and the participants, returns the search', () => {
    let created: unknown;
    data.create({
      recipient: { personId: 'jan' },
      occasion: 'birthday',
      handoverDate: '2027-02-14',
      budgetCents: 20000,
      participants: [{ personId: 'els' }, { email: 'tom@example.com' }]
    }).subscribe(search => created = search);
    const request = http.expectOne(environment.apiV2Url + 'gift-searches');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      recipient: { personId: 'jan' },
      occasion: 'birthday',
      handoverDate: '2027-02-14',
      budget: { amount: 20000, currency: 'EUR' },
      participants: [{ personId: 'els' }, { email: 'tom@example.com' }]
    });
    request.flush(giftSearch());
    expect(created).toEqual(giftSearch());
  });

  it('create: without a budget `null`, and no participants field when nobody searches along', () => {
    data.create({
      recipient: { name: 'Lotte', email: 'lotte@example.com' },
      occasion: 'christmas',
      handoverDate: '2026-12-25',
      budgetCents: null,
      participants: []
    }).subscribe();
    const request = http.expectOne(environment.apiV2Url + 'gift-searches');
    expect(request.request.body).toEqual({
      recipient: { name: 'Lotte', email: 'lotte@example.com' },
      occasion: 'christmas',
      handoverDate: '2026-12-25',
      budget: null
    });
    request.flush(giftSearch());
  });

  it('search: GET /gift-searches/{id}, idle without an id', async () => {
    const id = signal<string | null>(null);
    const search = TestBed.runInInjectionContext(() => data.search(id));
    TestBed.tick();
    http.expectNone(() => true);

    id.set('gs1');
    TestBed.tick();
    http.expectOne(environment.apiV2Url + 'gift-searches/gs1').flush(giftSearch());
    await Promise.resolve();
    TestBed.tick();
    expect(search.value()).toEqual(giftSearch());
  });

  it('forRecipient: GET /gift-searches?receiverId=, idle without a person (the own list asks nothing)', async () => {
    const personId = signal<string | undefined>(undefined);
    const page = TestBed.runInInjectionContext(() => data.forRecipient(personId));
    TestBed.tick();
    http.expectNone(() => true);

    personId.set('jan');
    TestBed.tick();
    http.expectOne(environment.apiV2Url + 'gift-searches?receiverId=jan').flush({ items: [], nextCursor: null });
    await Promise.resolve();
    TestBed.tick();
    expect(page.value()).toEqual({ items: [], nextCursor: null });
  });
});
