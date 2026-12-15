import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faGift, faLock, faPlus } from '@fortawesome/free-solid-svg-icons';
import { isRunning } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';
import { GiftSearchTile } from '../gift-search-tile/gift-search-tile';

/**
 * The widget "Cadeauzoektocht voor Jan" on the list of someone else: the running searches for that person in which the
 * viewer takes part (the server only lists the viewer's own), soonest handover first, and a button for a new one.
 * The parent never shows it on the viewer's own list, and without a receiver it asks nothing, so the recipient cannot
 * learn about a search.
 */
@Component({
  selector: 'gimmi-gift-search-entry',
  templateUrl: './gift-search-entry.html',
  styleUrl: './gift-search-entry.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FaIconComponent, GiftSearchTile]
})
export class GiftSearchEntry {
  readonly receiver = input.required<{ id: string; firstName: string } | null>();

  private readonly searches = inject(GiftSearchesData).forRecipient(() => this.receiver()?.id);

  protected readonly icons = { gift: faGift, lock: faLock, add: faPlus };
  protected readonly loading = computed(() => this.searches.isLoading() && !this.searches.hasValue());
  /** The running searches; the finished ones are in the Cadeau planner. */
  protected readonly running = computed(() =>
    (this.searches.hasValue() ? this.searches.value()?.items ?? [] : []).filter(isRunning));
}
