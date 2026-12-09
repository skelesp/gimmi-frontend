import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchSession } from '../../gift-search-session';

/**
 * "Dit wordt het cadeau" (sc-3652): the gift with its total, and what choosing does: the wishes are reserved in the name
 * of the search, so other visitors of the list see them as reserved and the recipient sees nothing.
 */
@Component({
  selector: 'gimmi-confirm-choice',
  templateUrl: './confirm-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe]
})
export class ConfirmChoice {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly session = inject(GiftSearchSession);

  protected readonly gift = this.session.gift;
  protected readonly total = this.session.giftTotal;
  protected readonly budget = computed(() => this.session.search()?.budget ?? null);
  protected readonly wishCount = computed(() => this.gift().filter(idea => idea.kind === 'wish').length);
  protected readonly firstName = this.session.recipientFirstName;

  protected money(cents: number) {
    return { amount: cents, currency: 'EUR' as const };
  }

  /** "De twee wensen worden gereserveerd …", or nothing to reserve with only own ideas. */
  protected readonly reservationText = computed(() => {
    const count = this.wishCount();
    const name = this.firstName();
    if (count === 0) return 'Er zit geen wens van de lijst in het cadeau, dus er wordt niets gereserveerd.';
    const what = count === 1 ? 'De wens wordt' : `De ${count} wensen worden`;
    const them = count === 1 ? 'hem' : 'ze';
    return `${what} gereserveerd voor deze zoektocht. Andere bezoekers van de lijst van ${name} zien ${them} als gereserveerd; ${name} zelf ziet niets.`;
  });

  protected async confirm(): Promise<void> {
    if (await this.session.choose()) this.modal.close();
    else this.modal.dismiss();
  }
}
