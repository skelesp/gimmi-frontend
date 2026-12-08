import { apiWish } from '../wishes/wish.testing';
import {
  daysUntil, daysUntilText, eurosToCents, isRunning, occasionLabel, occasionOptions, otherSearchesText, participantInitials,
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
