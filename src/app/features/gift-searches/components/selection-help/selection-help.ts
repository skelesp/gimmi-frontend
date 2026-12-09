import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { Combination, budgetCombinations } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';

/**
 * The Selectiehulp (sc-3652): combinations of the shortlist that come closest to the budget (up to 5 % over it), the best
 * voted first with the same total. A tap ticks that combination.
 */
@Component({
  selector: 'gimmi-selection-help',
  templateUrl: './selection-help.html',
  styleUrl: './selection-help.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe]
})
export class SelectionHelp {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly session = inject(GiftSearchSession);

  protected readonly budget = computed(() => this.session.search()?.budget?.amount ?? null);
  protected readonly combinations = computed(() => budgetCombinations(this.session.ideas(), this.budget()));
  private readonly ticked = computed(() => this.session.gift().map(idea => idea.id).sort().join());

  protected money(cents: number) {
    return { amount: Math.abs(cents), currency: 'EUR' as const };
  }

  protected titles(combination: Combination): string {
    return combination.ideas.map(idea => idea.title).join(' + ');
  }

  protected isTicked(combination: Combination): boolean {
    return combination.ideas.map(idea => idea.id).sort().join() === this.ticked();
  }

  protected async pick(combination: Combination): Promise<void> {
    if (await this.session.selectOnly(combination.ideas.map(idea => idea.id))) this.modal.close();
  }
}
