import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject, firstValueFrom, of, throwError } from 'rxjs';
import { take, toArray } from 'rxjs/operators';

import { ApiProblem } from '../../../../core/api/api-problem';
import { ProblemNotifier } from '../../../../core/api/problem-notifier';
import { People } from '../../service/people';
import { PersonPicker, PickerRow } from './person-picker';

// Picking a person for a gift search (sc-3639): hands the person over instead of opening the list.
describe('PersonPicker', () => {
  let fixture: ComponentFixture<PersonPicker>;
  let people: { search: ReturnType<typeof vi.fn> };
  let problems: { show: ReturnType<typeof vi.fn> };

  const jan = { id: 'jan', firstName: 'Jan', lastName: 'Peeters' };
  const els = { id: 'els', firstName: 'Els', lastName: 'Peeters' };

  /** Types `term` and gives the rows the typeahead would show. */
  async function rowsFor(term: string): Promise<PickerRow[]> {
    const text$ = new Subject<string>();
    const rows = firstValueFrom(fixture.componentInstance.search(text$).pipe(take(1), toArray()));
    text$.next(term);
    return (await rows)[0];
  }

  function select(item: PickerRow) {
    const preventDefault = vi.fn();
    fixture.debugElement.query(By.css('input')).triggerEventHandler('selectItem', { item, preventDefault });
    return preventDefault;
  }

  beforeEach(async () => {
    people = { search: vi.fn().mockName('People.search').mockReturnValue(of([jan, els])) };
    problems = { show: vi.fn().mockName('ProblemNotifier.show') };
    await TestBed.configureTestingModule({
      imports: [PersonPicker],
      providers: [{ provide: People, useValue: people }, { provide: ProblemNotifier, useValue: problems }]
    }).compileComponents();
    fixture = TestBed.createComponent(PersonPicker);
    await fixture.whenStable();
  });

  it('searches by name and leaves out the excluded people', async () => {
    fixture.componentRef.setInput('exclude', ['els']);
    expect(await rowsFor('pee')).toEqual([{ ...jan, fullName: 'Jan Peeters' }]);
    expect(people.search).toHaveBeenCalledWith('pee');
  });

  it('fewer than 2 characters: no search', async () => {
    expect(await rowsFor('p')).toEqual([]);
    expect(people.search).not.toHaveBeenCalled();
  });

  it('nobody fits: one row with what was typed', async () => {
    people.search.mockReturnValue(of([]));
    expect(await rowsFor('lotte@example.com')).toEqual([{ notFound: 'lotte@example.com' }]);
  });

  it('an error of the server is reported and gives no rows', async () => {
    const problem = new ApiProblem({ status: 503, code: 'unavailable' });
    people.search.mockReturnValue(throwError(() => problem));
    expect(await rowsFor('jan')).toEqual([]);
    expect(problems.show).toHaveBeenCalledWith(problem);
  });

  it('picking a person hands over the person (without the display name) and keeps the field empty', async () => {
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = 'Jan';
    const preventDefault = select({ ...jan, fullName: 'Jan Peeters' });
    expect(preventDefault).toHaveBeenCalled();
    expect(picked).toHaveBeenCalledWith(jan);
    expect(input.value).toBe('');
  });

  it('picking the last row hands over what was typed', () => {
    const notFound = vi.fn();
    fixture.componentInstance.notFound.subscribe(notFound);
    select({ notFound: 'Lotte' });
    expect(notFound).toHaveBeenCalledWith('Lotte');
  });

  it('the text of the last row: an invitation for an address, "niemand gevonden" otherwise', () => {
    const picker = fixture.componentInstance as unknown as { rowText(row: { notFound: string }): string };
    expect(picker.rowText({ notFound: 'lotte@example.com' })).toBe('Nodig lotte@example.com uit');
    expect(picker.rowText({ notFound: 'Lotte' })).toBe('Niemand gevonden voor “Lotte”');
  });

  // The row is active (white on blue) as soon as the list opens: a colour of its own is unreadable there (sc-3796).
  it('the last row takes the colour of the list', async () => {
    people.search.mockReturnValue(of([]));
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = 'Lotte';
    input.dispatchEvent(new Event('input'));
    const row = await vi.waitFor(() => {
      const found = document.querySelector('ngb-typeahead-window .dropdown-item.active');
      expect(found?.textContent).toContain('Niemand gevonden voor “Lotte”');
      return found!;
    });
    expect(row.querySelector('[class*="text-"]')).toBeNull();
  });
});
