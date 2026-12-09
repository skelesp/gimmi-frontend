import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faLock } from '@fortawesome/free-solid-svg-icons';
import { AuthStore } from '../../../../core/auth/auth-store';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftIdea, daysUntilText, dutchDay } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { Thumb } from '../thumb/thumb';

/**
 * The phases Kopen and Afgeven (sc-3652, decisions 14 and 15 of epic 1401): per part of the gift who buys it ("Ik koop
 * het", "Gekocht", "Aankoop annuleren"); when everything is bought the search goes to Afgeven by itself, where "Het
 * cadeau is afgegeven" closes it. "Keuze wijzigen" goes back to Kiezen; bought parts stay in the gift.
 */
type Purchase = NonNullable<GiftIdea['purchase']>;

@Component({
  selector: 'gimmi-gift-purchases',
  templateUrl: './gift-purchases.html',
  styleUrl: './gift-purchases.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe, FaIconComponent, Thumb]
})
export class GiftPurchases {
  protected readonly session = inject(GiftSearchSession);
  private readonly me = inject(AuthStore).user;

  protected readonly icons = { check: faCheck, lock: faLock };
  protected readonly search = this.session.search;
  protected readonly gift = this.session.gift;
  protected readonly total = this.session.giftTotal;
  protected readonly boughtCount = computed(() => this.gift().filter(idea => idea.purchase?.bought).length);
  protected readonly countdown = daysUntilText;

  protected readonly day = dutchDay;

  protected money(cents: number) {
    return { amount: cents, currency: 'EUR' as const };
  }

  /** "jou" for the viewer, else the first name of the buyer. */
  protected buyer(purchase: Purchase): string {
    return purchase.buyer.id === this.me()?.id ? 'jou' : purchase.buyer.firstName;
  }

  /** "Jij koopt het" or "Els koopt het". */
  protected takenOnText(purchase: Purchase): string {
    const name = this.buyer(purchase);
    return name === 'jou' ? 'Jij koopt het' : `${name} koopt het`;
  }

  protected takeOn(idea: GiftIdea): void {
    void this.session.purchase(idea, false);
  }

  protected bought(idea: GiftIdea): void {
    void this.session.purchase(idea, true);
  }

  protected cancel(idea: GiftIdea): void {
    void this.session.cancelPurchase(idea);
  }

  protected reopen(): void {
    void this.session.reopenChoice();
  }

  protected handOver(): void {
    void this.session.handOver();
  }
}
