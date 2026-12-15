import { DebugElement, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ApiProblem } from 'src/app/core/api/api-problem';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import { fakeResource } from 'src/app/core/api/resource.testing';
import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { Notifications } from 'src/app/core/notifications';
import { PersonPicker } from '../../../people/components/person-picker/person-picker';
import { People, PersonProfile } from '../../../people/service/people';
import { GiftSearchesData } from '../../gift-searches-data';
import { giftSearch } from '../../gift-search.testing';
import { NewGiftSearch } from './new-gift-search';

// "Nieuwe zoektocht" (sc-3639).
describe('NewGiftSearch', () => {
  let fixture: ComponentFixture<NewGiftSearch>;
  let profile: ReturnType<typeof fakeResource<PersonProfile>>;
  let profileFn: ReturnType<typeof vi.fn>;
  let data: { create: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let problems: { show: ReturnType<typeof vi.fn> };
  let notifications: { showNotification: ReturnType<typeof vi.fn> };
  let forId: string | null;

  const sofie = testUser({ id: 'sofie', firstName: 'Sofie', lastName: 'Gever', fullName: 'Sofie Gever', email: 'sofie@example.com' });
  const jan = { id: 'jan', firstName: 'Jan', lastName: 'Peeters' };
  const els = { id: 'els', firstName: 'Els', lastName: 'Peeters' };

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }
  function recipientPicker() { return fixture.debugElement.query(By.css('gimmi-person-picker[inputId="recipientSearch"]')); }
  function participantPicker() { return fixture.debugElement.query(By.css('gimmi-person-picker[inputId="participantSearch"]')); }
  function button(text: string): HTMLButtonElement {
    return Array.from(el().querySelectorAll('button')).find(b => b.textContent.trim() === text);
  }

  async function show() {
    fixture = TestBed.createComponent(NewGiftSearch);
    await fixture.whenStable();
  }

  async function type(selector: string, value: string) {
    const field: HTMLInputElement | HTMLSelectElement = el().querySelector(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function emit(picker: DebugElement, name: string, value: unknown) {
    picker.triggerEventHandler(name, value);
    await fixture.whenStable();
  }

  async function fillDetails() {
    await type('#occasion', 'birthday');
    await type('#handoverDate', '2099-02-14');
  }

  async function start() {
    (el().querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    forId = 'jan';
    profile = fakeResource<PersonProfile>();
    profileFn = vi.fn().mockName('People.profile').mockReturnValue(profile.ref);
    data = { create: vi.fn().mockName('GiftSearchesData.create').mockReturnValue(of(giftSearch({ id: 'gs9' }))) };
    router = { navigate: vi.fn().mockName('Router.navigate').mockResolvedValue(true) };
    problems = { show: vi.fn().mockName('ProblemNotifier.show') };
    notifications = { showNotification: vi.fn().mockName('Notifications.showNotification') };
    TestBed.overrideComponent(NewGiftSearch, { remove: { imports: [PersonPicker] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
    await TestBed.configureTestingModule({
      imports: [NewGiftSearch],
      providers: [
        { provide: AuthStore, useValue: fakeAuthStore(sofie) },
        { provide: People, useValue: { profile: profileFn } },
        { provide: GiftSearchesData, useValue: data },
        { provide: Router, useValue: router },
        { provide: ProblemNotifier, useValue: problems },
        { provide: Notifications, useValue: notifications },
        { provide: ActivatedRoute, useValue: { get queryParamMap() { return of(convertToParamMap(forId ? { for: forId } : {})); } } }
      ]
    }).compileComponents();
  });

  describe('opened from the list of Jan (?for=jan)', () => {
    beforeEach(async () => {
      profile.value.set({ ...jan, likes: [], dislikes: [], viewer: { isSelf: false, can: { update: false, addWish: false } } });
      await show();
    });

    it('reads the person of ?for= and fills in "Voor wie?"', () => {
      expect((profileFn.mock.calls[0][0] as () => string)()).toBe('jan');
      expect(el().querySelector('.recipient-card').textContent).toContain('Jan Peeters');
      expect(text()).toContain('blijft onzichtbaar voor Jan tot na deze datum');
    });

    it('starts the search and opens it', async () => {
      await fillDetails();
      await type('#budget', '150,50');
      await start();
      expect(data.create).toHaveBeenCalledWith({
        recipient: { personId: 'jan' },
        occasion: 'birthday',
        handoverDate: '2099-02-14',
        budgetCents: 15050,
        participants: []
      });
      expect(router.navigate).toHaveBeenCalledWith(['/gifts', 'gs9']);
      expect(notifications.showNotification).toHaveBeenCalledWith('Zoektocht aangemaakt. Begin je shortlist.', 'success');
    });

    it('occasion and date are required; nothing is sent without them', async () => {
      await start();
      expect(text()).toContain('Kies een gelegenheid.');
      expect(text()).toContain('Kies de datum waarop je het cadeau geeft.');
      expect(data.create).not.toHaveBeenCalled();
    });

    it('a date in the past and an amount that is no amount are refused', async () => {
      await type('#occasion', 'birthday');
      await type('#handoverDate', '2000-01-01');
      await type('#budget', 'veel');
      await start();
      expect(text()).toContain('Deze datum ligt in het verleden.');
      expect(text()).toContain('Geef een bedrag in euro');
      expect(data.create).not.toHaveBeenCalled();
    });

    it('"Wijzig" clears the recipient and shows the search; nothing is sent without a recipient', async () => {
      button('Wijzig').click();
      await fixture.whenStable();
      expect(recipientPicker()).toBeTruthy();
      await fillDetails();
      await start();
      expect(text()).toContain('Kies voor wie je een cadeau zoekt.');
      expect(data.create).not.toHaveBeenCalled();
    });

    it('"Wie zoekt mee?": people and addresses as chips, removable, sent along', async () => {
      await emit(participantPicker(), 'picked', els);
      await emit(participantPicker(), 'notFound', 'Tom@Example.com');
      const chips = Array.from(el().querySelectorAll('.chip')).map(chip => chip.textContent.trim());
      expect(chips).toEqual(['Els Peeters', 'tom@example.com']);
      expect(fixture.componentInstance['participantExclude']()).toEqual(['sofie', 'jan', 'els']);

      await emit(participantPicker(), 'picked', { id: 'an', firstName: 'An', lastName: 'Vos' });
      (el().querySelector('button[aria-label="An Vos weghalen"]') as HTMLButtonElement).click();
      await fixture.whenStable();

      await fillDetails();
      await start();
      expect(data.create.mock.calls[0][0].participants).toEqual([{ personId: 'els' }, { email: 'tom@example.com' }]);
    });

    it('"Wie zoekt mee?": a name that is not found, or the own address, is not added', async () => {
      await emit(participantPicker(), 'notFound', 'Tom');
      expect(text()).toContain('Niemand gevonden voor “Tom”. Met een e-mailadres nodig je iemand zonder Gimmi uit.');
      await emit(participantPicker(), 'notFound', 'SOFIE@example.com');
      expect(text()).toContain('Jij zoekt al mee.');
      expect(el().querySelectorAll('.chip')).toHaveLength(0);
    });

    it('recipient-is-self (422): the message at "Voor wie?"', async () => {
      data.create.mockReturnValue(throwError(() => new ApiProblem({ status: 422, code: 'recipient-is-self' })));
      await fillDetails();
      await start();
      expect(text()).toContain('Je kan geen zoektocht voor jezelf starten.');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('too many invitations (429): a toast with the wait in minutes', async () => {
      data.create.mockReturnValue(throwError(() => new ApiProblem({ status: 429, code: 'rate-limited' }, 600)));
      await fillDetails();
      await start();
      expect(notifications.showNotification).toHaveBeenCalledWith(
        'Je stuurde net veel uitnodigingen. Probeer het over 10 minuten opnieuw.', 'error');
    });

    it('another problem goes to the toast of the error table', async () => {
      const problem = new ApiProblem({ status: 503, code: 'unavailable' });
      data.create.mockReturnValue(throwError(() => problem));
      await fillDetails();
      await start();
      expect(problems.show).toHaveBeenCalledWith(problem);
    });
  });

  it('?for= the viewer themself: nothing filled in', async () => {
    profile.value.set({ id: 'sofie', firstName: 'Sofie', lastName: 'Gever', likes: [], dislikes: [], viewer: { isSelf: true, can: { update: true, addWish: true } } });
    await show();
    expect(el().querySelector('.recipient-card')).toBeNull();
    expect(recipientPicker()).toBeTruthy();
  });

  describe('without ?for=', () => {
    beforeEach(async () => {
      forId = null;
      await show();
    });

    it('asks no profile and shows the search, which leaves out the viewer', () => {
      expect((profileFn.mock.calls[0][0] as () => string | null)()).toBeNull();
      expect(recipientPicker()).toBeTruthy();
      expect(fixture.componentInstance['recipientExclude']()).toEqual(['sofie']);
    });

    it('a person picked in the search becomes the recipient and leaves "Wie zoekt mee?"', async () => {
      await emit(participantPicker(), 'picked', jan);
      await emit(recipientPicker(), 'picked', jan);
      expect(el().querySelector('.recipient-card').textContent).toContain('Jan Peeters');
      expect(el().querySelectorAll('.chip')).toHaveLength(0);
    });

    it('someone without Gimmi: name and address, sent as the recipient', async () => {
      await emit(recipientPicker(), 'notFound', 'Lotte Wouters');
      expect((el().querySelector('#recipientName') as HTMLInputElement).value).toBe('Lotte Wouters');
      expect(text()).toContain('Gimmi nodigt Lotte Wouters uit om een wensenlijst te maken');
      await type('#recipientEmail', 'lotte@example.com');
      await fillDetails();
      await start();
      expect(data.create.mock.calls[0][0].recipient).toEqual({ name: 'Lotte Wouters', email: 'lotte@example.com' });
    });

    it('someone without Gimmi: an address typed in the search fills in the address; name and a valid address are required', async () => {
      await emit(recipientPicker(), 'notFound', 'lotte@example.com');
      expect((el().querySelector('#recipientEmail') as HTMLInputElement).value).toBe('lotte@example.com');
      await type('#recipientEmail', 'geen-adres');
      await fillDetails();
      await start();
      expect(text()).toContain('Geef de naam.');
      expect(text()).toContain('Geef een geldig e-mailadres.');
      expect(data.create).not.toHaveBeenCalled();
    });

    it('"Voeg toe" opens the fields for someone without Gimmi; "Zoek op Gimmi" goes back', async () => {
      button('Voeg toe').click();
      await fixture.whenStable();
      expect(el().querySelector('#recipientName')).toBeTruthy();
      button('Zoek op Gimmi').click();
      await fixture.whenStable();
      expect(el().querySelector('#recipientName')).toBeNull();
      expect(recipientPicker()).toBeTruthy();
    });
  });
});
