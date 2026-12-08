import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faGift } from '@fortawesome/free-solid-svg-icons';
import { isRunning, phaseLabel } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';

/**
 * On the list of someone else: "Zoek samen een cadeau voor Jan", or "Naar je zoektocht" when the viewer has a
 * running search for that person. The parent never shows it on the viewer's own list, and without a receiver it
 * asks nothing, so the recipient cannot learn about a search.
 */
@Component({
  selector: 'gimmi-gift-search-entry',
  templateUrl: './gift-search-entry.html',
  styleUrl: './gift-search-entry.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FaIconComponent]
})
export class GiftSearchEntry {
  readonly receiver = input.required<{ id: string; firstName: string } | null>();

  private readonly searches = inject(GiftSearchesData).forRecipient(() => this.receiver()?.id);

  protected readonly giftIcon = faGift;
  protected readonly phaseLabel = phaseLabel;
  protected readonly loading = this.searches.isLoading;
  /** The running search with the soonest handover date (the server sorts on it). */
  protected readonly running = computed(() =>
    (this.searches.hasValue() ? this.searches.value()?.items ?? [] : []).find(isRunning) ?? null);
}
