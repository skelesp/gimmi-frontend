import { ChangeDetectionStrategy, Component, Injector, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftIdea } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { ConfirmChoice } from '../confirm-choice/confirm-choice';
import { SelectionHelp } from '../selection-help/selection-help';

/**
 * Below the shortlist while choosing (sc-3652): what the gift is now and its total against the budget, as a bar with a
 * piece per ticked idea and a mark for the budget. "Selectiehulp" suggests combinations, "Kies dit cadeau" confirms.
 */
@Component({
  selector: 'gimmi-gift-bar',
  templateUrl: './gift-bar.html',
  styleUrl: './gift-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe]
})
export class GiftBar {
  protected readonly session = inject(GiftSearchSession);
  private modals = inject(NgbModal);
  private injector = inject(Injector);

  protected readonly gift = this.session.gift;
  protected readonly total = this.session.giftTotal;
  protected readonly budget = computed(() => this.session.search()?.budget?.amount ?? null);
  /** The length of the whole bar: the budget, or the total when that is more. */
  private readonly scale = computed(() => Math.max(this.budget() ?? 0, this.total(), 1));
  protected readonly pieces = computed(() =>
    this.gift().map(idea => ({ idea, width: ((idea.price?.amount ?? 0) / this.scale()) * 100 })));
  protected readonly budgetMark = computed(() => {
    const budget = this.budget();
    return budget ? (budget / this.scale()) * 100 : null;
  });
  /** In cents: what is left of the budget (positive) or how much the gift is over it (negative); `null` without a budget. */
  protected readonly left = computed(() => {
    const budget = this.budget();
    return budget === null ? null : budget - this.total();
  });
  protected readonly canChoose = computed(() => !!this.session.can()?.choose && this.gift().length > 0);
  /** The piece that was tapped, to say which idea it is. */
  protected readonly shown = signal<GiftIdea | null>(null);

  protected money(cents: number) {
    return { amount: Math.abs(cents), currency: 'EUR' as const };
  }

  protected ideasText(count: number): string {
    return count === 1 ? '1 idee' : `${count} ideeën`;
  }

  protected help(): void {
    this.modals.open(SelectionHelp, { injector: this.injector, fullscreen: 'sm', scrollable: true });
  }

  protected choose(): void {
    this.modals.open(ConfirmChoice, { injector: this.injector, fullscreen: 'sm' });
  }
}
