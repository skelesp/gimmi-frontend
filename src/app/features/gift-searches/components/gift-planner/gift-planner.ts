import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronDown, faChevronUp, faPlus } from '@fortawesome/free-solid-svg-icons';
import { NgbAlert } from '@ng-bootstrap/ng-bootstrap/alert';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchesData } from '../../gift-searches-data';
import { GiftSearchTile } from '../gift-search-tile/gift-search-tile';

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
  imports: [RouterLink, FaIconComponent, NgbAlert, CurrencyPipe, EurosPipe, GiftSearchTile]
})
export class GiftPlanner {
  private data = inject(GiftSearchesData);
  private readonly runningPage = this.data.inPhases(['choosing', 'buying', 'handing-over']);
  private readonly finishedPage = this.data.inPhases(['handed-over']);

  protected readonly icons = { add: faPlus, folded: faChevronDown, unfolded: faChevronUp };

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
}
