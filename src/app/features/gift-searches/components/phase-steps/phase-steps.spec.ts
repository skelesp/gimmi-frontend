import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PhaseSteps } from './phase-steps';

// The phase bar Kiezen › Kopen › Afgeven (sc-3644).
describe('PhaseSteps', () => {
  let fixture: ComponentFixture<PhaseSteps>;

  async function show(phase: string) {
    fixture = TestBed.createComponent(PhaseSteps);
    fixture.componentRef.setInput('phase', phase);
    await fixture.whenStable();
  }

  function states(): string[] {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('li')).map(li =>
      `${li.textContent.trim()}:${li.classList.contains('done') ? 'done' : li.classList.contains('now') ? 'now' : 'later'}`);
  }

  it('choosing: Kiezen now, the rest later, with aria-current', async () => {
    await show('choosing');
    expect(states()).toEqual(['Kiezen:now', 'Kopen:later', 'Afgeven:later']);
    expect(fixture.nativeElement.querySelector('[aria-current="step"]').textContent.trim()).toBe('Kiezen');
  });

  it('buying: Kiezen done with a check', async () => {
    await show('buying');
    expect(states()).toEqual(['Kiezen:done', 'Kopen:now', 'Afgeven:later']);
    expect(fixture.nativeElement.querySelector('li.done fa-icon')).toBeTruthy();
  });

  it('handed over: everything done, no current step', async () => {
    await show('handed-over');
    expect(states()).toEqual(['Kiezen:done', 'Kopen:done', 'Afgeven:done']);
    expect(fixture.nativeElement.querySelector('[aria-current]')).toBeNull();
  });
});
