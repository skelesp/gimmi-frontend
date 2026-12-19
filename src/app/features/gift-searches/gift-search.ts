import type { Schema } from 'src/app/core/api/api-types';
import type { Wish } from '../wishes/wish';

export type GiftSearch = Schema<'GiftSearch'>;
export type GiftSearchSummary = Schema<'GiftSearchSummary'>;
export type GiftSearchPhase = Schema<'GiftSearchPhase'>;
export type Occasion = Schema<'Occasion'>;
export type GiftIdea = Schema<'GiftIdea'>;
export type GiftSearchParticipant = Schema<'GiftSearchParticipant'>;
export type WishFilter = 'to-review' | 'hidden' | 'reserved';

/** What the window "Eigen cadeau-idee" gives. */
export interface OwnIdeaDraft {
  title: string;
  /** In cents, or `null` without a price. */
  priceCents: number | null;
  /** `null` without a link. */
  url: string | null;
}

/** Days from today (local) to a `yyyy-mm-dd` date; negative when it has passed. */
export function daysUntil(date: string, today = new Date()): number {
  const [year, month, day] = date.split('-').map(Number);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((Date.UTC(year, month - 1, day) - start) / 86_400_000);
}

/** "nog 69 dagen", "morgen", "vandaag", or "3 dagen geleden". */
export function daysUntilText(date: string, today = new Date()): string {
  const days = daysUntil(date, today);
  if (days === 0) return 'vandaag';
  if (days === 1) return 'morgen';
  if (days > 1) return `nog ${days} dagen`;
  return days === -1 ? 'gisteren' : `${-days} dagen geleden`;
}

/** The name of a participant: the person, or the address of someone who is invited. */
export function participantName(participant: GiftSearchParticipant): string {
  return participant.person ? `${participant.person.firstName} ${participant.person.lastName}` : (participant.email ?? '');
}

/** Initials for the avatar of a participant. */
export function participantInitials(participant: GiftSearchParticipant): string {
  return participant.person
    ? `${participant.person.firstName[0]}${participant.person.lastName[0]}`
    : (participant.email ?? '?')[0].toUpperCase();
}

/** The occasions of the contract with their label, in the order of the select (reservation and gift search). */
export const occasionOptions: readonly { value: Occasion; label: string }[] = [
  { value: 'birthday', label: 'Verjaardag' },
  { value: 'saint-nicholas', label: 'Sinterklaas' },
  { value: 'christmas', label: 'Kerstmis' },
  { value: 'new-year', label: 'Nieuwjaar' },
  { value: 'housewarming', label: 'Housewarming' },
  { value: 'birth', label: 'Geboorte' },
  { value: 'wedding', label: 'Huwelijk' },
  { value: 'farewell-colleague', label: 'Afscheid collega' },
  { value: 'farewell', label: 'Afscheid' },
  { value: 'communion', label: 'Communie / Lentefeest' },
  { value: 'parents-day', label: 'Vader/moederdag' },
  { value: 'other', label: 'Andere reden' }
];

/** The label of an occasion; an unknown value from the server counts as `other`. */
export function occasionLabel(occasion: string): string {
  return (occasionOptions.find(option => option.value === occasion) ?? occasionOptions.at(-1)).label;
}

/** The phases in their order, with the label of the phase bar (Kiezen › Kopen › Afgeven). */
export const phaseSteps: readonly { phase: GiftSearchPhase; label: string }[] = [
  { phase: 'choosing', label: 'Kiezen' },
  { phase: 'buying', label: 'Kopen' },
  { phase: 'handing-over', label: 'Afgeven' }
];

/** The label of a phase; an unknown phase gets a neutral label. */
export function phaseLabel(phase: string): string {
  if (phase === 'handed-over') return 'Afgegeven';
  return phaseSteps.find(step => step.phase === phase)?.label ?? 'Bezig';
}

/** A search that is not finished yet. */
export function isRunning(search: Pick<GiftSearchSummary, 'phase'>): boolean {
  return search.phase !== 'handed-over';
}

/** The name of the recipient: the person on Gimmi, or the name the participants gave. */
export function recipientName(recipient: Schema<'GiftSearchRecipient'>): string {
  return recipient.person ? `${recipient.person.firstName} ${recipient.person.lastName}` : (recipient.name ?? '');
}

/** The first name of the recipient, for texts such as "Zoek samen een cadeau voor Jan". */
export function recipientFirstName(recipient: Schema<'GiftSearchRecipient'>): string {
  return recipient.person ? recipient.person.firstName : (recipient.name ?? '').split(' ')[0];
}

/** What the form "Nieuwe zoektocht" gives; the service makes the request of it. */
export interface GiftSearchDraft {
  recipient: { personId: string } | { name: string; email: string };
  occasion: Occasion;
  /** `yyyy-mm-dd` */
  handoverDate: string;
  /** In cents, or `null` without a budget. */
  budgetCents: number | null;
  participants: ({ personId: string } | { email: string })[];
}

/** Cents as an amount to edit in a field: 20000 → "200", 14950 → "149,50". */
export function centsToEuros(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
}

/** Euros as typed in a field ("12", "12,5", "12.50") to cents; `null` for an empty field or text that is no amount. */
export function eurosToCents(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+([.,]\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed.replace(',', '.')) * 100);
}

/**
 * "ook op de shortlist van 2 andere zoektochten": the wish is being considered elsewhere. `null` when it is not, and for
 * the recipient (the server leaves the count out for them).
 */
export function otherSearchesText(wish: Pick<Wish, 'viewer'>): string | null {
  const count = wish.viewer?.giftSearchCount ?? 0;
  if (count < 1) return null;
  return `ook op de shortlist van ${count} andere ${count === 1 ? 'zoektocht' : 'zoektochten'}`;
}

/** The MIME type of a wish dragged from the wish list onto the shortlist (desktop). */
export const wishDragType = 'application/x-gimmi-wish';

/** A bought part: it stays in the gift until its purchase is cancelled (decision 14 of epic 1401). */
export function isLocked(idea: Pick<GiftIdea, 'selected' | 'purchase'>): boolean {
  return idea.selected && !!idea.purchase?.bought;
}

/** A suggestion of the Selectiehulp: ideas whose prices together come close to the budget. */
export interface Combination {
  ideas: GiftIdea[];
  /** In cents. */
  total: number;
}

/** At most this many ideas are combined (2^16 combinations); the best voted go first. */
const maxCombined = 16;

/**
 * The Selectiehulp: the combinations of the shortlist that come closest to the budget, up to 5 % over it; with the same
 * total the best voted first. Only available ideas with a price take part, and a bought part is in every combination.
 * At most `limit` suggestions; none without a budget.
 */
export function budgetCombinations(ideas: GiftIdea[], budgetCents: number | null, limit = 3): Combination[] {
  if (!budgetCents || budgetCents <= 0) return [];
  const score = (idea: GiftIdea) => idea.upvotes - idea.downvotes;
  const locked = ideas.filter(isLocked);
  const candidates = ideas
    .filter(idea => !isLocked(idea) && idea.availability === 'available' && idea.price !== null)
    .sort((a, b) => score(b) - score(a))
    .slice(0, maxCombined);
  const base = locked.reduce((sum, idea) => sum + (idea.price?.amount ?? 0), 0);
  const ceiling = budgetCents * 1.05;

  const found: (Combination & { score: number })[] = [];
  for (let mask = 1; mask < 1 << candidates.length; mask++) {
    const chosen = candidates.filter((_, index) => mask & (1 << index));
    const total = base + chosen.reduce((sum, idea) => sum + idea.price!.amount, 0);
    if (total > ceiling) continue;
    found.push({ ideas: [...locked, ...chosen], total, score: chosen.reduce((sum, idea) => sum + score(idea), 0) });
  }
  return found
    .sort((a, b) => Math.abs(budgetCents - a.total) - Math.abs(budgetCents - b.total) || b.score - a.score || a.ideas.length - b.ideas.length)
    .slice(0, limit)
    .map(({ ideas: combined, total }) => ({ ideas: combined, total }));
}

/** A `yyyy-mm-dd` day in Dutch: "14 februari", with `weekday` "zondag 14 februari", or a part ("feb", "14"). */
export function dutchDay(date: string, style: 'day-month' | 'weekday' | 'month-short' | 'day'): string {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  const options: Record<typeof style, Intl.DateTimeFormatOptions> = {
    'day-month': { day: 'numeric', month: 'long' },
    weekday: { weekday: 'long', day: 'numeric', month: 'long' },
    'month-short': { month: 'short' },
    day: { day: 'numeric' }
  };
  return new Intl.DateTimeFormat('nl-BE', { ...options[style], timeZone: 'UTC' }).format(value).replace('.', '');
}
