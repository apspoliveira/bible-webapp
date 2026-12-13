import { Component, inject } from '@angular/core';
import { Icon } from './icon';
import { navGroups } from './navigation';
import { PaletteState } from './palette';

function greeting(hour = new Date().getHours()): string {
  if (hour < 6 || hour >= 20) return 'Boa noite';
  return hour < 13 ? 'Bom dia' : 'Boa tarde';
}

function marathonProgress(): number {
  try {
    const saved = JSON.parse(localStorage.getItem('bibleCrossrefsMarathon.v1') || 'null') as { mastered?: unknown } | null;
    return Array.isArray(saved?.mastered) ? saved.mastered.length : 0;
  } catch {
    return 0;
  }
}

@Component({
  selector: 'app-home',
  imports: [Icon],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly palette = inject(PaletteState);
  protected readonly greeting = greeting();
  protected readonly examples = ['João 3:16', 'Salmos 23', 'Romanos 8:28', 'Daniel 8:14'];
  protected readonly collections = navGroups().find((group) => group.title === 'Biblioteca')?.items ?? [];
  protected readonly tools = navGroups().filter((group) => group.title !== 'Biblioteca');
  protected readonly mastered = marathonProgress();

  constructor() {
    document.title = 'Estudo bíblico';
  }
}
