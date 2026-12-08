import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { ApiProblem } from 'src/app/core/api/api-problem';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import { fakeResource } from 'src/app/core/api/resource.testing';
import { GiftSearch } from '../../gift-search';
import { GiftSearchesData } from '../../gift-searches-data';
import { giftSearch } from '../../gift-search.testing';
import { GiftSearchPage } from './gift-search-page';

// The page of a gift search (sc-3639; the shortlist follows in sc-3644).
describe('GiftSearchPage', () => {
  let fixture: ComponentFixture<GiftSearchPage>;
  let resource: ReturnType<typeof fakeResource<GiftSearch>>;
  let searchFn: ReturnType<typeof vi.fn>;
  let problems: { show: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }

  async function show() {
    fixture = TestBed.createComponent(GiftSearchPage);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    resource = fakeResource<GiftSearch>();
    searchFn = vi.fn().mockName('GiftSearchesData.search').mockReturnValue(resource.ref);
    problems = { show: vi.fn().mockName('ProblemNotifier.show') };
    await TestBed.configureTestingModule({
      imports: [GiftSearchPage],
      providers: [
        { provide: GiftSearchesData, useValue: { search: searchFn } },
        { provide: ProblemNotifier, useValue: problems },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ giftSearchId: 'gs1' })) } }
      ]
    }).compileComponents();
  });

  it('reads the search of the route', async () => {
    await show();
    expect((searchFn.mock.calls[0][0] as () => string)()).toBe('gs1');
  });

  it('while it loads: a spinner', async () => {
    resource.loading.set(true);
    await show();
    expect(el().querySelector('.spinner-border')).toBeTruthy();
  });

  it('shows occasion and recipient, the date, the budget and who searches along', async () => {
    resource.value.set(giftSearch({
      participants: [
        ...giftSearch().participants,
        { id: 'pa2', person: null, email: 'tom@example.com', status: 'invited', role: 'member', joinedAt: null }
      ]
    }));
    await show();
    expect(el().querySelector('h1').textContent.trim()).toBe('Verjaardag · Jan Peeters');
    expect(el().textContent).toContain('Afgeven op 14/02/2027');
    expect(el().textContent).toContain('€200');
    const participants = Array.from(el().querySelectorAll('.participant')).map(li => li.textContent.replace(/\s+/g, ' ').trim());
    expect(participants).toEqual(['SG Sofie Gever (jij)', 'T tom@example.com · uitgenodigd']);
    expect(TestBed.inject(Title).getTitle()).toContain('Verjaardag · Jan Peeters');
  });

  it('without a budget: no budget in the header', async () => {
    resource.value.set(giftSearch({ budget: null }));
    await show();
    expect(el().textContent).not.toContain('budget');
  });

  it('404 (no participant, or the recipient): "niet gevonden" without a toast', async () => {
    resource.error.set(new Error('failed', { cause: new ApiProblem({ status: 404, code: 'not-found' }) }));
    await show();
    expect(el().querySelector('ngb-alert').textContent).toContain('We vonden deze zoektocht niet.');
    expect(problems.show).not.toHaveBeenCalled();
  });

  it('another error: a toast', async () => {
    const problem = new ApiProblem({ status: 503, code: 'unavailable' });
    resource.error.set(problem);
    await show();
    expect(problems.show).toHaveBeenCalledWith(problem);
  });
});
