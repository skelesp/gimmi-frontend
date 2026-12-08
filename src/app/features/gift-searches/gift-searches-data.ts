import { HttpResourceRef } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../core/api/api-client';
import type { Schema } from '../../core/api/api-types';
import { GiftSearch, GiftSearchDraft } from './gift-search';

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
}
