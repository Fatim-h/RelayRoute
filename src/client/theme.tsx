import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ThemeId } from '../shared/api';

export type ColorMode = 'dark' | 'light';

export interface ThemePalette {
  bg: string;
  cardBg: string;
  elevatedBg: string;
  border: string;
  lineLit: string;
  lineDim: string;
  accent: string;
  text: string;
  muted: string;
  badgeBg: string;
  glow: string;
}

const DARK_THEMES: Record<ThemeId, ThemePalette> = {
  midnight_subway: {
    bg: '#090e1c',
    cardBg: '#111930',
    elevatedBg: '#182342',
    border: 'rgba(251, 191, 36, 0.22)',
    lineLit: '#fbbf24',
    lineDim: '#27355c',
    accent: '#f59e0b',
    text: '#f8fafc',
    muted: '#94a3b8',
    badgeBg: '#1b2642',
    glow: 'rgba(251, 191, 36, 0.38)',
  },
  lost_library: {
    bg: '#111714',
    cardBg: '#19221d',
    elevatedBg: '#212d26',
    border: 'rgba(74, 222, 128, 0.22)',
    lineLit: '#4ade80',
    lineDim: '#2d3f35',
    accent: '#22c55e',
    text: '#f0fdf4',
    muted: '#86efac',
    badgeBg: '#222e27',
    glow: 'rgba(74, 222, 128, 0.35)',
  },
  space_freight: {
    bg: '#060912',
    cardBg: '#0e1526',
    elevatedBg: '#141f38',
    border: 'rgba(34, 211, 238, 0.24)',
    lineLit: '#22d3ee',
    lineDim: '#1c2d4a',
    accent: '#06b6d4',
    text: '#ecfeff',
    muted: '#7dd3fc',
    badgeBg: '#152038',
    glow: 'rgba(34, 211, 238, 0.42)',
  },
  island_expedition: {
    bg: '#081d21',
    cardBg: '#0f2c32',
    elevatedBg: '#153a42',
    border: 'rgba(52, 211, 153, 0.24)',
    lineLit: '#34d399',
    lineDim: '#1d464e',
    accent: '#10b981',
    text: '#ecfdf5',
    muted: '#6ee7b7',
    badgeBg: '#153940',
    glow: 'rgba(52, 211, 153, 0.38)',
  },
  museum_heist: {
    bg: '#150e1c',
    cardBg: '#22172e',
    elevatedBg: '#2d1e3d',
    border: 'rgba(251, 113, 133, 0.24)',
    lineLit: '#fb7185',
    lineDim: '#3c294f',
    accent: '#f43f5e',
    text: '#fff1f2',
    muted: '#fda4af',
    badgeBg: '#2e1f3d',
    glow: 'rgba(251, 113, 133, 0.38)',
  },
};

const LIGHT_THEMES: Record<ThemeId, ThemePalette> = {
  midnight_subway: {
    bg: '#f8fafc',
    cardBg: '#ffffff',
    elevatedBg: '#f1f5f9',
    border: 'rgba(15, 23, 42, 0.14)',
    lineLit: '#d97706',
    lineDim: '#cbd5e1',
    accent: '#f59e0b',
    text: '#0f172a',
    muted: '#475569',
    badgeBg: '#f1f5f9',
    glow: 'rgba(217, 119, 6, 0.22)',
  },
  lost_library: {
    bg: '#f4efe2',
    cardBg: '#fbf8f1',
    elevatedBg: '#efe8d8',
    border: 'rgba(28, 25, 23, 0.14)',
    lineLit: '#15803d',
    lineDim: '#d6ccb8',
    accent: '#16a34a',
    text: '#1c1917',
    muted: '#57534e',
    badgeBg: '#efe8d8',
    glow: 'rgba(21, 128, 61, 0.2)',
  },
  space_freight: {
    bg: '#f0f9ff',
    cardBg: '#ffffff',
    elevatedBg: '#e0f2fe',
    border: 'rgba(8, 47, 73, 0.14)',
    lineLit: '#0284c7',
    lineDim: '#bae6fd',
    accent: '#06b6d4',
    text: '#082f49',
    muted: '#0369a1',
    badgeBg: '#e0f2fe',
    glow: 'rgba(2, 132, 199, 0.22)',
  },
  island_expedition: {
    bg: '#f0fdf4',
    cardBg: '#ffffff',
    elevatedBg: '#dcfce7',
    border: 'rgba(6, 78, 59, 0.14)',
    lineLit: '#059669',
    lineDim: '#a7f3d0',
    accent: '#10b981',
    text: '#064e3b',
    muted: '#047857',
    badgeBg: '#dcfce7',
    glow: 'rgba(5, 150, 105, 0.22)',
  },
  museum_heist: {
    bg: '#fff1f2',
    cardBg: '#ffffff',
    elevatedBg: '#ffe4e6',
    border: 'rgba(76, 5, 25, 0.14)',
    lineLit: '#e11d48',
    lineDim: '#fecdd3',
    accent: '#f43f5e',
    text: '#4c0519',
    muted: '#be123c',
    badgeBg: '#ffe4e6',
    glow: 'rgba(225, 29, 72, 0.22)',
  },
};

interface AppThemeContextValue {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  palette: ThemePalette;
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

const STORAGE_KEY = 'relay_route_color_mode';

export function AppThemeProvider({
  initialTheme = 'space_freight',
  children,
}: {
  initialTheme?: ThemeId;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<ThemeId>(initialTheme);
  const [colorMode, setColorModeState] = useState<ColorMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage restrictions
    }
    return 'dark';
  });

  useEffect(() => {
    setTheme(initialTheme);
  }, [initialTheme]);

  const setColorMode = useCallback((mode: ColorMode) => {
    setColorModeState(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const toggleColorMode = useCallback(() => {
    setColorMode(colorMode === 'dark' ? 'light' : 'dark');
  }, [colorMode, setColorMode]);

  useEffect(() => {
    document.documentElement.dataset.colorMode = colorMode;
    document.documentElement.style.colorScheme = colorMode;
  }, [colorMode]);

  const palette = useMemo(
    () =>
      (colorMode === 'light' ? LIGHT_THEMES[theme] : DARK_THEMES[theme]) ??
      DARK_THEMES.midnight_subway,
    [colorMode, theme]
  );

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      colorMode,
      setColorMode,
      toggleColorMode,
      palette,
    }),
    [theme, colorMode, setColorMode, toggleColorMode, palette]
  );

  return (
    <AppThemeContext.Provider value={value}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) {
    const fallbackPalette = DARK_THEMES.midnight_subway;
    return {
      theme: 'midnight_subway',
      setTheme: () => {},
      colorMode: 'dark',
      setColorMode: () => {},
      toggleColorMode: () => {},
      palette: fallbackPalette,
    };
  }
  return ctx;
}

export function ColorModeToggleButton({ className = '' }: { className?: string }) {
  const { colorMode, toggleColorMode, palette } = useAppTheme();
  const isLight = colorMode === 'light';

  return (
    <button
      type="button"
      onClick={toggleColorMode}
      aria-pressed={isLight}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition active:scale-[0.98] ${className}`}
      style={{
        backgroundColor: palette.badgeBg,
        color: palette.text,
        borderColor: palette.border,
      }}
    >
      <span>{isLight ? '🌙 Dark' : '☀️ Light'}</span>
    </button>
  );
}