import { resource as angularResource } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EMPTY, of, throwError } from 'rxjs';

import { ApiProblem } from 'src/app/core/api/api-problem';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import { fakeResource } from 'src/app/core/api/resource.testing';
import { Notifications } from 'src/app/core/notifications';
import { apiWish } from '../wishes/wish.testing';
import { Wish } from '../wishes/wish';
import { GiftIdea, GiftSearch } from './gift-search';
import { GiftSearchSession, sortIdeas } from './gift-search-session';
import { GiftSearchesData } from './gift-searches-data';
import { giftIdea, giftSearch } from './gift-search.testing';

interface Page<T> { items: T[]; nextCursor: string | null }

function resource<T>(initial?: T) {
  const fake = fakeResource<T>(initial);
  const reload = vi.fn().mockName('reload');
  return { ...fake, reload, ref: { ...fake.ref, reload } };
}

function problem(code: string, status: number) {
  return new ApiProblem({ code: code as ApiProblem['code'], status, title: code });
}

// The state of one gift search on its page (sc-3644).
describe('GiftSearchSession', () => {
  let session: GiftSearchSession;
  let data: Record<string, ReturnType<typeof vi.fn>>;
  let notifications: { showNotification: ReturnType<typeof vi.fn> };
  let problems: { show: ReturnType<typeof vi.fn> };
  let search: ReturnType<typeof resource<GiftSearch>>;
  let ideas: ReturnType<typeof resource<Page<GiftIdea>>>;
  let wishes: Record<'to-review' | 'hidden' | 'reserved', ReturnType<typeof resource<Page<Wish>>>>;

  const shoes = apiWish({ id: 'w1', title: 'Wandelschoenen' });
  const coat = apiWish({ id: 'w2', title: 'Regenjas' });

  beforeEach(() => {
    search = resource(giftSearch());
    ideas = resource<Page<GiftIdea>>({ items: [], nextCursor: null });
    wishes = {
      'to-review': resource<Page<Wish>>({ items: [shoes, coat], nextCursor: null }),
      hidden: resource<Page<Wish>>({ items: [], nextCursor: null }),
      reserved: resource<Page<Wish>>({ items: [], nextCursor: null })
    };
    data = {
      search: vi.fn().mockReturnValue(search.ref),
      ideas: vi.fn().mockReturnValue(ideas.ref),
      wishes: vi.fn().mockImplementation((_id, filter: keyof typeof wishes) => wishes[filter].ref),
      addWish: vi.fn().mockName('addWish'),
      addOwnIdea: vi.fn().mockName('addOwnIdea'),
      removeIdea: vi.fn().mockName('removeIdea').mockReturnValue(of(undefined)),
      vote: vi.fn().mockName('vote'),
      withdrawVote: vi.fn().mockName('withdrawVote').mockReturnValue(EMPTY),
      hideWish: vi.fn().mockName('hideWish').mockReturnValue(of(undefined)),
      unhideWish: vi.fn().mockName('unhideWish').mockReturnValue(of(undefined)),
      invite: vi.fn().mockName('invite'),
      select: vi.fn().mockName('select'),
      choose: vi.fn().mockName('choose'),
      reopenChoice: vi.fn().mockName('reopenChoice').mockReturnValue(of(undefined)),
      purchase: vi.fn().mockName('purchase'),
      cancelPurchase: vi.fn().mockName('cancelPurchase').mockReturnValue(of(undefined)),
      handOver: vi.fn().mockName('handOver'),
      delete: vi.fn().mockName('delete').mockReturnValue(of(undefined)),
      update: vi.fn().mockName('update'),
      removeParticipant: vi.fn().mockName('removeParticipant').mockReturnValue(of(undefined)),
      follow: vi.fn().mockName('follow'),
      unfollow: vi.fn().mockName('unfollow')
    };
    notifications = { showNotification: vi.fn().mockName('Notifications.showNotification') };
    problems = { show: vi.fn().mockName('ProblemNotifier.show') };
    TestBed.configureTestingModule({
      providers: [
        GiftSearchSession,
        { provide: GiftSearchesData, useValue: data },
        { provide: Notifications, useValue: notifications },
        { provide: ProblemNotifier, useValue: problems }
      ]
    });
    session = TestBed.inject(GiftSearchSession);
    session.id.set('gs1');
  });

  it('reads the search, the shortlist and the three wish lists for its id', () => {
    expect((data.search.mock.calls[0][0] as () => string)()).toBe('gs1');
    expect(data.wishes.mock.calls.map(call => call[1])).toEqual(['to-review', 'hidden', 'reserved']);
    expect(session.search()).toEqual(giftSearch());
    expect(session.toReview()).toEqual([shoes, coat]);
    expect(session.can()?.addIdea).toBe(true);
    expect(session.recipientFirstName()).toBe('Jan');
  });

  it('without answers yet: empty lists, no rights, no name', () => {
    search.value.set(undefined);
    ideas.value.set(undefined);
    wishes['to-review'].value.set(undefined);
    expect(session.search()).toBeNull();
    expect(session.ideas()).toEqual([]);
    expect(session.toReview()).toEqual([]);
    expect(session.can()).toBeNull();
    expect(session.recipientFirstName()).toBe('');
  });

  it('shortlistTotal: the sum of the prices, an idea without a price counts as 0', () => {
    ideas.value.set({ items: [giftIdea(), giftIdea({ id: 'gi2', price: null }), giftIdea({ id: 'gi3', price: { amount: 4500, currency: 'EUR' } })], nextCursor: null });
    expect(session.shortlistTotal()).toBe(13400);
  });

  it('addWish: the idea joins the shortlist, the wish leaves the list, and it can be undone', async () => {
    const idea = giftIdea({ wishId: 'w1' });
    data.addWish.mockReturnValue(of(idea));
    expect(await session.addWish(shoes)).toBe(true);
    expect(data.addWish).toHaveBeenCalledWith('gs1', 'w1');
    expect(session.ideas()).toEqual([idea]);
    expect(session.toReview()).toEqual([coat]);
    expect(session.added()).toBe(1);
    expect(session.lastStep()).toEqual({ kind: 'added', idea, wish: shoes });

    await session.undo();
    expect(data.removeIdea).toHaveBeenCalledWith('gs1', 'gi1');
    expect(session.ideas()).toEqual([]);
    expect(wishes['to-review'].reload).toHaveBeenCalled();
    expect(session.lastStep()).toBeNull();
  });

  it('addWishWithUndo: a toast with "Ongedaan maken" that takes this idea off again', async () => {
    const idea = giftIdea({ wishId: 'w1' });
    data.addWish.mockReturnValue(of(idea));
    await session.addWishWithUndo(shoes);
    const [message, type, , action] = notifications.showNotification.mock.lastCall!;
    expect(message).toBe('Wandelschoenen staat op de shortlist.');
    expect(type).toBe('success');
    expect(action.label).toBe('Ongedaan maken');

    action.run();
    await vi.waitFor(() => expect(session.ideas()).toEqual([]));
    expect(data.removeIdea).toHaveBeenCalledWith('gs1', 'gi1');
    expect(session.lastStep()).toBeNull();
  });

  it('addWishWithUndo: no toast when adding fails', async () => {
    data.addWish.mockReturnValue(throwError(() => problem('validation-failed', 422)));
    await session.addWishWithUndo(shoes);
    expect(notifications.showNotification).not.toHaveBeenCalled();
    expect(problems.show).toHaveBeenCalled();
  });

  it('hide: "Niet nu" moves the wish aside; undo puts it back', async () => {
    expect(await session.hide(shoes)).toBe(true);
    expect(data.hideWish).toHaveBeenCalledWith('gs1', 'w1');
    expect(session.toReview()).toEqual([coat]);
    expect(session.hidden()).toEqual([shoes]);

    await session.undo();
    expect(data.unhideWish).toHaveBeenCalledWith('gs1', 'w1');
    expect(session.hidden()).toEqual([]);
    expect(wishes['to-review'].reload).toHaveBeenCalled();
    expect(session.lastStep()).toBeNull();
  });

  it('undo without a last step does nothing', async () => {
    await session.undo();
    expect(data.removeIdea).not.toHaveBeenCalled();
    expect(data.unhideWish).not.toHaveBeenCalled();
  });

  it('removeIdea: an own idea does not reload the wishes', async () => {
    ideas.value.set({ items: [giftIdea({ kind: 'own', wishId: null })], nextCursor: null });
    expect(await session.removeIdea(giftIdea({ kind: 'own', wishId: null }))).toBe(true);
    expect(session.ideas()).toEqual([]);
    expect(wishes['to-review'].reload).not.toHaveBeenCalled();
  });

  it('addOwnIdea: on the shortlist and counted', async () => {
    const own = giftIdea({ id: 'gi2', kind: 'own', wishId: null, title: 'Workshop' });
    data.addOwnIdea.mockReturnValue(of(own));
    const draft = { title: 'Workshop', priceCents: 4500, url: null as string | null };
    expect(await session.addOwnIdea(draft)).toBe(true);
    expect(data.addOwnIdea).toHaveBeenCalledWith('gs1', draft);
    expect(session.ideas()).toEqual([own]);
    expect(session.added()).toBe(1);
  });

  it('addOwnIdea: false when it fails', async () => {
    data.addOwnIdea.mockReturnValue(throwError(() => problem('validation-failed', 422)));
    expect(await session.addOwnIdea({ title: 'x', priceCents: null, url: null })).toBe(false);
    expect(session.ideas()).toEqual([]);
  });

  it('vote: the answer replaces the idea and the order follows the thumbs', async () => {
    const first = giftIdea({ id: 'gi1', addedAt: '2026-12-08T10:00:00Z' });
    const second = giftIdea({ id: 'gi2', addedAt: '2026-12-08T11:00:00Z' });
    ideas.value.set({ items: [first, second], nextCursor: null });
    const voted = { ...second, upvotes: 1, ownVote: 1 as const };
    data.vote.mockReturnValue(of(voted));
    await session.vote(second, 1);
    expect(data.vote).toHaveBeenCalledWith('gs1', 'gi2', 1);
    expect(session.ideas()).toEqual([voted, first]);
  });

  it('vote: the same thumb again withdraws the vote and reads the shortlist again', async () => {
    await session.vote(giftIdea({ ownVote: -1 }), -1);
    expect(data.withdrawVote).toHaveBeenCalledWith('gs1', 'gi1');
    expect(data.vote).not.toHaveBeenCalled();
    expect(ideas.reload).toHaveBeenCalled();
  });

  it('invite: reads the search again for the new participant', async () => {
    data.invite.mockReturnValue(of({ id: 'pa2' }));
    expect(await session.invite({ personId: 'els' })).toBe(true);
    expect(data.invite).toHaveBeenCalledWith('gs1', { personId: 'els' });
    expect(search.reload).toHaveBeenCalled();
  });

  it('setGroupChat: shows the answer at once, without reading again (sc-3668)', async () => {
    const linked = giftSearch({ groupChatUrl: 'https://m.me/j/x' });
    data.update.mockReturnValue(of(linked));
    expect(await session.setGroupChat('https://m.me/j/x')).toBe(true);
    expect(data.update).toHaveBeenCalledWith('gs1', { groupChatUrl: 'https://m.me/j/x' });
    expect(session.search()).toEqual(linked);
    expect(search.reload).not.toHaveBeenCalled();
  });

  it('setGroupChat that fails: false, the search stays as it was', async () => {
    data.update.mockReturnValue(throwError(() => problem('validation', 400)));
    expect(await session.setGroupChat(null)).toBe(false);
    expect(session.search()).toEqual(giftSearch());
  });

  it('setFollowing: shows the choice at once; following says what it brings (sc-3787)', async () => {
    data.follow.mockReturnValue(of(undefined));
    data.unfollow.mockReturnValue(of(undefined));
    expect(await session.setFollowing(false)).toBe(true);
    expect(data.unfollow).toHaveBeenCalledWith('gs1');
    expect(session.search()!.viewer.following).toBe(false);
    expect(notifications.showNotification).not.toHaveBeenCalled();

    expect(await session.setFollowing(true)).toBe(true);
    expect(data.follow).toHaveBeenCalledWith('gs1');
    expect(session.search()!.viewer.following).toBe(true);
    expect(notifications.showNotification).toHaveBeenCalledWith('Je volgt deze zoektocht: vijf dagen voor de afgifte krijg je een herinnering.', 'success');
    expect(search.reload).not.toHaveBeenCalled();
  });

  it('setFollowing that fails: false, the search stays as it was', async () => {
    data.follow.mockReturnValue(throwError(() => problem('not-found', 404)));
    expect(await session.setFollowing(true)).toBe(false);
    expect(session.search()!.viewer.following).toBe(true);
  });

  it('a conflict: everything is read again, with a warning that someone else changed the search', async () => {
    data.addWish.mockReturnValue(throwError(() => problem('conflict', 409)));
    expect(await session.addWish(shoes)).toBe(false);
    for (const fake of [search, ideas, wishes['to-review'], wishes.hidden, wishes.reserved]) expect(fake.reload).toHaveBeenCalled();
    expect(notifications.showNotification).toHaveBeenCalledWith('Iemand anders paste de zoektocht net aan. We laadden ze opnieuw.', 'warning');
    expect(problems.show).not.toHaveBeenCalled();
    expect(session.busy()).toBe(false);
  });

  it('an out-of-date screen (the wish is gone): read again and say why', async () => {
    data.addWish.mockReturnValue(throwError(() => problem('wish-not-available', 409)));
    await session.addWish(shoes);
    expect(ideas.reload).toHaveBeenCalled();
    expect(problems.show).toHaveBeenCalledWith(expect.objectContaining({ code: 'wish-not-available' }));
  });

  it('another problem is only shown', async () => {
    data.invite.mockReturnValue(throwError(() => problem('already-participant', 409)));
    expect(await session.invite({ email: 'tom@example.com' })).toBe(false);
    expect(problems.show).toHaveBeenCalledWith(expect.objectContaining({ code: 'already-participant' }));
    expect(search.reload).not.toHaveBeenCalled();
  });

  it('an error without a problem: a general message', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    data.hideWish.mockReturnValue(throwError(() => new Error('offline')));
    expect(await session.hide(shoes)).toBe(false);
    expect(notifications.showNotification).toHaveBeenCalledWith('Dit lukt nu niet. Probeer het straks opnieuw.', 'error');
    consoleError.mockRestore();
  });

  it('the undo of the toast fails: the last step stays', async () => {
    data.addWish.mockReturnValue(of(giftIdea({ wishId: 'w1' })));
    await session.addWishWithUndo(shoes);
    data.removeIdea.mockReturnValue(throwError(() => problem('validation-failed', 422)));
    notifications.showNotification.mock.lastCall![3].run();
    await vi.waitFor(() => expect(problems.show).toHaveBeenCalled());
    expect(session.ideas()).toHaveLength(1);
    expect(session.lastStep()?.kind).toBe('added');
  });

  it('undo fails: the last step stays, so it can be tried again', async () => {
    await session.hide(shoes);
    data.unhideWish.mockReturnValue(throwError(() => problem('validation-failed', 422)));
    await session.undo();
    expect(session.hidden()).toEqual([shoes]);
    expect(session.lastStep()?.kind).toBe('hidden');
  });

  it('removing an idea fails: it stays on the shortlist', async () => {
    ideas.value.set({ items: [giftIdea()], nextCursor: null });
    data.removeIdea.mockReturnValue(throwError(() => problem('gift-idea-locked', 409)));
    expect(await session.removeIdea(giftIdea())).toBe(false);
    expect(session.ideas()).toHaveLength(1);
  });

  it('a vote that fails changes nothing', async () => {
    ideas.value.set({ items: [giftIdea()], nextCursor: null });
    data.vote.mockReturnValue(throwError(() => problem('voting-not-open', 409)));
    await session.vote(giftIdea(), 1);
    data.withdrawVote.mockReturnValue(throwError(() => problem('voting-not-open', 409)));
    await session.vote(giftIdea({ ownVote: 1 }), 1);
    expect(session.ideas()).toEqual([giftIdea()]);
    expect(ideas.reload).not.toHaveBeenCalled();
    expect(problems.show).toHaveBeenCalledTimes(2);
  });

  describe('the gift (sc-3652)', () => {
    const shoes = giftIdea({ id: 'gi1', price: { amount: 14000, currency: 'EUR' } });
    const book = giftIdea({ id: 'gi2', title: 'Kookboek', price: { amount: 3500, currency: 'EUR' }, selected: true });
    const bought = { buyer: shoes.addedBy, bought: true, boughtAt: '2026-12-09T10:00:00Z' };

    beforeEach(() => ideas.value.set({ items: [shoes, book], nextCursor: null }));

    it('gift and giftTotal: the ticked ideas and their sum; without a price 0', () => {
      expect(session.gift().map(idea => idea.id)).toEqual(['gi2']);
      expect(session.giftTotal()).toBe(3500);
      ideas.value.set({ items: [book, giftIdea({ id: 'gi4', price: null, selected: true })], nextCursor: null });
      expect(session.giftTotal()).toBe(3500);
    });

    it('select: ticks the idea with the answer and reads the search again', async () => {
      data.select.mockReturnValue(of({ ...shoes, selected: true }));
      expect(await session.select(shoes, true)).toBe(true);
      expect(data.select).toHaveBeenCalledWith('gs1', 'gi1', true);
      expect(session.giftTotal()).toBe(17500);
      expect(search.reload).toHaveBeenCalled();
    });

    it('select fails: nothing changes', async () => {
      data.select.mockReturnValue(throwError(() => problem('wish-not-available', 409)));
      expect(await session.select(shoes, true)).toBe(false);
      expect(session.gift().map(idea => idea.id)).toEqual(['gi2']);
    });

    it('selectOnly: ticks and unticks to match, leaves a bought part ticked', async () => {
      const locked = giftIdea({ id: 'gi3', selected: true, purchase: bought });
      ideas.value.set({ items: [shoes, book, locked], nextCursor: null });
      data.select.mockImplementation((_id: string, ideaId: string, selected: boolean) =>
        of({ ...session.ideas().find(idea => idea.id === ideaId)!, selected }));
      expect(await session.selectOnly(['gi1'])).toBe(true);
      expect(data.select.mock.calls).toEqual([['gs1', 'gi1', true], ['gs1', 'gi2', false]]);
      expect(session.gift().map(idea => idea.id).sort()).toEqual(['gi1', 'gi3']);
    });

    it('selectOnly stops at the first failure', async () => {
      data.select.mockReturnValue(throwError(() => problem('validation-failed', 422)));
      expect(await session.selectOnly(['gi1'])).toBe(false);
      expect(data.select).toHaveBeenCalledTimes(1);
    });

    it('choose: the search from the answer, the shortlist read again', async () => {
      data.choose.mockReturnValue(of(giftSearch({ phase: 'buying' })));
      expect(await session.choose()).toBe(true);
      expect(session.search()?.phase).toBe('buying');
      expect(ideas.reload).toHaveBeenCalled();
    });

    it('choose fails with wish-not-available: told, and everything read again', async () => {
      data.choose.mockReturnValue(throwError(() => problem('wish-not-available', 409)));
      expect(await session.choose()).toBe(false);
      expect(problems.show).toHaveBeenCalled();
      expect(search.reload).toHaveBeenCalled();
    });

    it('reopenChoice: everything read again', async () => {
      expect(await session.reopenChoice()).toBe(true);
      expect(data.reopenChoice).toHaveBeenCalledWith('gs1');
      expect(search.reload).toHaveBeenCalled();
      expect(ideas.reload).toHaveBeenCalled();
      data.reopenChoice.mockReturnValue(throwError(() => problem('gift-search-phase', 409)));
      expect(await session.reopenChoice()).toBe(false);
    });

    it('purchase: the idea from the answer, the search read again (the phase may change)', async () => {
      data.purchase.mockReturnValue(of({ ...book, purchase: bought }));
      expect(await session.purchase(book, true)).toBe(true);
      expect(data.purchase).toHaveBeenCalledWith('gs1', 'gi2', true);
      expect(session.gift()[0].purchase).toEqual(bought);
      expect(search.reload).toHaveBeenCalled();
      data.purchase.mockReturnValue(throwError(() => problem('conflict', 409)));
      expect(await session.purchase(book, false)).toBe(false);
    });

    it('cancelPurchase: the part has no purchase any more', async () => {
      ideas.value.set({ items: [{ ...book, purchase: bought }, { ...shoes, selected: true, purchase: bought }], nextCursor: null });
      expect(await session.cancelPurchase(book)).toBe(true);
      expect(session.gift().map(idea => idea.purchase)).toEqual([null, bought]);
      expect(search.reload).toHaveBeenCalled();
      data.cancelPurchase.mockReturnValue(throwError(() => problem('gift-search-phase', 409)));
      expect(await session.cancelPurchase(book)).toBe(false);
    });

    it('handOver: the search from the answer', async () => {
      data.handOver.mockReturnValue(of(giftSearch({ phase: 'handed-over' })));
      expect(await session.handOver()).toBe(true);
      expect(session.search()?.phase).toBe('handed-over');
      data.handOver.mockReturnValue(throwError(() => problem('gift-search-phase', 409)));
      expect(await session.handOver()).toBe(false);
    });
  });

  describe('updateDetails and removeParticipant (sc-3771)', () => {
    it('updateDetails: sends the change and shows the answer at once', async () => {
      const changed = giftSearch({ occasion: 'christmas', budget: null });
      data.update.mockReturnValue(of(changed));
      expect(await session.updateDetails({ occasion: 'christmas', budget: null })).toBe(true);
      expect(data.update).toHaveBeenCalledWith('gs1', { occasion: 'christmas', budget: null });
      expect(session.search()).toEqual(changed);
    });

    it('updateDetails that fails: false, the search stays as it was', async () => {
      data.update.mockReturnValue(throwError(() => problem('gift-search-phase', 409)));
      expect(await session.updateDetails({ budget: null })).toBe(false);
      expect(session.search()).toEqual(giftSearch());
      expect(problems.show).toHaveBeenCalled();
    });

    it('removeParticipant: deletes and reads the search again', async () => {
      expect(await session.removeParticipant('pa2')).toBe(true);
      expect(data.removeParticipant).toHaveBeenCalledWith('gs1', 'pa2');
      expect(search.reload).toHaveBeenCalled();
    });

    it('removeParticipant of the owner (403): only told', async () => {
      data.removeParticipant.mockReturnValue(throwError(() => problem('owner-not-removable', 403)));
      expect(await session.removeParticipant('pa1')).toBe(false);
      expect(problems.show).toHaveBeenCalledWith(expect.objectContaining({ code: 'owner-not-removable' }));
      expect(search.reload).not.toHaveBeenCalled();
    });
  });

  describe('stop (sc-3731)', () => {
    it('deletes the search and says so', async () => {
      expect(await session.stop()).toBe(true);
      expect(data.delete).toHaveBeenCalledWith('gs1');
      expect(notifications.showNotification).toHaveBeenCalledWith('De zoektocht voor Jan is stopgezet.', 'success');
    });

    it('handed over meanwhile: told, read again, no success message', async () => {
      data.delete.mockReturnValue(throwError(() => problem('gift-search-phase', 409)));
      expect(await session.stop()).toBe(false);
      expect(problems.show).toHaveBeenCalled();
      expect(search.reload).toHaveBeenCalled();
      expect(notifications.showNotification).not.toHaveBeenCalled();
    });

    it('not the owner (403): only told', async () => {
      data.delete.mockReturnValue(throwError(() => problem('forbidden', 403)));
      expect(await session.stop()).toBe(false);
      expect(problems.show).toHaveBeenCalled();
      expect(search.reload).not.toHaveBeenCalled();
    });
  });

  describe('a write while a list loads (sc-3728)', () => {
    it('the first load of "Niet nu" still runs: adding to the shortlist leaves it alone, it is read again when done', async () => {
      wishes.hidden.value.set(undefined);
      wishes.hidden.loading.set(true);
      data.addWish.mockReturnValue(of(giftIdea({ wishId: 'w1' })));
      expect(await session.addWish(shoes)).toBe(true);
      expect(session.toReview()).toEqual([coat]);
      TestBed.tick();
      expect(wishes.hidden.reload).not.toHaveBeenCalled();

      wishes.hidden.value.set({ items: [], nextCursor: null });
      wishes.hidden.loading.set(false);
      TestBed.tick();
      expect(wishes.hidden.reload).toHaveBeenCalledTimes(1);
      TestBed.tick();
      expect(wishes.hidden.reload).toHaveBeenCalledTimes(1);
    });

    it('hide while "Niet nu" reloads: the answer of that load is not thrown away, and it is read again after it', async () => {
      wishes.hidden.loading.set(true);
      expect(await session.hide(shoes)).toBe(true);
      expect(session.toReview()).toEqual([coat]);
      expect(session.hidden()).toEqual([]);

      wishes.hidden.loading.set(false);
      TestBed.tick();
      expect(wishes.hidden.reload).toHaveBeenCalledTimes(1);
    });

    it('hide while "Niet nu" failed to load: read again at once, no error', async () => {
      wishes.hidden.value.set(undefined);
      expect(await session.hide(shoes)).toBe(true);
      expect(wishes.hidden.reload).toHaveBeenCalledTimes(1);
      expect(session.lastStep()).toEqual({ kind: 'hidden', wish: shoes });
    });

    it('a reload asked for during a load waits for it, instead of being dropped', async () => {
      wishes['to-review'].loading.set(true);
      expect(await session.removeIdea(giftIdea({ wishId: 'w1' }))).toBe(true);
      TestBed.tick();
      expect(wishes['to-review'].reload).not.toHaveBeenCalled();

      wishes['to-review'].loading.set(false);
      TestBed.tick();
      expect(wishes['to-review'].reload).toHaveBeenCalledTimes(1);
    });

    it('several lists: each is read again when its own load is done', async () => {
      ideas.loading.set(true);
      search.loading.set(true);
      data.select.mockReturnValue(of(giftIdea({ selected: true })));
      expect(await session.select(giftIdea(), true)).toBe(true);

      search.loading.set(false);
      TestBed.tick();
      expect(search.reload).toHaveBeenCalledTimes(1);
      expect(ideas.reload).not.toHaveBeenCalled();

      ideas.loading.set(false);
      TestBed.tick();
      expect(ideas.reload).toHaveBeenCalledTimes(1);
      expect(search.reload).toHaveBeenCalledTimes(1);
    });
  });

  it('a write without an id is a programming error', async () => {
    session.id.set(null);
    await expect(session.addWish(shoes)).rejects.toThrow('No gift search');
  });
});

// With a real Angular resource (sc-3728): a value set while it loads aborts that load and leaves the list empty.
describe('GiftSearchSession with a real resource', () => {
  it('adding to the shortlist while "Niet nu" loads does not abort that load; hiding afterwards counts', async () => {
    const shoes = apiWish({ id: 'w1', title: 'Wandelschoenen' });
    const coat = apiWish({ id: 'w2', title: 'Regenjas' });
    const page = <T>(items: T[]): Page<T> => ({ items, nextCursor: null });
    // Every load of "Niet nu" waits until the test answers it.
    const hiddenLoads: { answer: (page: Page<Wish>) => void; answered: boolean; aborted: boolean }[] = [];
    const hidden = (abortSignal: AbortSignal) => new Promise<Page<Wish>>(resolve => {
      // Only an abort before the answer counts: Angular also aborts a finished load when it starts the next one.
      const load = { answer: (page: Page<Wish>) => { load.answered = true; resolve(page); }, answered: false, aborted: false };
      abortSignal.addEventListener('abort', () => load.aborted = !load.answered);
      hiddenLoads.push(load);
    });
    const real = <T>(loader: (abortSignal: AbortSignal) => Promise<T>) =>
      angularResource({ params: () => 'gs1', loader: ({ abortSignal }) => loader(abortSignal) });
    const loaded = <T>(value: T) => real(async () => value);
    const data = {
      search: () => loaded(giftSearch()),
      ideas: () => loaded(page<GiftIdea>([])),
      wishes: (_id: unknown, filter: string) =>
        filter === 'to-review' ? loaded(page([shoes, coat])) : filter === 'hidden' ? real(hidden) : loaded(page<Wish>([])),
      addWish: () => of(giftIdea({ wishId: 'w1' })),
      hideWish: () => of(undefined)
    };
    TestBed.configureTestingModule({
      providers: [
        GiftSearchSession,
        { provide: GiftSearchesData, useValue: data },
        { provide: Notifications, useValue: { showNotification: vi.fn() } },
        { provide: ProblemNotifier, useValue: { show: vi.fn() } }
      ]
    });
    const session = TestBed.inject(GiftSearchSession);
    session.id.set('gs1');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(session.toReview()).toEqual([shoes, coat]);
      expect(hiddenLoads).toHaveLength(1);
    });

    // As in smoke run 48428930092: the shortlist answers before "Niet nu" is loaded.
    expect(await session.addWish(shoes)).toBe(true);
    expect(session.toReview()).toEqual([coat]);
    hiddenLoads[0].answer(page([]));
    // That load was not aborted; it is read once more, as it may have been answered before the write.
    await vi.waitFor(() => {
      TestBed.tick();
      expect(hiddenLoads).toHaveLength(2);
    });
    expect(hiddenLoads[0].aborted).toBe(false);
    hiddenLoads[1].answer(page([]));
    await vi.waitFor(() => {
      TestBed.tick();
      expect(session.wishesLoading()).toBe(false);
    });

    expect(await session.hide(coat)).toBe(true);
    expect(session.hidden()).toEqual([coat]);
  });
});

describe('sortIdeas', () => {
  it('most thumbs up minus down first, then in the order of adding', () => {
    const a = giftIdea({ id: 'a', upvotes: 1, downvotes: 1, addedAt: '2026-12-08T10:00:00Z' });
    const b = giftIdea({ id: 'b', upvotes: 2, downvotes: 0, addedAt: '2026-12-08T12:00:00Z' });
    const c = giftIdea({ id: 'c', upvotes: 0, downvotes: 0, addedAt: '2026-12-08T09:00:00Z' });
    expect(sortIdeas([a, b, c]).map(idea => idea.id)).toEqual(['b', 'c', 'a']);
  });
});
