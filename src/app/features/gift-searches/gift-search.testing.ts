import { computed, signal } from '@angular/core';
import { fakeResource } from '../../core/api/resource.testing';
import type { Wish } from '../wishes/wish';
import { GiftIdea, GiftSearch, GiftSearchSummary, recipientFirstName } from './gift-search';
import type { GiftSearchSession, LastStep } from './gift-search-session';

/** A gift search as the server gives it to its owner, in `choosing`; override what the spec cares about. */
export function giftSearch(overrides: Partial<GiftSearch> = {}): GiftSearch {
  return {
    id: 'gs1',
    recipient: { person: { id: 'jan', firstName: 'Jan', lastName: 'Peeters' } },
    occasion: 'birthday',
    handoverDate: '2027-02-14',
    budget: { amount: 20000, currency: 'EUR' },
    groupChatUrl: null,
    phase: 'choosing',
    participants: [
      { id: 'pa1', person: { id: 'sofie', firstName: 'Sofie', lastName: 'Gever' }, status: 'joined', role: 'owner', joinedAt: '2026-12-08T10:00:00Z' }
    ],
    totalPrice: null,
    createdAt: '2026-12-08T10:00:00Z',
    updatedAt: '2026-12-08T10:00:00Z',
    viewer: {
      participantId: 'pa1',
      role: 'owner',
      following: true,
      can: { update: true, delete: true, invite: true, removeParticipant: true, addIdea: true, vote: false, choose: false, reopenChoice: false, handOver: false }
    },
    ...overrides
  };
}

/** A search as the Cadeau planner lists it. */
export function giftSearchSummary(overrides: Partial<GiftSearchSummary> = {}): GiftSearchSummary {
  return {
    id: 'gs1',
    recipient: { person: { id: 'jan', firstName: 'Jan', lastName: 'Peeters' } },
    occasion: 'birthday',
    handoverDate: '2027-02-14',
    phase: 'choosing',
    totalPrice: null,
    participantCount: 1,
    ...overrides
  };
}

/** An idea on the shortlist: the wish "Wandelschoenen" of Jan, put there by Sofie. */
export function giftIdea(overrides: Partial<GiftIdea> = {}): GiftIdea {
  return {
    id: 'gi1',
    kind: 'wish',
    wishId: 'w1',
    title: 'Wandelschoenen',
    price: { amount: 8900, currency: 'EUR' },
    url: null,
    image: null,
    addedBy: { id: 'sofie', firstName: 'Sofie', lastName: 'Gever' },
    addedAt: '2026-12-08T10:02:00Z',
    selected: false,
    upvotes: 0,
    downvotes: 0,
    ownVote: null,
    votes: [],
    availability: 'available',
    purchase: null,
    ...overrides
  };
}

/**
 * A stand-in for GiftSearchSession in component specs: the state as writable signals, the actions as mocks that
 * resolve `true`. Provide it with `{ provide: GiftSearchSession, useValue: session }`.
 */
export function fakeSession(search: GiftSearch | null = giftSearch()) {
  /** Set `searchFake.value`, `.loading` or `.error` to change the search. */
  const searchFake = fakeResource<GiftSearch>(search ?? undefined);
  const state = {
    ideas: signal<GiftIdea[]>([]),
    toReview: signal<Wish[]>([]),
    hidden: signal<Wish[]>([]),
    reserved: signal<Wish[]>([]),
    lastStep: signal<LastStep | null>(null),
    added: signal(0),
    busy: signal(false),
    ideasLoading: signal(false),
    wishesLoading: signal(false)
  };
  const session = {
    ...state,
    searchFake,
    searchResource: searchFake.ref,
    search: computed(() => searchFake.value() ?? null),
    id: signal<string | null>(search?.id ?? null),
    can: computed(() => searchFake.value()?.viewer.can ?? null),
    shortlistTotal: computed(() => state.ideas().reduce((sum, idea) => sum + (idea.price?.amount ?? 0), 0)),
    gift: computed(() => state.ideas().filter(idea => idea.selected)),
    giftTotal: computed(() => state.ideas().filter(idea => idea.selected).reduce((sum, idea) => sum + (idea.price?.amount ?? 0), 0)),
    recipientFirstName: computed(() => {
      const current = searchFake.value();
      return current ? recipientFirstName(current.recipient) : '';
    }),
    addWish: vi.fn().mockName('GiftSearchSession.addWish').mockResolvedValue(true),
    addWishWithUndo: vi.fn().mockName('GiftSearchSession.addWishWithUndo').mockResolvedValue(undefined),
    hide: vi.fn().mockName('GiftSearchSession.hide').mockResolvedValue(true),
    unhide: vi.fn().mockName('GiftSearchSession.unhide').mockResolvedValue(true),
    undo: vi.fn().mockName('GiftSearchSession.undo').mockResolvedValue(undefined),
    removeIdea: vi.fn().mockName('GiftSearchSession.removeIdea').mockResolvedValue(true),
    addOwnIdea: vi.fn().mockName('GiftSearchSession.addOwnIdea').mockResolvedValue(true),
    vote: vi.fn().mockName('GiftSearchSession.vote').mockResolvedValue(undefined),
    invite: vi.fn().mockName('GiftSearchSession.invite').mockResolvedValue(true),
    setGroupChat: vi.fn().mockName('GiftSearchSession.setGroupChat').mockResolvedValue(true),
    updateDetails: vi.fn().mockName('GiftSearchSession.updateDetails').mockResolvedValue(true),
    removeParticipant: vi.fn().mockName('GiftSearchSession.removeParticipant').mockResolvedValue(true),
    setFollowing: vi.fn().mockName('GiftSearchSession.setFollowing').mockResolvedValue(true),
    reloadAll: vi.fn().mockName('GiftSearchSession.reloadAll'),
    select: vi.fn().mockName('GiftSearchSession.select').mockResolvedValue(true),
    selectOnly: vi.fn().mockName('GiftSearchSession.selectOnly').mockResolvedValue(true),
    choose: vi.fn().mockName('GiftSearchSession.choose').mockResolvedValue(true),
    reopenChoice: vi.fn().mockName('GiftSearchSession.reopenChoice').mockResolvedValue(true),
    purchase: vi.fn().mockName('GiftSearchSession.purchase').mockResolvedValue(true),
    cancelPurchase: vi.fn().mockName('GiftSearchSession.cancelPurchase').mockResolvedValue(true),
    handOver: vi.fn().mockName('GiftSearchSession.handOver').mockResolvedValue(true),
    stop: vi.fn().mockName('GiftSearchSession.stop').mockResolvedValue(true)
  };
  return session as typeof session & Partial<GiftSearchSession>;
}
