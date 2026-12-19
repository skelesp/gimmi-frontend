import { Component, ChangeDetectionStrategy, ChangeDetectorRef, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs/operators';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faCalendarPlus, faCheck, faComment, faExpand, faExternalLinkAlt, faGift, faListAlt, faPaintBrush } from '@fortawesome/free-solid-svg-icons';

import { PageTitle } from 'src/app/core/page-title';
import { WishItem } from '../wish-item';
import { CursorPointer } from '../../../../../shared/directives/cursor-pointer';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { ActionList } from '../action-list/action-list';
import { WishBanner } from '../wish-banner/wish-banner';
import { ImageView } from '../../../../images/components/image-view/image-view';
import { WishCallToActionButton } from '../wish-call-to-action-button/wish-call-to-action-button';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FullNamePipe } from 'src/app/shared/pipes/full-name-pipe';
import { EurosPipe } from '../../../pipes/euros-pipe';
import { wishUrl } from '../../../wish';

/**
 * The page of one wish (`/wishes/:wishId`). With `?feedback=1`, the link in the mail "Tevreden met je cadeau?"
 * (sc-3791), the recipient of a received wish gets the feedback window at once; anyone else just sees the page.
 */
@Component({
    selector: 'gimmi-wish-page',
    templateUrl: './wish-page.html',
    styleUrls: ['./wish-page.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CursorPointer, RouterLink, FaIconComponent, ActionList, WishBanner, ImageView, WishCallToActionButton, CurrencyPipe, DatePipe, FullNamePipe, EurosPipe]
})
export class WishPage extends WishItem {
  protected route = inject(ActivatedRoute);
  private changeDetector = inject(ChangeDetectorRef);
  private pageTitle = inject(PageTitle);
  private router = inject(Router);

  wishID: string;
  get url(): string | null { return wishUrl(this.wish); }
  listIcon: IconDefinition = faListAlt;
  calendarIcon: IconDefinition = faCalendarPlus;
  linkIcon: IconDefinition = faExternalLinkAlt;
  giftIcon: IconDefinition = faGift;
  colorIcon: IconDefinition = faPaintBrush;
  sizeIcon: IconDefinition = faExpand;
  textIcon: IconDefinition = faComment;
  doneIcon: IconDefinition = faCheck;

  private readonly wishId = toSignal(this.route.paramMap.pipe(map(params => params.get('wishId'))));
  private readonly feedbackAsked = toSignal(this.route.queryParamMap.pipe(map(params => params.has('feedback'))), { initialValue: false });
  /** The window of `?feedback` opens once, also when the wish changes afterwards (the feedback is saved). */
  private feedbackHandled = false;
  readonly loading = this.wishService.selectedLoading;

  constructor() {
    super();
    effect(() => this.wishService.select(this.wishId()));
    // WishItem inherits a plain `@Input() wish`: this bridge copies the selected wish into it, builds its actions and refreshes the view.
    effect(() => {
      this.wish = this.wishService.selectedWish();
      this.defineWishActions();
      if (this.wish) {
        this.pageTitle.set(this.wish.title);
      }
      this.changeDetector.markForCheck();
    });
    effect(() => {
      const wish = this.wishService.selectedWish();
      if (!this.feedbackAsked() || this.feedbackHandled || !wish || wish.id !== this.wishId()) return;
      this.feedbackHandled = true;
      untracked(() => {
        // Only the recipient of a received wish can give feedback; the button of the page says the same.
        if (this.presentation().CTAbutton === this.CTAbuttonConfigs.feedback) this.giveFeedback();
        void this.router.navigate([], { relativeTo: this.route, queryParams: { feedback: null }, queryParamsHandling: 'merge', replaceUrl: true });
      });
    });
  }

}