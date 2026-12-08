import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs/operators';
import { NgbAlert } from '@ng-bootstrap/ng-bootstrap';
import { ApiProblem } from '../../../../core/api/api-problem';
import { ProblemNotifier } from '../../../../core/api/problem-notifier';
import { PageTitle } from '../../../../core/page-title';
import { EurosPipe } from '../../../wishes/pipes/euros-pipe';
import { GiftSearch, occasionLabel, recipientName } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';

/** The page of one gift search (`/gifts/:giftSearchId`): who it is for, when, the budget and who searches along. */
@Component({
  selector: 'gimmi-gift-search-page',
  templateUrl: './gift-search-page.html',
  styleUrl: './gift-search-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgbAlert, CurrencyPipe, DatePipe, EurosPipe]
})
export class GiftSearchPage {
  private readonly giftSearchId = toSignal(inject(ActivatedRoute).paramMap.pipe(map(params => params.get('giftSearchId'))));
  private readonly resource = inject(GiftSearchesData).search(this.giftSearchId);

  protected readonly loading = this.resource.isLoading;
  protected readonly search = computed(() => this.resource.hasValue() ? this.resource.value() : null);
  /** 404: the search does not exist or the viewer takes no part in it (the recipient never sees it). */
  protected readonly notFound = computed(() => ApiProblem.of(this.resource.error())?.status === 404);
  protected readonly title = computed(() => {
    const search = this.search();
    return search ? `${occasionLabel(search.occasion)} · ${recipientName(search.recipient)}` : '';
  });

  constructor() {
    const pageTitle = inject(PageTitle);
    const problems = inject(ProblemNotifier);
    effect(() => {
      if (this.title()) pageTitle.set(this.title());
    });
    effect(() => {
      const problem = ApiProblem.of(this.resource.error());
      if (problem && problem.status !== 404) problems.show(problem);
      else if (this.resource.error() && !problem) console.error(this.resource.error());
    });
  }

  protected participantName(participant: GiftSearch['participants'][number]): string {
    return participant.person ? `${participant.person.firstName} ${participant.person.lastName}` : (participant.email ?? '');
  }

  protected initials(participant: GiftSearch['participants'][number]): string {
    return participant.person
      ? `${participant.person.firstName[0]}${participant.person.lastName[0]}`
      : (participant.email ?? '?')[0].toUpperCase();
  }
}
