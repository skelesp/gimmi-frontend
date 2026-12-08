import { GiftSearch, GiftSearchSummary } from './gift-search';

/** A gift search as the server gives it to its owner, in `choosing`; override what the spec cares about. */
export function giftSearch(overrides: Partial<GiftSearch> = {}): GiftSearch {
  return {
    id: 'gs1',
    recipient: { person: { id: 'jan', firstName: 'Jan', lastName: 'Peeters' } },
    occasion: 'birthday',
    handoverDate: '2027-02-14',
    budget: { amount: 20000, currency: 'EUR' },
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
      can: { update: true, delete: true, invite: true, addIdea: true, vote: false, choose: false, reopenChoice: false, handOver: false }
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
