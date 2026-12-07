import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { applyBrowserTheme } from '../shared/browser-theme';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'wizhr.theme';

function initialTheme(doc: Document): ThemeMode {
  const fromDom = doc.documentElement.dataset['theme'];
  if (fromDom === 'dark' || fromDom === 'light') return fromDom;
  try {
    const stored = doc.defaultView?.localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch { /* ignore storage errors */ }
  return doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Manages Light / Dark workspace appearance (`data-theme` on `<html>`),
 * persists user preference cleanly, and keeps browser chrome synced.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  readonly mode = signal<ThemeMode>(initialTheme(this.doc));
  readonly isDark = computed(() => this.mode() === 'dark');

  constructor() {
    effect(() => {
      const mode = this.mode();
      const root = this.doc.documentElement;
      root.dataset['theme'] = mode;
      root.style.colorScheme = mode;
      try {
        this.doc.defaultView?.localStorage.setItem(STORAGE_KEY, mode);
      } catch { /* ignore storage errors */ }
      applyBrowserTheme(this.doc);
    });
  }

  toggle(): void {
    this.mode.update(current => current === 'dark' ? 'light' : 'dark');
  }

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }
}
