import { apiWish } from '../wishes/wish.testing';
import { giftIdea } from './gift-search.testing';
import {
  budgetCombinations, centsToEuros, daysUntil, daysUntilText, dutchDay, isLocked, eurosToCents, isRunning, occasionLabel, occasionOptions, otherSearchesText, participantInitials,
  participantName, phaseLabel, recipientFirstName, recipientName
} from './gift-search';

describe('gift-search helpers', () => {
  it('occasionOptions: the 12 occasions of the contract, "Andere reden" last', () => {
    expect(occasionOptions).toHaveLength(12);
    expect(occasionOptions.at(-1)).toEqual({ value: 'other', label: 'Andere reden' });
  });

  it('occasionLabel: the label, and "Andere reden" for an unknown value', () => {
    expect(occasionLabel('birthday')).toBe('Verjaardag');
    expect(occasionLabel('graduation')).toBe('Andere reden');
  });

  it('phaseLabel: Kiezen, Kopen, Afgeven, Afgegeven, and a neutral label for an unknown phase', () => {
    expect(phaseLabel('choosing')).toBe('Kiezen');
    expect(phaseLabel('buying')).toBe('Kopen');
    expect(phaseLabel('handing-over')).toBe('Afgeven');
    expect(phaseLabel('handed-over')).toBe('Afgegeven');
    expect(phaseLabel('paused')).toBe('Bezig');
  });

  it('isRunning: every phase but handed-over', () => {
    expect(isRunning({ phase: 'choosing' })).toBe(true);
    expect(isRunning({ phase: 'handing-over' })).toBe(true);
    expect(isRunning({ phase: 'handed-over' })).toBe(false);
  });

  it('recipientName and recipientFirstName: the person on Gimmi, or the name the participants gave', () => {
    const onGimmi = { person: { id: 'p1', firstName: 'Jan', lastName: 'Peeters' } };
    const without = { person: null as null, name: 'Lotte Wouters', email: 'lotte@example.com' };
    expect(recipientName(onGimmi)).toBe('Jan Peeters');
    expect(recipientFirstName(onGimmi)).toBe('Jan');
    expect(recipientName(without)).toBe('Lotte Wouters');
    expect(recipientFirstName(without)).toBe('Lotte');
  });

  it('centsToEuros: whole euros without decimals, else with a comma; back to the same cents', () => {
    expect(centsToEuros(20000)).toBe('200');
    expect(centsToEuros(14950)).toBe('149,50');
    expect(centsToEuros(5)).toBe('0,05');
    expect(eurosToCents(centsToEuros(14950))).toBe(14950);
  });

  it('eurosToCents: whole euros, a comma or a point, at most 2 decimals', () => {
    expect(eurosToCents('200')).toBe(20000);
    expect(eurosToCents(' 149,5 ')).toBe(14950);
    expect(eurosToCents('0.99')).toBe(99);
    expect(eurosToCents('')).toBeNull();
    expect(eurosToCents('12,345')).toBeNull();
    expect(eurosToCents('-5')).toBeNull();
    expect(eurosToCents('veel')).toBeNull();
  });

  it('daysUntil and daysUntilText: counted in local days from today', () => {
    const today = new Date(2026, 11, 9, 23, 30);
    expect(daysUntil('2026-12-09', today)).toBe(0);
    expect(daysUntil('2027-01-01', today)).toBe(23);
    expect(daysUntilText('2026-12-09', today)).toBe('vandaag');
    expect(daysUntilText('2026-12-10', today)).toBe('morgen');
    expect(daysUntilText('2027-02-14', today)).toBe('nog 67 dagen');
    expect(daysUntilText('2026-12-08', today)).toBe('gisteren');
    expect(daysUntilText('2026-12-01', today)).toBe('8 dagen geleden');
  });

  it('participantName and participantInitials: the person, or the address of who is invited', () => {
    const joined = { id: 'pa1', person: { id: 'els', firstName: 'Els', lastName: 'Maes' }, status: 'joined' as const, role: 'member' as const, joinedAt: null as null };
    const invited = { id: 'pa2', person: null as null, email: 'tom@example.com', status: 'invited' as const, role: 'member' as const, joinedAt: null as null };
    expect(participantName(joined)).toBe('Els Maes');
    expect(participantInitials(joined)).toBe('EM');
    expect(participantName(invited)).toBe('tom@example.com');
    expect(participantInitials(invited)).toBe('T');
  });

  it('otherSearchesText: only when the wish is on the shortlist of another search', () => {
    expect(otherSearchesText(apiWish())).toBeNull();
    expect(otherSearchesText(apiWish({ viewer: { giftSearchCount: 0 } }))).toBeNull();
    expect(otherSearchesText(apiWish({ viewer: { giftSearchCount: 1 } }))).toBe('ook op de shortlist van 1 andere zoektocht');
    expect(otherSearchesText(apiWish({ viewer: { giftSearchCount: 3 } }))).toBe('ook op de shortlist van 3 andere zoektochten');
  });
});

// Choosing, buying and handing over (sc-3652).
describe('gift-search helpers for the gift', () => {
  const euros = (amount: number) => ({ amount: amount * 100, currency: 'EUR' as const });
  const shoes = giftIdea({ id: 'shoes', title: 'Wandelschoenen', price: euros(140), upvotes: 2 });
  const book = giftIdea({ id: 'book', title: 'Kookboek', price: euros(35), upvotes: 1 });
  const dinner = giftIdea({ id: 'dinner', kind: 'own', wishId: null, title: 'Etentje', price: euros(90), upvotes: 1, downvotes: 1 });
  const speaker = giftIdea({ id: 'speaker', title: 'Speaker', price: euros(120), downvotes: 2 });
  const ids = (combination: { ideas: { id: string }[] }) => combination.ideas.map(idea => idea.id).sort().join('+');

  it('isLocked: a bought part of the gift', () => {
    expect(isLocked(giftIdea({ selected: true, purchase: { buyer: shoes.addedBy, bought: true, boughtAt: null as string | null } }))).toBe(true);
    expect(isLocked(giftIdea({ selected: true, purchase: { buyer: shoes.addedBy, bought: false, boughtAt: null as string | null } }))).toBe(false);
    expect(isLocked(giftIdea({ selected: false, purchase: { buyer: shoes.addedBy, bought: true, boughtAt: null as string | null } }))).toBe(false);
  });

  it('budgetCombinations: closest to the budget, up to 5 % over it, three at most', () => {
    const found = budgetCombinations([shoes, book, dinner, speaker], 20000);
    expect(found.map(ids)).toEqual(['dinner+speaker', 'book+shoes', 'book+speaker']);
    expect(found.map(combination => combination.total)).toEqual([21000, 17500, 15500]);
    expect(budgetCombinations([shoes, book, dinner, speaker], 20000, 10).every(combination => combination.total <= 21000)).toBe(true);
  });

  it('budgetCombinations: with the same total the best voted first', () => {
    const a = giftIdea({ id: 'a', price: euros(50), upvotes: 0 });
    const b = giftIdea({ id: 'b', price: euros(50), upvotes: 3 });
    expect(budgetCombinations([a, b], 5000, 2).map(ids)).toEqual(['b', 'a']);
  });

  it('budgetCombinations: with the same total and votes the fewest ideas first; a bought part without a price counts 0', () => {
    const a = giftIdea({ id: 'a', price: euros(50) });
    const b = giftIdea({ id: 'b', price: euros(20) });
    const c = giftIdea({ id: 'c', price: euros(30) });
    const free = giftIdea({ id: 'free', price: null, selected: true, purchase: { buyer: a.addedBy, bought: true, boughtAt: null as string | null } });
    expect(budgetCombinations([free, a, b, c], 5000, 2).map(ids)).toEqual(['a+free', 'b+c+free']);
  });

  it('budgetCombinations: a bought part is in every combination; no price, not available or no budget takes no part', () => {
    const bought = { ...book, selected: true, purchase: { buyer: shoes.addedBy, bought: true, boughtAt: null as string | null } };
    const gone = giftIdea({ id: 'gone', price: euros(10), availability: 'removed' });
    const free = giftIdea({ id: 'free', price: null });
    const found = budgetCombinations([bought, shoes, gone, free], 20000, 10);
    expect(found.map(ids)).toEqual(['book+shoes']);
    expect(budgetCombinations([shoes], null)).toEqual([]);
    expect(budgetCombinations([shoes], 0)).toEqual([]);
  });

  it('dutchDay: Dutch names of the day and month', () => {
    expect(dutchDay('2027-02-14', 'day-month')).toBe('14 februari');
    expect(dutchDay('2027-02-14', 'weekday')).toBe('zondag 14 februari');
    expect(dutchDay('2027-02-14', 'month-short')).toBe('feb');
    expect(dutchDay('2027-02-14', 'day')).toBe('14');
  });
});
