import type { ThemePreset, UserPreferences } from '../types';

export const THEME_PRESETS: Record<
  ThemePreset,
  { label: string; bgPrimary: string; bgSecondary: string; accentColor: string; sidebarBg: string; swatch: string }
> = {
  midnight: {
    label: 'Midnight',
    bgPrimary: '#080B14',
    bgSecondary: '#0D1220',
    accentColor: '#6366F1',
    sidebarBg: 'rgba(13, 18, 32, 0.80)',
    swatch: 'linear-gradient(135deg, #080B14, #6366F1)',
  },
  aurora: {
    label: 'Aurora',
    bgPrimary: '#061014',
    bgSecondary: '#0B1A20',
    accentColor: '#22C55E',
    sidebarBg: 'rgba(11, 26, 32, 0.80)',
    swatch: 'linear-gradient(135deg, #061014, #22C55E)',
  },
  ocean: {
    label: 'Ocean',
    bgPrimary: '#050C18',
    bgSecondary: '#0A162B',
    accentColor: '#38BDF8',
    sidebarBg: 'rgba(10, 22, 43, 0.80)',
    swatch: 'linear-gradient(135deg, #050C18, #38BDF8)',
  },
  violet: {
    label: 'Violet',
    bgPrimary: '#0C0818',
    bgSecondary: '#150E2A',
    accentColor: '#A78BFA',
    sidebarBg: 'rgba(21, 14, 42, 0.80)',
    swatch: 'linear-gradient(135deg, #0C0818, #A78BFA)',
  },
  graphite: {
    label: 'Graphite',
    bgPrimary: '#0B0D10',
    bgSecondary: '#13161B',
    accentColor: '#94A3B8',
    sidebarBg: 'rgba(19, 22, 27, 0.82)',
    swatch: 'linear-gradient(135deg, #0B0D10, #64748B)',
  },
};

export function applyPreferencesToDOM(prefs: UserPreferences): void {
  const root = document.documentElement;
  root.style.setProperty('--bg-primary', prefs.bgPrimary);
  root.style.setProperty('--bg-secondary', prefs.bgSecondary);
  root.style.setProperty('--accent-primary', prefs.accentColor);
  root.style.setProperty('--card-radius', `${prefs.borderRadius}px`);

  const glass = prefs.glassEffects;
  if (glass) {
    root.style.setProperty('--glass-surface', `rgba(255, 255, 255, ${glass.cardOpacity})`);
    root.style.setProperty('--glass-border', `rgba(255, 255, 255, ${glass.borderOpacity})`);
    root.style.setProperty('--glass-blur', `${glass.glassBlur}px`);
    root.style.setProperty('--glass-shadow', `0 8px 32px rgba(0, 0, 0, ${glass.shadowIntensity})`);
    root.style.setProperty(
      '--sidebar-bg',
      `color-mix(in srgb, ${prefs.bgSecondary} ${Math.round(glass.sidebarOpacity * 100)}%, transparent)`
    );
  } else {
    root.style.setProperty('--sidebar-bg', prefs.sidebarBg);
    root.style.setProperty('--glass-surface', `rgba(255, 255, 255, ${prefs.glassTransparency})`);
  }
}
