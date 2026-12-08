import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap/offcanvas';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchSession } from '../../gift-search-session';
import { WishList } from '../wish-list/wish-list';
import { WishSwiper } from '../wish-swiper/wish-swiper';

/**
 * "Wenslijst van Jan" (sc-3644, phone and tablet): the wishes over the full screen, to swipe or as a list, with at the
 * bottom how the shortlist grows.
 */
@Component({
  selector: 'gimmi-wish-panel',
  templateUrl: './wish-panel.html',
  styleUrl: './wish-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe, WishList, WishSwiper]
})
export class WishPanel {
  protected readonly panel = inject(NgbActiveOffcanvas);
  protected readonly session = inject(GiftSearchSession);

  protected readonly mode = signal<'swipe' | 'list'>('swipe');
}
