import { ChangeDetectionStrategy, Component, Injector, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faThumbsDown as faThumbsDownOutline, faThumbsUp as faThumbsUpOutline } from '@fortawesome/free-regular-svg-icons';
import { faGift, faListUl, faPlus, faThumbsDown, faThumbsUp, faXmark } from '@fortawesome/free-solid-svg-icons';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftIdea, isLocked, wishDragType } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { GiftBar } from '../gift-bar/gift-bar';
import { IdeaDetails } from '../idea-details/idea-details';
import { OwnIdeaForm } from '../own-idea-form/own-idea-form';
import { Thumb } from '../thumb/thumb';

/**
 * The shortlist of the phase Kiezen (sc-3644): one line per idea with photo, title, price and the thumbs (from 2
 * participants on), sorted on thumbs up minus down. A tap opens "Idee bekijken"; on desktop ✕ is on the tile too.
 * Adding: "Uit de wenslijst" (`openWishes`, phone) and "Eigen idee"; on desktop also by dropping a wish here.
 * The tick puts an idea in the gift, with the budget bar and "Kies dit cadeau" below the list (sc-3652).
 */
@Component({
  selector: 'gimmi-shortlist',
  templateUrl: './shortlist.html',
  styleUrl: './shortlist.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, EurosPipe, FaIconComponent, GiftBar, Thumb]
})
export class Shortlist {
  protected readonly session = inject(GiftSearchSession);
  private modals = inject(NgbModal);
  private injector = inject(Injector);

  /** "Uit de wenslijst": the page opens the panel with the wish list (phone and tablet). */
  readonly openWishes = output<void>();

  protected readonly icons = {
    list: faListUl, plus: faPlus, remove: faXmark, gift: faGift,
    up: faThumbsUp, down: faThumbsDown, upOutline: faThumbsUpOutline, downOutline: faThumbsDownOutline
  };
  protected readonly ideas = this.session.ideas;
  protected readonly canAdd = computed(() => !!this.session.can()?.addIdea);
  protected readonly canVote = computed(() => !!this.session.can()?.vote);
  protected readonly dropping = signal(false);

  protected open(idea: GiftIdea): void {
    const modal = this.modals.open(IdeaDetails, { injector: this.injector, fullscreen: 'sm', scrollable: true });
    modal.componentInstance.ideaId.set(idea.id);
  }

  protected addOwnIdea(): void {
    this.modals.open(OwnIdeaForm, { injector: this.injector, fullscreen: 'sm' });
  }

  protected readonly locked = isLocked;

  protected lockedTitle(idea: GiftIdea): string | null {
    return isLocked(idea) ? 'Gekocht: annuleer eerst de aankoop' : null;
  }

  protected select(idea: GiftIdea, event: Event): void {
    const box = event.target as HTMLInputElement;
    void this.session.select(idea, box.checked).then(done => {
      if (!done) box.checked = idea.selected;
    });
  }

  protected vote(idea: GiftIdea, value: 1 | -1): void {
    void this.session.vote(idea, value);
  }

  protected remove(idea: GiftIdea): void {
    void this.session.removeIdea(idea);
  }

  protected voteLabel(idea: GiftIdea, value: 1 | -1): string {
    return value === 1
      ? `Duim omhoog voor ${idea.title}: ${idea.upvotes}`
      : `Duim omlaag voor ${idea.title}: ${idea.downvotes}`;
  }

  protected dragOver(event: DragEvent): void {
    if (!this.canAdd() || !event.dataTransfer?.types.includes(wishDragType)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.dropping.set(true);
  }

  protected drop(event: DragEvent): void {
    this.dropping.set(false);
    const wishId = event.dataTransfer?.getData(wishDragType);
    const wish = this.session.toReview().find(candidate => candidate.id === wishId);
    if (!wish) return;
    event.preventDefault();
    void this.session.addWishWithUndo(wish);
  }
}
