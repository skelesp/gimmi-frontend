import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormField, email, form, required, submit, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { ApiProblem } from '../../../../core/api/api-problem';
import { ProblemNotifier } from '../../../../core/api/problem-notifier';
import { AuthStore } from '../../../../core/auth/auth-store';
import { Notifications } from '../../../../core/notifications';
import { PersonPicker } from '../../../people/components/person-picker/person-picker';
import { People, PersonRef } from '../../../people/service/people';
import { GiftSearchDraft, Occasion, eurosToCents, occasionOptions } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';

/** Someone who searches along, as a chip in "Wie zoekt mee?". */
export type ParticipantChip = { personId: string; label: string } | { email: string; label: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The viewer is the first participant; the contract allows 20.
const maxParticipants = 19;
const maxBudgetCents = 100_000_000;

function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().substring(0, 10);
}

/** "Nieuwe zoektocht" (sc-3639): for whom, the occasion, the handover date, a budget and who searches along. */
@Component({
  selector: 'gimmi-new-gift-search',
  templateUrl: './new-gift-search.html',
  styleUrl: './new-gift-search.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormField, FaIconComponent, PersonPicker]
})
export class NewGiftSearch {
  private data = inject(GiftSearchesData);
  private router = inject(Router);
  private location = inject(Location);
  private problems = inject(ProblemNotifier);
  private notifications = inject(Notifications);
  private readonly user = inject(AuthStore).user;

  protected readonly backIcon = faChevronLeft;
  protected readonly removeIcon = faXmark;
  protected readonly occasions = occasionOptions;
  protected readonly today = today();

  // "Zoek samen een cadeau voor Jan" opens this page with `?for=<personId>`.
  private readonly forId = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(params => params.get('for'))));
  private readonly prefill = inject(People).profile(this.forId);

  /** The recipient on Gimmi; filled in from `?for=` (never the viewer), or picked. */
  protected readonly recipient = linkedSignal<PersonRef | null>(() => {
    const profile = this.prefill.hasValue() ? this.prefill.value() : undefined;
    return profile && !profile.viewer.isSelf ? { id: profile.id, firstName: profile.firstName, lastName: profile.lastName } : null;
  });
  protected readonly prefillLoading = this.prefill.isLoading;
  /** The recipient is not on Gimmi: name and address instead of a person. */
  protected readonly withoutAccount = signal(false);
  protected readonly recipientError = signal<string | null>(null);
  protected readonly participants = signal<ParticipantChip[]>([]);
  protected readonly participantError = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly details = signal({
    recipientName: '',
    recipientEmail: '',
    occasion: '' as Occasion | '',
    handoverDate: '',
    budget: ''
  });
  protected readonly detailsForm = form(this.details, path => {
    required(path.recipientName, { message: 'Geef de naam.', when: () => this.withoutAccount() });
    required(path.recipientEmail, { message: 'Geef het e-mailadres.', when: () => this.withoutAccount() });
    email(path.recipientEmail, { message: 'Geef een geldig e-mailadres.', when: () => this.withoutAccount() });
    required(path.occasion, { message: 'Kies een gelegenheid.' });
    required(path.handoverDate, { message: 'Kies de datum waarop je het cadeau geeft.' });
    validate(path.handoverDate, ({ value }) =>
      value() && value() < today() ? { kind: 'past', message: 'Deze datum ligt in het verleden.' } : undefined);
    validate(path.budget, ({ value }) => {
      if (!value().trim()) return undefined;
      const cents = eurosToCents(value());
      if (cents === null) return { kind: 'amount', message: 'Geef een bedrag in euro, bijvoorbeeld 150 of 149,50.' };
      return cents > maxBudgetCents ? { kind: 'max', message: 'Dit bedrag is te groot.' } : undefined;
    });
  });

  /** Ids the pickers leave out: the viewer, the recipient and who is already in "Wie zoekt mee?". */
  protected readonly recipientExclude = computed(() => [this.user()?.id].filter(id => !!id));
  protected readonly participantExclude = computed(() => [
    this.user()?.id,
    this.recipient()?.id,
    ...this.participants().map(chip => 'personId' in chip ? chip.personId : undefined)
  ].filter(id => !!id));

  protected pickRecipient(person: PersonRef) {
    this.recipient.set(person);
    this.withoutAccount.set(false);
    this.recipientError.set(null);
    // Someone who searches along cannot be the recipient.
    this.participants.update(chips => chips.filter(chip => !('personId' in chip) || chip.personId !== person.id));
  }

  /** Nobody on Gimmi fits: continue with name and address, filled in with what was typed. */
  protected recipientNotFound(term: string) {
    this.useWithoutAccount();
    this.details.update(details => emailPattern.test(term)
      ? { ...details, recipientEmail: term }
      : { ...details, recipientName: term });
  }

  protected useWithoutAccount() {
    this.recipient.set(null);
    this.withoutAccount.set(true);
    this.recipientError.set(null);
  }

  protected changeRecipient() {
    this.recipient.set(null);
    this.withoutAccount.set(false);
  }

  protected addParticipant(person: PersonRef) {
    this.addChip({ personId: person.id, label: `${person.firstName} ${person.lastName}` });
  }

  /** Someone not found by name: an address invites them; anything else is not enough. */
  protected participantNotFound(term: string) {
    const address = term.trim().toLowerCase();
    if (!emailPattern.test(address)) {
      this.participantError.set(`Niemand gevonden voor “${term}”. Met een e-mailadres nodig je iemand zonder Gimmi uit.`);
      return;
    }
    if (address === this.user()?.email.toLowerCase()) {
      this.participantError.set('Jij zoekt al mee.');
      return;
    }
    if (this.participants().some(chip => 'email' in chip && chip.email === address)) return;
    this.addChip({ email: address, label: address });
  }

  protected removeParticipant(chip: ParticipantChip) {
    this.participants.update(chips => chips.filter(other => other !== chip));
  }

  private addChip(chip: ParticipantChip) {
    if (this.participants().length >= maxParticipants) {
      this.participantError.set(`Er kunnen hoogstens ${maxParticipants + 1} mensen meezoeken.`);
      return;
    }
    this.participantError.set(null);
    this.participants.update(chips => [...chips, chip]);
  }

  protected back() {
    this.location.back();
  }

  protected start(event: Event): Promise<boolean> {
    event.preventDefault();
    const recipientChosen = !!this.recipient() || this.withoutAccount();
    this.recipientError.set(recipientChosen ? null : 'Kies voor wie je een cadeau zoekt.');
    return submit(this.detailsForm, async () => {
      if (!recipientChosen) return;
      this.saving.set(true);
      try {
        const search = await firstValueFrom(this.data.create(this.draft()));
        await this.router.navigate(['/gifts', search.id]);
        this.notifications.showNotification('Zoektocht aangemaakt. Begin je shortlist.', 'success');
      } catch (error) {
        this.report(error);
      } finally {
        this.saving.set(false);
      }
    });
  }

  private draft(): GiftSearchDraft {
    const details = this.details();
    const person = this.recipient();
    return {
      recipient: person ? { personId: person.id } : { name: details.recipientName.trim(), email: details.recipientEmail.trim() },
      occasion: details.occasion as Occasion,
      handoverDate: details.handoverDate,
      budgetCents: eurosToCents(details.budget),
      participants: this.participants().map(chip => 'personId' in chip ? { personId: chip.personId } : { email: chip.email })
    };
  }

  private report(error: unknown) {
    const problem = ApiProblem.of(error);
    if (!problem) {
      console.error(error);
      this.notifications.showNotification('Starten lukt nu niet. Probeer het straks opnieuw.', 'error');
    } else if (problem.code === 'recipient-is-self') {
      this.recipientError.set('Je kan geen zoektocht voor jezelf starten.');
    } else if (problem.status === 429) {
      const minutes = Math.max(1, Math.ceil((problem.retryAfter ?? 60) / 60));
      this.notifications.showNotification(
        `Je stuurde net veel uitnodigingen. Probeer het over ${minutes} ${minutes === 1 ? 'minuut' : 'minuten'} opnieuw.`, 'error');
    } else {
      this.problems.show(problem);
    }
  }
}
