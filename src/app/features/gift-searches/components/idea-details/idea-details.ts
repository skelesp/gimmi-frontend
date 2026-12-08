import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faThumbsDown, faThumbsUp } from '@fortawesome/free-solid-svg-icons';
import { AuthStore } from '../../../../core/auth/auth-store';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearchSession } from '../../gift-search-session';
import { Thumb } from '../thumb/thumb';

/** "Idee bekijken" (sc-3644): the photo, where the idea comes from, who put it there and who voted how. */
@Component({
  selector: 'gimmi-idea-details',
  templateUrl: './idea-details.html',
  styleUrl: './idea-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, EurosPipe, FaIconComponent, RouterLink, Thumb]
})
export class IdeaDetails {
  protected readonly modal = inject(NgbActiveModal);
  protected readonly session = inject(GiftSearchSession);

  readonly ideaId = signal<string | null>(null);

  protected readonly icons = { up: faThumbsUp, down: faThumbsDown };
  /** The idea as the shortlist has it now; `null` once it is gone (also when someone else removed it). */
  protected readonly idea = computed(() => this.session.ideas().find(idea => idea.id === this.ideaId()) ?? null);
  protected readonly canRemove = computed(() => !!this.session.can()?.addIdea);
  protected readonly canVote = computed(() => !!this.session.can()?.vote);
  protected readonly up = computed(() => this.names(1));
  protected readonly down = computed(() => this.names(-1));
  /** Invited people who did not join yet: they cannot vote. */
  protected readonly invited = computed(() =>
    this.session.search()?.participants.filter(participant => participant.status === 'invited').length ?? 0);

  private readonly me = inject(AuthStore).user;

  /** "Jij, Els": the names of who voted this way, the viewer first as "Jij". */
  private names(value: 1 | -1): string {
    const votes = this.idea()?.votes.filter(vote => vote.value === value) ?? [];
    const me = this.me()?.id;
    return votes
      .sort((a, b) => Number(b.person.id === me) - Number(a.person.id === me))
      .map(vote => vote.person.id === me ? 'Jij' : vote.person.firstName)
      .join(', ');
  }

  protected addedBy(): string {
    const idea = this.idea();
    if (!idea) return '';
    return idea.addedBy.id === this.me()?.id ? 'jou' : idea.addedBy.firstName;
  }

  protected async remove(): Promise<void> {
    const idea = this.idea();
    if (idea && await this.session.removeIdea(idea)) this.modal.close();
  }
}
