import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchSummary, daysUntilText, dutchDay, occasionLabel, phaseLabel, recipientName } from '../../gift-search';

/**
 * One gift search as a tile that opens it: handover date, occasion (and recipient), phase, days and price; never the
 * names of the gifts (decision 10 of epic 1401). Used by the Cadeau planner and on the list of the recipient.
 */
@Component({
  selector: 'gimmi-gift-search-tile',
  templateUrl: './gift-search-tile.html',
  styleUrl: './gift-search-tile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FaIconComponent, CurrencyPipe, EurosPipe]
})
export class GiftSearchTile {
  readonly search = input.required<GiftSearchSummary>();
  /** Off on the list of the recipient, where the name is the title of the page. */
  readonly showRecipient = input(true);

  protected readonly openIcon = faChevronRight;
  protected readonly phaseLabel = phaseLabel;
  protected readonly daysUntilText = daysUntilText;
  protected readonly dutchDay = dutchDay;

  protected readonly title = computed(() => {
    const search = this.search();
    const occasion = occasionLabel(search.occasion);
    return this.showRecipient() ? `${occasion} · ${recipientName(search.recipient)}` : occasion;
  });

  /** The colour of the phase badge; an unknown phase is grey. */
  protected readonly phaseClass = computed(() =>
    ({ choosing: 'phase-choosing', buying: 'phase-buying', 'handing-over': 'phase-handing-over' } as Record<string, string>)[this.search().phase]
      ?? 'phase-other');
}
