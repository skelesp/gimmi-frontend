import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession, giftSearch } from '../../gift-search.testing';
import { StopGiftSearch } from './stop-gift-search';

// "Zoektocht stopzetten?" (sc-3731).
describe('StopGiftSearch', () => {
  let fixture: ComponentFixture<StopGiftSearch>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  function text(): string { return el().textContent.replace(/\s+/g, ' '); }
  function button(name: string): HTMLButtonElement | undefined {
    return Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === name);
  }

  async function show() {
    fixture = TestBed.createComponent(StopGiftSearch);
    await fixture.whenStable();
  }

  const member = (id: string) => ({ id, person: { id, firstName: id, lastName: 'X' }, status: 'joined' as const, role: 'member' as const, joinedAt: '2026-12-09T10:00:00Z' });

  beforeEach(async () => {
    session = fakeSession();
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    router = { navigateByUrl: vi.fn().mockName('Router.navigateByUrl').mockResolvedValue(true) };
    await TestBed.configureTestingModule({
      imports: [StopGiftSearch],
      providers: [
        { provide: GiftSearchSession, useValue: session },
        { provide: NgbActiveModal, useValue: modal },
        { provide: Router, useValue: router }
      ]
    }).compileComponents();
  });

  it('alone and still choosing: no others, nothing reserved, cannot be undone', async () => {
    await show();
    expect(text()).toContain('De shortlist, de eigen ideeën en de stemmen zijn weg.');
    expect(text()).toContain('Dit kan je niet ongedaan maken.');
    expect(text()).not.toContain('andere deelnemer');
    expect(text()).not.toContain('reservatie');
  });

  it('with others and from buying on: they lose it too, and the reservation lapses', async () => {
    const search = giftSearch({ phase: 'buying' });
    session.searchFake.value.set({ ...search, participants: [...search.participants, member('els')] });
    await show();
    expect(text()).toContain('De zoektocht verdwijnt ook voor de andere deelnemer.');
    expect(text()).toContain('De reservatie vervalt: wat voor dit cadeau gereserveerd was, staat weer open op de lijst van Jan.');
    session.searchFake.value.set({ ...search, participants: [...search.participants, member('els'), member('tom')] });
    await fixture.whenStable();
    expect(text()).toContain('De zoektocht verdwijnt ook voor de 2 andere deelnemers.');
  });

  it('"Stopzetten": stops, closes and goes to the Cadeau planner', async () => {
    await show();
    button('Stopzetten')!.click();
    await fixture.whenStable();
    expect(session.stop).toHaveBeenCalled();
    expect(modal.close).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/gifts');
  });

  it('"Annuleren" closes; stopping that fails closes too and stays on the page (the session told why)', async () => {
    await show();
    button('Annuleren')!.click();
    expect(modal.dismiss).toHaveBeenCalledTimes(1);
    session.stop.mockResolvedValue(false);
    button('Stopzetten')!.click();
    await fixture.whenStable();
    expect(modal.dismiss).toHaveBeenCalledTimes(2);
    expect(modal.close).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
