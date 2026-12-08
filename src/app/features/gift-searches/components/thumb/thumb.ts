import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faGift, faLightbulb } from '@fortawesome/free-solid-svg-icons';
import type { Schema } from '../../../../core/api/api-types';
import { ImagesData } from '../../../images/images-data';

/** A small square photo of a wish or idea; an own idea gets a light bulb, a wish without a photo a gift. */
@Component({
  selector: 'gimmi-thumb',
  template: `
    @if (src(); as url) {
      <img [src]="url" alt="" [style.width.px]="size()" [style.height.px]="size()" loading="lazy" (error)="failed.set(true)" />
    } @else {
      <span class="placeholder-icon" [class.own]="own()" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * .35" aria-hidden="true">
        <fa-icon [icon]="own() ? ownIcon : giftIcon"></fa-icon>
      </span>
    }`,
  styles: [`
    :host { display: inline-flex; flex: none; }
    img { object-fit: cover; border-radius: 6px; background: var(--bs-secondary-bg); }
    .placeholder-icon { display: flex; align-items: center; justify-content: center; border-radius: 6px;
      background: var(--bs-secondary-bg); color: var(--bs-secondary-color); }
    .placeholder-icon.own { background: #fff3cd; color: #664d03; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FaIconComponent]
})
export class Thumb {
  private images = inject(ImagesData);

  readonly image = input<Schema<'Image'> | null>(null);
  readonly own = input(false);
  readonly size = input(40);

  protected readonly ownIcon = faLightbulb;
  protected readonly giftIcon = faGift;
  protected readonly failed = signal(false);
  protected readonly src = computed(() => {
    const image = this.image();
    return !this.own() && !this.failed() && this.images.hasImage(image) ? this.images.src(image, this.size() * 2) : null;
  });
}
