import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';
import { NgbHighlight, NgbTypeahead } from '@ng-bootstrap/ng-bootstrap/typeahead';
import { ApiProblem } from '../../../../core/api/api-problem';
import { ProblemNotifier } from '../../../../core/api/problem-notifier';
import { People, PersonRef } from '../../service/people';

/** A row of the list: a person, or `{ notFound: term }` when nobody fits. */
export type PickerRow = (PersonRef & { fullName: string }) | { notFound: string };

// The server needs at least 2 characters.
const minSearchLength = 2;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let nextId = 0;

/**
 * Finds a person on Gimmi by name and hands them over (`picked`), unlike the search in the navigation bar,
 * which opens the list. When nobody fits, the last row hands over what was typed (`notFound`), for example
 * an e-mail address. People in `exclude` (ids) are left out.
 */
@Component({
  selector: 'gimmi-person-picker',
  templateUrl: './person-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgbHighlight, NgbTypeahead]
})
export class PersonPicker {
  private people = inject(People);
  private problems = inject(ProblemNotifier);

  readonly placeholder = input('Zoek iemand op Gimmi');
  readonly exclude = input<readonly string[]>([]);
  readonly inputId = input(`person-picker-${nextId++}`);
  /** Text of the last row when nobody fits; `{term}` is replaced by what was typed. */
  readonly notFoundText = input('Niemand gevonden voor “{term}”');
  /** Text of the last row when what was typed is an e-mail address. */
  readonly emailText = input('Nodig {term} uit');
  readonly ariaDescribedBy = input<string | null>(null);

  readonly picked = output<PersonRef>();
  readonly notFound = output<string>();

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly search = (text$: Observable<string>): Observable<PickerRow[]> => text$.pipe(
    debounceTime(200),
    distinctUntilChanged(),
    switchMap(term => {
      const text = term.trim();
      if (text.length < minSearchLength) return of([]);
      return this.people.search(text).pipe(
        map(found => {
          const rows: PickerRow[] = found
            .filter(person => !this.exclude().includes(person.id))
            .map(person => ({ ...person, fullName: `${person.firstName} ${person.lastName}` }));
          return rows.length > 0 ? rows : [{ notFound: text }];
        }),
        catchError(error => {
          if (error instanceof ApiProblem) this.problems.show(error);
          else console.error(error);
          return of([]);
        })
      );
    })
  );

  readonly formatter = (row: PickerRow) => 'notFound' in row ? row.notFound : row.fullName;

  protected rowText(row: { notFound: string }): string {
    const template = emailPattern.test(row.notFound) ? this.emailText() : this.notFoundText();
    return template.replace('{term}', row.notFound);
  }

  protected select(event: { preventDefault(): void; item: PickerRow }) {
    // Keep the typeahead from writing the choice in the field: the field is empty again for the next search.
    event.preventDefault();
    const row = event.item;
    if ('notFound' in row) {
      this.notFound.emit(row.notFound);
    } else {
      this.picked.emit({ id: row.id, firstName: row.firstName, lastName: row.lastName });
    }
    const field = this.searchInput();
    if (field) field.nativeElement.value = '';
  }
}
