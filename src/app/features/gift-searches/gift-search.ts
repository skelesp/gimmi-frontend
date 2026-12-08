import type { Schema } from 'src/app/core/api/api-types';

export type GiftSearch = Schema<'GiftSearch'>;
export type GiftSearchSummary = Schema<'GiftSearchSummary'>;
export type GiftSearchPhase = Schema<'GiftSearchPhase'>;
export type Occasion = Schema<'Occasion'>;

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

/** Euros as typed in a field ("12", "12,5", "12.50") to cents; `null` for an empty field or text that is no amount. */
export function eurosToCents(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+([.,]\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed.replace(',', '.')) * 100);
}
