import './index.css';

import {
  createContext,
  type ReactNode,
  StrictMode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createRoot } from 'react-dom/client';
import type {
  AitaVerdictOption,
  LegStartResponse,
  LegSubmitResponse,
  RouteTodayResponse,
  ThemeId,
} from '../shared/api';
import {
  AchievementsScreen,
  AchievementUnlockedPopup,
  useAchievementUnlockNotifier,
} from './components/AchievementsSection';
import { MiniGameModal } from './components/MiniGameModal';
import { ShareStandingsCard } from './components/ShareStandingsCard';
import { TeamLineupScreen } from './components/TeamLineupScreen';
import { TransitMap } from './components/TransitMap';

export type ColorMode = 'dark' | 'light';
export type ScreenView =
  | 'hub'
  | 'route'
  | 'team'
  | 'leaderboard'
  | 'achievements';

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

interface LeaderboardEntry {
  username: string;
  points: number;
}

const CHALLENGE_GUIDE: {
  id: string;
  name: string;
  summary: string;
}[] = [
  {
    id: 'sequence_lock',
    name: 'Sequence Lock',
    summary: 'Spot the number pattern and select the next signal value.',
  },
  {
    id: 'signal_path',
    name: 'Signal Path',
    summary:
      'Steer step-by-step from start to goal while avoiding blocked tiles.',
  },
  {
    id: 'pulse_sync',
    name: 'Pulse Sync',
    summary:
      'Tap PULSE the required number of times inside the moving green zone.',
  },
  {
    id: 'code_relay',
    name: 'Code Relay',
    summary: 'Adjust digits (1–9) so their sum hits the target number.',
  },
];

const RANK_GUIDE: {
  title: string;
  minPoints: number;
  stationBonus: string;
  verdictGuesses: number;
  cooldown: string;
  tier: string;
}[] = [
  {
    title: 'Grand Dispatch Legend',
    minPoints: 2500,
    stationBonus: '+10 pts',
    verdictGuesses: 8,
    cooldown: '1m 30s',
    tier: 'Tier 4',
  },
  {
    title: 'Express Captain',
    minPoints: 1200,
    stationBonus: '+7 pts',
    verdictGuesses: 7,
    cooldown: '2m 00s',
    tier: 'Tier 3',
  },
  {
    title: 'Line Conductor',
    minPoints: 650,
    stationBonus: '+5 pts',
    verdictGuesses: 7,
    cooldown: '2m 30s',
    tier: 'Tier 3',
  },
  {
    title: 'Signal Chief',
    minPoints: 350,
    stationBonus: '+4 pts',
    verdictGuesses: 6,
    cooldown: '3m 00s',
    tier: 'Tier 2',
  },
  {
    title: 'Switch Operator',
    minPoints: 175,
    stationBonus: '+3 pts',
    verdictGuesses: 6,
    cooldown: '3m 30s',
    tier: 'Tier 2',
  },
  {
    title: 'Relay Runner',
    minPoints: 75,
    stationBonus: '+2 pts',
    verdictGuesses: 5,
    cooldown: '4m 00s',
    tier: 'Tier 1',
  },
  {
    title: 'Platform Scout',
    minPoints: 25,
    stationBonus: '+1 pt',
    verdictGuesses: 5,
    cooldown: '4m 30s',
    tier: 'Tier 1',
  },
  {
    title: 'Ticket Holder',
    minPoints: 0,
    stationBonus: '+0 pts',
    verdictGuesses: 5,
    cooldown: '5m 00s',
    tier: 'Tier 0',
  },
];

const CHALLENGE_META: Record<
  string,
  { badge: string; accent: string; tag: string }
> = {
  sequence_lock: {
    badge: '123',
    accent: '#38bdf8',
    tag: 'PATTERN',
  },
  signal_path: {
    badge: '↗',
    accent: '#4ade80',
    tag: 'GRID',
  },
  pulse_sync: {
    badge: '◎',
    accent: '#f472b6',
    tag: 'TIMING',
  },
  code_relay: {
    badge: '#',
    accent: '#fb923c',
    tag: 'LOGIC',
  },
};

const DARK_THEMES: Record<ThemeId, ThemePalette> = {
  midnight_subway: {
    bg: '#171b42',
    cardBg: '#22285c',
    elevatedBg: '#2d3578',
    border: '#7986cb',
    lineLit: '#f472b6',
    lineDim: '#39428a',
    accent: '#ffd166',
    text: '#ffffff',
    muted: '#c7d2fe',
    badgeBg: '#28306b',
    glow: 'rgba(244, 114, 182, 0.45)',
  },
  lost_library: {
    bg: '#191d45',
    cardBg: '#23295e',
    elevatedBg: '#2f377a',
    border: '#818cf8',
    lineLit: '#f9a8d4',
    lineDim: '#3b448f',
    accent: '#fcd34d',
    text: '#ffffff',
    muted: '#cbd5e1',
    badgeBg: '#29316e',
    glow: 'rgba(249, 168, 212, 0.42)',
  },
  space_freight: {
    bg: '#161a3d',
    cardBg: '#202657',
    elevatedBg: '#2b3373',
    border: '#7c8ce0',
    lineLit: '#f472b6',
    lineDim: '#374085',
    accent: '#fbbf24',
    text: '#ffffff',
    muted: '#c7d2fe',
    badgeBg: '#262e69',
    glow: 'rgba(244, 114, 182, 0.45)',
  },
  island_expedition: {
    bg: '#181c44',
    cardBg: '#22285c',
    elevatedBg: '#2d3578',
    border: '#818cf8',
    lineLit: '#fb7185',
    lineDim: '#3a438c',
    accent: '#fde047',
    text: '#ffffff',
    muted: '#c7d2fe',
    badgeBg: '#28306b',
    glow: 'rgba(251, 113, 133, 0.42)',
  },
  museum_heist: {
    bg: '#1a1942',
    cardBg: '#252459',
    elevatedBg: '#313075',
    border: '#a5b4fc',
    lineLit: '#f472b6',
    lineDim: '#3f3d8a',
    accent: '#fcd34d',
    text: '#ffffff',
    muted: '#ddd6fe',
    badgeBg: '#2b2a66',
    glow: 'rgba(244, 114, 182, 0.45)',
  },
};

const LIGHT_THEMES: Record<ThemeId, ThemePalette> = {
  midnight_subway: {
    bg: '#dce2ff',
    cardBg: '#ffffff',
    elevatedBg: '#f3e8ff',
    border: '#4f46e5',
    lineLit: '#db2777',
    lineDim: '#c7d2fe',
    accent: '#f59e0b',
    text: '#1e1b4b',
    muted: '#4338ca',
    badgeBg: '#eef2ff',
    glow: 'rgba(219, 39, 119, 0.25)',
  },
  lost_library: {
    bg: '#e0e5ff',
    cardBg: '#ffffff',
    elevatedBg: '#fdf2f8',
    border: '#4f46e5',
    lineLit: '#db2777',
    lineDim: '#c7d2fe',
    accent: '#d97706',
    text: '#1e1b4b',
    muted: '#4338ca',
    badgeBg: '#eef2ff',
    glow: 'rgba(219, 39, 119, 0.25)',
  },
  space_freight: {
    bg: '#dce2ff',
    cardBg: '#ffffff',
    elevatedBg: '#fce7f3',
    border: '#4338ca',
    lineLit: '#db2777',
    lineDim: '#c7d2fe',
    accent: '#f59e0b',
    text: '#1e1b4b',
    muted: '#3730a3',
    badgeBg: '#eef2ff',
    glow: 'rgba(219, 39, 119, 0.25)',
  },
  island_expedition: {
    bg: '#dfe5ff',
    cardBg: '#ffffff',
    elevatedBg: '#fce7f3',
    border: '#4f46e5',
    lineLit: '#e11d48',
    lineDim: '#c7d2fe',
    accent: '#f59e0b',
    text: '#1e1b4b',
    muted: '#4338ca',
    badgeBg: '#eef2ff',
    glow: 'rgba(225, 29, 72, 0.25)',
  },
  museum_heist: {
    bg: '#e5e0ff',
    cardBg: '#ffffff',
    elevatedBg: '#fce7f3',
    border: '#6d28d9',
    lineLit: '#db2777',
    lineDim: '#ddd6fe',
    accent: '#f59e0b',
    text: '#1e1b4b',
    muted: '#5b21b6',
    badgeBg: '#f5f3ff',
    glow: 'rgba(219, 39, 119, 0.25)',
  },
};

function FieldGuideModal({
  currentRank,
  onClose,
}: {
  currentRank: string;
  onClose: () => void;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Relay Route Field Guide"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="pixel-frame flex max-h-[88dvh] w-full max-w-2xl flex-col gap-4 overflow-y-auto p-4 sm:p-5"
        style={{
          background: isLight
            ? 'linear-gradient(180deg, #ffffff 0%, #eef2ff 100%)'
            : 'linear-gradient(180deg, #252c66 0%, #191e4a 100%)',
          borderColor: outlineInk,
          color: palette.text,
          boxShadow: `6px 6px 0px ${outlineInk}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 border-b-2 pb-3"
          style={{ borderColor: outlineInk }}
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="border-2 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest"
                style={{
                  backgroundColor: palette.accent,
                  borderColor: outlineInk,
                  color: '#1e1b4b',
                }}
              >
                FIELD GUIDE
              </span>
              <span
                className="border-2 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                style={{
                  backgroundColor: palette.badgeBg,
                  borderColor: outlineInk,
                  color: palette.lineLit,
                }}
              >
                RANK: {currentRank}
              </span>
            </div>
            <h2 className="font-pixel-title pixel-text-shadow text-sm uppercase sm:text-lg">
              HOW RELAY ROUTE WORKS
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field Guide"
            className="pixel-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-xs font-black uppercase"
            style={{
              backgroundColor: palette.lineLit,
              borderColor: outlineInk,
              color: '#ffffff',
            }}
          >
            ✕
          </button>
        </div>

        <div
          className="flex items-center gap-3 border-2 px-3.5 py-3"
          style={{
            background: isLight
              ? 'linear-gradient(90deg, #fef3c7 0%, #fce7f3 100%)'
              : 'linear-gradient(90deg, #312e81 0%, #4c1d95 100%)',
            borderColor: outlineInk,
            boxShadow: `3px 3px 0px ${outlineInk}`,
          }}
        >
          <span
            aria-hidden="true"
            className="font-pixel-title flex h-10 w-10 shrink-0 items-center justify-center border-2 text-xs"
            style={{
              backgroundColor: palette.accent,
              borderColor: outlineInk,
              color: '#1e1b4b',
            }}
          >
            5×5
          </span>
          <p className="text-xs font-extrabold leading-relaxed">
            Teams of <span style={{ color: palette.accent }}>5 runners</span>{' '}
            relay across{' '}
            <span style={{ color: palette.accent }}>5 daily stations</span> by
            clearing mini-games to unlock AITA story clues and crack the verdict
            together.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-pixel-title pixel-text-shadow text-[11px] uppercase sm:text-xs"
              style={{ color: palette.accent }}
            >
              STATION CHALLENGES
            </h3>
            <span
              className="text-[10px] font-bold uppercase"
              style={{ color: palette.muted }}
            >
              4 MINI-GAMES
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {CHALLENGE_GUIDE.map((item) => {
              const meta = CHALLENGE_META[item.id] ?? {
                badge: '★',
                accent: palette.accent,
                tag: 'RELAY',
              };
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 border-2 p-3 transition"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    boxShadow: `3px 3px 0px ${outlineInk}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="font-mono flex h-7 w-7 shrink-0 items-center justify-center border-2 text-xs font-black"
                        style={{
                          backgroundColor: meta.accent,
                          borderColor: outlineInk,
                          color: '#1e1b4b',
                        }}
                      >
                        {meta.badge}
                      </span>
                      <span
                        className="text-xs font-black uppercase tracking-wide"
                        style={{ color: palette.text }}
                      >
                        {item.name}
                      </span>
                    </div>
                    <span
                      className="border px-1.5 py-0.5 font-mono text-[9px] font-black uppercase"
                      style={{
                        backgroundColor: palette.cardBg,
                        borderColor: outlineInk,
                        color: meta.accent,
                      }}
                    >
                      {meta.tag}
                    </span>
                  </div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: palette.muted }}
                  >
                    {item.summary}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-pixel-title pixel-text-shadow text-[11px] uppercase sm:text-xs"
              style={{ color: palette.accent }}
            >
              RANKS &amp; PERKS
            </h3>
            <span
              className="text-[10px] font-bold uppercase"
              style={{ color: palette.muted }}
            >
              BONUS • GUESSES • COOLDOWN
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {RANK_GUIDE.map((r, idx) => {
              const isCurrent =
                r.title.toLowerCase() === currentRank.trim().toLowerCase();
              const isTopThree = idx < 3;

              return (
                <div
                  key={r.title}
                  className="flex flex-col gap-2 border-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  style={{
                    background: isCurrent
                      ? isLight
                        ? 'linear-gradient(90deg, #fef08a 0%, #fbcfe8 100%)'
                        : 'linear-gradient(90deg, #3b2f6b 0%, #581c87 100%)'
                      : palette.elevatedBg,
                    borderColor: isCurrent ? palette.accent : outlineInk,
                    boxShadow: isCurrent
                      ? `3px 3px 0px ${palette.accent}`
                      : `2px 2px 0px ${outlineInk}`,
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-mono border px-1.5 py-0.5 text-[10px] font-black"
                      style={{
                        backgroundColor: isTopThree
                          ? palette.accent
                          : palette.cardBg,
                        borderColor: outlineInk,
                        color: isTopThree ? '#1e1b4b' : palette.muted,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="text-xs font-black uppercase tracking-wide"
                      style={{
                        color:
                          isCurrent && isLight ? '#1e1b4b' : palette.text,
                      }}
                    >
                      {r.title}
                    </span>
                    <span
                      className="font-mono text-[10px] font-bold"
                      style={{
                        color:
                          isCurrent && isLight ? '#312e81' : palette.muted,
                      }}
                    >
                      {r.minPoints}+ PTS
                    </span>
                    {isCurrent && (
                      <span
                        className="border-2 px-1.5 py-0.5 text-[9px] font-black uppercase"
                        style={{
                          backgroundColor: palette.lineLit,
                          borderColor: outlineInk,
                          color: '#ffffff',
                        }}
                      >
                        ★ YOU
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-black">
                    <span
                      className="border px-1.5 py-0.5"
                      style={{
                        backgroundColor: palette.cardBg,
                        borderColor: outlineInk,
                        color: isCurrent && isLight ? '#b45309' : palette.accent,
                      }}
                    >
                      {r.stationBonus}
                    </span>
                    <span
                      className="border px-1.5 py-0.5"
                      style={{
                        backgroundColor: palette.cardBg,
                        borderColor: outlineInk,
                        color: palette.text,
                      }}
                    >
                      {r.verdictGuesses} GUESSES
                    </span>
                    <span
                      className="border px-1.5 py-0.5"
                      style={{
                        backgroundColor: palette.cardBg,
                        borderColor: outlineInk,
                        color: palette.lineLit,
                      }}
                    >
                      {r.cooldown} CD
                    </span>
                    <span
                      className="border px-1.5 py-0.5 uppercase"
                      style={{
                        backgroundColor: palette.badgeBg,
                        borderColor: outlineInk,
                        color: palette.muted,
                      }}
                    >
                      {r.tier}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AppThemeContextValue {
  theme: ThemeId;
  colorMode: ColorMode;
  setColorMode: (mode: ColorMode) => void;
  toggleColorMode: () => void;
  palette: ThemePalette;
}

const AppThemeContext = createContext<AppThemeContextValue | null>(null);
const COLOR_MODE_STORAGE_KEY = 'relay_route_color_mode';
const VERDICT_SHARE_PROMPT_KEY = 'relay_route_verdict_share_prompted_v1';

export function AppThemeProvider({
  theme = 'midnight_subway',
  children,
}: {
  theme?: ThemeId;
  children: ReactNode;
}) {
  const [colorMode, setColorModeState] = useState<ColorMode>(() => {
    try {
      const saved = window.localStorage.getItem(COLOR_MODE_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  const setColorMode = useCallback((mode: ColorMode) => {
    setColorModeState(mode);
    try {
      window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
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
    return {
      theme: 'midnight_subway',
      colorMode: 'dark',
      setColorMode: () => {},
      toggleColorMode: () => {},
      palette: DARK_THEMES.midnight_subway,
    };
  }
  return ctx;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCooldownMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatOrdinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

function PixelRunnerAvatar({
  username,
  rank,
  size = 52,
}: {
  username: string;
  rank: number;
  size?: number;
}) {
  const { palette, colorMode } = useAppTheme();
  const outlineInk = colorMode === 'light' ? '#1e1b4b' : '#0b0e26';
  const shirtColor =
    rank === 1 ? '#ec4899' : rank <= 3 ? '#a855f7' : '#6366f1';

  return (
    <div
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-3"
      style={{
        width: size,
        height: size,
        backgroundColor: colorMode === 'light' ? '#fef9c3' : '#f8fafc',
        borderColor: outlineInk,
        boxShadow: `0 0 0 2px ${rank === 1 ? palette.accent : palette.border}`,
      }}
    >
      <svg
        viewBox="0 0 32 32"
        className="h-[82%] w-[82%]"
        shapeRendering="crispEdges"
      >
        <rect x="10" y="5" width="12" height="4" fill="#312e81" />
        <rect x="8" y="7" width="3" height="5" fill="#312e81" />
        <rect x="21" y="7" width="3" height="5" fill="#312e81" />
        <rect x="11" y="4" width="4" height="2" fill="#4338ca" />
        <rect x="17" y="4" width="4" height="2" fill="#4338ca" />
        <rect x="11" y="9" width="10" height="8" fill="#fdba74" />
        <rect x="13" y="12" width="2" height="2" fill="#1e1b4b" />
        <rect x="17" y="12" width="2" height="2" fill="#1e1b4b" />
        <rect x="14" y="17" width="4" height="3" fill="#f59e0b" />
        <rect x="7" y="20" width="18" height="12" fill={shirtColor} />
        <polygon points="16,20 12,25 16,29 20,25" fill="#312e81" />
      </svg>
      <span className="sr-only">{username}</span>
    </div>
  );
}

function LaurelWreath({
  side,
  color = '#eab308',
}: {
  side: 'left' | 'right';
  color?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 88"
      className="h-16 w-7 shrink-0 sm:h-20 sm:w-9"
      style={{
        transform: side === 'right' ? 'scaleX(-1)' : undefined,
      }}
    >
      <path
        d="M 28 82 C 14 66, 10 38, 22 10"
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {[16, 28, 40, 52, 64, 74].map((y, i) => {
        const x = 14 + Math.abs(i - 2) * 2;
        return (
          <ellipse
            key={y}
            cx={x}
            cy={y}
            rx="7"
            ry="3.5"
            transform={`rotate(${-32 + i * 5} ${x} ${y})`}
            fill={color}
          />
        );
      })}
    </svg>
  );
}

function LeaderboardScreen({
  leaderboardTab,
  setLeaderboardTab,
  rows,
  loading,
  currentUsername,
}: {
  leaderboardTab: 'day' | 'all';
  setLeaderboardTab: (tab: 'day' | 'all') => void;
  rows: LeaderboardEntry[];
  loading: boolean;
  currentUsername: string;
  onBack: () => void;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const first = rows[0] ?? null;
  const second = rows[1] ?? null;
  const third = rows[2] ?? null;
  const leftColumn = rows.slice(3, 6);
  const rightColumn = rows.slice(6, 9);

  const renderRunnerRow = (entry: LeaderboardEntry, rankIndex: number) => {
    const rankNum = rankIndex + 1;
    const isMe = entry.username === currentUsername;
    return (
      <div
        key={`${entry.username}-${rankNum}`}
        className="flex items-center justify-between gap-2.5 rounded-full border-2 px-2.5 py-1.5 transition"
        style={{
          background: isLight
            ? 'linear-gradient(90deg, #6366f1 0%, #8b5cf6 100%)'
            : 'linear-gradient(90deg, #2d3578 0%, #4c1d95 100%)',
          borderColor: isMe ? palette.accent : outlineInk,
          boxShadow: `3px 3px 0px ${outlineInk}`,
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="font-pixel-title pixel-text-shadow w-10 shrink-0 text-right text-[11px] sm:text-xs"
            style={{ color: palette.accent }}
          >
            {formatOrdinal(rankNum)}
          </span>
          <PixelRunnerAvatar username={entry.username} rank={rankNum} size={36} />
          <span className="truncate text-xs font-bold uppercase tracking-wide text-white sm:text-sm">
            {entry.username}
          </span>
        </div>
        <span
          className="font-pixel-title pixel-text-shadow shrink-0 pr-1.5 text-[11px] sm:text-xs"
          style={{ color: '#ffffff' }}
        >
          {entry.points}
        </span>
      </div>
    );
  };

  return (
    <section
      aria-label="Relay Route Leaderboard"
      className="pixel-frame relative flex w-full flex-col overflow-hidden p-3 sm:p-5"
      style={{
        borderColor: outlineInk,
        background: isLight
          ? 'radial-gradient(circle at 50% 26%, #fde68a 0%, #c4b5fd 42%, #4f46e5 100%)'
          : 'radial-gradient(circle at 50% 26%, #7e22ce 0%, #312e81 48%, #171b42 100%)',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 800 540"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
      >
        {Array.from({ length: 18 }).map((_, idx) => {
          const angle = (idx * 20 * Math.PI) / 180;
          const x2 = 400 + Math.cos(angle) * 650;
          const y2 = 165 + Math.sin(angle) * 650;
          return (
            <line
              key={idx}
              x1={400}
              y1={165}
              x2={x2}
              y2={y2}
              stroke={isLight ? '#ffffff' : '#f472b6'}
              strokeWidth={idx % 2 === 0 ? '14' : '7'}
            />
          );
        })}
        <polygon
          points="250,70 255,82 267,87 255,92 250,104 245,92 233,87 245,82"
          fill="#fef08a"
        />
        <polygon
          points="560,62 564,72 574,76 564,80 560,90 556,80 546,76 556,72"
          fill="#fef08a"
        />
        <polygon
          points="620,175 623,183 631,186 623,189 620,197 617,189 609,186 617,183"
          fill="#ffffff"
        />
      </svg>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLeaderboardTab('day')}
            className="pixel-btn min-h-9.5 cursor-pointer px-3 py-1.5 text-[10px] font-bold uppercase sm:text-xs"
            style={{
              backgroundColor:
                leaderboardTab === 'day' ? palette.lineLit : palette.cardBg,
              borderColor: outlineInk,
              color: leaderboardTab === 'day' ? '#ffffff' : palette.text,
            }}
          >
            TODAY
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardTab('all')}
            className="pixel-btn min-h-9.5 cursor-pointer px-3 py-1.5 text-[10px] font-bold uppercase sm:text-xs"
            style={{
              backgroundColor:
                leaderboardTab === 'all' ? palette.lineLit : palette.cardBg,
              borderColor: outlineInk,
              color: leaderboardTab === 'all' ? '#ffffff' : palette.text,
            }}
          >
            ALL-TIME
          </button>
        </div>
      </div>

      <h2
        className="font-pixel-title pixel-text-shadow relative z-10 mt-2 text-center text-lg uppercase tracking-wider sm:text-2xl"
        style={{ color: '#ffffff' }}
      >
        LEADERBOARD
      </h2>

      {loading ? (
        <div className="relative z-10 my-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className="pixel-frame h-24 animate-pulse"
            style={{ backgroundColor: palette.cardBg, borderColor: outlineInk }}
          />
          <div
            className="pixel-frame h-24 animate-pulse"
            style={{ backgroundColor: palette.cardBg, borderColor: outlineInk }}
          />
        </div>
      ) : rows.length === 0 ? (
        <div
          className="pixel-frame relative z-10 my-6 px-4 py-8 text-center"
          style={{ backgroundColor: palette.cardBg, borderColor: outlineInk }}
        >
          <p
            className="text-xs font-bold uppercase"
            style={{ color: palette.text }}
          >
            No relay runners on the board yet.
          </p>
          <p className="mt-1 text-xs" style={{ color: palette.muted }}>
            Light a station to claim the 1st-place crown!
          </p>
        </div>
      ) : (
        <>
          <div className="relative z-10 mt-3 grid grid-cols-3 items-end gap-2 sm:mt-4 sm:gap-4">
            <div className="flex flex-col items-center text-center">
              {second ? (
                <>
                  <span
                    className="font-pixel-title pixel-text-shadow mb-1 text-xs sm:text-base"
                    style={{ color: '#f59e0b' }}
                  >
                    2nd
                  </span>
                  <PixelRunnerAvatar
                    username={second.username}
                    rank={2}
                    size={54}
                  />
                  <span className="mt-1.5 max-w-27.5 truncate text-[11px] font-extrabold uppercase text-white sm:max-w-37.5 sm:text-xs">
                    {second.username}
                  </span>
                  <span
                    className="font-pixel-title pixel-text-shadow text-[11px] sm:text-xs"
                    style={{ color: '#fef08a' }}
                  >
                    {second.points}
                  </span>
                </>
              ) : (
                <div className="h-24" />
              )}
            </div>

            <div className="flex flex-col items-center text-center">
              {first && (
                <>
                  <span
                    className="font-pixel-title pixel-text-shadow mb-1 text-sm sm:text-xl"
                    style={{ color: '#fbbf24' }}
                  >
                    1st
                  </span>
                  <div className="relative flex items-center justify-center">
                    <LaurelWreath side="left" color="#eab308" />
                    <div className="relative">
                      <PixelRunnerAvatar
                        username={first.username}
                        rank={1}
                        size={74}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-3 flex h-7 w-7 items-center justify-center rounded-md border-2 text-sm"
                        style={{
                          backgroundColor: '#f59e0b',
                          borderColor: outlineInk,
                          color: '#ffffff',
                        }}
                      >
                        🏆
                      </span>
                    </div>
                    <LaurelWreath side="right" color="#eab308" />
                  </div>
                  <span className="mt-1.5 max-w-32.5 truncate text-xs font-black uppercase text-white sm:max-w-45 sm:text-sm">
                    {first.username}
                  </span>
                  <span
                    className="font-pixel-title pixel-text-shadow text-xs sm:text-sm"
                    style={{ color: '#fef08a' }}
                  >
                    {first.points}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col items-center text-center">
              {third ? (
                <>
                  <span
                    className="font-pixel-title pixel-text-shadow mb-1 text-xs sm:text-base"
                    style={{ color: '#f97316' }}
                  >
                    3rd
                  </span>
                  <PixelRunnerAvatar
                    username={third.username}
                    rank={3}
                    size={54}
                  />
                  <span className="mt-1.5 max-w-27.5 truncate text-[11px] font-extrabold uppercase text-white sm:max-w-37.5 sm:text-xs">
                    {third.username}
                  </span>
                  <span
                    className="font-pixel-title pixel-text-shadow text-[11px] sm:text-xs"
                    style={{ color: '#fef08a' }}
                  >
                    {third.points}
                  </span>
                </>
              ) : (
                <div className="h-24" />
              )}
            </div>
          </div>

          {(leftColumn.length > 0 || rightColumn.length > 0) && (
            <div className="relative z-10 mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
              <div className="flex flex-col gap-2">
                {leftColumn.map((entry, idx) => renderRunnerRow(entry, idx + 3))}
              </div>
              <div className="flex flex-col gap-2">
                {rightColumn.map((entry, idx) => renderRunnerRow(entry, idx + 6))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function HubSignpostScreen({
  route,
  badgeSummary,
  cooldownSeconds,
  onSelectView,
  onOpenGuide,
}: {
  route: RouteTodayResponse;
  badgeSummary: string;
  cooldownSeconds: number;
  onSelectView: (view: ScreenView) => void;
  onOpenGuide: () => void;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioBlocked, setAudioBlocked] = useState<boolean>(false);

  useEffect(() => {
    const audio = new Audio('/subway_passing.mp3');
    audio.loop = true;
    audio.volume = 0.28;
    audioRef.current = audio;

    let disposed = false;

    const tryPlay = async () => {
      if (disposed || !audioRef.current) return;
      try {
        await audioRef.current.play();
        if (!disposed) setAudioBlocked(false);
      } catch {
        if (!disposed) setAudioBlocked(true);
      }
    };

    void tryPlay();
    audio.addEventListener('canplaythrough', tryPlay, { once: true });

    const unlockOnInteract = () => {
      if (audioRef.current && soundEnabled && audioRef.current.paused) {
        void tryPlay();
      }
    };

    window.addEventListener('pointerdown', unlockOnInteract, { passive: true });
    window.addEventListener('keydown', unlockOnInteract, { passive: true });

    return () => {
      disposed = true;
      audio.removeEventListener('canplaythrough', tryPlay);
      window.removeEventListener('pointerdown', unlockOnInteract);
      window.removeEventListener('keydown', unlockOnInteract);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const toggleHubSound = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (soundEnabled && !audio.paused) {
      audio.pause();
      setSoundEnabled(false);
    } else {
      setSoundEnabled(true);
      audio
        .play()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
  }, [soundEnabled]);

  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';
  const hardShadow = `4px 4px 0px ${outlineInk}`;

  return (
    <section
      aria-label="Relay Route Signpost Hub"
      className="pixel-frame relative flex w-full flex-col items-center justify-center overflow-hidden px-3 py-6 sm:py-8"
      style={{
        borderColor: outlineInk,
        background: isLight
          ? 'linear-gradient(180deg, #93a5f5 0%, #c7b8f5 42%, #fbcfe8 74%, #fde68a 100%)'
          : 'linear-gradient(180deg, #4b58b8 0%, #7d6bc4 40%, #d48ab5 72%, #f5b982 100%)',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 800 520"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M 76 32 h 24 v 8 h -16 v 24 h 16 v 8 h -24 v -8 h -8 v -24 h 8 z"
          fill="#fef08a"
        />
        <rect x="192" y="40" width="6" height="6" fill="#ffffff" />
        <rect x="312" y="28" width="4" height="4" fill="#ffffff" />
        <rect x="520" y="36" width="6" height="6" fill="#ffffff" />
        <rect x="640" y="64" width="6" height="6" fill="#fef08a" />
        <rect x="144" y="96" width="4" height="4" fill="#ffffff" />
        <rect x="448" y="72" width="4" height="4" fill="#ffffff" />
        <path
          d="M 40 160 h 96 v 12 h 24 v 12 h -144 v -12 h 24 z"
          fill="#f9a8d4"
          opacity="0.55"
        />
        <path
          d="M 608 144 h 112 v 12 h 24 v 12 h -160 v -12 h 24 z"
          fill="#fed7aa"
          opacity="0.55"
        />
        <path
          d="M 352 336 h 96 v 16 h 24 v 24 h 16 v 64 h -176 v -64 h 16 v -24 h 24 z"
          fill="#fef08a"
          opacity="0.7"
        />
        <path
          d="M 0 520 V 416 H 48 V 384 H 96 V 432 H 128 V 368 H 184 V 416 H 232 V 392 H 280 V 432 H 336 V 408 H 464 V 432 H 520 V 384 H 576 V 416 H 632 V 368 H 688 V 416 H 744 V 392 H 800 V 520 Z"
          fill={isLight ? '#4338ca' : '#252a63'}
        />
        <rect x="144" y="384" width="8" height="8" fill="#fde047" />
        <rect x="160" y="384" width="8" height="8" fill="#fde047" />
        <rect x="144" y="400" width="8" height="8" fill="#f472b6" />
        <rect x="648" y="384" width="8" height="8" fill="#fde047" />
        <rect x="664" y="400" width="8" height="8" fill="#fde047" />
        <path
          d="M 0 520 V 448 H 72 V 424 H 152 V 456 H 240 V 432 H 344 V 464 H 472 V 440 H 568 V 456 H 664 V 424 H 744 V 456 H 800 V 520 Z"
          fill={isLight ? '#312e81' : '#171b42'}
        />
      </svg>

      <div className="relative z-20 flex w-full items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={onOpenGuide}
          className="pixel-btn inline-flex min-h-8.5 cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase"
          style={{
            backgroundColor: palette.cardBg,
            borderColor: outlineInk,
            color: palette.accent,
          }}
        >
          <span>? HOW TO PLAY</span>
        </button>

        <button
          type="button"
          onClick={toggleHubSound}
          className="pixel-btn inline-flex min-h-8.5 cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase"
          style={{
            backgroundColor: palette.cardBg,
            borderColor: outlineInk,
            color: palette.text,
          }}
          title="Toggle subway ambient sound"
        >
          <span>{soundEnabled && !audioBlocked ? '[♪ ON]' : '[♪ TAP]'}</span>
          <span>
            {soundEnabled && !audioBlocked
              ? 'SFX'
              : audioBlocked
                ? 'AUDIO'
                : 'MUTE'}
          </span>
        </button>
      </div>

      <div
        className="pixel-frame relative z-10 mt-2 max-w-md px-3 py-1.5 text-center text-[11px] font-bold"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: outlineInk,
          color: palette.text,
          boxShadow: hardShadow,
        }}
      >
        Relay across 5 daily stations with your crew to reveal AITA clues and
        crack the verdict.
      </div>

      <div className="relative mt-5 flex w-full max-w-100 flex-col items-center">
        {cooldownSeconds > 0 && (
          <div
            className="pixel-frame z-20 mb-2 flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 text-center text-[10px] font-bold uppercase"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
              color: palette.accent,
            }}
          >
            <span>
              Cooldown: {formatCooldownMMSS(cooldownSeconds)} ({route.me.rank})
            </span>
            <button
              type="button"
              onClick={() => onSelectView('team')}
              className="pixel-btn cursor-pointer px-2 py-0.5 text-[9px] font-black uppercase"
              style={{
                backgroundColor: palette.lineLit,
                borderColor: outlineInk,
                color: '#ffffff',
              }}
            >
              Call to Rally →
            </button>
          </div>
        )}

        <div aria-hidden="true" className="z-10 flex flex-col items-center">
          <div
            className="h-4 w-5 border-2"
            style={{
              backgroundColor: palette.accent,
              borderColor: outlineInk,
            }}
          />
          <div
            className="-mt-0.5 h-2 w-8 border-2"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
            }}
          />
          <div
            className="-mt-0.5 h-2 w-7 border-2"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
            }}
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-6 bottom-2 left-1/2 z-0 w-4 -translate-x-1/2 border-x-3"
          style={{
            backgroundColor: '#94a3b8',
            borderColor: outlineInk,
          }}
        />

        <div className="relative z-10 mt-3 flex w-full items-center justify-end pr-1 sm:pr-3">
          <div
            aria-hidden="true"
            className="h-2.5 w-8 border-y-2"
            style={{
              backgroundColor: '#64748b',
              borderColor: outlineInk,
            }}
          />
          <button
            type="button"
            onClick={() => onSelectView('route')}
            className="pixel-btn group relative flex min-h-12.5 w-53 cursor-pointer items-center justify-between px-3.5 py-2 text-left"
            style={{
              backgroundColor: palette.lineLit,
              borderColor: outlineInk,
              color: '#ffffff',
            }}
          >
            <span className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm">
              ▶ START
            </span>
            <span
              aria-hidden="true"
              className="pixel-text-shadow flex items-center text-base font-black transition-transform group-hover:translate-x-1"
            >
              ➔
            </span>
          </button>
        </div>

        <div className="relative z-10 -mt-1 flex w-full items-center justify-start pl-1 sm:pl-3">
          <button
            type="button"
            onClick={() => onSelectView('team')}
            className="animate-signpost-sway group relative flex h-26.5 w-28 cursor-pointer flex-col items-center justify-center transition duration-150 hover:scale-[1.06] active:scale-[0.97]"
            style={{
              color: '#ffffff',
              filter: `drop-shadow(4px 4px 0px ${outlineInk})`,
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30"
                fill="#e11d48"
                stroke={outlineInk}
                strokeWidth="5"
              />
              <polygon
                points="32,10 68,10 90,32 90,68 68,90 32,90 10,68 10,32"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </svg>

            <span className="pixel-text-shadow relative z-10 text-[10px] font-bold uppercase tracking-widest text-amber-200">
              CREW
            </span>
            <span className="font-pixel-title pixel-text-shadow relative z-10 mt-0.5 text-[11px] uppercase">
              TEAM
            </span>
            <span
              className="relative z-10 mt-1 -rotate-6 border-2 px-1.5 py-0.5 text-[9px] font-bold uppercase"
              style={{
                backgroundColor: outlineInk,
                borderColor: '#ffffff',
                color: palette.accent,
              }}
            >
              {route.team ? `${route.team.members.length}/5` : 'TEAM'}
            </span>
          </button>

          <div
            aria-hidden="true"
            className="h-2.5 w-11 border-y-2"
            style={{
              backgroundColor: '#64748b',
              borderColor: outlineInk,
            }}
          />
        </div>

        <div className="relative z-10 -mt-1 flex w-full items-center justify-center">
          <button
            type="button"
            onClick={() => onSelectView('leaderboard')}
            className="pixel-btn group flex min-h-12 w-62 -rotate-6 cursor-pointer items-center justify-between px-3.5 py-2 hover:rotate-0"
            style={{
              backgroundColor: '#252d6b',
              borderColor: outlineInk,
              color: '#ffffff',
              boxShadow: `inset 0 0 0 2px #818cf8, ${hardShadow}`,
            }}
          >
            <span
              aria-hidden="true"
              className="text-base font-black transition-transform group-hover:-translate-x-1"
              style={{ color: palette.accent }}
            >
              ⬅
            </span>
            <span className="font-pixel-title pixel-text-shadow text-[10px] uppercase sm:text-xs">
              LEADERBOARD
            </span>
          </button>
        </div>

        <div className="relative z-10 mt-4 flex w-full items-center justify-between px-2 sm:px-5">
          <div className="flex items-center">
            <div
              className="pixel-frame flex flex-col items-center gap-1.5 p-2"
              style={{
                backgroundColor: palette.accent,
                borderColor: outlineInk,
              }}
            >
              <span
                className="h-6 w-6 border-2"
                style={{
                  backgroundColor:
                    route.status === 'stalled' || route.status === 'closed'
                      ? '#ef4444'
                      : '#78350f',
                  borderColor: outlineInk,
                }}
              />
              <span
                className="h-6 w-6 border-2"
                style={{
                  backgroundColor:
                    route.status === 'active' ? '#fef08a' : '#78350f',
                  borderColor: outlineInk,
                }}
              />
              <span
                className="flex h-6 w-6 items-center justify-center border-2 text-[11px] font-bold"
                style={{
                  backgroundColor:
                    route.status === 'lit' || route.status === 'cracked'
                      ? '#ffffff'
                      : '#22c55e',
                  borderColor: outlineInk,
                  color:
                    route.status === 'lit' || route.status === 'cracked'
                      ? palette.lineLit
                      : outlineInk,
                }}
              >
                ✓
              </span>
            </div>
            <div
              aria-hidden="true"
              className="h-2.5 w-6 border-y-2"
              style={{
                backgroundColor: '#64748b',
                borderColor: outlineInk,
              }}
            />
          </div>

          <div className="flex items-center">
            <div
              aria-hidden="true"
              className="h-2.5 w-4 border-y-2"
              style={{
                backgroundColor: '#64748b',
                borderColor: outlineInk,
              }}
            />
            <button
              type="button"
              onClick={() => onSelectView('achievements')}
              className="pixel-btn group flex min-h-21.5 w-41.5 cursor-pointer flex-col items-center justify-center px-2.5 py-2 text-center"
              style={{
                backgroundColor: '#252d6b',
                borderColor: outlineInk,
                color: '#ffffff',
                boxShadow: `inset 0 0 0 2px #818cf8, ${hardShadow}`,
              }}
            >
              <span
                className="text-[10px] font-bold uppercase"
                style={{ color: palette.accent }}
              >
                ★ {badgeSummary}
              </span>
              <span className="font-pixel-title pixel-text-shadow mt-1 text-[9px] uppercase sm:text-[10px]">
                ACHIEVEMENTS
              </span>
              <span className="mt-1 text-[10px] font-bold text-pink-300">
                {route.me.rank}
              </span>
            </button>
          </div>
        </div>

        <div
          className="pixel-frame relative z-10 mt-5 -rotate-1 px-4 py-1.5 text-center"
          style={{
            backgroundColor: '#1e2559',
            borderColor: outlineInk,
            color: '#ffffff',
            boxShadow: `inset 0 0 0 2px #818cf8, ${hardShadow}`,
          }}
        >
          <span className="text-[11px] font-bold uppercase tracking-wider sm:text-xs">
            <span style={{ color: palette.lineLit }}>♥</span> u/
            {route.me.username} • {route.me.rank} • {route.me.lifetimePoints}{' '}
            PTS
          </span>
        </div>

        <p
          className="relative z-10 mt-3 border px-2 py-0.5 text-center text-[10px] font-bold"
          style={{
            backgroundColor: isLight
              ? 'rgba(255, 255, 255, 0.85)'
              : 'rgba(11, 14, 38, 0.85)',
            borderColor: outlineInk,
            color: isLight ? '#1e1b4b' : '#e0e7ff',
          }}
        >
          Audio: “Subway passing” by Phoenix_Connection_Brazil (Pixabay)
        </p>
      </div>
    </section>
  );
}

function RouteSkeleton() {
  const { palette } = useAppTheme();

  return (
    <div
      className="pixel-world mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-3 p-3 sm:gap-4 sm:p-5 lg:p-6"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      <div
        className="pixel-frame h-16 w-full animate-pulse"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: palette.border,
        }}
      />
      <div
        className="pixel-frame h-80 w-full animate-pulse"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: palette.border,
        }}
      />
    </div>
  );
}

function GameShell() {
  const { colorMode, toggleColorMode, palette } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const [screenView, setScreenView] = useState<ScreenView>('hub');
  const [route, setRoute] = useState<RouteTodayResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [startingLeg, setStartingLeg] = useState<boolean>(false);
  const [resettingToday, setResettingToday] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  const [activeLeg, setActiveLeg] = useState<LegStartResponse | null>(null);
  const [heroBanner, setHeroBanner] = useState<LegSubmitResponse | null>(null);
  const heroTimeoutRef = useRef<number | null>(null);
  const prevTeamIdRef = useRef<string | null>(null);

  const [submittingMeta, setSubmittingMeta] = useState<boolean>(false);
  const [metaFeedback, setMetaFeedback] = useState<string | null>(null);
  const [verdictShareModalOpen, setVerdictShareModalOpen] =
    useState<boolean>(false);

  const [leaderboardTab, setLeaderboardTab] = useState<'day' | 'all'>('day');
  const [leaderboardRows, setLeaderboardRows] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState<boolean>(false);

  const [shareDialogOpen, setShareDialogOpen] = useState<boolean>(false);
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const { popupBadge, dismissPopupBadge } = useAchievementUnlockNotifier(route);

  const loadRoute = useCallback(async (showFullSkeleton = false) => {
    if (showFullSkeleton) {
      setLoading(true);
    }
    try {
      const res = await fetch('/api/route/today');
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || `HTTP ${res.status}`);
      }
      const typed = data as RouteTodayResponse;
      const nextTeamId = typed.team?.teamId ?? null;
      const teamChanged = prevTeamIdRef.current !== nextTeamId;

      setRoute(typed);
      setSecondsLeft(typed.secondsUntilReset);
      setCooldownSeconds(typed.me.cooldownSecondsRemaining ?? 0);

      if (teamChanged) {
        prevTeamIdRef.current = nextTeamId;
        setActiveLeg(null);
        setHeroBanner(null);
        setMetaFeedback(null);
        setSelectedNode(typed.frontier);
      } else {
        setSelectedNode((prev) => prev ?? typed.frontier);
      }

      if (showFullSkeleton) {
        setErrorMsg(null);
      }
    } catch (err) {
      if (showFullSkeleton) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not load today’s route.'
        );
      }
    } finally {
      if (showFullSkeleton) {
        setLoading(false);
      }
    }
  }, []);

  const handleTeamUpdated = useCallback(async () => {
    setSelectedNode(null);
    setHeroBanner(null);
    setMetaFeedback(null);
    setErrorMsg(null);
    await loadRoute(false);
  }, [loadRoute]);

  useEffect(() => {
    void loadRoute(true);
  }, [loadRoute]);

  useEffect(() => {
    const syncLive = () => {
      if (
        document.visibilityState === 'visible' &&
        !activeLeg &&
        screenView !== 'achievements'
      ) {
        void loadRoute(false);
      }
    };
    const interval = window.setInterval(syncLive, 3000);
    document.addEventListener('visibilitychange', syncLive);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncLive);
    };
  }, [loadRoute, activeLeg, screenView]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setCooldownSeconds((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (heroTimeoutRef.current !== null) {
        window.clearTimeout(heroTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!route?.me.solvedMetaToday) return;
    const dateKey =
      (route as RouteTodayResponse & { date?: string }).date ||
      new Date().toISOString().slice(0, 10);
    const promptToken = `${dateKey}:${route.me.username}`;

    try {
      const seenRaw = window.localStorage.getItem(VERDICT_SHARE_PROMPT_KEY);
      const seenList = seenRaw ? (JSON.parse(seenRaw) as string[]) : [];
      if (!seenList.includes(promptToken)) {
        window.localStorage.setItem(
          VERDICT_SHARE_PROMPT_KEY,
          JSON.stringify([...seenList, promptToken])
        );
        setVerdictShareModalOpen(true);
      }
    } catch {
      setVerdictShareModalOpen(true);
    }
  }, [route]);

  const loadLeaderboard = useCallback(async (scope: 'day' | 'all') => {
    setLoadingBoard(true);
    try {
      const res = await fetch(`/api/leaderboard?scope=${scope}`);
      if (!res.ok) {
        setLeaderboardRows([]);
        return;
      }
      const data = await res.json();
      const entries = Array.isArray(data.entries)
        ? (data.entries as LeaderboardEntry[])
        : [];
      setLeaderboardRows(entries);
    } catch {
      setLeaderboardRows([]);
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    if (screenView === 'leaderboard') {
      void loadLeaderboard(leaderboardTab);
    }
  }, [screenView, leaderboardTab, loadLeaderboard]);

  const ensurePlayerHasTeam = useCallback((): boolean => {
    if (!route?.team) {
      setErrorMsg('You must start or join a 5-member team before playing.');
      setScreenView('team');
      return false;
    }
    return true;
  }, [route?.team]);

  const handleSelectView = useCallback(
    (view: ScreenView) => {
      if (view === 'route' && !ensurePlayerHasTeam()) {
        return;
      }
      setErrorMsg(null);
      if (view === 'route' && route) {
        setSelectedNode(route.frontier);
      }
      setScreenView(view);
    },
    [ensurePlayerHasTeam, route]
  );

  const dismissHeroBanner = useCallback(() => {
    if (heroTimeoutRef.current !== null) {
      window.clearTimeout(heroTimeoutRef.current);
      heroTimeoutRef.current = null;
    }
    setHeroBanner(null);
  }, []);

  const handleStartLeg = useCallback(
    async (nodeIndex: number) => {
      if (!ensurePlayerHasTeam()) return;
      if (cooldownSeconds > 0) {
        setErrorMsg(
          `Personal cooldown active (${formatCooldownMMSS(cooldownSeconds)} left). Call to rally teammates in Team Lineup!`
        );
        return;
      }

      const activeTeamLeg = route?.team?.activeLeg;
      if (activeTeamLeg && activeTeamLeg.username !== route?.me.username) {
        setErrorMsg(
          `Teammate u/${activeTeamLeg.username} is currently playing Station ${activeTeamLeg.nodeIndex}.`
        );
        return;
      }

      const assignedRunner = route?.team?.assignedRunnerForFrontier;
      if (assignedRunner && assignedRunner !== route?.me.username) {
        setErrorMsg(
          `Relay baton for Station ${nodeIndex} belongs to u/${assignedRunner}.`
        );
        return;
      }

      setStartingLeg(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/leg/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nodeIndex }),
        });
        const data = (await res.json()) as LegStartResponse & {
          status?: string;
          message?: string;
        };
        if (!res.ok || data.status === 'error') {
          throw new Error(data.message || 'Could not start leg.');
        }
        setActiveLeg(data);
        void loadRoute(false);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not start leg.'
        );
        void loadRoute(false);
      } finally {
        setStartingLeg(false);
      }
    },
    [
      cooldownSeconds,
      ensurePlayerHasTeam,
      route?.team?.activeLeg,
      route?.team?.assignedRunnerForFrontier,
      route?.me.username,
      loadRoute,
    ]
  );

  const handleCloseMiniGame = useCallback(async () => {
    setActiveLeg(null);
    await fetch('/api/leg/cancel', { method: 'POST' }).catch(() => {});
    await loadRoute(false);
  }, [loadRoute]);

  const handleLegSolved = useCallback(
    async (result: LegSubmitResponse) => {
      setActiveLeg(null);
      setHeroBanner(result);
      if (result.cooldownUntilMs) {
        setCooldownSeconds(
          Math.max(1, Math.ceil((result.cooldownUntilMs - Date.now()) / 1000))
        );
      }

      if (heroTimeoutRef.current !== null) {
        window.clearTimeout(heroTimeoutRef.current);
      }
      heroTimeoutRef.current = window.setTimeout(() => {
        setHeroBanner(null);
        heroTimeoutRef.current = null;
      }, 1500);

      await loadRoute(false);
      setSelectedNode(null);
    },
    [loadRoute]
  );

  const handleVerdictGuess = useCallback(
    async (verdict: AitaVerdictOption) => {
      setSubmittingMeta(true);
      setMetaFeedback(null);
      try {
        const res = await fetch('/api/meta/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guess: verdict }),
        });
        const data = await res.json();
        if (!res.ok || data.status === 'error') {
          throw new Error(data.message || 'Could not submit verdict.');
        }
        setMetaFeedback(data.message);
        await loadRoute(false);
      } catch (err) {
        setMetaFeedback(
          err instanceof Error ? err.message : 'Could not submit verdict.'
        );
      } finally {
        setSubmittingMeta(false);
      }
    },
    [loadRoute]
  );

  const handleResetTodayForTest = useCallback(async () => {
    setResettingToday(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/dev/reset-today', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Could not reset today’s route.');
      }
      setActiveLeg(null);
      setHeroBanner(null);
      setMetaFeedback(null);
      setVerdictShareModalOpen(false);
      setCooldownSeconds(0);
      setSelectedNode(1);
      await loadRoute(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not reset today’s route.'
      );
    } finally {
      setResettingToday(false);
    }
  }, [loadRoute]);

  const activeNode = useMemo(() => {
    if (!route) return null;
    const targetIdx = selectedNode ?? route.frontier;
    return (
      route.nodes.find((n) => n.index === targetIdx) ??
      route.nodes[0] ??
      null
    );
  }, [route, selectedNode]);

  if (loading && !route) {
    return <RouteSkeleton />;
  }

  if (!route) {
    return (
      <div
        className="pixel-world mx-auto flex min-h-dvh w-full max-w-4xl flex-col items-center justify-center gap-3 p-4 text-center sm:p-6"
        style={{ backgroundColor: palette.bg, color: palette.text }}
      >
        <p
          className="text-sm font-bold"
          style={{ color: isLight ? '#be123c' : '#fda4af' }}
        >
          {errorMsg ?? 'Unable to load route.'}
        </p>
        <button
          type="button"
          onClick={() => void loadRoute(true)}
          className="pixel-btn min-h-11 cursor-pointer px-5 py-2 text-xs font-bold uppercase"
          style={{
            backgroundColor: palette.lineLit,
            borderColor: outlineInk,
            color: '#ffffff',
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const totalStations = route.totalStations || route.nodes.length || 5;
  const totalParts = route.aitaChallenge.totalParts || totalStations;
  const revealedParts = route.aitaChallenge.revealedParts ?? [];
  const allPartsRevealed =
    revealedParts.length >= totalParts ||
    route.litCount >= totalStations ||
    route.status === 'lit' ||
    route.status === 'cracked';

  // Verdict stays playable whenever all parts/stations are unlocked, regardless of how many legs were completed
  const canSubmitVerdict =
    allPartsRevealed &&
    !submittingMeta &&
    !route.me.solvedMetaToday &&
    route.me.metaGuessesRemaining > 0;

  const teammateLock =
    route.team?.activeLeg &&
    route.team.activeLeg.username !== route.me.username
      ? route.team.activeLeg
      : null;

  const assignedRunner = route.team?.assignedRunnerForFrontier ?? null;
  const waitingForTeammateBaton =
    Boolean(assignedRunner) && assignedRunner !== route.me.username;

  const statusBannerText = (() => {
    switch (route.status) {
      case 'cracked':
        return 'AITA verdict cracked! Compare notes in the comments.';
      case 'lit':
        return `All ${totalStations} stations lit! Cast your final AITA verdict below.`;
      case 'stalled':
        return 'Frontier stalled — call to rally your crew to light the next station.';
      case 'closed':
        return 'Daily shift closed — new route at 00:00 UTC.';
      default:
        return `Frontier at Station ${route.frontier}/${totalStations} • ${route.litCount}/${totalStations} lit.`;
    }
  })();

  const isPathbreaker =
    Boolean(route.pathbreakerUsername) &&
    route.pathbreakerUsername === route.me.username;
  const unlockedCount = [
    route.me.ranAnyLegToday || route.me.lifetimePoints > 0,
    route.me.streak >= 3,
    isPathbreaker,
    route.me.lifetimePoints >= 650,
    route.me.lifetimePoints >= 2500,
  ].filter(Boolean).length;
  const badgeSummary = `${unlockedCount}/5`;

  return (
    <div
      className="pixel-world mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-3 p-3 sm:gap-4 sm:p-5 lg:p-6"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
     <header
        className="pixel-frame flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: outlineInk,
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectView('hub')}
            className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs"
            style={{
              backgroundColor:
                screenView === 'hub' ? palette.lineLit : palette.elevatedBg,
              borderColor: outlineInk,
              color: screenView === 'hub' ? '#ffffff' : palette.text,
            }}
          >
            ← HUB
          </button>
          <span
            className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm"
            style={{ color: palette.accent }}
          >
            RELAY ROUTE #{route.routeNumber}
          </span>
          <span
            className="border px-2 py-0.5 text-[10px] font-bold uppercase"
            style={{
              backgroundColor: palette.badgeBg,
              borderColor: outlineInk,
              color: palette.muted,
            }}
          >
            {route.themeLabel}
          </span>
          <span
            className="border px-2 py-0.5 text-[10px] font-bold uppercase"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
              color: palette.accent,
            }}
          >
            {route.me.rank}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
              color: palette.accent,
            }}
          >
            ? GUIDE
          </button>

          {screenView !== 'achievements' && (
            <button
              type="button"
              onClick={() => setShareDialogOpen(true)}
              className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.accent,
              }}
            >
              SHARE!!!
            </button>
          )}

          {/* <button
            type="button"
            disabled={resettingToday}
            onClick={() => void handleResetTodayForTest()}
            className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase disabled:opacity-50 sm:text-xs"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
              color: palette.lineLit,
            }}
          >
            {resettingToday ? '↻ RESETTING' : '↻ RESET'}
          </button> */}

          <button
            type="button"
            onClick={toggleColorMode}
            className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase sm:text-xs"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
              color: palette.text,
            }}
          >
            {colorMode === 'dark' ? '☀ DAWN' : '🌙 NIGHT'}
          </button>

          <div
            className="hidden border-2 px-2.5 py-1 text-right sm:block"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
            }}
          >
            <div
              className="text-[9px] font-bold uppercase"
              style={{ color: palette.muted }}
            >
              RESET
            </div>
            <div
              className="font-pixel-title text-xs"
              style={{ color: palette.accent }}
            >
              {formatDuration(secondsLeft)}
            </div>
          </div>
        </div>
      </header>

      {optionsOpen && (
        <div
          className="pixel-frame flex flex-col gap-3 p-3.5 sm:p-4"
          style={{
            backgroundColor: palette.cardBg,
            borderColor: outlineInk,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="text-[10px] font-bold uppercase tracking-widest"
              style={{ color: palette.accent }}
            >
              OPTIONS &amp; DISPATCH • RANK: {route.me.rank}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: outlineInk,
                  color: palette.accent,
                }}
              >
                ? RANKS &amp; RULES
              </button>
              <button
                type="button"
                onClick={toggleColorMode}
                className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: outlineInk,
                  color: palette.text,
                }}
              >
                {colorMode === 'dark' ? '☀ DAWN MODE' : '🌙 NIGHT MODE'}
              </button>
            </div>
          </div>

          <ShareStandingsCard
            route={route}
            collapsible
            defaultExpanded={false}
          />
        </div>
      )}

      <div
        className="pixel-frame px-3 py-2 text-xs font-bold uppercase"
        style={{
          backgroundColor: palette.elevatedBg,
          borderColor: outlineInk,
          color: palette.text,
        }}
      >
        {statusBannerText}
      </div>

      {cooldownSeconds > 0 && (
        <div
          className="pixel-frame flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs font-bold"
          style={{
            backgroundColor: palette.cardBg,
            borderColor: palette.accent,
            color: palette.text,
          }}
        >
          <div className="flex flex-col gap-0.5">
            <span
              className="text-[10px] font-black uppercase tracking-wider"
              style={{ color: palette.accent }}
            >
              ⏳ PERSONAL COOLDOWN ({formatCooldownMMSS(cooldownSeconds)})
            </span>
            <span style={{ color: palette.muted }}>
              Call to rally your teammates so someone else can run the next leg
              while you cool down.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleSelectView('team')}
            className="pixel-btn min-h-9 cursor-pointer px-3 py-1.5 text-[10px] font-black uppercase"
            style={{
              backgroundColor: palette.lineLit,
              borderColor: outlineInk,
              color: '#ffffff',
            }}
          >
            ⚡ CALL TO RALLY
          </button>
        </div>
      )}

      {teammateLock && (
        <div
          className="pixel-frame px-3 py-2 text-xs font-bold uppercase"
          style={{
            backgroundColor: palette.cardBg,
            borderColor: palette.lineLit,
            color: palette.lineLit,
          }}
        >
          ⚡ TEAMMATE LOCK: u/{teammateLock.username} IS CURRENTLY PLAYING
          STATION {teammateLock.nodeIndex}
        </div>
      )}

      {errorMsg && (
        <div
          className="pixel-frame px-3 py-2 text-xs font-bold"
          style={{
            backgroundColor: isLight ? '#ffe4e6' : '#4c0519',
            borderColor: outlineInk,
            color: isLight ? '#be123c' : '#fda4af',
          }}
        >
          {errorMsg}
        </div>
      )}

      {heroBanner && (
        <div
          className="pixel-frame flex items-center justify-between gap-3 px-4 py-2.5 text-xs font-bold"
          style={{
            backgroundColor: palette.lineLit,
            borderColor: outlineInk,
            color: '#ffffff',
          }}
        >
          <span>{heroBanner.message}</span>
          <button
            type="button"
            onClick={dismissHeroBanner}
            className="cursor-pointer border px-2 py-0.5 text-[10px] uppercase"
            style={{
              backgroundColor: outlineInk,
              borderColor: '#ffffff',
              color: '#ffffff',
            }}
          >
            OK
          </button>
        </div>
      )}

      {screenView === 'hub' && (
        <HubSignpostScreen
          route={route}
          badgeSummary={badgeSummary}
          cooldownSeconds={cooldownSeconds}
          onSelectView={handleSelectView}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {screenView === 'route' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <TransitMap
                layoutId={route.layoutId ?? 1}
                nodes={route.nodes}
                frontier={route.frontier}
                selectedNodeIndex={selectedNode}
                onSelectNode={setSelectedNode}
              />
            </div>

            {activeNode && (
              <div
                className="pixel-frame flex flex-col justify-between gap-3 p-4"
                style={{
                  backgroundColor: palette.cardBg,
                  borderColor: outlineInk,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-bold uppercase"
                      style={{ color: palette.accent }}
                    >
                      STATION {activeNode.index}/{totalStations}
                    </span>
                    <span
                      className="border px-2 py-0.5 font-mono text-[10px] font-bold"
                      style={{
                        backgroundColor: palette.elevatedBg,
                        borderColor: outlineInk,
                      }}
                    >
                      {activeNode.solves}/{activeNode.required}
                    </span>
                  </div>
                  <h3 className="font-pixel-title pixel-text-shadow mt-1.5 text-sm uppercase">
                    {activeNode.name}
                  </h3>
                  <p className="mt-2 text-xs" style={{ color: palette.muted }}>
                    RANK: {route.me.rank} • {route.me.lifetimePoints} PTS
                  </p>
                  {assignedRunner && (
                    <p
                      className="mt-1.5 text-[11px] font-bold uppercase"
                      style={{
                        color:
                          assignedRunner === route.me.username
                            ? palette.accent
                            : palette.lineLit,
                      }}
                    >
                      BATON: u/{assignedRunner}
                      {assignedRunner === route.me.username ? ' (YOUR TURN)' : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={
                      startingLeg ||
                      cooldownSeconds > 0 ||
                      Boolean(teammateLock) ||
                      waitingForTeammateBaton ||
                      activeNode.index !== route.frontier ||
                      route.status !== 'active'
                    }
                    onClick={() => void handleStartLeg(activeNode.index)}
                    className="pixel-btn min-h-11 w-full cursor-pointer px-4 py-2 text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      backgroundColor: palette.lineLit,
                      borderColor: outlineInk,
                      color: '#ffffff',
                    }}
                  >
                    {teammateLock
                      ? `u/${teammateLock.username} RUNNING...`
                      : waitingForTeammateBaton
                        ? `TURN: u/${assignedRunner}`
                        : cooldownSeconds > 0
                          ? `COOLDOWN (${formatCooldownMMSS(cooldownSeconds)})`
                          : startingLeg
                            ? 'STARTING...'
                            : activeNode.index === route.frontier
                              ? '▶ RUN LEG'
                              : `STATION ${activeNode.index} LOCKED`}
                  </button>

                  {cooldownSeconds > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSelectView('team')}
                      className="pixel-btn min-h-9 w-full cursor-pointer px-3 py-1.5 text-[10px] font-black uppercase"
                      style={{
                        backgroundColor: palette.accent,
                        borderColor: outlineInk,
                        color: '#1e1b4b',
                      }}
                    >
                      ⚡ CALL TO RALLY TEAMMATES
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <section
            aria-label="Daily AITA Case"
            className="pixel-frame flex flex-col gap-3 p-4"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="font-pixel-title pixel-text-shadow text-[11px] uppercase sm:text-xs"
                style={{ color: palette.accent }}
              >
                {route.aitaChallenge.subredditLabel} • {revealedParts.length}/
                {totalParts} PARTS
              </span>
              {allPartsRevealed && (
                <span
                  className="text-[11px] font-bold uppercase"
                  style={{ color: palette.muted }}
                >
                  VERDICT ({route.me.metaGuessesRemaining} GUESS(ES) LEFT):
                </span>
              )}
            </div>

            <h3 className="text-sm font-extrabold uppercase sm:text-base">
              {route.aitaChallenge.title}
            </h3>

            {revealedParts.length > 0 && (
              <div className="flex flex-col gap-2">
                {revealedParts.map((part, idx) => {
                  const partNumber = idx + 1;
                  const isCurrentLegPart =
                    !allPartsRevealed && idx === revealedParts.length - 1;
                  const stationForPart = route.nodes.find(
                    (n) => n.index === partNumber
                  );

                  return (
                    <div
                      key={idx}
                      className="flex flex-col gap-1 border-2 px-3 py-2 text-xs font-bold uppercase transition"
                      style={{
                        backgroundColor: isCurrentLegPart
                          ? isLight
                            ? '#fef08a'
                            : '#2d3578'
                          : palette.elevatedBg,
                        borderColor: isCurrentLegPart
                          ? palette.accent
                          : outlineInk,
                        color: isCurrentLegPart
                          ? isLight
                            ? '#1e1b4b'
                            : '#ffffff'
                          : palette.text,
                        boxShadow: isCurrentLegPart
                          ? `3px 3px 0px ${palette.accent}`
                          : undefined,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] tracking-wider">
                        <span
                          style={{
                            color: isCurrentLegPart
                              ? palette.accent
                              : palette.muted,
                          }}
                        >
                          {stationForPart
                            ? `LEG ${partNumber}/${totalParts} • ${stationForPart.name}`
                            : `LEG ${partNumber}/${totalParts}`}
                        </span>
                        {isCurrentLegPart && (
                          <span
                            className="border px-1.5 py-0.5 text-[9px] font-black"
                            style={{
                              backgroundColor: palette.accent,
                              borderColor: outlineInk,
                              color: '#1e1b4b',
                            }}
                          >
                            ★ CURRENT LEG
                          </span>
                        )}
                      </div>
                      <div>{part}</div>
                    </div>
                  );
                })}
              </div>
            )}

            {allPartsRevealed &&
              route.lateHintRevealed &&
              route.lateHintText && (
                <div
                  className="border-2 px-3 py-2 text-xs font-bold uppercase"
                  style={{
                    backgroundColor: isLight ? '#fef9c3' : '#422006',
                    borderColor: palette.accent,
                    color: isLight ? '#713f12' : '#fef08a',
                  }}
                >
                  LATE HINT: {route.lateHintText}
                </div>
              )}

            {allPartsRevealed && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {route.aitaChallenge.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={!canSubmitVerdict}
                    onClick={() => void handleVerdictGuess(option)}
                    className="pixel-btn min-h-11 cursor-pointer px-3 py-2 text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      backgroundColor:
                        option === 'You are the A'
                          ? palette.lineLit
                          : palette.elevatedBg,
                      borderColor: outlineInk,
                      color:
                        option === 'You are the A' ? '#ffffff' : palette.text,
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}

            {metaFeedback && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-2 px-3 py-2 text-xs font-bold"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: palette.accent,
                  color: palette.accent,
                }}
              >
                <span>{metaFeedback}</span>
                {route.me.solvedMetaToday && (
                  <button
                    type="button"
                    onClick={() => setVerdictShareModalOpen(true)}
                    className="pixel-btn cursor-pointer px-2.5 py-1 text-[10px] font-black uppercase"
                    style={{
                      backgroundColor: palette.accent,
                      borderColor: outlineInk,
                      color: '#1e1b4b',
                    }}
                  >
                    SHARE STANDINGS
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {screenView === 'leaderboard' && (
        <LeaderboardScreen
          leaderboardTab={leaderboardTab}
          setLeaderboardTab={setLeaderboardTab}
          rows={leaderboardRows}
          loading={loadingBoard}
          currentUsername={route.me.username}
          onBack={() => handleSelectView('hub')}
        />
      )}

      {screenView === 'team' && (
        <TeamLineupScreen
          route={route}
          onBack={() => handleSelectView('hub')}
          onGoToRoute={() => handleSelectView('route')}
          onTeamUpdated={handleTeamUpdated}
        />
      )}

      {screenView === 'achievements' && (
        <div className="flex flex-col gap-4">
          <AchievementsScreen
            route={route}
            onBack={() => handleSelectView('hub')}
          />
          <ShareStandingsCard route={route} />
        </div>
      )}

      {guideOpen && (
        <FieldGuideModal
          currentRank={route.me.rank}
          onClose={() => setGuideOpen(false)}
        />
      )}

      {verdictShareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verdict Solved — Share Today's Standings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3"
          onClick={() => setVerdictShareModalOpen(false)}
        >
          <div
            className="pixel-frame flex w-full max-w-2xl flex-col gap-3 p-4"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: palette.accent,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div
                  className="text-[10px] font-black uppercase tracking-widest"
                  style={{ color: palette.accent }}
                >
                  ★ VERDICT CRACKED • {route.me.rank}
                </div>
                <h3 className="font-pixel-title pixel-text-shadow text-sm uppercase">
                  SHARE TODAY&apos;S STANDINGS
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerdictShareModalOpen(false)}
                className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: outlineInk,
                  color: palette.text,
                }}
              >
                ✕
              </button>
            </div>

            <ShareStandingsCard
              route={route}
              onClose={() => setVerdictShareModalOpen(false)}
            />
          </div>
        </div>
      )}

      {shareDialogOpen && screenView !== 'achievements' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share Standings and Achievement"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
          onClick={() => setShareDialogOpen(false)}
        >
          <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <ShareStandingsCard
              route={route}
              onClose={() => setShareDialogOpen(false)}
            />
          </div>
        </div>
      )}

      <AchievementUnlockedPopup
        achievement={popupBadge}
        onDismiss={dismissPopupBadge}
      />

      {activeLeg && (
        <MiniGameModal
          leg={activeLeg}
          onClose={() => void handleCloseMiniGame()}
          onSolved={(result) => void handleLegSolved(result)}
        />
      )}
    </div>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AppThemeProvider>
        <GameShell />
      </AppThemeProvider>
    </StrictMode>
  );
}