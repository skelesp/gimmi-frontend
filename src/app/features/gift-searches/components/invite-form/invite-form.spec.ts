import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { Notifications } from 'src/app/core/notifications';
import { PersonPicker } from 'src/app/features/people/components/person-picker/person-picker';
import { People } from 'src/app/features/people/service/people';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { InviteForm } from './invite-form';

// "Uitnodigen" (sc-3644).
describe('InviteForm', () => {
  let fixture: ComponentFixture<InviteForm>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let notifications: { showNotification: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function picker(): PersonPicker { return fixture.debugElement.query(By.directive(PersonPicker)).componentInstance; }

  beforeEach(async () => {
    session = fakeSession(giftSearch({
      participants: [
        ...giftSearch().participants,
        { id: 'pa2', person: null, email: 'tom@example.com', status: 'invited', role: 'member', joinedAt: null }
      ]
    }));
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    notifications = { showNotification: vi.fn().mockName('showNotification') };
    await TestBed.configureTestingModule({
      imports: [InviteForm],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: Notifications, useValue: notifications },
        { provide: People, useValue: { search: vi.fn() } },
        { provide: AuthStore, useValue: fakeAuthStore(testUser({ id: 'sofie', email: 'sofie@example.com' })) }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(InviteForm);
    await fixture.whenStable();
  });

  it('leaves out the recipient and who already takes part; the recipient sees nothing', () => {
    expect(picker().exclude()).toEqual(['jan', 'sofie']);
    expect(el().textContent).toContain('Jan ziet niets.');
  });

  it('a person on Gimmi searches along at once', async () => {
    picker().picked.emit({ id: 'els', firstName: 'Els', lastName: 'Maes' });
    await vi.waitFor(() => expect(modal.close).toHaveBeenCalled());
    expect(session.invite).toHaveBeenCalledWith({ personId: 'els' });
    expect(notifications.showNotification).toHaveBeenCalledWith('Els zoekt nu mee.', 'success');
  });

  it('an address gets an invitation', async () => {
    picker().notFound.emit(' Lotte@Example.com ');
    await vi.waitFor(() => expect(modal.close).toHaveBeenCalled());
    expect(session.invite).toHaveBeenCalledWith({ email: 'lotte@example.com' });
    expect(notifications.showNotification).toHaveBeenCalledWith('We stuurden een uitnodiging naar lotte@example.com.', 'success');
  });

  it('a name that is not found and no address: says how to invite', async () => {
    picker().notFound.emit('Lotte');
    await fixture.whenStable();
    expect(el().querySelector('[role="alert"]').textContent).toContain('Niemand gevonden voor “Lotte”.');
    expect(session.invite).not.toHaveBeenCalled();
  });

  it('the address of the viewer or of someone invited already: not again', async () => {
    picker().notFound.emit('sofie@example.com');
    await fixture.whenStable();
    expect(el().querySelector('[role="alert"]').textContent).toContain('Deze persoon zoekt al mee.');
    picker().notFound.emit('TOM@example.com');
    await fixture.whenStable();
    expect(session.invite).not.toHaveBeenCalled();
  });

  it('inviting fails: the window stays', async () => {
    session.invite.mockResolvedValue(false);
    picker().picked.emit({ id: 'els', firstName: 'Els', lastName: 'Maes' });
    picker().notFound.emit('lotte@example.com');
    await fixture.whenStable();
    expect(session.invite).toHaveBeenCalledTimes(2);
    expect(modal.close).not.toHaveBeenCalled();
    expect(notifications.showNotification).not.toHaveBeenCalled();
  });
});
