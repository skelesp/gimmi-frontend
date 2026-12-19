import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, required, submit, validate } from '@angular/forms/signals';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import type { Schema } from '../../../../core/api/api-types';
import { Notifications } from '../../../../core/notifications';
import { Occasion, centsToEuros, eurosToCents, occasionOptions } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';

const maxBudgetCents = 100_000_000;

function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().substring(0, 10);
}

/**
 * "Zoektocht wijzigen" (sc-3771): every participant may change the occasion, the handover date and the budget until the
 * gift is handed over. Only what changed goes to the server, so an overdue date that stays as it is does not block a new
 * budget.
 */
@Component({
  selector: 'gimmi-edit-gift-search',
  template: `
    <form novalidate (submit)="save($event)">
      <div class="modal-header">
        <h2 class="modal-title h5">Zoektocht wijzigen</h2>
        <button type="button" class="btn-close" aria-label="Sluiten" (click)="modal.dismiss()"></button>
      </div>
      <div class="modal-body">
        <div class="mb-3">
          <label class="form-label" for="editOccasion">Gelegenheid</label>
          <select id="editOccasion" class="form-select" [formField]="detailsForm.occasion">
            @for (option of occasions; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </div>
        <div class="mb-3">
          <label class="form-label" for="editHandoverDate">Datum van afgifte</label>
          <input id="editHandoverDate" type="date" class="form-control" [formField]="detailsForm.handoverDate">
          @if (detailsForm.handoverDate().touched() && detailsForm.handoverDate().invalid()) {
            <small class="text-danger d-block" role="alert">{{ detailsForm.handoverDate().errors()[0].message }}</small>
          }
        </div>
        <div>
          <label class="form-label" for="editBudget">Totaal budget <span class="text-muted">(optioneel)</span></label>
          <div class="input-group">
            <span class="input-group-text">€</span>
            <input id="editBudget" type="text" inputmode="decimal" class="form-control" autocomplete="off"
              aria-describedby="editBudgetHelp" [formField]="detailsForm.budget">
          </div>
          @if (detailsForm.budget().touched() && detailsForm.budget().invalid()) {
            <small class="text-danger d-block" role="alert">{{ detailsForm.budget().errors()[0].message }}</small>
          }
          <p class="form-text mb-0" id="editBudgetHelp">Laat leeg voor een zoektocht zonder budget.</p>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" (click)="modal.dismiss()">Annuleer</button>
        <button type="submit" class="btn btn-danger" [disabled]="saving()">Bewaar</button>
      </div>
    </form>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField]
})
export class EditGiftSearch {
  protected readonly modal = inject(NgbActiveModal);
  private session = inject(GiftSearchSession);
  private notifications = inject(Notifications);

  protected readonly occasions = occasionOptions;
  protected readonly saving = signal(false);

  private readonly current = (() => {
    const search = this.session.search();
    return {
      occasion: (search?.occasion ?? 'other') as Occasion,
      handoverDate: search?.handoverDate ?? '',
      budget: search?.budget ? centsToEuros(search.budget.amount) : ''
    };
  })();
  protected readonly details = signal({ ...this.current });
  protected readonly detailsForm = form(this.details, path => {
    required(path.handoverDate, { message: 'Kies de datum waarop je het cadeau geeft.' });
    validate(path.handoverDate, ({ value }) =>
      value() && value() !== this.current.handoverDate && value() < today()
        ? { kind: 'past', message: 'Deze datum ligt in het verleden.' }
        : undefined);
    validate(path.budget, ({ value }) => {
      if (!value().trim()) return undefined;
      const cents = eurosToCents(value());
      if (cents === null) return { kind: 'amount', message: 'Geef een bedrag in euro, bijvoorbeeld 150 of 149,50.' };
      return cents > maxBudgetCents ? { kind: 'max', message: 'Dit bedrag is te groot.' } : undefined;
    });
  });

  protected save(event: Event): Promise<boolean> {
    event.preventDefault();
    return submit(this.detailsForm, async () => {
      const change = this.change();
      if (Object.keys(change).length === 0) {
        this.modal.close();
        return;
      }
      this.saving.set(true);
      try {
        if (await this.session.updateDetails(change)) {
          this.modal.close();
          this.notifications.showNotification('De zoektocht is aangepast.', 'success');
        }
      } finally {
        this.saving.set(false);
      }
    });
  }

  /** Only the fields that differ from the search as it was opened. */
  private change(): Pick<Schema<'GiftSearchUpdate'>, 'occasion' | 'handoverDate' | 'budget'> {
    const { occasion, handoverDate, budget } = this.details();
    const change: Pick<Schema<'GiftSearchUpdate'>, 'occasion' | 'handoverDate' | 'budget'> = {};
    if (occasion !== this.current.occasion) change.occasion = occasion;
    if (handoverDate !== this.current.handoverDate) change.handoverDate = handoverDate;
    const before = eurosToCents(this.current.budget);
    const after = budget.trim() ? eurosToCents(budget) : null;
    if (after !== before) change.budget = after === null ? null : { amount: after, currency: 'EUR' };
    return change;
  }
}
