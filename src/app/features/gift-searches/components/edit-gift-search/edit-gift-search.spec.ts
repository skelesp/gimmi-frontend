import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { Notifications } from 'src/app/core/notifications';
import { GiftSearch } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { EditGiftSearch } from './edit-gift-search';

// "Zoektocht wijzigen" (sc-3771).
describe('EditGiftSearch', () => {
  let fixture: ComponentFixture<EditGiftSearch>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let notifications: { showNotification: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function field<T extends HTMLElement>(id: string): T { return el().querySelector<T>(`#${id}`)!; }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  async function show(search: GiftSearch = giftSearch()) {
    session = fakeSession(search);
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    notifications = { showNotification: vi.fn().mockName('showNotification') };
    await TestBed.configureTestingModule({
      imports: [EditGiftSearch],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: Notifications, useValue: notifications }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(EditGiftSearch);
    await fixture.whenStable();
  }

  async function type(id: string, value: string) {
    const input = field<HTMLInputElement | HTMLSelectElement>(id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function save() {
    button('Bewaar')!.click();
    await fixture.whenStable();
  }

  it('starts with the occasion, date and budget of the search', async () => {
    await show(giftSearch({ budget: { amount: 14950, currency: 'EUR' } }));
    expect(field<HTMLSelectElement>('editOccasion').value).toBe('birthday');
    expect(field<HTMLInputElement>('editHandoverDate').value).toBe('2027-02-14');
    expect(field<HTMLInputElement>('editBudget').value).toBe('149,50');
  });

  it('sends only what changed, closes and says so', async () => {
    await show();
    await type('editOccasion', 'christmas');
    await type('editBudget', '250');
    await save();
    expect(session.updateDetails).toHaveBeenCalledWith({ occasion: 'christmas', budget: { amount: 25000, currency: 'EUR' } });
    expect(modal.close).toHaveBeenCalled();
    expect(notifications.showNotification).toHaveBeenCalledWith('De zoektocht is aangepast.', 'success');
  });

  it('an empty budget clears it; a new date goes along', async () => {
    await show();
    await type('editBudget', '');
    await type('editHandoverDate', '2027-03-01');
    await save();
    expect(session.updateDetails).toHaveBeenCalledWith({ handoverDate: '2027-03-01', budget: null });
  });

  it('nothing changed: closes without asking the server', async () => {
    await show(giftSearch({ budget: null }));
    await save();
    expect(session.updateDetails).not.toHaveBeenCalled();
    expect(modal.close).toHaveBeenCalled();
  });

  it('refuses a new date in the past and an amount that is no amount; an overdue date that stays is fine', async () => {
    await show(giftSearch({ handoverDate: '2020-01-01' }));
    await type('editBudget', 'veel');
    await save();
    expect(el().textContent).toContain('Geef een bedrag in euro');
    await type('editBudget', '2000000');
    await save();
    expect(el().textContent).toContain('Dit bedrag is te groot.');
    await type('editBudget', '100');
    await type('editHandoverDate', '2020-01-02');
    await save();
    expect(el().textContent).toContain('Deze datum ligt in het verleden.');
    expect(session.updateDetails).not.toHaveBeenCalled();
    await type('editHandoverDate', '2020-01-01');
    await save();
    expect(session.updateDetails).toHaveBeenCalledWith({ budget: { amount: 10000, currency: 'EUR' } });
  });

  it('stays open when the server refuses', async () => {
    await show();
    session.updateDetails.mockResolvedValue(false);
    await type('editBudget', '300');
    await save();
    expect(modal.close).not.toHaveBeenCalled();
    expect(notifications.showNotification).not.toHaveBeenCalled();
  });

  it('"Annuleer" and the cross close without saving', async () => {
    await show();
    button('Annuleer')!.click();
    el().querySelector<HTMLButtonElement>('.btn-close')!.click();
    expect(modal.dismiss).toHaveBeenCalledTimes(2);
    expect(session.updateDetails).not.toHaveBeenCalled();
  });
});
