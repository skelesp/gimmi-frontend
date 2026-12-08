import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ImagesData } from 'src/app/features/images/images-data';
import { Thumb } from './thumb';

// A small photo of a wish or idea (sc-3644).
describe('Thumb', () => {
  let fixture: ComponentFixture<Thumb>;
  let images: { hasImage: ReturnType<typeof vi.fn>; src: ReturnType<typeof vi.fn> };
  const image = { key: 'wishes/a.jpg', width: 800, height: 600 } as never;

  function el(): HTMLElement { return fixture.nativeElement; }

  async function show(inputs: Record<string, unknown>) {
    fixture = TestBed.createComponent(Thumb);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    images = {
      hasImage: vi.fn().mockImplementation(value => !!value),
      src: vi.fn().mockImplementation((_value, width: number) => `https://img.example/${width}`)
    };
    await TestBed.configureTestingModule({ imports: [Thumb], providers: [{ provide: ImagesData, useValue: images }] }).compileComponents();
  });

  it('a photo at twice the size, for sharp screens', async () => {
    await show({ image, size: 48 });
    const img = el().querySelector('img');
    expect(img.getAttribute('src')).toBe('https://img.example/96');
    expect(img.style.width).toBe('48px');
  });

  it('a photo that does not load: the gift', async () => {
    await show({ image });
    el().querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(el().querySelector('img')).toBeNull();
    expect(el().querySelector('.placeholder-icon')).toBeTruthy();
  });

  it('no photo: a gift; an own idea: a light bulb', async () => {
    await show({ image: null });
    expect(el().querySelector('.placeholder-icon.own')).toBeNull();
    await show({ image, own: true });
    expect(el().querySelector('img')).toBeNull();
    expect(el().querySelector('.placeholder-icon.own')).toBeTruthy();
  });
});
