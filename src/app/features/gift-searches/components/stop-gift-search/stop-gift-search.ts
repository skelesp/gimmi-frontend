import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { GiftSearchSession } from '../../gift-search-session';

/**
 * "Zoektocht stopzetten?" (sc-3731): what stopping does before the owner confirms. The search is gone for everyone, the
 * shortlist and the votes with it, and its reservation lapses (a reservation is a search, sc-3658). It cannot be undone.
 */
@Component({
  selector: 'gimmi-stop-gift-search',
  templateUrl: './stop-gift-search.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StopGiftSearch {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly session = inject(GiftSearchSession);
  private router = inject(Router);

  protected readonly firstName = this.session.recipientFirstName;

  /** "De zoektocht verdwijnt ook voor de 2 andere deelnemers.", or nothing when the viewer searches alone. */
  protected readonly othersText = computed(() => {
    const others = (this.session.search()?.participants.length ?? 1) - 1;
    if (others <= 0) return '';
    return others === 1
      ? 'De zoektocht verdwijnt ook voor de andere deelnemer.'
      : `De zoektocht verdwijnt ook voor de ${others} andere deelnemers.`;
  });

  /** From buying on the gift is reserved; while choosing nothing is reserved yet. */
  protected readonly reserved = computed(() => {
    const phase = this.session.search()?.phase;
    return !!phase && phase !== 'choosing';
  });

  protected async confirm(): Promise<void> {
    if (!(await this.session.stop())) {
      this.modal.dismiss();
      return;
    }
    this.modal.close();
    await this.router.navigateByUrl('/gifts');
  }
}
