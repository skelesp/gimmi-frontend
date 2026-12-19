import { Service, WritableSignal, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { defaultIfEmpty, map } from 'rxjs/operators';
import { ApiProblem } from '../../core/api/api-problem';
import type { Schema } from '../../core/api/api-types';
import { ProblemNotifier } from '../../core/api/problem-notifier';
import { Notifications } from '../../core/notifications';
import { Wish } from '../wishes/wish';
import { GiftIdea, OwnIdeaDraft, isLocked, recipientFirstName } from './gift-search';
import { GiftSearchesData } from './gift-searches-data';

/** The last thing done to the wish list of the search, so it can be undone ("Terug"). */
export type LastStep = { kind: 'added'; idea: GiftIdea; wish: Wish } | { kind: 'hidden'; wish: Wish };

// Codes after which the screen no longer matches the server: read everything again.
const staleCodes = new Set([
  'conflict', 'precondition-failed', 'wish-not-available', 'already-on-shortlist', 'gift-search-phase', 'not-found',
  'nothing-selected', 'gift-idea-locked'
]);

/** What the session needs of a resource to change it locally or read it again. */
interface Readable<T> {
  value: WritableSignal<T | undefined>;
  hasValue(): boolean;
  isLoading(): boolean;
  reload(): boolean;
}

/** The order of the server: most thumbs up minus down first, then in the order of adding. */
export function sortIdeas(ideas: GiftIdea[]): GiftIdea[] {
  return [...ideas].sort((a, b) =>
    (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes) || a.addedAt.localeCompare(b.addedAt));
}

/**
 * One gift search on its page (sc-3644): the search, the shortlist and the recipient's wishes, with what a participant
 * does with them. Provided by the page, so the panel, the shortlist and the windows share one state. A write shows the
 * answer at once; after a conflict (someone else changed the search) everything is read again.
 */
@Service({ autoProvided: false })
export class GiftSearchSession {
  private data = inject(GiftSearchesData);
  private problems = inject(ProblemNotifier);
  private notifications = inject(Notifications);

  readonly id = signal<string | null>(null);

  readonly searchResource = this.data.search(this.id);
  private readonly ideasResource = this.data.ideas(this.id);
  private readonly toReviewResource = this.data.wishes(this.id, 'to-review');
  private readonly hiddenResource = this.data.wishes(this.id, 'hidden');
  private readonly reservedResource = this.data.wishes(this.id, 'reserved');

  readonly search = computed(() => this.searchResource.hasValue() ? this.searchResource.value() ?? null : null);
  readonly ideas = computed(() => this.ideasResource.hasValue() ? this.ideasResource.value()?.items ?? [] : []);
  readonly ideasLoading = this.ideasResource.isLoading;
  readonly toReview = computed(() => this.items(this.toReviewResource));
  readonly hidden = computed(() => this.items(this.hiddenResource));
  readonly reserved = computed(() => this.items(this.reservedResource));
  readonly wishesLoading = this.toReviewResource.isLoading;

  readonly can = computed(() => this.search()?.viewer.can ?? null);
  /** The sum of the prices on the shortlist ("samen € 385"); ideas without a price count as 0. */
  readonly shortlistTotal = computed(() => this.ideas().reduce((sum, idea) => sum + (idea.price?.amount ?? 0), 0));
  /** The first name of the recipient, for "Wenslijst van Jan". */
  readonly recipientFirstName = computed(() => {
    const search = this.search();
    return search ? recipientFirstName(search.recipient) : '';
  });

  /** The ticked ideas: what the gift will be (choosing) or is (from buying on). */
  readonly gift = computed(() => this.ideas().filter(idea => idea.selected));
  /** The sum of the gift in cents; ideas without a price count as 0. */
  readonly giftTotal = computed(() => this.gift().reduce((sum, idea) => sum + (idea.price?.amount ?? 0), 0));

  readonly lastStep = signal<LastStep | null>(null);
  /** Counts up on every addition, so the shortlist can show it (a short animation). */
  readonly added = signal(0);
  readonly busy = signal(false);

  /**
   * Resources to read again as soon as their load is done (sc-3728). A load that runs during a write may have been
   * answered before it; and `reload()` does nothing while a resource loads.
   */
  private readonly stale = signal<ReadonlySet<Readable<unknown>>>(new Set());

  constructor() {
    effect(() => {
      const stale = [...this.stale()];
      const settled = stale.filter(resource => !resource.isLoading());
      if (settled.length === 0) return;
      untracked(() => {
        this.stale.set(new Set(stale.filter(resource => !settled.includes(resource))));
        for (const resource of settled) resource.reload();
      });
    });
  }

  private items(resource: { hasValue(): boolean; value(): Schema<'GiftSearchWishPage'> | undefined }): Wish[] {
    return resource.hasValue() ? resource.value()?.items ?? [] : [];
  }

  /** Puts a wish on the shortlist; it leaves the wish list of the search. */
  async addWish(wish: Wish): Promise<boolean> {
    return !!(await this.putOnShortlist(wish));
  }

  /** Puts a wish on the shortlist from the list (not swiping, which has ↺): a toast offers "Ongedaan maken". */
  async addWishWithUndo(wish: Wish): Promise<void> {
    const step = await this.putOnShortlist(wish);
    if (!step) return;
    this.notifications.showNotification(`${wish.title} staat op de shortlist.`, 'success', undefined, {
      label: 'Ongedaan maken',
      run: () => void this.removeIdea(step.idea).then(removed => {
        if (removed && this.lastStep() === step) this.lastStep.set(null);
      })
    });
  }

  private async putOnShortlist(wish: Wish): Promise<LastStep & { kind: 'added' } | null> {
    const idea = await this.run(this.data.addWish(this.requireId(), wish.id));
    if (!idea) return null;
    this.setIdeas(ideas => [...ideas, idea]);
    this.removeWish(this.toReviewResource, wish.id);
    this.removeWish(this.hiddenResource, wish.id);
    const step = { kind: 'added' as const, idea, wish };
    this.lastStep.set(step);
    this.added.update(count => count + 1);
    return step;
  }

  /** "Niet nu": hides the wish for the viewer only. */
  async hide(wish: Wish): Promise<boolean> {
    if (!(await this.done(this.data.hideWish(this.requireId(), wish.id)))) return false;
    this.removeWish(this.toReviewResource, wish.id);
    this.change(this.hiddenResource, page => ({ ...page, items: [...page.items, wish] }));
    this.lastStep.set({ kind: 'hidden', wish });
    return true;
  }

  /** Puts a hidden wish back in the list to review. */
  async unhide(wish: Wish): Promise<boolean> {
    if (!(await this.done(this.data.unhideWish(this.requireId(), wish.id)))) return false;
    this.removeWish(this.hiddenResource, wish.id);
    this.refresh(this.toReviewResource);
    return true;
  }

  /** Undoes the last addition or "Niet nu" (swiping, the list). */
  async undo(): Promise<void> {
    const step = this.lastStep();
    if (!step) return;
    const undone = step.kind === 'added' ? await this.removeIdea(step.idea) : await this.unhide(step.wish);
    if (undone) this.lastStep.set(null);
  }

  /** Takes an idea off the shortlist; a wish is back in the wish list of the search. */
  async removeIdea(idea: GiftIdea): Promise<boolean> {
    if (!(await this.done(this.data.removeIdea(this.requireId(), idea.id)))) return false;
    this.setIdeas(ideas => ideas.filter(other => other.id !== idea.id));
    if (idea.kind === 'wish') this.refresh(this.toReviewResource);
    return true;
  }

  async addOwnIdea(draft: OwnIdeaDraft): Promise<boolean> {
    const idea = await this.run(this.data.addOwnIdea(this.requireId(), draft));
    if (!idea) return false;
    this.setIdeas(ideas => [...ideas, idea]);
    this.added.update(count => count + 1);
    return true;
  }

  /** A thumb: the same thumb again withdraws the vote, the other one changes it. */
  async vote(idea: GiftIdea, value: 1 | -1): Promise<void> {
    if (idea.ownVote === value) {
      if (await this.done(this.data.withdrawVote(this.requireId(), idea.id))) this.refresh(this.ideasResource);
      return;
    }
    const updated = await this.run(this.data.vote(this.requireId(), idea.id, value));
    if (updated) this.setIdeas(ideas => ideas.map(other => other.id === updated.id ? updated : other));
  }

  /** Ticks an idea or unticks it; the search is read again for its total and what may be done now. */
  async select(idea: GiftIdea, selected: boolean): Promise<boolean> {
    const updated = await this.run(this.data.select(this.requireId(), idea.id, selected));
    if (!updated) return false;
    this.setIdeas(ideas => ideas.map(other => other.id === updated.id ? updated : other));
    this.refresh(this.searchResource);
    return true;
  }

  /** Ticks exactly these ideas (a suggestion of the Selectiehulp); a bought part stays ticked. */
  async selectOnly(ideaIds: string[]): Promise<boolean> {
    const wanted = new Set(ideaIds);
    for (const idea of this.ideas()) {
      if (idea.selected === wanted.has(idea.id) || isLocked(idea)) continue;
      if (!(await this.select(idea, wanted.has(idea.id)))) return false;
    }
    return true;
  }

  /** "Kies dit cadeau": the wishes are reserved and the search goes to buying. */
  async choose(): Promise<boolean> {
    const search = await this.run(this.data.choose(this.requireId()));
    if (!search) return false;
    this.searchResource.value.set(search);
    this.refresh(this.ideasResource);
    return true;
  }

  /** "Keuze wijzigen": back to choosing. */
  async reopenChoice(): Promise<boolean> {
    if (!(await this.done(this.data.reopenChoice(this.requireId())))) return false;
    this.reloadAll();
    return true;
  }

  /** "Ik koop het" or bought; when the last part is bought the search goes to handing over by itself. */
  async purchase(idea: GiftIdea, bought: boolean): Promise<boolean> {
    const updated = await this.run(this.data.purchase(this.requireId(), idea.id, bought));
    if (!updated) return false;
    this.setIdeas(ideas => ideas.map(other => other.id === updated.id ? updated : other));
    this.refresh(this.searchResource);
    return true;
  }

  /** The part is no longer taken on or bought; handing over goes back to buying. */
  async cancelPurchase(idea: GiftIdea): Promise<boolean> {
    if (!(await this.done(this.data.cancelPurchase(this.requireId(), idea.id)))) return false;
    this.setIdeas(ideas => ideas.map(other => other.id === idea.id ? { ...other, purchase: null } : other));
    this.refresh(this.searchResource);
    return true;
  }

  /** "Het cadeau is afgegeven". */
  async handOver(): Promise<boolean> {
    const search = await this.run(this.data.handOver(this.requireId()));
    if (!search) return false;
    this.searchResource.value.set(search);
    return true;
  }

  /** Adds someone who searches along; the search is read again for the new participant. */
  async invite(who: { personId: string } | { email: string }): Promise<boolean> {
    if (!(await this.run(this.data.invite(this.requireId(), who)))) return false;
    this.refresh(this.searchResource);
    return true;
  }

  /** Links the group chat of the participants, or removes it with `null` (sc-3668). Shows the answer at once. */
  async setGroupChat(url: string | null): Promise<boolean> {
    const updated = await this.run(this.data.update(this.requireId(), { groupChatUrl: url }));
    if (!updated) return false;
    this.searchResource.value.set(updated);
    return true;
  }

  /** "Zoektocht wijzigen" (sc-3771): the occasion, handover date or budget. Shows the answer at once. */
  async updateDetails(change: Pick<Schema<'GiftSearchUpdate'>, 'occasion' | 'handoverDate' | 'budget'>): Promise<boolean> {
    const updated = await this.run(this.data.update(this.requireId(), change));
    if (!updated) return false;
    this.searchResource.value.set(updated);
    return true;
  }

  /**
   * Follows the search or stops following it (sc-3787); the answer has no body, so the viewer's choice is shown at
   * once. Following says what it brings.
   */
  async setFollowing(following: boolean): Promise<boolean> {
    const id = this.requireId();
    if (!(await this.done(following ? this.data.follow(id) : this.data.unfollow(id)))) return false;
    this.change(this.searchResource, search => (search ? { ...search, viewer: { ...search.viewer, following } } : search));
    if (following) {
      this.notifications.showNotification('Je volgt deze zoektocht: vijf dagen voor de afgifte krijg je een herinnering.', 'success');
    }
    return true;
  }

  /** Removes someone who searches along (sc-3771); the search is read again, with what they may do now. */
  async removeParticipant(participantId: string): Promise<boolean> {
    if (!(await this.done(this.data.removeParticipant(this.requireId(), participantId)))) return false;
    this.refresh(this.searchResource);
    return true;
  }

  /**
   * "Zoektocht stopzetten" (sc-3731): the search is deleted, its reservation lapses. `true` when it went well; the page
   * then leaves, as the search no longer exists.
   */
  async stop(): Promise<boolean> {
    const recipient = this.recipientFirstName();
    if (!(await this.done(this.data.delete(this.requireId())))) return false;
    this.notifications.showNotification(`De zoektocht voor ${recipient} is stopgezet.`, 'success');
    return true;
  }

  /** Reads the search, the shortlist and the wishes again. */
  reloadAll(): void {
    for (const resource of [this.searchResource, this.ideasResource, this.toReviewResource, this.hiddenResource, this.reservedResource]) {
      this.refresh(resource);
    }
  }

  private setIdeas(change: (ideas: GiftIdea[]) => GiftIdea[]): void {
    this.change(this.ideasResource, page => ({ ...page, items: sortIdeas(change(page.items)) }));
  }

  private removeWish(resource: typeof this.toReviewResource, wishId: string): void {
    this.change(resource, page => ({ ...page, items: page.items.filter(wish => wish.id !== wishId) }));
  }

  /**
   * Shows a write at once, but only on a resource that is done loading and has a value (sc-3728): a value set during a
   * load aborts that load, and a resource in error has no value to change. Otherwise the resource is read again.
   */
  private change<T>(resource: Readable<T>, change: (value: T) => T): void {
    if (resource.isLoading() || !resource.hasValue()) {
      this.refresh(resource);
      return;
    }
    resource.value.set(change(resource.value()!));
  }

  /** Reads a resource again; one that is loading is read again once that load is done. */
  private refresh(resource: Readable<unknown>): void {
    if (!resource.isLoading()) {
      resource.reload();
      return;
    }
    this.stale.update(stale => new Set(stale).add(resource));
  }

  private requireId(): string {
    const id = this.id();
    if (!id) throw new Error('No gift search');
    return id;
  }

  /** A write without an answer (204): `true` when it went well. */
  private async done(request: Observable<void>): Promise<boolean> {
    return (await this.run(request.pipe(map(() => true as const), defaultIfEmpty(true as const)))) === true;
  }

  /** Runs a write; on a problem it tells the user and, when the screen is out of date, reads everything again. */
  private async run<T>(request: Observable<T>): Promise<T | null> {
    this.busy.set(true);
    try {
      return await firstValueFrom(request);
    } catch (error) {
      this.report(error);
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private report(error: unknown): void {
    const problem = ApiProblem.of(error);
    if (!problem) {
      console.error(error);
      this.notifications.showNotification('Dit lukt nu niet. Probeer het straks opnieuw.', 'error');
      return;
    }
    if (!staleCodes.has(problem.code)) {
      this.problems.show(problem);
      return;
    }
    this.reloadAll();
    if (problem.code === 'conflict' || problem.code === 'precondition-failed') {
      this.notifications.showNotification('Iemand anders paste de zoektocht net aan. We laadden ze opnieuw.', 'warning');
    } else {
      this.problems.show(problem);
    }
  }
}
