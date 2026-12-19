import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { Notifications } from 'src/app/core/notifications';
import { GiftSearch } from '../../gift-search';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { ParticipantsDialog } from './participants-dialog';

/** Sofie (owner, the viewer unless said otherwise), Tom (joined) and an invitation by address. */
function threeOf(viewer: 'pa1' | 'pa2' = 'pa1', removeParticipant = true): GiftSearch {
  const search = giftSearch();
  return {
    ...search,
    participants: [
      ...search.participants,
      { id: 'pa2', person: { id: 'tom', firstName: 'Tom', lastName: 'Mee' }, status: 'joined', role: 'member', joinedAt: '2026-12-08T11:00:00Z' },
      { id: 'pa3', person: null, email: 'an@example.com', status: 'invited', role: 'member', joinedAt: null }
    ],
    viewer: { ...search.viewer, participantId: viewer, role: viewer === 'pa1' ? 'owner' : 'member', can: { ...search.viewer.can, removeParticipant } }
  };
}

// "Wie zoekt mee" (sc-3771).
describe('ParticipantsDialog', () => {
  let fixture: ComponentFixture<ParticipantsDialog>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let notifications: { showNotification: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button'))
      .find(b => b.textContent.trim() === name || b.getAttribute('aria-label') === name);
  }

  async function show(search: GiftSearch) {
    session = fakeSession(search);
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    notifications = { showNotification: vi.fn().mockName('showNotification') };
    await TestBed.configureTestingModule({
      imports: [ParticipantsDialog],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: Notifications, useValue: notifications }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ParticipantsDialog);
    await fixture.whenStable();
  }

  it('lists everyone, with who started it, who is invited and who the viewer is', async () => {
    await show(threeOf());
    const rows = Array.from(el().querySelectorAll('li')).map(li => li.textContent.replace(/\s+/g, ' ').trim());
    expect(rows[0]).toContain('Sofie Gever (jij)');
    expect(rows[0]).toContain('Startte de zoektocht');
    expect(rows[1]).toContain('Zoekt mee');
    expect(rows[2]).toContain('an@example.com');
    expect(rows[2]).toContain('Uitgenodigd');
  });

  it('remove: never the owner nor yourself; asks first, then removes and says so', async () => {
    await show(threeOf('pa2'));
    expect(button('Sofie Gever verwijderen')).toBeUndefined();
    expect(button('Tom Mee verwijderen')).toBeUndefined();
    button('an@example.com verwijderen')!.click();
    await fixture.whenStable();
    expect(el().textContent).toContain('an@example.com ziet de zoektocht niet meer.');
    expect(session.removeParticipant).not.toHaveBeenCalled();
    button('Ja, verwijder')!.click();
    await fixture.whenStable();
    expect(session.removeParticipant).toHaveBeenCalledWith('pa3');
    expect(notifications.showNotification).toHaveBeenCalledWith('an@example.com zoekt niet meer mee.', 'success');
    expect(modal.close).not.toHaveBeenCalled();
    expect(button('Ja, verwijder')).toBeUndefined();
  });

  it('"Nee" removes nobody; a refusal of the server shows no success', async () => {
    await show(threeOf());
    button('Tom Mee verwijderen')!.click();
    await fixture.whenStable();
    button('Nee')!.click();
    await fixture.whenStable();
    expect(button('Ja, verwijder')).toBeUndefined();
    expect(session.removeParticipant).not.toHaveBeenCalled();

    session.removeParticipant.mockResolvedValue(false);
    button('Tom Mee verwijderen')!.click();
    await fixture.whenStable();
    button('Ja, verwijder')!.click();
    await fixture.whenStable();
    expect(notifications.showNotification).not.toHaveBeenCalled();
  });

  it('without the right (handed over): nobody can be removed', async () => {
    await show(threeOf('pa1', false));
    expect(button('Tom Mee verwijderen')).toBeUndefined();
    expect(button('an@example.com verwijderen')).toBeUndefined();
  });

  it('"Sluiten" and the cross close the window', async () => {
    await show(threeOf());
    el().querySelector<HTMLButtonElement>('.modal-footer button')!.click();
    el().querySelector<HTMLButtonElement>('.btn-close')!.click();
    expect(modal.close).toHaveBeenCalledTimes(1);
    expect(modal.dismiss).toHaveBeenCalledTimes(1);
  });
});
