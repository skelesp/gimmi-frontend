import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';

import { GiftSearchSession } from '../../gift-search-session';
import { fakeSession } from '../../gift-search.testing';
import { OwnIdeaForm, ideaUrl } from './own-idea-form';

// "Eigen cadeau-idee" (sc-3644).
describe('OwnIdeaForm', () => {
  let fixture: ComponentFixture<OwnIdeaForm>;
  let session: ReturnType<typeof fakeSession>;
  let modal: { close: ReturnType<typeof vi.fn>; dismiss: ReturnType<typeof vi.fn> };

  function el(): HTMLElement { return fixture.nativeElement; }
  async function type(id: string, value: string) {
    const input = el().querySelector<HTMLInputElement>(`#${id}`);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }
  async function submit() {
    el().querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }
  function errors(): string[] {
    return Array.from(el().querySelectorAll('.text-danger')).map(e => e.textContent.trim());
  }

  beforeEach(async () => {
    session = fakeSession();
    modal = { close: vi.fn().mockName('close'), dismiss: vi.fn().mockName('dismiss') };
    await TestBed.configureTestingModule({
      imports: [OwnIdeaForm],
      providers: [{ provide: GiftSearchSession, useValue: session }, { provide: NgbActiveModal, useValue: modal }]
    }).compileComponents();
    fixture = TestBed.createComponent(OwnIdeaForm);
    await fixture.whenStable();
  });

  it('says that the recipient never sees it', () => {
    expect(el().textContent).toContain('Alleen de deelnemers zien dit idee. Het komt niet op de lijst van Jan.');
  });

  it('what, about how much and a link go on the shortlist; then the window closes', async () => {
    await type('ideaTitle', '  Workshop pottenbakken ');
    await type('ideaPrice', '45,50');
    await type('ideaUrl', 'example.com/workshop');
    await submit();
    expect(session.addOwnIdea).toHaveBeenCalledWith({ title: 'Workshop pottenbakken', priceCents: 4550, url: 'https://example.com/workshop' });
    expect(modal.close).toHaveBeenCalled();
  });

  it('only what: no price and no link', async () => {
    await type('ideaTitle', 'Etentje');
    await submit();
    expect(session.addOwnIdea).toHaveBeenCalledWith({ title: 'Etentje', priceCents: null, url: null });
  });

  it('nothing filled in, or only spaces: asks what it is', async () => {
    await submit();
    expect(errors()).toContain('Zeg wat het is.');
    await type('ideaTitle', '   ');
    await submit();
    expect(errors()).toContain('Zeg wat het is.');
    expect(session.addOwnIdea).not.toHaveBeenCalled();
  });

  it('an amount and a link that are not right', async () => {
    await type('ideaTitle', 'Boek');
    await type('ideaPrice', 'veel');
    await type('ideaUrl', 'geen adres');
    await submit();
    expect(errors()).toEqual(['Geef een bedrag in euro, bijvoorbeeld 25 of 24,99.', 'Dit is geen webadres.']);
    await type('ideaPrice', '99999999');
    expect(errors()).toContain('Dit bedrag is te groot.');
    expect(session.addOwnIdea).not.toHaveBeenCalled();
  });

  it('adding fails: the window stays open', async () => {
    session.addOwnIdea.mockResolvedValue(false);
    await type('ideaTitle', 'Boek');
    await submit();
    expect(session.addOwnIdea).toHaveBeenCalled();
    expect(modal.close).not.toHaveBeenCalled();
  });

  it('Annuleer closes without adding', () => {
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent.trim() === 'Annuleer')!.click();
    expect(modal.dismiss).toHaveBeenCalled();
  });
});

describe('ideaUrl', () => {
  it('adds https:// when needed and only accepts a web address with a domain', () => {
    expect(ideaUrl('')).toBeNull();
    expect(ideaUrl('bol.com/boek')).toBe('https://bol.com/boek');
    expect(ideaUrl('http://example.com')).toBe('http://example.com/');
    expect(ideaUrl('localhost')).toBeNull();
    expect(ideaUrl('a b')).toBeNull();
  });
});
