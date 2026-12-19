import { ChangeDetectionStrategy, Component, Injector, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs/operators';
import { NgbAlert } from '@ng-bootstrap/ng-bootstrap/alert';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap/offcanvas';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faBell, faBellSlash, faChevronLeft, faComments, faPen, faUserPlus, faUsers } from '@fortawesome/free-solid-svg-icons';
import { ApiProblem } from '../../../../core/api/api-problem';
import { ProblemNotifier } from '../../../../core/api/problem-notifier';
import { PageTitle } from '../../../../core/page-title';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { daysUntilText, occasionLabel, participantInitials, participantName, recipientName } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { EditGiftSearch } from '../edit-gift-search/edit-gift-search';
import { GiftPurchases } from '../gift-purchases/gift-purchases';
import { GroupChatForm } from '../group-chat-form/group-chat-form';
import { InviteForm } from '../invite-form/invite-form';
import { ParticipantsDialog } from '../participants-dialog/participants-dialog';
import { PhaseSteps } from '../phase-steps/phase-steps';
import { Shortlist } from '../shortlist/shortlist';
import { StopGiftSearch } from '../stop-gift-search/stop-gift-search';
import { WishList } from '../wish-list/wish-list';
import { WishPanel } from '../wish-panel/wish-panel';

/**
 * The page of one gift search (`/gifts/:giftSearchId`, sc-3644): who it is for, when and the budget, who searches along,
 * the phase, the shortlist and the wish list of the recipient. On a phone the wish list opens over the page; on desktop
 * it stands next to the shortlist. From buying on, the gift and who buys what take the place of the shortlist (sc-3652).
 * The owner can stop the search at the bottom of the page (sc-3731). A participant can link the group chat of the
 * participants (sc-3668); everyone then gets a button to it. Every participant can change the occasion, date and budget,
 * and "Deelnemers" shows who searches along, where they can remove someone (sc-3771). A participant who did not choose yet
 * is asked whether they follow the search, and can change it later (sc-3787).
 */
@Component({
  selector: 'gimmi-gift-search-page',
  templateUrl: './gift-search-page.html',
  styleUrl: './gift-search-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [GiftSearchSession],
  imports: [NgbAlert, CurrencyPipe, DatePipe, EurosPipe, FaIconComponent, GiftPurchases, PhaseSteps, Shortlist, WishList]
})
export class GiftSearchPage {
  protected readonly session = inject(GiftSearchSession);
  private location = inject(Location);
  private modals = inject(NgbModal);
  private offcanvas = inject(NgbOffcanvas);
  private injector = inject(Injector);

  private readonly giftSearchId = toSignal(inject(ActivatedRoute).paramMap.pipe(map(params => params.get('giftSearchId'))));

  protected readonly icons = { back: faChevronLeft, invite: faUserPlus, chat: faComments, edit: faPen, participants: faUsers, follow: faBell, unfollow: faBellSlash };
  protected readonly loading = this.session.searchResource.isLoading;
  protected readonly search = this.session.search;
  /** 404: the search does not exist or the viewer takes no part in it (the recipient never sees it). */
  protected readonly notFound = computed(() => ApiProblem.of(this.session.searchResource.error())?.status === 404);
  protected readonly title = computed(() => {
    const search = this.search();
    return search ? `${occasionLabel(search.occasion)} · ${recipientName(search.recipient)}` : '';
  });
  protected readonly countdown = computed(() => {
    const search = this.search();
    return search ? daysUntilText(search.handoverDate) : '';
  });
  /** "2 mee, 1 uitgenodigd". */
  protected readonly participantSummary = computed(() => {
    const participants = this.search()?.participants ?? [];
    const joined = participants.filter(participant => participant.status === 'joined').length;
    const invited = participants.length - joined;
    return invited > 0 ? `${joined} mee, ${invited} uitgenodigd` : `${joined} mee`;
  });
  protected readonly name = participantName;
  protected readonly initials = participantInitials;

  constructor() {
    const pageTitle = inject(PageTitle);
    const problems = inject(ProblemNotifier);
    effect(() => this.session.id.set(this.giftSearchId() ?? null));
    effect(() => {
      if (this.title()) pageTitle.set(this.title());
    });
    effect(() => {
      const error = this.session.searchResource.error();
      const problem = ApiProblem.of(error);
      if (problem && problem.status !== 404) problems.show(problem);
      else if (error && !problem) console.error(error);
    });
  }

  protected back(): void {
    this.location.back();
  }

  protected openWishes(): void {
    this.offcanvas.open(WishPanel, {
      injector: this.injector,
      position: 'bottom',
      panelClass: 'wish-panel',
      ariaLabelledBy: 'wish-panel-title'
    });
  }

  protected invite(): void {
    this.modals.open(InviteForm, { injector: this.injector });
  }

  /** "Zoektocht wijzigen" (sc-3771): occasion, handover date and budget. */
  protected edit(): void {
    this.modals.open(EditGiftSearch, { injector: this.injector });
  }

  /** "Wie zoekt mee" (sc-3771): the participants, with removing someone when the viewer may. */
  protected showParticipants(): void {
    this.modals.open(ParticipantsDialog, { injector: this.injector });
  }

  /** "Groep koppelen" (sc-3668): paste, change or remove the link to the group chat. */
  protected linkGroupChat(): void {
    this.modals.open(GroupChatForm, { injector: this.injector });
  }

  /** Follow the search, or stop following it (sc-3787). */
  protected follow(following: boolean): void {
    void this.session.setFollowing(following);
  }

  /** "Zoektocht stopzetten" (sc-3731): only the owner, asks first. */
  protected stop(): void {
    this.modals.open(StopGiftSearch, { injector: this.injector });
  }
}
