import { Component, Input, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { firstValueFrom } from 'rxjs';
import { Notifications } from 'src/app/core/notifications';
import type { ToastAction } from 'src/app/core/toaster';
import { ApiProblem } from 'src/app/core/api/api-problem';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import type { Schema } from 'src/app/core/api/api-types';
import { Wish, hasRole } from '../../wish';
import { WishesData } from '../../wishes-data';
import { GiftSearchSummary, daysUntilText, dutchDay, isRunning, occasionLabel, occasionOptions, phaseLabel } from '../../../gift-searches/gift-search';
import { GiftSearchesData } from '../../../gift-searches/gift-searches-data';
import { CursorPointer } from '../../../../shared/directives/cursor-pointer';


/**
 * "Reserveer": a reservation with handover date and occasion (sc-1892), which is a search with one participant
 * (sc-3658). When the viewer already has a running search for the recipient, the wish can be reserved as part of that
 * gift instead, or, while the search is `choosing`, go on its shortlist first (sc-3739). On their own list the receiver
 * reserves to say "I buy it myself" (sc-3759): no searches, and others see that the wish is taken.
 */
@Component({
    selector: 'gimmi-wish-reservation',
    templateUrl: './wish-reservation.html',
    styleUrls: ['./wish-reservation.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CursorPointer, FormField]
})
export class WishReservation {
  activeModal = inject(NgbActiveModal);
  private wishService = inject(WishesData);
  private notificationService = inject(Notifications);
  private giftSearches = inject(GiftSearchesData);
  private problems = inject(ProblemNotifier);
  private router = inject(Router);

  private readonly receiverId = signal<string | null>(null);
  private current: Wish;
  /** The viewer reserves a wish on their own list: they buy it themselves. */
  protected readonly forSelf = signal(false);

  /** Set by the opener after `open()`; the searches for the recipient load from it (not for your own list). */
  @Input() set wish(wish: Wish) {
    this.current = wish;
    const forSelf = !!wish && hasRole(wish, 'receiver');
    this.forSelf.set(forSelf);
    this.receiverId.set(forSelf ? null : wish?.receiver?.id ?? null);
  }
  get wish(): Wish {
    return this.current;
  }

  private readonly searchPage = this.giftSearches.forRecipient(() => this.receiverId());
  /** The viewer's running searches for the recipient (own reservations included), soonest handover first. */
  protected readonly searches = computed(() =>
    (this.searchPage.hasValue() ? this.searchPage.value()?.items ?? [] : []).filter(isRunning));
  protected readonly adding = signal(false);
  /** The occasion stays empty (`''`) until the visitor picks one. */
  protected readonly reservation = signal({
    handoverDate: new Date().toISOString().substring(0, 10),
    reason: '' as Schema<'Occasion'> | ''
  });
  protected readonly reservationForm = form(this.reservation, path => {
    required(path.handoverDate, { message: 'De overhandigingsdatum is een verplicht veld.' });
    required(path.reason, { message: 'De gelegenheid is een verplicht veld.' });
  });
  /** The occasions of the contract with their label; an unknown value from the server counts as `other`. */
  readonly reasonOptions = occasionOptions;

  /** "Verjaardag · 14 februari", with how far off it is. */
  protected searchLabel(search: GiftSearchSummary): string {
    return `${occasionLabel(search.occasion)} · ${dutchDay(search.handoverDate, 'day-month')}`;
  }
  protected readonly daysUntilText = daysUntilText;
  protected readonly phaseLabel = phaseLabel;

  /** Reserves the wish as part of the gift of a running search; the search gives the handover date and occasion. */
  protected reserveInSearch(search: GiftSearchSummary): void {
    const reservation = { handoverDate: search.handoverDate, occasion: search.occasion, giftSearchId: search.id };
    this.wishService.addReservation(this.wish, reservation).subscribe(wish =>
      this.notificationService.showNotification(`${wish.title} is gereserveerd voor je zoektocht.`, 'success', 'Gereserveerd',
        this.toSearch(search)));
    this.activeModal.close();
  }

  private toSearch(search: GiftSearchSummary): ToastAction {
    return { label: 'Naar de zoektocht', run: (): void => void this.router.navigate(['/gifts', search.id]) };
  }

  /** Puts the wish on the shortlist of an existing search instead of reserving it. */
  protected async addToSearch(search: GiftSearchSummary): Promise<void> {
    this.adding.set(true);
    try {
      await firstValueFrom(this.giftSearches.addWish(search.id, this.wish.id));
    } catch (error) {
      const problem = ApiProblem.of(error);
      if (problem) {
        this.problems.show(problem);
      } else {
        console.error(error);
        this.notificationService.showNotification('Dit lukt nu niet. Probeer het straks opnieuw.', 'error');
      }
      return;
    } finally {
      this.adding.set(false);
    }
    this.notificationService.showNotification(`${this.wish.title} staat op de shortlist van je zoektocht.`, 'success', 'Op de shortlist',
      this.toSearch(search));
    this.activeModal.close();
  }

  protected saveReservation(event: Event): Promise<boolean> {
    event.preventDefault();
    return submit(this.reservationForm, async () => {
      const { handoverDate, reason } = this.reservation();
      const message = this.forSelf()
        ? (title: string) => `${title} is gereserveerd. Anderen zien dat iemand dit cadeau al koopt.`
        : (title: string) => `Wens ${title} is gereserveerd. U hoeft dit perfecte cadeau enkel nog te kopen en af te geven!`;
      this.wishService.addReservation(this.wish, { handoverDate, occasion: reason as Schema<'Occasion'> }).subscribe(wish =>
        this.notificationService.showNotification(message(wish.title), 'success', 'Gereserveerd'));
      this.activeModal.close();
    });
  }

}
