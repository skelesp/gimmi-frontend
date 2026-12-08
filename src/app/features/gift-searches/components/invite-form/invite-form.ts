import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { AuthStore } from '../../../../core/auth/auth-store';
import { Notifications } from '../../../../core/notifications';
import { PersonPicker } from '../../../people/components/person-picker/person-picker';
import { PersonRef } from '../../../people/service/people';
import { GiftSearchSession } from '../../gift-search-session';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * "Uitnodigen" (sc-3644): someone on Gimmi by name, or someone without an account by e-mail address. A person on Gimmi
 * searches along at once; an address gets an invitation.
 */
@Component({
  selector: 'gimmi-invite-form',
  template: `
    <div class="modal-header">
      <h2 class="modal-title h5">Wie zoekt mee?</h2>
      <button type="button" class="btn-close" aria-label="Sluiten" (click)="modal.dismiss()"></button>
    </div>
    <div class="modal-body">
      <label class="form-label" for="inviteSearch">Zoek iemand op naam of geef een e-mailadres</label>
      <gimmi-person-picker inputId="inviteSearch" [exclude]="exclude()" ariaDescribedBy="inviteHelp"
        (picked)="invitePerson($event)" (notFound)="inviteAddress($event)" />
      @if (error(); as error) {
        <small class="text-danger d-block" role="alert">{{ error }}</small>
      }
      <p class="form-text mb-0" id="inviteHelp">Wie meezoekt, ziet de shortlist en stemt mee. {{ recipientFirstName() }} ziet niets.</p>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" (click)="modal.dismiss()">Annuleer</button>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PersonPicker]
})
export class InviteForm {
  protected readonly modal = inject(NgbActiveModal);
  private session = inject(GiftSearchSession);
  private notifications = inject(Notifications);
  private readonly user = inject(AuthStore).user;

  protected readonly recipientFirstName = this.session.recipientFirstName;
  protected readonly error = signal<string | null>(null);
  /** Who cannot be added: who already takes part, and the recipient. */
  protected readonly exclude = computed(() => {
    const search = this.session.search();
    return [
      search?.recipient.person?.id,
      ...(search?.participants.map(participant => participant.person?.id) ?? [])
    ].filter((id): id is string => !!id);
  });

  protected async invitePerson(person: PersonRef): Promise<void> {
    if (await this.session.invite({ personId: person.id })) {
      this.notifications.showNotification(`${person.firstName} zoekt nu mee.`, 'success');
      this.modal.close();
    }
  }

  protected async inviteAddress(term: string): Promise<void> {
    const address = term.trim().toLowerCase();
    if (!emailPattern.test(address)) {
      this.error.set(`Niemand gevonden voor “${term}”. Met een e-mailadres nodig je iemand zonder Gimmi uit.`);
      return;
    }
    const taken = address === this.user()?.email.toLowerCase()
      || this.session.search()?.participants.some(participant => participant.email?.toLowerCase() === address);
    if (taken) {
      this.error.set('Deze persoon zoekt al mee.');
      return;
    }
    this.error.set(null);
    if (await this.session.invite({ email: address })) {
      this.notifications.showNotification(`We stuurden een uitnodiging naar ${address}.`, 'success');
      this.modal.close();
    }
  }
}
