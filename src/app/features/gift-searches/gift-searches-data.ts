import { HttpResourceRef } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../core/api/api-client';
import type { Schema } from '../../core/api/api-types';
import { GiftIdea, GiftSearch, GiftSearchDraft, GiftSearchPhase, OwnIdeaDraft, WishFilter } from './gift-search';

/**
 * Gift searches of API v2 (epic 1401). Only participants see a search: the recipient gets 404 on every path,
 * so a screen never asks for the searches of its own list.
 */
@Service()
export class GiftSearchesData {
  private api = inject(ApiClient);

  /** Starts a search in `choosing` with the viewer as owner. */
  create(draft: GiftSearchDraft): Observable<GiftSearch> {
    const body: Schema<'GiftSearchCreate'> = {
      recipient: draft.recipient,
      occasion: draft.occasion,
      handoverDate: draft.handoverDate,
      budget: draft.budgetCents === null ? null : { amount: draft.budgetCents, currency: 'EUR' }
    };
    if (draft.participants.length > 0) body.participants = draft.participants;
    return this.api.post('/gift-searches', { body });
  }

  /** One search; loads again when the id changes and stays idle while it is empty. */
  search(giftSearchId: () => string | null | undefined): HttpResourceRef<GiftSearch | undefined> {
    return this.api.resource('/gift-searches/{giftSearchId}', () => {
      const id = giftSearchId();
      return id ? { path: { giftSearchId: id } } : undefined;
    });
  }

  /**
   * The viewer's searches for one recipient, soonest first (one page is plenty). Stays idle while `personId`
   * gives nothing: a screen passes nothing on the viewer's own list.
   */
  forRecipient(personId: () => string | null | undefined): HttpResourceRef<Schema<'GiftSearchPage'> | undefined> {
    return this.api.resource('/gift-searches', () => {
      const id = personId();
      return id ? { query: { receiverId: id } } : undefined;
    });
  }

  /**
   * The viewer's searches in these phases, for the Cadeau planner (sc-3592), soonest handover first. One page of 100
   * is plenty for one person; a reservation is a search with one participant (sc-3658).
   */
  inPhases(phases: readonly GiftSearchPhase[]): HttpResourceRef<Schema<'GiftSearchPage'> | undefined> {
    return this.api.resource('/gift-searches', () => ({ query: { phase: [...phases], limit: 100 } }));
  }

  /** Changes the search (JSON Merge Patch): occasion, date, budget or the group chat link (sc-3668). */
  update(giftSearchId: string, change: Schema<'GiftSearchUpdate'>): Observable<GiftSearch> {
    return this.api.patch('/gift-searches/{giftSearchId}', { path: { giftSearchId }, body: change });
  }

  /**
   * "Zoektocht stopzetten" (sc-3731): only the owner, not once handed over. The search is gone for every participant
   * and its reservations are cancelled, so the wishes are open again.
   */
  delete(giftSearchId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}', { path: { giftSearchId } });
  }

  /** The shortlist, sorted by the server (votes, then order of adding). */
  ideas(giftSearchId: () => string | null | undefined): HttpResourceRef<Schema<'GiftIdeaPage'> | undefined> {
    return this.api.resource('/gift-searches/{giftSearchId}/ideas', () => {
      const id = giftSearchId();
      return id ? { path: { giftSearchId: id } } : undefined;
    });
  }

  /**
   * The recipient's wishes as seen from the search: `to-review` (not on the shortlist, not hidden by the viewer),
   * `hidden` ("Niet nu") or `reserved` (elsewhere). One page of 100 is enough for a wish list.
   */
  wishes(giftSearchId: () => string | null | undefined, filter: WishFilter): HttpResourceRef<Schema<'GiftSearchWishPage'> | undefined> {
    return this.api.resource('/gift-searches/{giftSearchId}/wishes', () => {
      const id = giftSearchId();
      return id ? { path: { giftSearchId: id }, query: { filter, limit: 100 } } : undefined;
    });
  }

  /** Puts a wish of the recipient on the shortlist. */
  addWish(giftSearchId: string, wishId: string): Observable<GiftIdea> {
    return this.api.post('/gift-searches/{giftSearchId}/ideas', { path: { giftSearchId }, body: { wishId } });
  }

  /** Puts an own idea on the shortlist; it never appears on the recipient's list. */
  addOwnIdea(giftSearchId: string, draft: OwnIdeaDraft): Observable<GiftIdea> {
    const body: Schema<'GiftIdeaCreate'> = { title: draft.title };
    if (draft.priceCents !== null) body.price = { amount: draft.priceCents, currency: 'EUR' };
    if (draft.url) body.url = draft.url;
    return this.api.post('/gift-searches/{giftSearchId}/ideas', { path: { giftSearchId }, body });
  }

  /** Takes an idea off the shortlist; a wish is back in the wish list of the search. */
  removeIdea(giftSearchId: string, ideaId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/ideas/{ideaId}', { path: { giftSearchId, ideaId } });
  }

  /** Thumbs up (`1`) or down (`-1`); returns the idea with the new counters. */
  vote(giftSearchId: string, ideaId: string, value: 1 | -1): Observable<GiftIdea> {
    return this.api.put('/gift-searches/{giftSearchId}/ideas/{ideaId}/vote', { path: { giftSearchId, ideaId }, body: { value } });
  }

  withdrawVote(giftSearchId: string, ideaId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/ideas/{ideaId}/vote', { path: { giftSearchId, ideaId } });
  }

  /** "Niet nu": hides the wish for the viewer only. */
  hideWish(giftSearchId: string, wishId: string): Observable<void> {
    return this.api.put('/gift-searches/{giftSearchId}/hidden-wishes/{wishId}', { path: { giftSearchId, wishId } });
  }

  unhideWish(giftSearchId: string, wishId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/hidden-wishes/{wishId}', { path: { giftSearchId, wishId } });
  }

  /** Ticks an idea ("Zet in het cadeau") or unticks it; only while choosing. */
  select(giftSearchId: string, ideaId: string, selected: boolean): Observable<GiftIdea> {
    return this.api.patch('/gift-searches/{giftSearchId}/ideas/{ideaId}', { path: { giftSearchId, ideaId }, body: { selected } });
  }

  /** "Kies dit cadeau": the ticked ideas are the gift; its wishes are reserved in the name of the search. */
  choose(giftSearchId: string): Observable<GiftSearch> {
    return this.api.put('/gift-searches/{giftSearchId}/choice', { path: { giftSearchId } });
  }

  /** "Keuze wijzigen": back to choosing; bought parts stay in the gift. */
  reopenChoice(giftSearchId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/choice', { path: { giftSearchId } });
  }

  /** "Ik koop het" (`bought: false`) or bought (`bought: true`), by the viewer. */
  purchase(giftSearchId: string, ideaId: string, bought: boolean): Observable<GiftIdea> {
    return this.api.put('/gift-searches/{giftSearchId}/ideas/{ideaId}/purchase', { path: { giftSearchId, ideaId }, body: { bought } });
  }

  cancelPurchase(giftSearchId: string, ideaId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/ideas/{ideaId}/purchase', { path: { giftSearchId, ideaId } });
  }

  /** Follow the search (sc-3787): the viewer gets its mails, such as the reminder 5 days before the handover. */
  follow(giftSearchId: string): Observable<void> {
    return this.api.put('/gift-searches/{giftSearchId}/following', { path: { giftSearchId } });
  }

  /** Stop following: no more mails of the search; the viewer still takes part. */
  unfollow(giftSearchId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/following', { path: { giftSearchId } });
  }

  /** "Het cadeau is afgegeven": the wishes of the gift become received. */
  handOver(giftSearchId: string): Observable<GiftSearch> {
    return this.api.put('/gift-searches/{giftSearchId}/handover', { path: { giftSearchId } });
  }

  /** Adds someone who searches along: a person on Gimmi, or an address (an invitation by mail). */
  invite(giftSearchId: string, who: { personId: string } | { email: string }): Observable<Schema<'GiftSearchParticipant'>> {
    return this.api.post('/gift-searches/{giftSearchId}/participants', { path: { giftSearchId }, body: who });
  }

  /**
   * Removes someone who searches along (sc-3771): every participant may, until handed over, never the owner. Their ideas,
   * votes and purchases stay.
   */
  removeParticipant(giftSearchId: string, participantId: string): Observable<void> {
    return this.api.delete('/gift-searches/{giftSearchId}/participants/{participantId}', { path: { giftSearchId, participantId } });
  }
}
