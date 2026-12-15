import { convertToParamMap, provideRouter } from '@angular/router';
import { DebugElement, NO_ERRORS_SCHEMA, WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';

import { AuthStore, CurrentUser } from 'src/app/core/auth/auth-store';
import { fakeAuthStore, testUser } from 'src/app/core/auth/auth-store.testing';
import { People, PersonProfile } from '../../service/people';
import { PersonDashboard } from './person-dashboard';
import { Share } from '../share/share';
import { ExtraInfo } from '../extra-info/extra-info';
import { WishList } from '../../../wishes/components/wish-list/wish-list';
import { GiftSearchEntry } from '../../../gift-searches/components/gift-search-entry/gift-search-entry';

// Overview page of a person on /people/:personId (sc-1959): name, sharing, extra info and
// the wish list.
describe('PersonDashboard', () => {
    let fixture: ComponentFixture<PersonDashboard>;
    let auth: ReturnType<typeof fakeAuthStore>;
    let profile: WritableSignal<PersonProfile | undefined>;
    let loading: WritableSignal<boolean>;
    const ilse = testUser({ id: 'ilse', firstName: 'Ilse', lastName: 'Ingelogd', fullName: 'Ilse Ingelogd', email: 'ilse@gimmi.be' });

    function ria(isSelf = false): PersonProfile {
        return {
            id: 'ria', firstName: 'Ria', lastName: 'Receiver',
            likes: [{ text: 'Boeken', url: null }], dislikes: [],
            viewer: { isSelf, can: { update: isSelf, addWish: isSelf } }
        };
    }

    async function show(person: PersonProfile | null, user: CurrentUser | null) {
        auth.user.set(user);
        profile.set(person ?? undefined);
        fixture = TestBed.createComponent(PersonDashboard);
        await fixture.whenStable();
    }

    function el(): HTMLElement { return fixture.nativeElement; }

    function kind(name: string): DebugElement {
        return fixture.debugElement.query(e => e.name === name);
    }

    beforeEach(async () => {
        auth = fakeAuthStore(null);
        profile = signal<PersonProfile | undefined>(undefined);
        loading = signal(false);
        TestBed.overrideComponent(PersonDashboard, { remove: { imports: [Share, ExtraInfo, WishList, GiftSearchEntry] }, add: { schemas: [NO_ERRORS_SCHEMA] } });
        await TestBed.configureTestingModule({
    imports: [PersonDashboard],
    providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: auth },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ personId: 'ria' })) } },
        { provide: People, useValue: { profile: vi.fn().mockReturnValue({ isLoading: loading.asReadonly(), hasValue: () => profile() !== undefined, value: profile }) } }
    ],
    schemas: [NO_ERRORS_SCHEMA]
}).compileComponents();
    });

    it('while the profile loads: a spinner and no notice', async () => {
        loading.set(true);
        await show(null, ilse);
        expect(el().querySelector('.spinner-border')).toBeTruthy();
        expect(el().querySelector('ngb-alert')).toBeNull();
    });

    it('unknown person: "geen lijst gevonden"', async () => {
        await show(null, ilse);
        expect(el().querySelector('ngb-alert').textContent).toContain('Sorry, geen lijst gevonden.');
        expect(kind('gimmi-wish-list')).toBeNull();
    });

    it('shows the name, a share link and the wish list of the person', async () => {
        await show(ria(), ilse);
        expect(el().querySelector('h1').textContent.trim()).toBe('Ria Receiver');
        expect(kind('gimmi-share').nativeElement.personToShare).toMatchObject({ id: 'ria', firstName: 'Ria', lastName: 'Receiver' });
        expect(kind('gimmi-share').nativeElement.label).toBe('Deel deze lijst');
        expect(kind('gimmi-wish-list').nativeElement.receiver).toMatchObject({ id: 'ria', firstName: 'Ria', lastName: 'Receiver' });
    });

    it('list of someone else: extra info read-only, no link to the own list (that is in the user menu)', async () => {
        await show(ria(), ilse);
        expect(el().textContent).not.toContain('Ga naar mijn lijst');
        expect(fixture.componentInstance.personIsUser()).toBe(false);
        expect(kind('gimmi-extra-info').nativeElement.canEdit).toBe(false);
        expect(kind('gimmi-wish-list').nativeElement.canAddWish).toBe(false);
    });

    it('own list (viewer.isSelf): extra info editable (viewer.can.update)', async () => {
        await show(ria(true), testUser({ id: 'ria', firstName: 'Ria', lastName: 'Receiver', fullName: 'Ria Receiver', email: 'ria@gimmi.be' }));
        expect(fixture.componentInstance.personIsUser()).toBe(true);
        expect(kind('gimmi-extra-info').nativeElement.canEdit).toBe(true);
        expect(kind('gimmi-wish-list').nativeElement.canAddWish).toBe(true);
    });

    it('list of someone else: the entry to a gift search for that person (sc-3639)', async () => {
        await show(ria(), ilse);
        expect(kind('gimmi-gift-search-entry').nativeElement.receiver).toMatchObject({ id: 'ria', firstName: 'Ria' });
    });

    it('own list: no entry to a gift search, so the recipient learns nothing (sc-3639)', async () => {
        await show(ria(true), testUser({ id: 'ria', firstName: 'Ria', lastName: 'Receiver', fullName: 'Ria Receiver', email: 'ria@gimmi.be' }));
        expect(kind('gimmi-gift-search-entry')).toBeNull();
    });

    it('sets the tab title: the name of the person, or "Mijn wensenlijst" on the own list', async () => {
        await show(ria(), ilse);
        expect(TestBed.inject(Title).getTitle()).toContain('Wensenlijst van Ria Receiver');
        await show(ria(true), ilse);
        expect(TestBed.inject(Title).getTitle()).toContain('Mijn wensenlijst');
    });

    it('not logged in: no link to an own list', async () => {
        await show(ria(), null);
        expect(el().querySelector('a.badge')).toBeNull();
    });

    it('passes on id, first name and extra info, and takes over the saved profile without reloading the wish list', async () => {
        await show(ria(true), ilse);
        const extra = kind('gimmi-extra-info');
        expect(extra.nativeElement.personId).toBe('ria');
        expect(extra.nativeElement.firstName).toBe('Ria');
        expect(extra.nativeElement.likes).toEqual([{ text: 'Boeken', url: null }]);
        const receiver = fixture.componentInstance.receiver();

        const updated: PersonProfile = { ...ria(true), likes: [{ text: 'Puzzels', url: null }], dislikes: [{ text: 'Sokken', url: null }] };
        extra.triggerEventHandler('saved', updated);
        await fixture.whenStable();
        expect(fixture.componentInstance.profile()).toBe(updated);
        expect(extra.nativeElement.dislikes).toEqual([{ text: 'Sokken', url: null }]);
        expect(fixture.componentInstance.receiver()).toBe(receiver);
    });
});
