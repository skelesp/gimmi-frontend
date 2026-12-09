import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronDown, faChevronRight, faChevronUp, faPlus } from '@fortawesome/free-solid-svg-icons';
import { NgbAlert } from '@ng-bootstrap/ng-bootstrap/alert';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchSummary, daysUntilText, dutchDay, occasionLabel, phaseLabel, recipientName } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';

/**
 * The Cadeau planner (`/gifts`, sc-3592): the viewer's running gift searches, soonest handover first, with the total
 * of their prices; the finished ones folded away below. A tile shows occasion, recipient, phase, days and price, never
 * the names of the gifts (decision 10 of epic 1401).
 */
@Component({
  selector: 'gimmi-gift-planner',
  templateUrl: './gift-planner.html',
  styleUrl: './gift-planner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FaIconComponent, NgbAlert, NgTemplateOutlet, CurrencyPipe, EurosPipe]
})
export class GiftPlanner {
  private data = inject(GiftSearchesData);
  private readonly runningPage = this.data.inPhases(['choosing', 'buying', 'handing-over']);
  private readonly finishedPage = this.data.inPhases(['handed-over']);

  protected readonly icons = { add: faPlus, open: faChevronRight, folded: faChevronDown, unfolded: faChevronUp };

  protected readonly loading = computed(() => this.runningPage.isLoading() && !this.runningPage.hasValue());
  protected readonly failed = computed(() => !!this.runningPage.error());
  protected readonly running = computed(() => (this.runningPage.hasValue() ? this.runningPage.value()?.items : undefined) ?? []);
  /** The last handed over first: a history reads backwards. */
  protected readonly finished = computed(() =>
    [...((this.finishedPage.hasValue() ? this.finishedPage.value()?.items : undefined) ?? [])].reverse());
  /** The total of the running searches in cents; `null` while none has a price yet. */
  protected readonly total = computed(() => {
    const priced = this.running().filter(search => search.totalPrice);
    return priced.length ? { amount: priced.reduce((sum, search) => sum + search.totalPrice!.amount, 0), currency: 'EUR' as const } : null;
  });
  protected readonly showFinished = signal(false);

  protected title(search: GiftSearchSummary): string {
    return `${occasionLabel(search.occasion)} · ${recipientName(search.recipient)}`;
  }

  protected readonly phaseLabel = phaseLabel;
  protected readonly daysUntilText = daysUntilText;
  protected readonly dutchDay = dutchDay;

  /** The colour of the phase badge; an unknown phase is grey. */
  protected phaseClass(phase: string): string {
    return ({ choosing: 'phase-choosing', buying: 'phase-buying', 'handing-over': 'phase-handing-over' } as Record<string, string>)[phase] ?? 'phase-other';
  }
}
