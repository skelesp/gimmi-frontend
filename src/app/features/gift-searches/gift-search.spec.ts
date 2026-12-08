import { eurosToCents, isRunning, occasionLabel, occasionOptions, phaseLabel, recipientFirstName, recipientName } from './gift-search';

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
});
