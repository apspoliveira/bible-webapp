import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, ElementRef, inject, OnDestroy, signal, viewChild } from '@angular/core';
import { App } from './app';
import { Home } from './home';
import { Icon } from './icon';
import { HOME, isActive, navGroups, NavItem, shellHref } from './navigation';
import { Palette, PaletteState } from './palette';
import { ThemeToggle } from './theme-toggle';
import { ToolFrame } from './tool-frame';

declare global {
  interface Window {
    /** Tells src/js/app-shell.js that its page is inside an app with its own navigation. */
    __BIBLIA_SHELL__?: boolean;
  }
}

const collapsedKey = 'bibliaSidebarCollapsed';
const scrollKey = 'bibliaAngularSidebarScroll';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(collapsedKey) === '1';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-root',
  imports: [App, Home, Icon, NgTemplateOutlet, Palette, ThemeToggle, ToolFrame],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  host: { '(click)': 'followLink($event)' },
})
export class Shell implements OnDestroy {
  protected readonly home = HOME;
  protected readonly groups = navGroups();
  protected readonly tabs: NavItem[] = [
    HOME,
    { title: 'Prática', description: '', href: '?abrir=index', icon: 'notebook-pen' },
    { title: 'Biblioteca', description: '', href: '?abrir=study-library', icon: 'library' },
    { title: 'Referências', description: '', href: '?abrir=crossrefs', icon: 'git-fork' },
  ];
  protected readonly palette = inject(PaletteState);
  protected readonly search = signal(location.search);
  protected readonly collapsed = signal(readCollapsed());
  protected readonly showingTool = new URLSearchParams(location.search).has('abrir');
  protected readonly showingHome = !location.search || new URLSearchParams(location.search).get('view') === 'inicio';
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  private readonly onKey = (event: KeyboardEvent): void => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (this.palette.isOpen()) this.palette.isOpen.set(false);
    else this.palette.open();
  };
  private readonly onMessage = (event: MessageEvent): void => {
    if (event.origin !== location.origin) return;
    const data = event.data as { type?: string; href?: string } | null;
    if (data?.type === 'biblia:palette') this.palette.open();
    if (data?.type === 'biblia:navigate' && data.href) location.assign(shellHref(data.href) ?? data.href);
  };
  private readonly onLeave = (): void => {
    try {
      sessionStorage.setItem(scrollKey, String(this.scroller()?.nativeElement.scrollTop ?? 0));
    } catch { /* only the menu position is lost */ }
  };

  constructor() {
    window.__BIBLIA_SHELL__ = true;
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('message', this.onMessage);
    window.addEventListener('pagehide', this.onLeave);
    afterNextRender(() => {
      const scroller = this.scroller()?.nativeElement;
      if (!scroller) return;
      try {
        scroller.scrollTop = Number(sessionStorage.getItem(scrollKey)) || 0;
      } catch { /* starts at the top */ }
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('message', this.onMessage);
    window.removeEventListener('pagehide', this.onLeave);
  }

  protected active(item: NavItem): boolean {
    return item === HOME ? this.showingHome : isActive(item, this.search());
  }

  protected currentTitle(): string {
    return this.groups.flatMap((group) => group.items).find((item) => this.active(item))?.title ?? 'Estudo bíblico';
  }

  protected moved(): void {
    this.search.set(location.search);
  }

  protected toggleSidebar(): void {
    this.collapsed.update((value) => !value);
    try {
      localStorage.setItem(collapsedKey, this.collapsed() ? '1' : '0');
    } catch { /* not remembered on the next visit */ }
  }

  protected openMenu(): void {
    this.menu().nativeElement.showModal();
  }

  protected closeMenu(event?: MouseEvent): void {
    const menu = this.menu().nativeElement;
    if (!event || event.target === menu) menu.close();
  }

  protected skip(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  /** Links to the existing pages open inside this app instead of leaving it. */
  protected followLink(event: MouseEvent): void {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const route = shellHref(link.href);
    if (!route) return;
    event.preventDefault();
    location.assign(route);
  }
}
