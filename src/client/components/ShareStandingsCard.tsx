import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RouteTodayResponse } from '../../shared/api';
import { useAppTheme } from '../game';

export interface UnlockedAchievement {
  id: string;
  title: string;
  description: string;
  icon?: string;
}

interface ShareStandingsCardProps {
  route: RouteTodayResponse;
  achievements?: UnlockedAchievement[];
  dailyRank?: number | null;
  onJumpToComments?: () => void;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  onClose?: () => void;
}

export function ShareStandingsCard({
  route,
  achievements = [],
  dailyRank,
  onJumpToComments,
  collapsible = false,
  defaultExpanded = true,
  onClose,
}: ShareStandingsCardProps) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const [expanded, setExpanded] = useState<boolean>(
    collapsible ? defaultExpanded : true
  );
  const [copiedMode, setCopiedMode] = useState<
    'standings' | 'achievement' | null
  >(null);

  useEffect(() => {
    if (!collapsible) {
      setExpanded(true);
    }
  }, [collapsible]);

  const featuredAchievement = useMemo<UnlockedAchievement>(() => {
    if (achievements.length > 0) {
      return achievements[achievements.length - 1]!;
    }
    if (route.pathbreakerUsername === route.me.username) {
      return {
        id: 'pathbreaker',
        title: 'PATHBREAKER',
        description: `First to crack Route #${route.routeNumber}'s daily verdict!`,
        icon: '⚡',
      };
    }
    if (route.me.solvedMetaToday) {
      return {
        id: 'case_closed',
        title: 'VERDICT LOCKED',
        description: `Solved Route #${route.routeNumber} & cracked the AITA case.`,
        icon: '⚖️',
      };
    }
    if (route.me.streak >= 3) {
      return {
        id: 'streak_runner',
        title: `${route.me.streak}-DAY STREAK`,
        description: 'Kept the relay moving across consecutive daily routes.',
        icon: '🔥',
      };
    }
    return {
      id: 'relay_runner',
      title: route.me.rank.toUpperCase(),
      description: `Lit ${route.litCount}/${route.totalStations} stations on Route #${route.routeNumber}.`,
      icon: '🚇',
    };
  }, [achievements, route]);

  const stationBlocks = useMemo(
    () =>
      route.nodes
        .map((n) => (n.lit ? '🟩' : n.index === route.frontier ? '🟨' : '⬛'))
        .join(''),
    [route.nodes, route.frontier]
  );

  const standingsShareText = useMemo(() => {
    const lines = [
      `🚇 RELAY ROUTE #${route.routeNumber} (${route.themeLabel})`,
      `${stationBlocks} ${route.litCount}/${route.totalStations} Stations Lit`,
      route.me.solvedMetaToday
        ? `⚖️ Case Verdict: CRACKED${route.pathbreakerUsername === route.me.username ? ' (⚡ PATHBREAKER)' : ''}`
        : `⚖️ Case Verdict: ${route.metaUnlocked ? 'UNLOCKED' : 'IN PROGRESS'}`,
      `🏅 u/${route.me.username} • ${route.me.rank} • ${route.me.lifetimePoints} PTS • 🔥 ${route.me.streak}d streak${
        typeof dailyRank === 'number' ? ` • #${dailyRank} Today` : ''
      }`,
      route.team
        ? `👥 Crew: ${route.team.name} (${route.team.members.length}/5)`
        : '',
    ].filter(Boolean);

    return lines.join('\n');
  }, [route, stationBlocks, dailyRank]);

  const achievementShareText = useMemo(() => {
    return [
      `${featuredAchievement.icon ?? '🏆'} RELAY ROUTE ACHIEVEMENT UNLOCKED!`,
      `[${featuredAchievement.title}] — ${featuredAchievement.description}`,
      `Runner: u/${route.me.username} (${route.me.rank} • ${route.me.lifetimePoints} PTS)`,
      `Route #${route.routeNumber}: ${stationBlocks}`,
    ].join('\n');
  }, [featuredAchievement, route, stationBlocks]);

  const handleCopy = useCallback(
    async (mode: 'standings' | 'achievement') => {
      const text =
        mode === 'standings' ? standingsShareText : achievementShareText;
      try {
        await navigator.clipboard?.writeText(text);
      } catch {
        const el = document.createElement('textarea');
        el.value = text;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 2000);
    },
    [standingsShareText, achievementShareText]
  );

  return (
    <section
      aria-label="Daily Standings and Achievement Share"
      className="pixel-frame flex w-full flex-col gap-3 p-3.5 sm:p-4"
      style={{
        backgroundColor: palette.cardBg,
        borderColor: outlineInk,
        color: palette.text,
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div
            className="text-[10px] font-bold uppercase tracking-widest"
            style={{ color: palette.accent }}
          >
            ROUTE #{route.routeNumber} • DAILY DISPATCH
          </div>
          <h3 className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm">
            TODAY&apos;S STANDINGS &amp; BADGE
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="border-2 px-2.5 py-1 font-mono text-xs font-black"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: outlineInk,
              color: palette.accent,
            }}
          >
            {stationBlocks}
          </span>

          {collapsible && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-black uppercase"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.accent,
              }}
            >
              {expanded ? 'HIDE ▲' : 'EXPAND ▼'}
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close standings dialog"
              className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-black uppercase"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.text,
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Standings Box */}
            <div
              className="flex flex-col justify-between gap-2.5 border-2 p-3"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
              }}
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                  <span style={{ color: palette.muted }}>RUNNER STANDING</span>
                  <span style={{ color: palette.accent }}>{route.me.rank}</span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div
                    className="border px-2 py-1.5"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <div
                      className="text-xs font-black"
                      style={{ color: palette.text }}
                    >
                      {route.me.lifetimePoints}
                    </div>
                    <div
                      className="text-[9px] font-bold uppercase"
                      style={{ color: palette.muted }}
                    >
                      POINTS
                    </div>
                  </div>

                  <div
                    className="border px-2 py-1.5"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <div
                      className="text-xs font-black"
                      style={{ color: palette.accent }}
                    >
                      {route.me.streak}D
                    </div>
                    <div
                      className="text-[9px] font-bold uppercase"
                      style={{ color: palette.muted }}
                    >
                      STREAK
                    </div>
                  </div>

                  <div
                    className="border px-2 py-1.5"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <div
                      className="text-xs font-black"
                      style={{ color: palette.lineLit }}
                    >
                      {typeof dailyRank === 'number'
                        ? `#${dailyRank}`
                        : `${route.litCount}/${route.totalStations}`}
                    </div>
                    <div
                      className="text-[9px] font-bold uppercase"
                      style={{ color: palette.muted }}
                    >
                      {typeof dailyRank === 'number' ? 'RANK' : 'LIT'}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy('standings')}
                className="pixel-btn min-h-9 w-full cursor-pointer px-3 py-1.5 text-[10px] font-black uppercase sm:text-xs"
                style={{
                  backgroundColor: palette.lineLit,
                  borderColor: outlineInk,
                  color: '#ffffff',
                }}
              >
                {copiedMode === 'standings'
                  ? '✓ COPIED STANDINGS TO CLIPBOARD'
                  : '📋 SHARE TODAY’S STANDINGS'}
              </button>
            </div>

            {/* Achievement Box */}
            <div
              className="flex flex-col justify-between gap-2.5 border-2 p-3"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
              }}
            >
              <div className="flex items-start gap-2.5">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center border-2 text-lg"
                  style={{
                    backgroundColor: palette.badgeBg,
                    borderColor: outlineInk,
                  }}
                >
                  {featuredAchievement.icon ?? '🏆'}
                </div>
                <div className="min-w-0">
                  <div
                    className="text-[9px] font-bold uppercase tracking-wider"
                    style={{ color: palette.accent }}
                  >
                    FEATURED ACHIEVEMENT
                  </div>
                  <div className="truncate text-xs font-black uppercase">
                    {featuredAchievement.title}
                  </div>
                  <p
                    className="mt-0.5 text-[11px] leading-snug"
                    style={{ color: palette.muted }}
                  >
                    {featuredAchievement.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy('achievement')}
                className="pixel-btn min-h-9 w-full cursor-pointer px-3 py-1.5 text-[10px] font-black uppercase sm:text-xs"
                style={{
                  backgroundColor: palette.badgeBg,
                  borderColor: outlineInk,
                  color: palette.accent,
                }}
              >
                {copiedMode === 'achievement'
                  ? '✓ COPIED ACHIEVEMENT TO CLIPBOARD'
                  : '🏅 SHARE ACHIEVEMENT'}
              </button>
            </div>
          </div>

          {/* Call to Comments Footer */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-2 px-3 py-2.5"
            style={{
              backgroundColor: palette.badgeBg,
              borderColor: outlineInk,
            }}
          >
            <div className="min-w-0 flex-1">
              <div
                className="text-[10px] font-black uppercase tracking-wider"
                style={{ color: palette.accent }}
              >
                💬 JOIN THE THREAD DEBATE
              </div>
              <p className="text-xs" style={{ color: palette.text }}>
                {route.me.solvedMetaToday
                  ? 'Verdict locked! Paste your standings in the post comments & defend your AITA take without spoiling the answer.'
                  : 'Stuck on a leg or need a crewmate? Drop your team code or theory in the comments below!'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleCopy('standings');
                onJumpToComments?.();
              }}
              className="pixel-btn min-h-9 shrink-0 cursor-pointer px-3 py-1.5 text-[10px] font-black uppercase sm:text-xs"
              style={{
                backgroundColor: palette.accent,
                borderColor: outlineInk,
                color: '#1e1b4b',
              }}
            >
              {copiedMode === 'standings'
                ? '✓ COPIED FOR COMMENT'
                : 'COPY & COMMENT ↓'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}