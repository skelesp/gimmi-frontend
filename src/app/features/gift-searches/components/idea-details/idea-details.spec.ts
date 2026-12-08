import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftIdea, giftSearch } from '../../gift-search.testing';
import { IdeaDetails } from './idea-details';

const me = { id: 'sofie', firstName: 'Sofie', lastName: 'Gever' };
const els = { id: 'els', firstName: 'Els', lastName: 'Maes' };
const tom = { id: 'tom', firstName: 'Tom', lastName: 'Claes' };

// "Idee bekijken" (sc-3644).
describe('IdeaDetails', () => {
  let fixture: ComponentFixture<IdeaDetails>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function body(): string { return el().querySelector('.modal-body').textContent.replace(/\s+/g, ' '); }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  async function show(id = 'gi1') {
    fixture = TestBed.createComponent(IdeaDetails);
    fixture.componentInstance.ideaId.set(id);
    await fixture.whenStable();
  }

  function withVoting() {
    const search = giftSearch();
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, vote: true } } });
  }

  beforeEach(async () => {
    session = fakeSession();
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    await TestBed.configureTestingModule({
      imports: [IdeaDetails],
      providers: [
        provideRouter([]),
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: AuthStore, useValue: fakeAuthStore(testUser({ id: 'sofie', firstName: 'Sofie' })) }
      ]
    }).compileComponents();
  });

  it('a wish: price, from the list of the recipient, who put it there, a link to the wish', async () => {
    session.ideas.set([giftIdea({ addedBy: me })]);
    await show();
    expect(el().querySelector('.modal-title').textContent).toBe('Wandelschoenen');
    expect(body()).toContain('€89.00');
    expect(body()).toContain('Van de wenslijst van Jan');
    expect(body()).toContain('Op de shortlist gezet door jou op 8/12');
    expect(el().querySelector('a').getAttribute('href')).toBe('/wishes/w1');
  });

  it('an own idea of someone else: the badge, the name and its link', async () => {
    session.ideas.set([giftIdea({ kind: 'own', wishId: null, url: 'https://example.com/workshop', addedBy: els })]);
    await show();
    expect(body()).toContain('Eigen idee');
    expect(body()).toContain('Op de shortlist gezet door Els');
    const link = el().querySelector('a');
    expect(link.getAttribute('href')).toBe('https://example.com/workshop');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('a removed wish: no link, "Niet meer beschikbaar"', async () => {
    session.ideas.set([giftIdea({ availability: 'removed' })]);
    await show();
    expect(el().querySelector('a')).toBeNull();
    expect(body()).toContain('Niet meer beschikbaar');
  });

  it('votes per thumb, the viewer first as "Jij"', async () => {
    withVoting();
    session.ideas.set([giftIdea({
      upvotes: 2, downvotes: 0,
      votes: [{ person: els, value: 1 }, { person: me, value: 1 }]
    })]);
    await show();
    const votes = Array.from(el().querySelectorAll('.votes li')).map(li => li.textContent.replace(/\s+/g, ' ').trim());
    expect(votes).toEqual(['2 · Jij, Els', '0 · Nog niemand']);
  });

  it('a thumb down of someone else', async () => {
    withVoting();
    session.ideas.set([giftIdea({ downvotes: 1, votes: [{ person: tom, value: -1 }] })]);
    await show();
    expect(el().querySelectorAll('.votes li')[1].textContent).toContain('1 · Tom');
  });

  it('alone in the search: voting starts once someone searches along; invited people vote once they join', async () => {
    session.ideas.set([giftIdea()]);
    await show();
    expect(el().querySelector('.votes')).toBeNull();
    expect(body()).toContain('Stemmen kan zodra iemand meezoekt.');
    expect(body()).not.toContain('uitgenodigd');

    session.searchFake.value.set(giftSearch({
      participants: [...giftSearch().participants, { id: 'pa2', person: null, email: 't@example.com', status: 'invited', role: 'member', joinedAt: null }]
    }));
    await fixture.whenStable();
    expect(body()).toContain('Wie uitgenodigd is, stemt mee zodra die meedoet.');
  });

  it('"Van de shortlist" removes the idea and closes', async () => {
    const idea = giftIdea();
    session.ideas.set([idea]);
    await show();
    button('Van de shortlist')!.click();
    await vi.waitFor(() => expect(modal.close).toHaveBeenCalled());
    expect(session.removeIdea).toHaveBeenCalledWith(idea);
  });

  it('removing fails: the window stays', async () => {
    session.removeIdea.mockResolvedValue(false);
    session.ideas.set([giftIdea()]);
    await show();
    button('Van de shortlist')!.click();
    await fixture.whenStable();
    expect(session.removeIdea).toHaveBeenCalled();
    expect(modal.close).not.toHaveBeenCalled();
  });

  it('without `can.addIdea`: no "Van de shortlist"', async () => {
    const search = giftSearch();
    session.searchFake.value.set({ ...search, viewer: { ...search.viewer, can: { ...search.viewer.can, addIdea: false } } });
    session.ideas.set([giftIdea()]);
    await show();
    expect(button('Van de shortlist')).toBeUndefined();
  });

  it('the idea is gone (someone else removed it): says so', async () => {
    await show('gi9');
    expect(el().querySelector('.modal-title').textContent).toBe('Idee');
    expect(body()).toContain('Dit idee staat niet meer op de shortlist.');
    button('Sluiten')!.click();
    expect(modal.close).toHaveBeenCalled();
  });
});
