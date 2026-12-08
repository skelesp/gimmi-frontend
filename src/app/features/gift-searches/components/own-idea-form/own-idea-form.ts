import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form, maxLength, required, submit, validate } from '@angular/forms/signals';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { eurosToCents } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';

const maxPriceCents = 100_000_000;

/** A link as typed ("bol.com/x") to an absolute address; `null` when it is no web address. */
export function ideaUrl(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

/** "Eigen cadeau-idee" (sc-3644): what, about how much and a link; only the participants see it. */
@Component({
  selector: 'gimmi-own-idea-form',
  templateUrl: './own-idea-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField]
})
export class OwnIdeaForm {
  protected readonly modal = inject(NgbActiveModal);
  private session = inject(GiftSearchSession);

  protected readonly recipientFirstName = this.session.recipientFirstName;
  protected readonly saving = signal(false);
  protected readonly fields = signal({ title: '', price: '', url: '' });
  protected readonly ideaForm = form(this.fields, path => {
    required(path.title, { message: 'Zeg wat het is.' });
    validate(path.title, ({ value }) => value() && !value().trim() ? { kind: 'blank', message: 'Zeg wat het is.' } : undefined);
    maxLength(path.title, 200, { message: 'Hou het korter (hoogstens 200 tekens).' });
    validate(path.price, ({ value }) => {
      if (!value().trim()) return undefined;
      const cents = eurosToCents(value());
      if (cents === null) return { kind: 'amount', message: 'Geef een bedrag in euro, bijvoorbeeld 25 of 24,99.' };
      return cents > maxPriceCents ? { kind: 'max', message: 'Dit bedrag is te groot.' } : undefined;
    });
    validate(path.url, ({ value }) =>
      value().trim() && !ideaUrl(value()) ? { kind: 'url', message: 'Dit is geen webadres.' } : undefined);
  });

  protected save(event: Event): Promise<boolean> {
    event.preventDefault();
    return submit(this.ideaForm, async () => {
      const fields = this.fields();
      this.saving.set(true);
      try {
        const added = await this.session.addOwnIdea({
          title: fields.title.trim(),
          priceCents: eurosToCents(fields.price),
          url: ideaUrl(fields.url)
        });
        if (added) this.modal.close();
      } finally {
        this.saving.set(false);
      }
    });
  }
}
