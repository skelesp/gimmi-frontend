import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';

import { environment } from 'src/environments/environment';
import { GiftSearchesData } from './gift-searches-data';
import { giftIdea, giftSearch, giftSearchSummary } from './gift-search.testing';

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

  it('inPhases: GET /gift-searches with the phases comma-separated and a page of 100', async () => {
    const page = TestBed.runInInjectionContext(() => data.inPhases(['choosing', 'buying']));
    TestBed.tick();
    http.expectOne(environment.apiV2Url + 'gift-searches?phase=choosing,buying&limit=100')
      .flush({ items: [giftSearchSummary()], nextCursor: null });
    await Promise.resolve();
    TestBed.tick();
    expect(page.value()?.items).toEqual([giftSearchSummary()]);
  });

  it('ideas and wishes: GET the shortlist and the wishes with a filter, idle without an id', async () => {
    const id = signal<string | null>(null);
    const ideas = TestBed.runInInjectionContext(() => data.ideas(id));
    const hidden = TestBed.runInInjectionContext(() => data.wishes(id, 'hidden'));
    TestBed.tick();
    http.expectNone(() => true);

    id.set('gs1');
    TestBed.tick();
    http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas').flush({ items: [giftIdea()], nextCursor: null });
    http.expectOne(environment.apiV2Url + 'gift-searches/gs1/wishes?filter=hidden&limit=100').flush({ items: [], nextCursor: null });
    await Promise.resolve();
    TestBed.tick();
    expect(ideas.value()?.items).toEqual([giftIdea()]);
    expect(hidden.value()?.items).toEqual([]);
  });

  it('addWish and addOwnIdea: POST /ideas with the wish, or with title, price in cents and link', () => {
    data.addWish('gs1', 'w1').subscribe();
    let request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ wishId: 'w1' });
    request.flush(giftIdea());

    data.addOwnIdea('gs1', { title: 'Workshop', priceCents: 4500, url: 'https://example.com/' }).subscribe();
    request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas');
    expect(request.request.body).toEqual({ title: 'Workshop', price: { amount: 4500, currency: 'EUR' }, url: 'https://example.com/' });
    request.flush(giftIdea({ kind: 'own' }));

    data.addOwnIdea('gs1', { title: 'Etentje', priceCents: null, url: null }).subscribe();
    request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas');
    expect(request.request.body).toEqual({ title: 'Etentje' });
    request.flush(giftIdea({ kind: 'own' }));
  });

  it('removeIdea, vote and withdrawVote: the idea and its vote', () => {
    data.removeIdea('gs1', 'gi1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1').request.method).toBe('DELETE');

    data.vote('gs1', 'gi1', -1).subscribe();
    const vote = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1/vote');
    expect(vote.request.method).toBe('PUT');
    expect(vote.request.body).toEqual({ value: -1 });
    vote.flush(giftIdea({ downvotes: 1, ownVote: -1 }));

    data.withdrawVote('gs1', 'gi1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1/vote').request.method).toBe('DELETE');
  });

  it('hideWish and unhideWish: PUT and DELETE /hidden-wishes/{wishId}', () => {
    data.hideWish('gs1', 'w1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/hidden-wishes/w1').request.method).toBe('PUT');
    data.unhideWish('gs1', 'w1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/hidden-wishes/w1').request.method).toBe('DELETE');
  });

  it('invite: POST /participants with a person or an address', () => {
    data.invite('gs1', { email: 'tom@example.com' }).subscribe();
    const request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/participants');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: 'tom@example.com' });
    request.flush({ id: 'pa2', person: null, email: 'tom@example.com', status: 'invited', role: 'member', joinedAt: null });
  });

  it('removeParticipant: DELETE /participants/{participantId} (sc-3771)', () => {
    data.removeParticipant('gs1', 'pa2').subscribe();
    const request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/participants/pa2');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('select: PATCH the idea with `selected` (merge-patch)', () => {
    data.select('gs1', 'gi1', true).subscribe();
    const request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.headers.get('Content-Type')).toBe('application/merge-patch+json');
    expect(request.request.body).toEqual({ selected: true });
    request.flush(giftIdea({ selected: true }));
  });

  it('choose and reopenChoice: PUT and DELETE /choice', () => {
    let chosen: unknown;
    data.choose('gs1').subscribe(search => chosen = search);
    const put = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/choice');
    expect(put.request.method).toBe('PUT');
    put.flush(giftSearch({ phase: 'buying' }));
    expect(chosen).toEqual(giftSearch({ phase: 'buying' }));
    data.reopenChoice('gs1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/choice').request.method).toBe('DELETE');
  });

  it('purchase and cancelPurchase: PUT /purchase with `bought`, and DELETE', () => {
    data.purchase('gs1', 'gi1', false).subscribe();
    const put = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1/purchase');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ bought: false });
    put.flush(giftIdea());
    data.cancelPurchase('gs1', 'gi1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/ideas/gi1/purchase').request.method).toBe('DELETE');
  });

  it('update: PATCH /gift-searches/{id} as merge-patch, e.g. the group chat link (sc-3668)', () => {
    let changed: unknown;
    data.update('gs1', { groupChatUrl: 'https://chat.whatsapp.com/Abc' }).subscribe(search => changed = search);
    const request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.headers.get('Content-Type')).toBe('application/merge-patch+json');
    expect(request.request.body).toEqual({ groupChatUrl: 'https://chat.whatsapp.com/Abc' });
    request.flush(giftSearch({ groupChatUrl: 'https://chat.whatsapp.com/Abc' }));
    expect(changed).toEqual(giftSearch({ groupChatUrl: 'https://chat.whatsapp.com/Abc' }));
  });

  it('delete: DELETE /gift-searches/{id} (sc-3731)', () => {
    let done = false;
    data.delete('gs1').subscribe({ complete: () => done = true });
    const request = http.expectOne(environment.apiV2Url + 'gift-searches/gs1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('follow and unfollow: PUT and DELETE /following (sc-3787)', () => {
    data.follow('gs1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/following').request.method).toBe('PUT');
    data.unfollow('gs1').subscribe();
    expect(http.expectOne(environment.apiV2Url + 'gift-searches/gs1/following').request.method).toBe('DELETE');
  });

  it('handOver: PUT /handover', () => {
    data.handOver('gs1').subscribe();
    const put = http.expectOne(environment.apiV2Url + 'gift-searches/gs1/handover');
    expect(put.request.method).toBe('PUT');
    put.flush(giftSearch({ phase: 'handed-over' }));
  });
});
