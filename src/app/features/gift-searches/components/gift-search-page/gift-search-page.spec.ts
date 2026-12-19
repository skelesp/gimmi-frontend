import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap/offcanvas';

import { ApiProblem } from 'src/app/core/api/api-problem';
import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import { GiftSearchSession } from '../../gift-search-session';
import { daysUntilText } from '../../gift-search';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { GroupChatForm } from '../group-chat-form/group-chat-form';
import { InviteForm } from '../invite-form/invite-form';
import { StopGiftSearch } from '../stop-gift-search/stop-gift-search';
import { WishPanel } from '../wish-panel/wish-panel';
import { EditGiftSearch } from '../edit-gift-search/edit-gift-search';
import { ParticipantsDialog } from '../participants-dialog/participants-dialog';
import { GiftSearchPage } from './gift-search-page';

// The page of a gift search (sc-3639, with the shortlist of sc-3644).
describe('GiftSearchPage', () => {
  let fixture: ComponentFixture<GiftSearchPage>;
  let session: ReturnType<typeof fakeSession>;
  let problems: { show: ReturnType<typeof vi.fn> };
  let modals: { open: ReturnType<typeof vi.fn> };
  let offcanvas: { open: ReturnType<typeof vi.fn> };
  let location: { back: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(selector: string): string { return el().querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() ?? ''; }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name || b.getAttribute('aria-label') === name);
  }

  async function show() {
    fixture = TestBed.createComponent(GiftSearchPage);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    session = fakeSession(giftSearch());
    problems = { show: vi.fn().mockName('ProblemNotifier.show') };
    modals = { open: vi.fn().mockName('NgbModal.open') };
    offcanvas = { open: vi.fn().mockName('NgbOffcanvas.open') };
    location = { back: vi.fn().mockName('Location.back') };
    await TestBed.configureTestingModule({
      imports: [GiftSearchPage],
      providers: [
        provideRouter([]),
        { provide: ProblemNotifier, useValue: problems },
        { provide: NgbModal, useValue: modals },
        { provide: NgbOffcanvas, useValue: offcanvas },
        { provide: Location, useValue: location },
        { provide: AuthStore, useValue: fakeAuthStore(testUser({ id: 'sofie', firstName: 'Sofie' })) },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ giftSearchId: 'gs7' })) } }
      ]
    }).overrideComponent(GiftSearchPage, { set: { providers: [{ provide: GiftSearchSession, useValue: session }] } }).compileComponents();
  });

  it('gives the session the search of the route', async () => {
    await show();
    expect(session.id()).toBe('gs7');
  });

  it('while it loads: a spinner', async () => {
    session.searchFake.value.set(undefined);
    session.searchFake.loading.set(true);
    await show();
    expect(el().querySelector('.spinner-border')).toBeTruthy();
  });

  it('shows occasion and recipient, the date with the days left, the budget and who searches along', async () => {
    session.searchFake.value.set(giftSearch({
      participants: [
        ...giftSearch().participants,
        { id: 'pa2', person: null, email: 'tom@example.com', status: 'invited', role: 'member', joinedAt: null }
      ]
    }));
    await show();
    expect(text('h1')).toBe('Verjaardag · Jan Peeters');
    expect(text('.head-text p')).toBe(`Afgeven op 14/2/2027 · ${daysUntilText('2027-02-14')} · budget €200`);
    const avatars = Array.from(el().querySelectorAll('.avatar .visually-hidden')).map(span => span.textContent.replace(/\s+/g, ' ').trim());
    expect(avatars).toEqual(['Sofie Gever (jij)', 'tom@example.com · uitgenodigd']);
    expect(el().querySelector('.avatar.invited')).toBeTruthy();
    expect(text('.participants-row')).toContain('1 mee, 1 uitgenodigd');
    expect(el().querySelector('gimmi-phase-steps')).toBeTruthy();
    expect(TestBed.inject(Title).getTitle()).toContain('Verjaardag · Jan Peeters');
  });

  it('without a budget and alone: no budget, "1 mee"', async () => {
    session.searchFake.value.set(giftSearch({ budget: null }));
    await show();
    expect(text('.head-text p')).not.toContain('budget');
    expect(text('.participants-row')).toContain('1 mee');
    expect(text('.participants-row')).not.toContain('uitgenodigd');
  });

  it('back: to the previous page', async () => {
    await show();
    button('Terug')!.click();
    expect(location.back).toHaveBeenCalled();
  });

  it('"Uitnodigen" opens the window, with the session of the page', async () => {
    await show();
    button('Uitnodigen')!.click();
    expect(modals.open).toHaveBeenCalledWith(InviteForm, expect.objectContaining({ injector: expect.anything() }));
    const injector = modals.open.mock.lastCall![1].injector;
    expect(injector.get(GiftSearchSession)).toBe(session);
  });

  it('"Wijzigen" opens the window with the session of the page; not without the right to change (sc-3771)', async () => {
    await show();
    button('Wijzigen')!.click();
    expect(modals.open).toHaveBeenCalledWith(EditGiftSearch, expect.objectContaining({ injector: expect.anything() }));
    expect(modals.open.mock.lastCall![1].injector.get(GiftSearchSession)).toBe(session);
    const search = giftSearch();
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, update: false } } });
    await fixture.whenStable();
    expect(button('Wijzigen')).toBeUndefined();
  });

  it('"Deelnemers" only with others in the search, and opens the list (sc-3771)', async () => {
    await show();
    expect(button('Deelnemers')).toBeUndefined();
    const search = giftSearch();
    session.searchFake.value.set({
      ...search,
      participants: [...search.participants, { id: 'pa2', person: { id: 'tom', firstName: 'Tom', lastName: 'Mee' }, status: 'joined', role: 'member', joinedAt: '2026-12-08T11:00:00Z' }]
    });
    await fixture.whenStable();
    button('Deelnemers')!.click();
    expect(modals.open).toHaveBeenCalledWith(ParticipantsDialog, expect.objectContaining({ injector: expect.anything() }));
  });

  it('no group chat yet: "Groep koppelen" opens the window with the session of the page, no link (sc-3668)', async () => {
    await show();
    expect(el().querySelector('a.group-chat')).toBeNull();
    button('Groep koppelen')!.click();
    expect(modals.open).toHaveBeenCalledWith(GroupChatForm, expect.objectContaining({ injector: expect.anything() }));
    expect(modals.open.mock.lastCall![1].injector.get(GiftSearchSession)).toBe(session);
  });

  it('a linked group chat: a button to it in a new tab, and a pencil to change it (sc-3668)', async () => {
    session.searchFake.value.set({ ...giftSearch(), groupChatUrl: 'https://chat.whatsapp.com/Abc' });
    await show();
    const link = el().querySelector<HTMLAnchorElement>('a.group-chat')!;
    expect(link.textContent).toContain('Groepsgesprek');
    expect(link.href).toBe('https://chat.whatsapp.com/Abc');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(button('Groep koppelen')).toBeUndefined();
    button('Link naar het groepsgesprek wijzigen')!.click();
    expect(modals.open).toHaveBeenCalledWith(GroupChatForm, expect.anything());
  });

  it('without the right to change the search: the link to the group, but nothing to change it (sc-3668)', async () => {
    const search = giftSearch();
    session.searchFake.value.set({ ...search, groupChatUrl: 'https://m.me/j/x', viewer: { ...search.viewer, can: { ...search.viewer.can, update: false } } });
    await show();
    expect(el().querySelector('a.group-chat')).toBeTruthy();
    expect(button('Link naar het groepsgesprek wijzigen')).toBeUndefined();
    expect(button('Groep koppelen')).toBeUndefined();
  });

  it('without the right to invite or add: no "Uitnodigen" and no wish list next to the shortlist', async () => {
    const search = giftSearch();
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, invite: false, addIdea: false } } });
    await show();
    expect(button('Uitnodigen')).toBeUndefined();
    expect(el().querySelector('gimmi-wish-list')).toBeNull();
    expect(el().querySelector('gimmi-shortlist')).toBeTruthy();
  });

  it('following: "Niet meer volgen"; not following: "Volgen"; no question (sc-3787)', async () => {
    await show();
    expect(el().querySelector('.follow-question')).toBeNull();
    button('Niet meer volgen')!.click();
    expect(session.setFollowing).toHaveBeenCalledWith(false);

    session.searchFake.value.set(giftSearch({ viewer: { ...giftSearch().viewer, following: false } }));
    await fixture.whenStable();
    expect(button('Niet meer volgen')).toBeUndefined();
    button('Volgen')!.click();
    expect(session.setFollowing).toHaveBeenCalledWith(true);
  });

  it('not chosen yet: the question, with "Volgen" and "Nee, bedankt", and no button in the row (sc-3787)', async () => {
    session.searchFake.value.set(giftSearch({ viewer: { ...giftSearch().viewer, role: 'member', following: null } }));
    await show();
    expect(text('.follow-question')).toContain('Wil je deze zoektocht volgen? Dan krijg je vijf dagen voor de afgifte een herinnering.');
    const row = Array.from(el().querySelectorAll('.participant-actions button')).map(b => b.textContent.trim());
    expect(row.filter(label => /volgen/i.test(label))).toEqual([]);
    el().querySelector<HTMLButtonElement>('.follow-question .btn-primary')!.click();
    expect(session.setFollowing).toHaveBeenCalledWith(true);
    button('Nee, bedankt')!.click();
    expect(session.setFollowing).toHaveBeenCalledWith(false);
  });

  it('"Zoektocht stopzetten" opens the window with the session of the page; only for the owner (sc-3731)', async () => {
    await show();
    button('Zoektocht stopzetten')!.click();
    expect(modals.open).toHaveBeenCalledWith(StopGiftSearch, expect.objectContaining({ injector: expect.anything() }));
    expect(modals.open.mock.lastCall![1].injector.get(GiftSearchSession)).toBe(session);
    const search = giftSearch();
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, delete: false } } });
    await fixture.whenStable();
    expect(button('Zoektocht stopzetten')).toBeUndefined();
  });

  it('"Uit de wenslijst" opens the wish list from below', async () => {
    await show();
    expect(el().querySelector('gimmi-wish-list')).toBeTruthy();
    button('Uit de wenslijst')!.click();
    expect(offcanvas.open).toHaveBeenCalledWith(WishPanel, expect.objectContaining({ position: 'bottom', panelClass: 'wish-panel' }));
  });

  it('404 (no participant, or the recipient): "niet gevonden" without a toast', async () => {
    session.searchFake.value.set(undefined);
    session.searchFake.error.set(new Error('failed', { cause: new ApiProblem({ status: 404, code: 'not-found' }) }));
    await show();
    expect(el().querySelector('ngb-alert').textContent).toContain('We vonden deze zoektocht niet.');
    expect(problems.show).not.toHaveBeenCalled();
  });

  it('another error: a toast', async () => {
    const problem = new ApiProblem({ status: 503, code: 'unavailable' });
    session.searchFake.value.set(undefined);
    session.searchFake.error.set(problem);
    await show();
    expect(problems.show).toHaveBeenCalledWith(problem);
  });

  it('an error without a problem goes to the console', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    session.searchFake.value.set(undefined);
    session.searchFake.error.set(new Error('offline'));
    await show();
    expect(consoleError).toHaveBeenCalled();
    expect(problems.show).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('from buying on: the gift and who buys what instead of the shortlist (sc-3652)', async () => {
    await show();
    expect(el().querySelector('gimmi-shortlist')).toBeTruthy();
    expect(el().querySelector('gimmi-gift-purchases')).toBeNull();
    session.searchFake.value.set(giftSearch({ phase: 'buying' }));
    await fixture.whenStable();
    expect(el().querySelector('gimmi-shortlist')).toBeNull();
    expect(el().querySelector('gimmi-gift-purchases')).toBeTruthy();
  });
});
