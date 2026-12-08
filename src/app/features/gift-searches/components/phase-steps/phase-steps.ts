import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { phaseSteps } from '../../gift-search';

/** The phase bar Kiezen › Kopen › Afgeven, an `<ol>` with `aria-current="step"`. */
@Component({
  selector: 'gimmi-phase-steps',
  template: `
    <ol class="steps" aria-label="Fase van de zoektocht">
      @for (step of steps(); track step.phase; let last = $last) {
        <li class="step" [class.done]="step.state === 'done'" [class.now]="step.state === 'now'"
          [attr.aria-current]="step.state === 'now' ? 'step' : null">
          @if (!last) { <span class="line"></span> }
          <span class="dot">
            @if (step.state === 'done') { <fa-icon [icon]="doneIcon" size="xs"></fa-icon> }
          </span>
          <span>{{ step.label }}</span>
        </li>
      }
    </ol>`,
  styleUrl: './phase-steps.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FaIconComponent]
})
export class PhaseSteps {
  readonly phase = input.required<string>();

  protected readonly doneIcon = faCheck;
  protected readonly steps = computed(() => {
    const finished = this.phase() === 'handed-over';
    const current = phaseSteps.findIndex(step => step.phase === this.phase());
    return phaseSteps.map((step, index) => ({
      ...step,
      state: finished || index < current ? 'done' : index === current ? 'now' : 'later'
    }));
  });
}
