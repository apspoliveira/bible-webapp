import { TestBed } from '@angular/core/testing';
import { Home } from './home';
import { navGroups } from './navigation';
import { PaletteState } from './palette';

describe('Página inicial', () => {
  it('links to every tool exactly once', async () => {
    await TestBed.configureTestingModule({ imports: [Home] }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('li a') as NodeListOf<HTMLAnchorElement>)
      .map((link) => link.getAttribute('href'));
    expect(links.sort()).toEqual(navGroups().flatMap((group) => group.items.map((item) => item.href)).sort());
    fixture.destroy();
  });

  it('opens the search with an example passage', async () => {
    await TestBed.configureTestingModule({ imports: [Home] }).compileComponents();
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.examples button') as HTMLButtonElement).click();
    const palette = TestBed.inject(PaletteState);
    expect(palette.isOpen()).toBe(true);
    expect(palette.query()).toBe('João 3:16');
    fixture.destroy();
  });
});
