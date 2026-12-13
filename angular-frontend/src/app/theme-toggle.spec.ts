import { TestBed } from '@angular/core/testing';
import { ThemeToggle } from './theme-toggle';

describe('Tema partilhado', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset['theme'];
    document.documentElement.style.removeProperty('color-scheme');
  });

  it('uses the existing preference and saves a changed theme under the shared key', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('dark');
    const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    await TestBed.configureTestingModule({ imports: [ThemeToggle] }).compileComponents();
    const fixture = TestBed.createComponent(ThemeToggle);
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(save).toHaveBeenCalledWith('biblePracticeTheme', 'light');
    window.dispatchEvent(new StorageEvent('storage', { key: 'biblePracticeTheme', newValue: 'dark' }));
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    fixture.destroy();
  });

  it('reports when the selected theme cannot be saved', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue('light');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('sem espaço'); });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await TestBed.configureTestingModule({ imports: [ThemeToggle] }).compileComponents();
    const fixture = TestBed.createComponent(ThemeToggle);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('não ficou guardado');
    fixture.destroy();
  });
});
