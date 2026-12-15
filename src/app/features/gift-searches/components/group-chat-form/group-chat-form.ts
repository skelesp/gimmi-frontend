import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, maxLength, submit, validate } from '@angular/forms/signals';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { Notifications } from '../../../../core/notifications';
import { GiftSearchSession } from '../../gift-search-session';

/** A group chat link as pasted, or `null` when it is no https address (the server accepts only https). */
export function groupChatUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!/^https:\/\//i.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * "Groepsgesprek" (sc-3668): a participant pastes the link of an existing group (WhatsApp, Messenger, …), so the others
 * find it on the page. Only a link: Gimmi shows a button, nothing of the chat itself.
 */
@Component({
  selector: 'gimmi-group-chat-form',
  template: `
    <form novalidate (submit)="save($event)">
      <div class="modal-header">
        <h2 class="modal-title h5">Groepsgesprek koppelen</h2>
        <button type="button" class="btn-close" aria-label="Sluiten" (click)="modal.dismiss()"></button>
      </div>
      <div class="modal-body">
        <label class="form-label" for="groupChatUrl">Link naar de groep</label>
        <input id="groupChatUrl" type="url" inputmode="url" class="form-control" autocomplete="off"
          placeholder="https://chat.whatsapp.com/…" aria-describedby="groupChatHelp" [formField]="chatForm.url">
        @if (chatForm.url().touched() && chatForm.url().invalid()) {
          <small class="text-danger d-block" role="alert">{{ chatForm.url().errors()[0].message }}</small>
        }
        <p class="form-text mb-0" id="groupChatHelp">
          Heb je al een groep in WhatsApp, Messenger of een andere app? Plak de uitnodigingslink, dan vinden de anderen
          hem hier. {{ recipientFirstName() }} ziet niets.
        </p>
      </div>
      <div class="modal-footer">
        @if (linked) {
          <button type="button" class="btn btn-link text-danger me-auto" [disabled]="saving()" (click)="remove()">Link weghalen</button>
        }
        <button type="button" class="btn btn-secondary" (click)="modal.dismiss()">Annuleer</button>
        <button type="submit" class="btn btn-danger" [disabled]="saving()">Bewaar</button>
      </div>
    </form>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField]
})
export class GroupChatForm {
  protected readonly modal = inject(NgbActiveModal);
  private session = inject(GiftSearchSession);
  private notifications = inject(Notifications);

  protected readonly recipientFirstName = this.session.recipientFirstName;
  protected readonly linked = !!this.session.search()?.groupChatUrl;
  protected readonly saving = signal(false);
  protected readonly fields = signal({ url: this.session.search()?.groupChatUrl ?? '' });
  protected readonly chatForm = form(this.fields, path => {
    validate(path.url, ({ value }) => {
      if (!value().trim()) return { kind: 'required', message: 'Plak de link naar de groep.' };
      return groupChatUrl(value()) ? undefined : { kind: 'url', message: 'Dit is geen link die met https:// begint.' };
    });
    maxLength(path.url, 2048, { message: 'Deze link is te lang.' });
  });

  protected save(event: Event): Promise<boolean> {
    event.preventDefault();
    return submit(this.chatForm, async () => {
      if (await this.store(groupChatUrl(this.fields().url))) {
        this.notifications.showNotification('De groep is gekoppeld aan de zoektocht.', 'success');
      }
    });
  }

  protected async remove(): Promise<void> {
    if (await this.store(null)) this.notifications.showNotification('De link naar de groep is weg.', 'success');
  }

  private async store(url: string | null): Promise<boolean> {
    this.saving.set(true);
    try {
      const saved = await this.session.setGroupChat(url);
      if (saved) this.modal.close();
      return saved;
    } finally {
      this.saving.set(false);
    }
  }
}
