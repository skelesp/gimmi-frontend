import type { Mock } from 'vitest';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { of, throwError } from 'rxjs';

import { Notifications } from 'src/app/core/notifications';
import { AuthStore } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { Wish } from 'src/app/features/wishes/wish';
import { WishesData } from '../../wishes-data';
import { WishReservation } from './wish-reservation';
import { apiWish } from 'src/app/features/wishes/wish.testing';
import { fakeResource } from 'src/app/core/api/resource.testing';
import { ProblemNotifier } from 'src/app/core/api/problem-notifier';
import { ApiProblem } from 'src/app/core/api/api-problem';
import type { Schema } from 'src/app/core/api/api-types';
import { GiftSearchesData } from 'src/app/features/gift-searches/gift-searches-data';
import { giftIdea, giftSearchSummary } from 'src/app/features/gift-searches/gift-search.testing';

// Reservation popup with handover date and occasion (sc-1892), or the shortlist of an existing search (sc-3739).
describe('WishReservation', () => {
    const ria = { id: 'ria', firstName: 'Ria', lastName: 'Receiver' };
    let fixture: ComponentFixture<WishReservation>;
    let activeModal: Record<string, Mock>;
    let wishService: Record<string, Mock>;
    let notifications: Record<string, Mock>;
    let searchPage: ReturnType<typeof fakeResource<Schema<'GiftSearchPage'>>>;
    let giftSearches: Record<string, Mock>;
    let problems: Record<string, Mock>;

    function el(): HTMLElement { return fixture.nativeElement; }
    function button(): HTMLButtonElement { return el().querySelector('button[type="submit"]'); }
    function reasonSelect(): HTMLSelectElement { return el().querySelector('#reservationReason'); }

    async function choose(option: string) {
        const select = reasonSelect();
        select.value = Array.from(select.options).find(o => o.textContent.trim() === option).value;
        select.dispatchEvent(new Event('input'));
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
    }

    beforeEach(async () => {
        activeModal = {
            close: vi.fn().mockName("NgbActiveModal.close"),
            dismiss: vi.fn().mockName("NgbActiveModal.dismiss")
        };
        wishService = {
            addReservation: vi.fn().mockName("WishesData.addReservation")
        };
        notifications = {
            showNotification: vi.fn().mockName("Notifications.showNotification")
        };
        searchPage = fakeResource<Schema<'GiftSearchPage'>>();
        giftSearches = {
            forRecipient: vi.fn().mockName('GiftSearchesData.forRecipient').mockReturnValue(searchPage.ref),
            addWish: vi.fn().mockName('GiftSearchesData.addWish')
        };
        problems = { show: vi.fn().mockName('ProblemNotifier.show') };
        await TestBed.configureTestingModule({
    imports: [WishReservation],
    providers: [
        { provide: NgbActiveModal, useValue: activeModal },
        { provide: AuthStore, useValue: fakeAuthStore(testUser({ id: 'rob', firstName: 'Rob', lastName: 'Reservator', fullName: 'Rob Reservator', email: 'rob@gimmi.be' })) },
        { provide: WishesData, useValue: wishService },
        { provide: Notifications, useValue: notifications },
        { provide: GiftSearchesData, useValue: giftSearches },
        { provide: ProblemNotifier, useValue: problems },
        provideRouter([])
    ]
}).compileComponents();
        fixture = TestBed.createComponent(WishReservation);
        fixture.componentInstance.wish = apiWish({ id: 'w1', title: 'Fiets', price: { amount: 25000, currency: 'EUR' }, links: [], receiver: ria, createdBy: ria });
        await fixture.whenStable();
    });

    it('title and explanation with the wish and the first name of the recipient', () => {
        expect(el().querySelector('.modal-title').textContent).toContain('Reserveer Fiets');
        expect(el().textContent).toContain('Wanneer geef je het cadeau aan Ria?');
        expect(el().textContent).toContain('Je reservatie blijft onzichtbaar voor Ria tot na deze datum.');
    });

    it('handover date defaults to today', () => {
        const date: HTMLInputElement = el().querySelector('#handoverDate');
        expect(date.type).toBe('date');
        expect(date.value).toBe(new Date().toISOString().substring(0, 10));
    });

    it('occasions in fixed order', () => {
        const options = Array.from(reasonSelect().options).filter(o => !o.hidden).map(o => o.textContent.trim());
        expect(options).toEqual(['Verjaardag', 'Sinterklaas', 'Kerstmis', 'Nieuwjaar', 'Housewarming', 'Geboorte', 'Huwelijk',
            'Afscheid collega', 'Afscheid', 'Communie / Lentefeest', 'Vader/moederdag', 'Andere reden']);
    });

    it('gelegenheid is verplicht: knop uit en melding na aanraken', async () => {
        expect(button().disabled).toBe(true);
        reasonSelect().dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(el().textContent).toContain('De gelegenheid is een verplicht veld.');
        await choose('Kerstmis');
        expect(button().disabled).toBe(false);
        expect(el().textContent).not.toContain('De gelegenheid is een verplicht veld.');
    });

    it('reserving: sends the handover date and the occasion as code, reports that and closes the popup', async () => {
        wishService.addReservation.mockImplementation((w: Wish) => of(w));
        await choose('Verjaardag');
        const date: HTMLInputElement = el().querySelector('#handoverDate');
        date.value = '2026-12-24';
        date.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        button().click();

        expect(wishService.addReservation).toHaveBeenCalledWith(fixture.componentInstance.wish, { handoverDate: '2026-12-24', occasion: 'birthday' });
        expect(notifications.showNotification).toHaveBeenCalledWith('Wens Fiets is gereserveerd. U hoeft dit perfecte cadeau enkel nog te kopen en af te geven!', 'success', 'Gereserveerd');
        expect(activeModal.close).toHaveBeenCalled();
    });

    describe('on your own list: you buy it yourself (sc-3759)', () => {
        beforeEach(async () => {
            fixture = TestBed.createComponent(WishReservation);
            fixture.componentInstance.wish = apiWish({ id: 'w2', title: 'Lamp', price: null, links: [], receiver: ria, createdBy: ria,
                viewer: { roles: ['receiver', 'creator'] } });
            await fixture.whenStable();
        });

        it('says what reserving means here, without the surprise and without searches', () => {
            expect(el().querySelector('.modal-title').textContent).toContain('Koop je Lamp zelf?');
            expect(el().querySelector('.self-note').textContent).toContain('Anderen zien dan dat de wens');
            expect(el().textContent).toContain('Wanneer heb je het cadeau?');
            expect(el().textContent).not.toContain('Zo blijft het een verrassing');
            const personId = giftSearches.forRecipient.mock.calls.at(-1)![0] as () => string | null;
            expect(personId()).toBeNull();
        });

        it('reserving reports that others see the wish is taken', async () => {
            wishService.addReservation.mockImplementation((w: Wish) => of(w));
            await choose('Verjaardag');
            button().click();
            expect(wishService.addReservation).toHaveBeenCalledWith(fixture.componentInstance.wish, { handoverDate: new Date().toISOString().substring(0, 10), occasion: 'birthday' });
            expect(notifications.showNotification).toHaveBeenCalledWith('Lamp is gereserveerd. Anderen zien dat iemand dit cadeau al koopt.', 'success', 'Gereserveerd');
        });
    });

    it('cancelling and the cross: nothing reserved', () => {
        el().querySelector<HTMLButtonElement>('.modal-footer .btn-outline-danger').click();
        el().querySelector<HTMLButtonElement>('button.btn-close').click();
        expect(vi.mocked(activeModal.dismiss).mock.calls).toEqual([['Cancel'], ['Cross click']]);
        expect(wishService.addReservation).not.toHaveBeenCalled();
    });

    describe('existing searches for the recipient', () => {
        const birthday = giftSearchSummary({ id: 'gs1', recipient: { person: { id: 'ria', firstName: 'Ria', lastName: 'Receiver' } }, occasion: 'birthday', handoverDate: '2027-02-14' });
        const christmas = giftSearchSummary({ id: 'gs2', occasion: 'christmas', handoverDate: '2026-12-25', phase: 'buying' });
        const done = giftSearchSummary({ id: 'gs3', occasion: 'saint-nicholas', handoverDate: '2026-12-06', phase: 'handed-over' });

        function searchButton(label = 'Op de shortlist', row = 0): HTMLButtonElement | undefined {
            return Array.from(el().querySelectorAll('.search')[row]?.querySelectorAll<HTMLButtonElement>('button') ?? [])
                .find(b => b.textContent.trim() === label);
        }

        it('asks for the searches of the recipient of the wish', () => {
            const personId = giftSearches.forRecipient.mock.calls[0][0] as () => string | null;
            expect(personId()).toBe('ria');
        });

        it('none running (only handed over): only the reservation form', async () => {
            searchPage.value.set({ items: [done], nextCursor: null });
            await fixture.whenStable();
            expect(el().querySelector('.searches')).toBeNull();
            expect(el().textContent).not.toContain('Of reserveer apart');
        });

        it('the running searches above the form: in choosing also "Op de shortlist", otherwise only "Reserveer hierin"', async () => {
            searchPage.value.set({ items: [christmas, birthday, done], nextCursor: null });
            await fixture.whenStable();
            const searches = el().querySelector('.searches');
            expect(searches.textContent).toContain('Je zoekt al een cadeau voor Ria');
            const rows = Array.from(searches.querySelectorAll('.search')).map(row => row.textContent.replace(/\s+/g, ' ').trim());
            expect(rows).toHaveLength(2);
            expect(rows[0]).toMatch(/^Kerstmis · 25 december .*\)\s*Kopen\s*Reserveer hierin$/);
            expect(rows[1]).toMatch(/^Verjaardag · 14 februari .*\)\s*Kiezen\s*Op de shortlist\s*Reserveer hierin$/);
            expect(el().textContent).toContain('Of reserveer apart');
        });

        it('"Reserveer hierin": reserves in that search with its date and occasion, reports it and closes the popup', async () => {
            const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
            wishService.addReservation.mockImplementation((w: Wish) => of(w));
            searchPage.value.set({ items: [christmas], nextCursor: null });
            await fixture.whenStable();
            searchButton('Reserveer hierin')!.click();

            expect(wishService.addReservation).toHaveBeenCalledWith(fixture.componentInstance.wish,
                { handoverDate: '2026-12-25', occasion: 'christmas', giftSearchId: 'gs2' });
            const [message, type, title, action] = notifications.showNotification.mock.calls[0];
            expect([message, type, title]).toEqual(['Fiets is gereserveerd voor je zoektocht.', 'success', 'Gereserveerd']);
            action.run();
            expect(navigate).toHaveBeenCalledWith(['/gifts', 'gs2']);
            expect(activeModal.close).toHaveBeenCalled();
        });

        it('"Op de shortlist": adds the wish, reports it with a way to the search, and closes the popup', async () => {
            const router = TestBed.inject(Router);
            const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
            giftSearches.addWish.mockReturnValue(of(giftIdea()));
            searchPage.value.set({ items: [birthday], nextCursor: null });
            await fixture.whenStable();
            searchButton()!.click();
            await fixture.whenStable();

            expect(giftSearches.addWish).toHaveBeenCalledWith('gs1', 'w1');
            expect(wishService.addReservation).not.toHaveBeenCalled();
            const [message, type, title, action] = notifications.showNotification.mock.calls[0];
            expect([message, type, title]).toEqual(['Fiets staat op de shortlist van je zoektocht.', 'success', 'Op de shortlist']);
            expect(action.label).toBe('Naar de zoektocht');
            action.run();
            expect(navigate).toHaveBeenCalledWith(['/gifts', 'gs1']);
            expect(activeModal.close).toHaveBeenCalled();
        });

        it('a problem is reported and the popup stays open', async () => {
            giftSearches.addWish.mockReturnValue(throwError(() => new ApiProblem({ title: 'Conflict', status: 409, code: 'already-on-shortlist' } as Schema<'Problem'>)));
            searchPage.value.set({ items: [birthday], nextCursor: null });
            await fixture.whenStable();
            searchButton()!.click();
            await fixture.whenStable();

            expect(problems.show).toHaveBeenCalled();
            expect(activeModal.close).not.toHaveBeenCalled();
            expect(searchButton()!.disabled).toBe(false);
        });
    });
});
