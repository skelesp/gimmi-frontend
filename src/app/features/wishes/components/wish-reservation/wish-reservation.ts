import { Component, Input, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { firstValueFrom } from 'rxjs';
import { Notifications } from 'src/app/core/notifications';
import { ApiProblem } from 'src/app/core/api/api-problem';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import type { Schema } from 'src/app/core/api/api-types';
import { Wish } from '../../wish';
import { WishesData } from '../../wishes-data';
import { GiftSearchSummary, daysUntilText, dutchDay, occasionLabel, occasionOptions } from '../../../gift-searches/gift-search';
import { GiftSearchesData } from '../../../gift-searches/gift-searches-data';
import { CursorPointer } from '../../../../shared/directives/cursor-pointer';


/**
 * "Reserveer": a reservation with handover date and occasion (sc-1892), which is a search with one participant
 * (sc-3658). When the viewer already searches a gift for the recipient, the wish can go on the shortlist of that
 * search instead (sc-3739); only a search in `choosing` takes ideas.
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

  /** Set by the opener after `open()`; the searches for the recipient load from it. */
  @Input() set wish(wish: Wish) {
    this.current = wish;
    this.receiverId.set(wish?.receiver?.id ?? null);
  }
  get wish(): Wish {
    return this.current;
  }

  private readonly searchPage = this.giftSearches.forRecipient(() => this.receiverId());
  /** The viewer's searches for the recipient that still take ideas, soonest handover first (the server sorts). */
  protected readonly searches = computed(() =>
    (this.searchPage.hasValue() ? this.searchPage.value()?.items ?? [] : []).filter(search => search.phase === 'choosing'));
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
    this.notificationService.showNotification(`${this.wish.title} staat op de shortlist van je zoektocht.`, 'success', 'Op de shortlist', {
      label: 'Naar de zoektocht',
      run: () => void this.router.navigate(['/gifts', search.id])
    });
    this.activeModal.close();
  }

  protected saveReservation(event: Event): Promise<boolean> {
    event.preventDefault();
    return submit(this.reservationForm, async () => {
      const { handoverDate, reason } = this.reservation();
      this.wishService.addReservation(this.wish, { handoverDate, occasion: reason as Schema<'Occasion'> }).subscribe(wish =>
        this.notificationService.showNotification(
          `Wens ${wish.title} is gereserveerd. U hoeft dit perfecte cadeau enkel nog te kopen en af te geven!`,
          'success',
          'Gereserveerd'
        ));
      this.activeModal.close();
    });
  }

}
