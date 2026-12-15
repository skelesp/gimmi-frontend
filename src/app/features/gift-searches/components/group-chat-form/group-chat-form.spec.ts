import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { Notifications } from 'src/app/core/notifications';
import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { GroupChatForm, groupChatUrl } from './group-chat-form';

// "Groep koppelen" (sc-3668).
describe('GroupChatForm', () => {
  let fixture: ComponentFixture<GroupChatForm>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let notifications: { showNotification: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function input(): HTMLInputElement { return el().querySelector('#groupChatUrl')!; }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  async function show(url: string | null = null) {
    session = fakeSession({ ...giftSearch(), groupChatUrl: url });
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    notifications = { showNotification: vi.fn().mockName('showNotification') };
    await TestBed.configureTestingModule({
      imports: [GroupChatForm],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: Notifications, useValue: notifications }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(GroupChatForm);
    await fixture.whenStable();
  }

  async function type(value: string) {
    input().value = value;
    input().dispatchEvent(new Event('input'));
    input().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function save() {
    button('Bewaar')!.click();
    await fixture.whenStable();
  }

  it('groupChatUrl: only https links with a host', () => {
    expect(groupChatUrl('  https://chat.whatsapp.com/Abc ')).toBe('https://chat.whatsapp.com/Abc');
    expect(groupChatUrl('HTTPS://m.me/j/x')).toBe('https://m.me/j/x');
    expect(groupChatUrl('http://chat.whatsapp.com/Abc')).toBeNull();
    expect(groupChatUrl('chat.whatsapp.com/Abc')).toBeNull();
    expect(groupChatUrl('javascript:alert(1)')).toBeNull();
    expect(groupChatUrl('https://localhost')).toBeNull();
    expect(groupChatUrl('https://')).toBeNull();
  });

  it('saves a pasted link, closes and says so; the recipient sees nothing', async () => {
    await show();
    expect(el().textContent).toContain('Jan ziet niets.');
    expect(button('Link weghalen')).toBeUndefined();
    await type('https://chat.whatsapp.com/Abc');
    await save();
    expect(session.setGroupChat).toHaveBeenCalledWith('https://chat.whatsapp.com/Abc');
    expect(modal.close).toHaveBeenCalled();
    expect(notifications.showNotification).toHaveBeenCalledWith('De groep is gekoppeld aan de zoektocht.', 'success');
  });

  it('refuses an empty field and a link without https, without asking the server', async () => {
    await show();
    await save();
    expect(el().textContent).toContain('Plak de link naar de groep.');
    await type('http://chat.whatsapp.com/Abc');
    await save();
    expect(el().textContent).toContain('Dit is geen link die met https:// begint.');
    await type(`https://m.me/${'a'.repeat(2048)}`);
    await save();
    expect(el().textContent).toContain('Deze link is te lang.');
    expect(session.setGroupChat).not.toHaveBeenCalled();
  });

  it('stays open when the server refuses', async () => {
    await show();
    session.setGroupChat.mockResolvedValue(false);
    await type('https://chat.whatsapp.com/Abc');
    await save();
    expect(modal.close).not.toHaveBeenCalled();
    expect(notifications.showNotification).not.toHaveBeenCalled();
  });

  it('with a link already: shows it and can remove it', async () => {
    await show('https://m.me/j/x');
    expect(input().value).toBe('https://m.me/j/x');
    button('Link weghalen')!.click();
    await fixture.whenStable();
    expect(session.setGroupChat).toHaveBeenCalledWith(null);
    expect(modal.close).toHaveBeenCalled();
    expect(notifications.showNotification).toHaveBeenCalledWith('De link naar de groep is weg.', 'success');
  });

  it('removing that fails keeps the window open', async () => {
    await show('https://m.me/j/x');
    session.setGroupChat.mockResolvedValue(false);
    button('Link weghalen')!.click();
    await fixture.whenStable();
    expect(modal.close).not.toHaveBeenCalled();
    expect(notifications.showNotification).not.toHaveBeenCalled();
  });

  it('"Annuleer" and the cross close without saving', async () => {
    await show();
    button('Annuleer')!.click();
    el().querySelector<HTMLButtonElement>('.btn-close')!.click();
    expect(modal.dismiss).toHaveBeenCalledTimes(2);
    expect(session.setGroupChat).not.toHaveBeenCalled();
  });
});
