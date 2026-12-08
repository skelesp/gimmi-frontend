import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faRotateLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { Wish } from '../../../wishes/wish';
import { otherSearchesText } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { Thumb } from '../thumb/thumb';

// How far a card is dragged before it counts as a choice (px).
const threshold = 90;

/**
 * Swiping through the wish list (sc-3644, phone): right puts the wish on the shortlist, left is "Niet nu". The buttons
 * underneath do the same, and ↺ undoes the last step.
 */
@Component({
  selector: 'gimmi-wish-swiper',
  templateUrl: './wish-swiper.html',
  styleUrl: './wish-swiper.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe, FaIconComponent, RouterLink, Thumb]
})
export class WishSwiper {
  protected readonly session = inject(GiftSearchSession);

  /** "Meer over deze wens" leaves the panel. */
  readonly leave = output<void>();

  protected readonly icons = { hide: faXmark, undo: faRotateLeft, add: faCheck };
  protected readonly current = computed<Wish | null>(() => this.session.toReview()[0] ?? null);
  protected readonly next = computed<Wish | null>(() => this.session.toReview()[1] ?? null);
  protected readonly others = computed(() => {
    const wish = this.current();
    return wish ? otherSearchesText(wish) : null;
  });

  /** How far the card is dragged now (px); 0 when it is not dragged. */
  protected readonly offset = signal(0);
  protected readonly dragging = signal(false);
  private startX = 0;

  protected readonly hint = computed(() => {
    const offset = this.offset();
    if (offset > threshold / 2) return 'add';
    if (offset < -threshold / 2) return 'hide';
    return null;
  });

  protected pointerDown(event: PointerEvent): void {
    if (this.session.busy() || (event.target as HTMLElement).closest('a, button')) return;
    this.startX = event.clientX;
    this.dragging.set(true);
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  protected pointerMove(event: PointerEvent): void {
    if (this.dragging()) this.offset.set(event.clientX - this.startX);
  }

  protected pointerUp(): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    const offset = this.offset();
    this.offset.set(0);
    if (offset > threshold) void this.add();
    else if (offset < -threshold) void this.hide();
  }

  protected async add(): Promise<void> {
    const wish = this.current();
    if (wish) await this.session.addWish(wish);
  }

  protected async hide(): Promise<void> {
    const wish = this.current();
    if (wish) await this.session.hide(wish);
  }

  protected undo(): void {
    void this.session.undo();
  }
}
