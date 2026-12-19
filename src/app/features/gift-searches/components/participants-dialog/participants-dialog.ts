import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { Notifications } from '../../../../core/notifications';
import { GiftSearchParticipant, participantName } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';

/**
 * "Wie zoekt mee" (sc-3771): the participants of the search. Every participant may remove another one until the gift is
 * handed over (decision 19 of epic 1401), never the owner; leaving yourself is not done here. Removing asks first, in
 * the row itself. The window stays open, so several can go one after the other.
 */
@Component({
  selector: 'gimmi-participants-dialog',
  template: `
    <div class="modal-header">
      <h2 class="modal-title h5">Wie zoekt mee</h2>
      <button type="button" class="btn-close" aria-label="Sluiten" (click)="modal.dismiss()"></button>
    </div>
    <div class="modal-body">
      <ul class="list-group">
        @for (participant of participants(); track participant.id) {
          <li class="list-group-item">
            <div class="d-flex align-items-center gap-2">
              <div class="flex-grow-1 min-w-0">
                <span class="fw-semibold">{{ name(participant) }}</span>
                @if (participant.id === viewerId()) { <span class="text-muted"> (jij)</span> }
                <div class="small text-muted">
                  @if (participant.role === 'owner') { Startte de zoektocht }
                  @else if (participant.status === 'invited') { Uitgenodigd, nog niet op Gimmi }
                  @else { Zoekt mee }
                </div>
              </div>
              @if (removable(participant) && confirming() !== participant.id) {
                <button type="button" class="btn btn-link btn-sm text-danger" [attr.aria-label]="name(participant) + ' verwijderen'"
                  (click)="confirming.set(participant.id)">Verwijderen</button>
              }
            </div>
            @if (confirming() === participant.id) {
              <div class="confirm mt-2" role="group" [attr.aria-label]="name(participant) + ' verwijderen?'">
                <p class="small mb-2">
                  {{ name(participant) }} ziet de zoektocht niet meer. Wat die toevoegde, stemde of kocht, blijft.
                </p>
                <div class="d-flex gap-2 justify-content-end">
                  <button type="button" class="btn btn-outline-secondary btn-sm" (click)="confirming.set(null)">Nee</button>
                  <button type="button" class="btn btn-danger btn-sm" [disabled]="session.busy()" (click)="remove(participant)">Ja, verwijder</button>
                </div>
              </div>
            }
          </li>
        }
      </ul>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" (click)="modal.close()">Sluiten</button>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ParticipantsDialog {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly session = inject(GiftSearchSession);
  private notifications = inject(Notifications);

  protected readonly participants = computed(() => this.session.search()?.participants ?? []);
  protected readonly viewerId = computed(() => this.session.search()?.viewer.participantId ?? null);
  /** The participant whose removal is being confirmed. */
  protected readonly confirming = signal<string | null>(null);
  protected readonly name = participantName;

  protected removable(participant: GiftSearchParticipant): boolean {
    return !!this.session.search()?.viewer.can.removeParticipant && participant.role !== 'owner' && participant.id !== this.viewerId();
  }

  protected async remove(participant: GiftSearchParticipant): Promise<void> {
    const name = participantName(participant);
    if (await this.session.removeParticipant(participant.id)) {
      this.notifications.showNotification(`${name} zoekt niet meer mee.`, 'success');
    }
    this.confirming.set(null);
  }
}
