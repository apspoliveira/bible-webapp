import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { IconName, ICONS } from './icons';

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" [innerHTML]="content()"></svg>`,
  styles: [`
    :host { display: inline-flex; flex: none; width: 18px; height: 18px; }
    svg { width: 100%; height: 100%; }
  `],
})
export class Icon {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input.required<IconName>();
  // Static markup from icons.ts, never user content.
  protected readonly content = computed(() => this.sanitizer.bypassSecurityTrustHtml(ICONS[this.name()]));
}
