import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlus, faRotateLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { Wish } from '../../../wishes/wish';
import { otherSearchesText, wishDragType } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { Thumb } from '../thumb/thumb';

/**
 * The wish list of the recipient within the search (sc-3644): what is still to review (✕ "Niet nu", + on the shortlist),
 * what the viewer put aside ("Niet nu", with "Terugzetten") and, apart from the rest, what is already reserved elsewhere
 * (not addable, sc-3722). As rows with sections in the phone panel; as a grid with tabs on desktop, where a card can
 * also be dragged onto the shortlist.
 */
@Component({
  selector: 'gimmi-wish-list',
  templateUrl: './wish-list.html',
  styleUrl: './wish-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe, FaIconComponent, RouterLink, Thumb]
})
export class WishList {
  protected readonly session = inject(GiftSearchSession);

  /** Cards with tabs (desktop) instead of rows (phone panel). */
  readonly grid = input(false);
  /** A link to a wish leaves the panel. */
  readonly leave = output<void>();

  protected readonly icons = { hide: faXmark, add: faPlus, back: faRotateLeft };
  protected readonly tab = signal<'to-review' | 'hidden' | 'reserved'>('to-review');
  protected readonly canAdd = computed(() => !!this.session.can()?.addIdea);
  protected readonly others = otherSearchesText;

  protected add(wish: Wish): void {
    void this.session.addWishWithUndo(wish);
  }

  protected hide(wish: Wish): void {
    void this.session.hide(wish);
  }

  protected unhide(wish: Wish): void {
    void this.session.unhide(wish);
  }

  protected dragStart(event: DragEvent, wish: Wish): void {
    event.dataTransfer?.setData(wishDragType, wish.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }
}
