import { useEffect, useMemo, useRef, useState } from 'react';
import type { RouteTodayResponse } from '../../shared/api';
import { useAppTheme } from '../game';

export type AchievementScope = 'all' | 'daily' | 'all_time';
export type BadgeIconKind =
  | 'star'
  | 'sword'
  | 'gem'
  | 'crown'
  | 'rocket'
  | 'trophy';

export interface RelayAchievement {
  id: string;
  scope: 'daily' | 'all_time';
  icon: BadgeIconKind;
  title: string;
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
  accentHex: string;
  ribbonHex: string;
}

interface DailyHistorySnapshot {
  ranLeg: boolean;
  litCount: number;
  solvedMeta: boolean;
  pointsEarned: number;
}

const DAILY_HISTORY_STORAGE_KEY = 'relay_route_daily_achievements_v1';
const SEEN_UNLOCKS_STORAGE_KEY = 'relay_route_seen_achievements_v1';

function getTodayKey(routeDate?: string): string {
  if (routeDate && /^\d{4}-\d{2}-\d{2}$/.test(routeDate)) {
    return routeDate;
  }
  return new Date().toISOString().slice(0, 10);
}

function readDailyHistory(): Record<string, DailyHistorySnapshot> {
  try {
    const raw = window.localStorage.getItem(DAILY_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DailyHistorySnapshot>;
  } catch {
    return {};
  }
}

function writeDailyHistory(data: Record<string, DailyHistorySnapshot>): void {
  try {
    window.localStorage.setItem(DAILY_HISTORY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function readSeenUnlocks(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_UNLOCKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function writeSeenUnlocks(ids: string[]): void {
  try {
    window.localStorage.setItem(SEEN_UNLOCKS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function MedallionEmblem({
  kind,
  color = '#ffffff',
  size = 34,
}: {
  kind: BadgeIconKind;
  color?: string;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {kind === 'star' && (
        <polygon
          points="12,2 15,9 22,9 16.5,13.5 18.5,21 12,16.5 5.5,21 7.5,13.5 2,9 9,9"
          fill={color}
          stroke="#1e1b4b"
          strokeWidth="1.5"
        />
      )}
      {kind === 'sword' && (
        <>
          <polygon
            points="19,3 21,5 10,16 8,14"
            fill="#e2e8f0"
            stroke="#1e1b4b"
            strokeWidth="1.4"
          />
          <rect
            x="6"
            y="14"
            width="5"
            height="2.5"
            transform="rotate(45 6 14)"
            fill="#fbbf24"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
          <rect
            x="4"
            y="18"
            width="3.5"
            height="3.5"
            transform="rotate(45 4 18)"
            fill="#92400e"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
        </>
      )}
      {kind === 'gem' && (
        <>
          <polygon
            points="7,4 17,4 21,10 12,21 3,10"
            fill={color}
            stroke="#1e1b4b"
            strokeWidth="1.5"
          />
          <polyline
            points="3,10 12,12 21,10"
            fill="none"
            stroke="#dcfce7"
            strokeWidth="1.2"
          />
          <line
            x1="12"
            y1="4"
            x2="12"
            y2="21"
            stroke="#dcfce7"
            strokeWidth="1.1"
          />
        </>
      )}
      {kind === 'crown' && (
        <>
          <polygon
            points="3,18 4,7 9,12 12,5 15,12 20,7 21,18"
            fill="#facc15"
            stroke="#1e1b4b"
            strokeWidth="1.5"
          />
          <rect
            x="3"
            y="18"
            width="18"
            height="3"
            fill="#eab308"
            stroke="#1e1b4b"
            strokeWidth="1.3"
          />
          <rect x="11" y="13" width="2" height="2" fill="#ec4899" />
        </>
      )}
      {kind === 'rocket' && (
        <>
          <path
            d="M12 2 C16 6, 16 12, 14 16 L10 16 C8 12, 8 6, 12 2 Z"
            fill="#f8fafc"
            stroke="#1e1b4b"
            strokeWidth="1.4"
          />
          <polygon
            points="8,12 4,16 8,16"
            fill="#ef4444"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
          <polygon
            points="16,12 20,16 16,16"
            fill="#ef4444"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
          <circle
            cx="12"
            cy="9"
            r="2"
            fill="#38bdf8"
            stroke="#1e1b4b"
            strokeWidth="1.1"
          />
          <polygon points="10,17 12,22 14,17" fill="#fb923c" />
        </>
      )}
      {kind === 'trophy' && (
        <>
          <path
            d="M7,4 H17 V11 C17,14.5 14.8,16.5 12,16.5 C9.2,16.5 7,14.5 7,11 Z"
            fill="#fbbf24"
            stroke="#1e1b4b"
            strokeWidth="1.4"
          />
          <rect
            x="10.5"
            y="16.5"
            width="3"
            height="3"
            fill="#eab308"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
          <rect
            x="7"
            y="19.5"
            width="10"
            height="2.5"
            fill="#f59e0b"
            stroke="#1e1b4b"
            strokeWidth="1.2"
          />
        </>
      )}
    </svg>
  );
}

function AchievementMedallionCard({
  item,
  outlineInk,
}: {
  item: RelayAchievement;
  outlineInk: string;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const pct = Math.min(
    100,
    Math.max(0, Math.round((item.current / Math.max(1, item.target)) * 100))
  );

  return (
    <article
      className="pixel-frame flex flex-col items-center p-3.5 text-center transition"
      style={{
        backgroundColor: palette.cardBg,
        borderColor: item.unlocked ? item.accentHex : outlineInk,
        opacity: item.unlocked ? 1 : 0.85,
      }}
    >
      <div className="relative flex flex-col items-center">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full border-4"
          style={{
            background: isLight
              ? `radial-gradient(circle at 35% 30%, ${item.accentHex}44, ${palette.elevatedBg})`
              : `radial-gradient(circle at 35% 30%, ${item.accentHex}55, #171b42)`,
            borderColor: '#eab308',
            boxShadow: `0 0 0 2px ${outlineInk}, 0 4px 0 ${outlineInk}`,
          }}
        >
          <MedallionEmblem
            kind={item.icon}
            color={item.accentHex}
            size={38}
          />
        </div>

        <div
          className="-mt-3 flex h-7 w-24 items-center justify-center border-2"
          style={{
            backgroundColor: item.ribbonHex,
            borderColor: outlineInk,
            boxShadow: `2px 2px 0px ${outlineInk}`,
          }}
        >
          <MedallionEmblem kind={item.icon} color="#ffffff" size={14} />
        </div>
      </div>

      <span
        className="mt-2.5 text-[9px] font-bold uppercase tracking-widest"
        style={{ color: item.accentHex }}
      >
        {item.scope === 'daily' ? 'DAILY' : 'ALL TIME'}
      </span>

      <h3
        className="font-pixel-title pixel-text-shadow mt-1 text-xs uppercase sm:text-sm"
        style={{ color: palette.text }}
      >
        {item.title}
      </h3>

      <p className="mt-1 text-xs" style={{ color: palette.muted }}>
        {item.description}
      </p>

      <div className="mt-3 flex w-full items-center gap-2">
        <div
          className="relative flex h-6 flex-1 items-center justify-center overflow-hidden rounded-full border-2"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: outlineInk,
          }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: item.unlocked ? item.ribbonHex : item.accentHex,
              opacity: 0.55,
            }}
          />
          <span
            className="font-pixel-title pixel-text-shadow absolute inset-0 flex items-center justify-center text-[10px]"
            style={{ color: palette.text }}
          >
            {item.current}/{item.target}
          </span>
        </div>

        <span
          aria-label={item.unlocked ? 'Unlocked' : 'In progress'}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-black"
          style={{
            backgroundColor: item.unlocked ? '#22c55e' : palette.elevatedBg,
            borderColor: outlineInk,
            color: item.unlocked ? '#0b0e26' : palette.muted,
          }}
        >
          ✓
        </span>
      </div>
    </article>
  );
}

export function AchievementUnlockedPopup({
  achievement,
  onDismiss,
}: {
  achievement: RelayAchievement | null;
  onDismiss: () => void;
}) {
  const { palette, colorMode } = useAppTheme();
  const outlineInk = colorMode === 'light' ? '#1e1b4b' : '#0b0e26';

  if (!achievement) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-3 bottom-3 left-3 z-50 mx-auto max-w-md sm:right-5 sm:bottom-5 sm:left-auto"
    >
      <div
        className="pixel-frame flex items-center gap-3 p-3"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: '#fbbf24',
          boxShadow: `0 0 0 2px ${outlineInk}, 6px 6px 0px ${outlineInk}`,
        }}
      >
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: '#eab308',
          }}
        >
          <MedallionEmblem
            kind={achievement.icon}
            color={achievement.accentHex}
            size={26}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="font-pixel-title pixel-text-shadow text-[10px] uppercase"
            style={{ color: '#fbbf24' }}
          >
            ACHIEVEMENT UNLOCKED
          </div>
          <div
            className="mt-0.5 truncate text-xs font-extrabold uppercase sm:text-sm"
            style={{ color: palette.text }}
          >
            {achievement.title}
          </div>
          <div className="truncate text-[11px]" style={{ color: palette.muted }}>
            {achievement.description}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="pixel-btn min-h-8 cursor-pointer px-2 py-1 text-[10px] font-bold uppercase"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: outlineInk,
            color: palette.text,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

function buildEvaluatedAchievements(
  route: RouteTodayResponse,
  dateKey: string,
  daySnap: DailyHistorySnapshot
): RelayAchievement[] {
  const isPathbreaker =
    Boolean(route.pathbreakerUsername) &&
    route.pathbreakerUsername === route.me.username;
  const totalStations = route.totalStations || route.nodes.length || 5;

  return [
    {
      id: `daily_first_leg:${dateKey}`,
      scope: 'daily',
      icon: 'star',
      title: 'DAILY STARTER',
      description: `Complete a station leg on ${dateKey}`,
      current: daySnap.ranLeg ? 1 : 0,
      target: 1,
      unlocked: daySnap.ranLeg,
      accentHex: '#c084fc',
      ribbonHex: '#7e22ce',
    },
    {
      id: `daily_full_route:${dateKey}`,
      scope: 'daily',
      icon: 'rocket',
      title: 'ROUTE BLAZER',
      description: `Light all ${totalStations} stations on ${dateKey}`,
      current: Math.min(totalStations, daySnap.litCount),
      target: totalStations,
      unlocked: daySnap.litCount >= totalStations,
      accentHex: '#fb923c',
      ribbonHex: '#ea580c',
    },
    {
      id: `daily_verdict:${dateKey}`,
      scope: 'daily',
      icon: 'sword',
      title: 'VERDICT SOLVER',
      description: `Crack the AITA verdict on ${dateKey}`,
      current: daySnap.solvedMeta ? 1 : 0,
      target: 1,
      unlocked: daySnap.solvedMeta,
      accentHex: '#60a5fa',
      ribbonHex: '#2563eb',
    },
    {
      id: 'alltime_first_leg',
      scope: 'all_time',
      icon: 'star',
      title: 'STARTER',
      description: 'Run your first station leg',
      current:
        route.me.ranAnyLegToday || route.me.lifetimePoints > 0 ? 1 : 0,
      target: 1,
      unlocked: route.me.ranAnyLegToday || route.me.lifetimePoints > 0,
      accentHex: '#c084fc',
      ribbonHex: '#7e22ce',
    },
    {
      id: 'alltime_streak',
      scope: 'all_time',
      icon: 'gem',
      title: 'STREAK RIDER',
      description: 'Reach a 3-day relay streak',
      current: Math.min(3, route.me.streak),
      target: 3,
      unlocked: route.me.streak >= 3,
      accentHex: '#4ade80',
      ribbonHex: '#16a34a',
    },
    {
      id: 'alltime_pathbreaker',
      scope: 'all_time',
      icon: 'crown',
      title: 'PATHBREAKER',
      description: 'Be first to crack an AITA verdict',
      current: isPathbreaker ? 1 : 0,
      target: 1,
      unlocked: isPathbreaker,
      accentHex: '#facc15',
      ribbonHex: '#a855f7',
    },
    {
      id: 'alltime_conductor',
      scope: 'all_time',
      icon: 'trophy',
      title: 'LINE CONDUCTOR',
      description: 'Reach 650 lifetime points',
      current: Math.min(650, route.me.lifetimePoints),
      target: 650,
      unlocked: route.me.lifetimePoints >= 650,
      accentHex: '#fbbf24',
      ribbonHex: '#d97706',
    },
    {
      id: 'alltime_grand_legend',
      scope: 'all_time',
      icon: 'crown',
      title: 'GRAND DISPATCH LEGEND',
      description: 'Reach 2,500 lifetime points',
      current: Math.min(2500, route.me.lifetimePoints),
      target: 2500,
      unlocked: route.me.lifetimePoints >= 2500,
      accentHex: '#facc15',
      ribbonHex: '#b45309',
    },
  ];
}

export function useAchievementUnlockNotifier(route: RouteTodayResponse | null) {
  const [popupBadge, setPopupBadge] = useState<RelayAchievement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!route) return;

    const todayKey = getTodayKey(
      (route as RouteTodayResponse & { date?: string }).date
    );
    const todaySnap: DailyHistorySnapshot = {
      ranLeg: route.me.ranAnyLegToday || route.me.lifetimePoints > 0,
      litCount: route.litCount,
      solvedMeta: route.me.solvedMetaToday,
      pointsEarned: route.me.lifetimePoints,
    };

    const history = readDailyHistory();
    writeDailyHistory({
      ...history,
      [todayKey]: todaySnap,
    });

    const evaluated = buildEvaluatedAchievements(route, todayKey, todaySnap);
    const seen = new Set(readSeenUnlocks());
    const newlyUnlocked = evaluated.filter((b) => b.unlocked && !seen.has(b.id));

    if (newlyUnlocked.length > 0) {
      for (const b of newlyUnlocked) {
        seen.add(b.id);
      }
      writeSeenUnlocks([...seen]);

      setPopupBadge(newlyUnlocked[0]!);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setPopupBadge(null);
        timerRef.current = null;
      }, 3600);
    }
  }, [route]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    popupBadge,
    dismissPopupBadge: () => setPopupBadge(null),
  };
}

export function AchievementsScreen({
  route,
}: {
  route: RouteTodayResponse;
  onBack: () => void;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const todayKey = getTodayKey(
    (route as RouteTodayResponse & { date?: string }).date
  );
  const [scope, setScope] = useState<AchievementScope>('all');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [historyMap, setHistoryMap] = useState<
    Record<string, DailyHistorySnapshot>
  >(() => readDailyHistory());

  useEffect(() => {
    setSelectedDate((prev) => (prev === todayKey ? todayKey : prev));
  }, [todayKey]);

  useEffect(() => {
    const updated: Record<string, DailyHistorySnapshot> = {
      ...readDailyHistory(),
      [todayKey]: {
        ranLeg: route.me.ranAnyLegToday || route.me.lifetimePoints > 0,
        litCount: route.litCount,
        solvedMeta: route.me.solvedMetaToday,
        pointsEarned: route.me.lifetimePoints,
      },
    };
    writeDailyHistory(updated);
    setHistoryMap(updated);
  }, [todayKey, route]);

  const recordedDates = useMemo(() => {
    const keys = new Set<string>([todayKey, ...Object.keys(historyMap)]);
    return Array.from(keys).sort().reverse();
  }, [historyMap, todayKey]);

  const daySnap: DailyHistorySnapshot =
    selectedDate === todayKey
      ? {
          ranLeg: route.me.ranAnyLegToday || route.me.lifetimePoints > 0,
          litCount: route.litCount,
          solvedMeta: route.me.solvedMetaToday,
          pointsEarned: route.me.lifetimePoints,
        }
      : (historyMap[selectedDate] ?? {
          ranLeg: false,
          litCount: 0,
          solvedMeta: false,
          pointsEarned: 0,
        });

  const allAchievements = useMemo<RelayAchievement[]>(
    () => buildEvaluatedAchievements(route, selectedDate, daySnap),
    [route, selectedDate, daySnap]
  );

  const visibleAchievements = useMemo(() => {
    if (scope === 'all') return allAchievements;
    return allAchievements.filter((a) => a.scope === scope);
  }, [allAchievements, scope]);

  const unlockedCount = visibleAchievements.filter((a) => a.unlocked).length;

  return (
    <section
      aria-label="Achievements"
      className="pixel-frame flex flex-col gap-4 p-3.5 sm:p-5"
      style={{
        backgroundColor: palette.cardBg,
        borderColor: outlineInk,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          className="font-pixel-title pixel-text-shadow text-sm uppercase sm:text-lg"
          style={{ color: '#fbbf24' }}
        >
          ACHIEVEMENTS ({unlockedCount}/{visibleAchievements.length})
        </h2>

        <span
          className="border px-2 py-1 text-[10px] font-bold uppercase"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: outlineInk,
            color: palette.muted,
          }}
        >
          {route.me.rank}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'all', label: 'ALL' },
            { id: 'daily', label: 'DAILY' },
            { id: 'all_time', label: 'ALL TIME' },
          ] as { id: AchievementScope; label: string }[]
        ).map((tab) => {
          const active = scope === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className="pixel-btn min-h-10 cursor-pointer px-2 py-1.5 text-[10px] font-bold uppercase sm:text-xs"
              style={{
                backgroundColor: active ? palette.lineLit : palette.elevatedBg,
                borderColor: outlineInk,
                color: active ? '#ffffff' : palette.text,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {(scope === 'daily' || scope === 'all') && (
        <div
          className="flex flex-col gap-2.5 border-2 p-3 sm:flex-row sm:items-center sm:justify-between"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: outlineInk,
          }}
        >
          <div className="flex flex-col gap-1">
            <label
              htmlFor="daily-achievement-date"
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: palette.accent }}
            >
              DAILY CALENDAR — INSPECT DAY
            </label>
            <input
              id="daily-achievement-date"
              type="date"
              value={selectedDate}
              max={todayKey}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="border-2 px-2.5 py-1.5 font-mono text-xs font-bold"
              style={{
                backgroundColor: palette.cardBg,
                borderColor: outlineInk,
                color: palette.text,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {recordedDates.slice(0, 5).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className="pixel-btn min-h-8 cursor-pointer px-2 py-1 font-mono text-[10px] font-bold"
                style={{
                  backgroundColor:
                    selectedDate === d ? palette.accent : palette.cardBg,
                  borderColor: outlineInk,
                  color: selectedDate === d ? '#1e1b4b' : palette.text,
                }}
              >
                {d === todayKey ? `${d} (TODAY)` : d}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleAchievements.map((item) => (
          <AchievementMedallionCard
            key={item.id}
            item={item}
            outlineInk={outlineInk}
          />
        ))}
      </div>
    </section>
  );
}