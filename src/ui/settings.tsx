import { createContext, useContext } from 'react';

/** Samma form som Settings i src/storage (strukturellt kompatibel). */
export interface UiSettings {
  theme: 'pub' | 'ljust';
  sound: boolean;
  effects: boolean;
  vibration: boolean;
  undoLeft: boolean;
  keepAwake: boolean;
}

export const UI_DEFAULT_SETTINGS: UiSettings = {
  theme: 'pub',
  sound: true,
  effects: true,
  vibration: true,
  undoLeft: false,
  keepAwake: true,
};

export const SettingsContext = createContext<UiSettings>(UI_DEFAULT_SETTINGS);

export function useSettings(): UiSettings {
  return useContext(SettingsContext);
}

/** Sätter tema och effektläge på <html> och uppdaterar theme-color. */
export function applyDocumentSettings(s: UiSettings): void {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.dataset.effects = s.effects ? 'on' : 'off';
  const color = getComputedStyle(root).getPropertyValue('--theme-color').trim() || (s.theme === 'pub' ? '#121512' : '#FAFAF7');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
