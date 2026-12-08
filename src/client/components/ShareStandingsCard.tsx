import { useState } from 'react';
import { useAppTheme } from '../game';
import type { RouteTodayResponse } from '../../shared/api';

export interface ShareStandingsCardProps {
  route?: RouteTodayResponse;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  routeNumber?: number | string;
  rank?: string;
  points?: number;
  streakDays?: number;
  litStations?: number;
  totalStations?: number;
  verdictCracked?: boolean;
  featuredAchievement?: {
    title: string;
    description: string;
  } | null;
  shareText?: string;
  achievementShareText?: string;
  onCopyComment?: () => void;
  onClose?: () => void;
}

export function ShareStandingsCard({
  route,
  collapsible = false,
  defaultExpanded = true,
  routeNumber: routeNumberProp,
  rank: rankProp,
  points: pointsProp,
  streakDays: streakDaysProp,
  litStations: litStationsProp,
  totalStations: totalStationsProp,
  verdictCracked: verdictCrackedProp,
  featuredAchievement,
  shareText: shareTextProp,
  achievementShareText,
  onCopyComment,
  onClose,
}: ShareStandingsCardProps) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const [expanded, setExpanded] = useState(collapsible ? defaultExpanded : true);
  const [copiedKey, setCopiedKey] = useState<
    'standings' | 'achievement' | 'comment' | null
  >(null);

  const resolvedTotalStations = totalStationsProp ?? route?.totalStations ?? 5;
  const resolvedRouteNumber = routeNumberProp ?? route?.routeNumber ?? '';
  const resolvedRank = rankProp ?? route?.me?.rank ?? 'Ticket Holder';
  const resolvedPoints = pointsProp ?? route?.me?.lifetimePoints ?? 0;
  const resolvedStreakDays = streakDaysProp ?? route?.me?.streak ?? 0;
  const resolvedLitStations =
    litStationsProp ??
    route?.litCount ??
    route?.nodes?.filter((node) => node.lit).length ??
    0;
  const resolvedVerdictCracked =
    verdictCrackedProp ?? Boolean(route?.me?.solvedMetaToday);
  const resolvedShareText =
    shareTextProp ??
    `Relay Route #${resolvedRouteNumber} | ${resolvedRank} | ${resolvedPoints} pts | ${resolvedLitStations}/${resolvedTotalStations} stations lit`;

  const copyText = async (
    text: string,
    key: 'standings' | 'achievement' | 'comment',
    afterCopy?: () => void
  ) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    afterCopy?.();
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  return (
    <div
      className="pixel-frame flex w-full max-w-2xl flex-col gap-4 p-4 sm:p-5"
      style={{
        background: isLight
          ? 'linear-gradient(180deg, #ffffff 0%, #eef2ff 100%)'
          : 'linear-gradient(180deg, #252c66 0%, #191e4a 100%)',
        borderColor: outlineInk,
        color: palette.text,
        boxShadow: `6px 6px 0px ${outlineInk}`,
      }}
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
              ROUTE #{resolvedRouteNumber} • DAILY DISPATCH
            </span>
            {resolvedVerdictCracked && (
              <span
                className="border-2 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                style={{
                  backgroundColor: palette.badgeBg,
                  borderColor: outlineInk,
                  color: '#4ade80',
                }}
              >
                ★ VERDICT CRACKED
              </span>
            )}
          </div>

          <h2 className="font-pixel-title pixel-text-shadow text-sm uppercase sm:text-lg">
            TODAY&apos;S STANDINGS &amp; BADGE
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            aria-label={`${resolvedLitStations} of ${resolvedTotalStations} stations lit`}
            className="hidden items-center gap-1.5 border-2 px-2.5 py-2 sm:flex"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
            }}
          >
            {Array.from({ length: resolvedTotalStations }).map((_, idx) => {
              const lit = idx < resolvedLitStations;
              return (
                <span
                  key={idx}
                  className="h-3 w-3 border"
                  style={{
                    backgroundColor: lit ? '#4ade80' : palette.lineDim,
                    borderColor: outlineInk,
                    boxShadow: lit ? '0 0 6px rgba(74, 222, 128, 0.6)' : 'none',
                  }}
                />
              );
            })}
          </div>

          {collapsible && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="pixel-btn cursor-pointer px-2.5 py-1.5 text-[10px] font-black uppercase"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.accent,
              }}
            >
              {expanded ? 'HIDE' : 'EXPAND'}
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Standings"
              className="pixel-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-xs font-black uppercase"
              style={{
                backgroundColor: palette.lineLit,
                borderColor: outlineInk,
                color: '#ffffff',
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className="flex flex-col justify-between gap-3 border-2 p-3.5"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                boxShadow: `3px 3px 0px ${outlineInk}`,
              }}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-black uppercase tracking-wider"
                    style={{ color: palette.muted }}
                  >
                    RUNNER RANK
                  </span>
                  <span
                    className="border px-2 py-0.5 text-[10px] font-black uppercase"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                      color: palette.accent,
                    }}
                  >
                    {resolvedRank}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div
                    className="flex flex-col items-center justify-center border-2 py-2"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <span
                      className="font-mono text-sm font-black sm:text-base"
                      style={{ color: palette.text }}
                    >
                      {resolvedPoints.toLocaleString()}
                    </span>
                    <span
                      className="text-[9px] font-black uppercase tracking-wider"
                      style={{ color: palette.muted }}
                    >
                      POINTS
                    </span>
                  </div>

                  <div
                    className="flex flex-col items-center justify-center border-2 py-2"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <span
                      className="font-mono text-sm font-black sm:text-base"
                      style={{ color: palette.accent }}
                    >
                      {resolvedStreakDays}D
                    </span>
                    <span
                      className="text-[9px] font-black uppercase tracking-wider"
                      style={{ color: palette.muted }}
                    >
                      STREAK
                    </span>
                  </div>

                  <div
                    className="flex flex-col items-center justify-center border-2 py-2"
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <span
                      className="font-mono text-sm font-black sm:text-base"
                      style={{ color: palette.lineLit }}
                    >
                      {resolvedLitStations}/{resolvedTotalStations}
                    </span>
                    <span
                      className="text-[9px] font-black uppercase tracking-wider"
                      style={{ color: palette.muted }}
                    >
                      LIT
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => copyText(resolvedShareText, 'standings')}
                className="pixel-btn flex h-10 w-full cursor-pointer items-center justify-center gap-2 px-3 text-xs font-black uppercase tracking-wide"
                style={{
                  backgroundColor:
                    copiedKey === 'standings' ? '#22c55e' : palette.lineLit,
                  borderColor: outlineInk,
                  color: '#ffffff',
                }}
              >
                <span>{copiedKey === 'standings' ? '✓' : '📋'}</span>
                <span>
                  {copiedKey === 'standings'
                    ? 'STANDINGS COPIED!'
                    : 'SHARE STANDINGS'}
                </span>
              </button>
            </div>

            <div
              className="flex flex-col justify-between gap-3 border-2 p-3.5"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                boxShadow: `3px 3px 0px ${outlineInk}`,
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center border-2 text-lg font-black"
                  style={{
                    background:
                      'linear-gradient(135deg, #fb923c 0%, #f43f5e 100%)',
                    borderColor: outlineInk,
                    color: '#1e1b4b',
                    boxShadow: `2px 2px 0px ${outlineInk}`,
                  }}
                >
                  ⚡
                </div>
                <div className="flex flex-col gap-1">
                  <span
                    className="text-[10px] font-black uppercase tracking-wider"
                    style={{ color: palette.accent }}
                  >
                    FEATURED ACHIEVEMENT
                  </span>
                  <span
                    className="text-sm font-black uppercase tracking-wide"
                    style={{ color: palette.text }}
                  >
                    {featuredAchievement?.title ?? 'DAILY RUNNER'}
                  </span>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: palette.muted }}
                  >
                    {featuredAchievement?.description ??
                      `Completed today's relay stations on Route #${resolvedRouteNumber}!`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    achievementShareText || resolvedShareText,
                    'achievement'
                  )
                }
                className="pixel-btn flex h-10 w-full cursor-pointer items-center justify-center gap-2 px-3 text-xs font-black uppercase tracking-wide"
                style={{
                  backgroundColor:
                    copiedKey === 'achievement' ? '#22c55e' : palette.cardBg,
                  borderColor: outlineInk,
                  color:
                    copiedKey === 'achievement' ? '#ffffff' : palette.text,
                }}
              >
                <span>{copiedKey === 'achievement' ? '✓' : '🏅'}</span>
                <span>
                  {copiedKey === 'achievement'
                    ? 'BADGE COPIED!'
                    : 'SHARE ACHIEVEMENT'}
                </span>
              </button>
            </div>
          </div>

          <div
            className="flex flex-col justify-between gap-3 border-2 p-3.5 sm:flex-row sm:items-center"
            style={{
              background: isLight
                ? 'linear-gradient(90deg, #fef3c7 0%, #fce7f3 100%)'
                : 'linear-gradient(90deg, #312e81 0%, #4c1d95 100%)',
              borderColor: outlineInk,
              boxShadow: `3px 3px 0px ${outlineInk}`,
            }}
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true">💬</span>
                <span
                  className="text-[11px] font-black uppercase tracking-wider"
                  style={{ color: palette.accent }}
                >
                  JOIN THE THREAD DEBATE
                </span>
              </div>
              <p
                className="text-xs leading-relaxed"
                style={{ color: palette.text }}
              >
                Verdict locked! Paste your standings in the post comments &amp;
                defend your AITA take without spoiling the answer.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                copyText(resolvedShareText, 'comment', onCopyComment)
              }
              className="pixel-btn flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-4 text-xs font-black uppercase tracking-wide"
              style={{
                backgroundColor:
                  copiedKey === 'comment' ? '#22c55e' : palette.accent,
                borderColor: outlineInk,
                color: copiedKey === 'comment' ? '#ffffff' : '#1e1b4b',
              }}
            >
              <span>
                {copiedKey === 'comment' ? '✓ COPIED!' : 'COPY & COMMENT ↓'}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}