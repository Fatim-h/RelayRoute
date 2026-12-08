import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type {
  PublicTeamSummary,
  RouteTodayResponse,
  TeamInfo,
  TeamMember,
} from '../../shared/api';
import { useAppTheme } from '../game';
import { withGuestHeaders } from '../guestIdentityHelper';

interface CrewSlotTheme {
  accent: string;
  wedge: string;
  badgeBg: string;
  roleLabel: string;
  offsetClass: string;
}

const CREW_SLOT_THEMES: CrewSlotTheme[] = [
  {
    accent: '#4ade80',
    wedge: '#16a34a',
    badgeBg: '#14532d',
    roleLabel: 'ST. 1 LEAD',
    offsetClass: 'sm:mt-2',
  },
  {
    accent: '#fb923c',
    wedge: '#ea580c',
    badgeBg: '#7c2d12',
    roleLabel: 'ST. 2 SCOUT',
    offsetClass: 'sm:mt-6',
  },
  {
    accent: '#c084fc',
    wedge: '#7e22ce',
    badgeBg: '#3b0764',
    roleLabel: 'ST. 3 SIGNAL',
    offsetClass: 'sm:mt-0',
  },
  {
    accent: '#60a5fa',
    wedge: '#2563eb',
    badgeBg: '#172554',
    roleLabel: 'ST. 4 RELAY',
    offsetClass: 'sm:mt-5',
  },
  {
    accent: '#2dd4bf',
    wedge: '#0d9488',
    badgeBg: '#134e4a',
    roleLabel: 'ST. 5 ANCHOR',
    offsetClass: 'sm:mt-1',
  },
];

type MemberWithAvatar = TeamMember & {
  avatarUrl?: string;
  snoovatarUrl?: string;
  iconUrl?: string;
};

function getMemberAvatarSrc(member: MemberWithAvatar): string | null {
  const candidate =
    member.avatarUrl ?? member.snoovatarUrl ?? member.iconUrl ?? '';
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

function buildMergedOrder(
  members: TeamMember[],
  customOrder?: string[]
): string[] {
  const names = members.map((m) => m.username);
  const merged: string[] = [];

  for (const u of customOrder ?? []) {
    const trimmed = u.trim();
    if (trimmed && names.includes(trimmed) && !merged.includes(trimmed)) {
      merged.push(trimmed);
    }
  }

  const remaining = names
    .filter((u) => !merged.includes(u))
    .sort((a, b) => a.localeCompare(b));

  return [...merged, ...remaining];
}

function CrewRunnerPortrait({
  member,
  slotIndex,
  accent,
}: {
  member: MemberWithAvatar;
  slotIndex: number;
  accent: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const avatarSrc = !imgFailed ? getMemberAvatarSrc(member) : null;

  if (avatarSrc) {
    return (
      <img
        src={avatarSrc}
        alt={`u/${member.username}`}
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    );
  }

  const hash = Array.from(member.username).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0,
    slotIndex + 7
  );

  const hairPalette = ['#312e81', '#e2e8f0', '#f59e0b', '#ec4899', '#1e293b'];
  const skinPalette = ['#fed7aa', '#fdba74', '#d97706', '#92400e', '#f8fafc'];
  const outfitPalette = ['#312e81', '#831843', '#1e3a8a', '#14532d', '#4c1d95'];

  const hairColor = hairPalette[hash % hairPalette.length]!;
  const skinColor = skinPalette[(hash >> 3) % skinPalette.length]!;
  const outfitColor = outfitPalette[(hash >> 6) % outfitPalette.length]!;
  const hasVisor = hash % 2 === 0;

  return (
    <svg
      viewBox="0 0 64 96"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="h-full w-full object-cover"
    >
      <polygon points="8,14 20,20 8,26" fill={accent} opacity="0.22" />
      <polygon points="56,32 44,38 56,44" fill="#ffffff" opacity="0.16" />

      <rect x="20" y="12" width="24" height="8" fill={hairColor} />
      <rect x="16" y="16" width="6" height="16" fill={hairColor} />
      <rect x="42" y="16" width="6" height="18" fill={hairColor} />
      <rect x="14" y="24" width="4" height="10" fill={hairColor} />
      <rect x="46" y="24" width="4" height="10" fill={hairColor} />

      <rect x="22" y="20" width="20" height="16" fill={skinColor} />
      {hasVisor ? (
        <rect
          x="22"
          y="25"
          width="20"
          height="5"
          fill={accent}
          stroke="#0b0e26"
          strokeWidth="1.5"
        />
      ) : (
        <>
          <rect x="26" y="26" width="3" height="4" fill="#0b0e26" />
          <rect x="35" y="26" width="3" height="4" fill="#0b0e26" />
          <rect x="26" y="26" width="1.5" height="1.5" fill="#ffffff" />
          <rect x="35" y="26" width="1.5" height="1.5" fill="#ffffff" />
        </>
      )}

      <rect x="28" y="36" width="8" height="5" fill={skinColor} />
      <polygon points="22,41 42,41 48,54 16,54" fill={accent} />

      <rect x="14" y="45" width="36" height="34" fill={outfitColor} />
      <polygon points="32,45 24,57 32,69 40,57" fill="#0b0e26" />
      <rect x="20" y="49" width="4" height="22" fill={accent} opacity="0.85" />
      <rect x="40" y="49" width="4" height="22" fill={accent} opacity="0.85" />
    </svg>
  );
}

export function TeamLineupScreen({
  route,
  onGoToRoute,
  onTeamUpdated,
  onSeedDemo,
}: {
  route: RouteTodayResponse;
  onBack: () => void;
  onGoToRoute?: () => void;
  onTeamUpdated?: () => Promise<void> | void;
  onSeedDemo?: () => Promise<void> | void;
}) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const [team, setTeam] = useState<TeamInfo | null>(route.team ?? null);
  const [publicTeams, setPublicTeams] = useState<PublicTeamSummary[]>([]);
  const [teamNameInput, setTeamNameInput] = useState('');
  const [createIsPublic, setCreateIsPublic] = useState(true);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const [isOrderDirty, setIsOrderDirty] = useState(false);
  const [submitting, setSubmitting] = useState<
    'create' | 'join' | 'leave' | 'visibility' | 'order' | 'kick' | 'seed' | null
  >(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setTeam(route.team ?? null);
  }, [route.team]);

  useEffect(() => {
    if (isOrderDirty) return;
    setDraftOrder(buildMergedOrder(team?.members ?? [], team?.customOrder));
  }, [team?.members, team?.customOrder, isOrderDirty]);

  const fetchLatestTeam = useCallback(async () => {
    try {
      const res = await fetch('/api/team', {
        headers: withGuestHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setTeam((data.team as TeamInfo | null) ?? null);
    } catch {
      // ignore transient network errors
    }
  }, []);

  const fetchPublicTeams = useCallback(async () => {
    try {
      const res = await fetch('/api/teams/public', {
        headers: withGuestHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setPublicTeams(
        Array.isArray(data.teams) ? (data.teams as PublicTeamSummary[]) : []
      );
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void fetchLatestTeam();
    void fetchPublicTeams();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        if (!isOrderDirty) {
          void fetchLatestTeam();
        }
        void fetchPublicTeams();
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [fetchLatestTeam, fetchPublicTeams, isOrderDirty]);

  const maxMembers = 5;
  const isPublicTeam = team ? team.isPublic !== false : true;
  const orderIndexMap = new Map(draftOrder.map((u, idx) => [u, idx]));

  const orderedMembers = ([...(team?.members ?? [])] as MemberWithAvatar[])
    .sort(
      (a, b) =>
        (orderIndexMap.get(a.username) ?? 999) -
          (orderIndexMap.get(b.username) ?? 999) ||
        a.username.localeCompare(b.username)
    )
    .slice(0, maxMembers);

  const handleCopyTeamCode = useCallback(() => {
    if (!team?.teamId) return;
    navigator.clipboard?.writeText(team.teamId).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  }, [team?.teamId]);

  const moveRunnerInOrder = useCallback((idx: number, delta: -1 | 1) => {
    setIsOrderDirty(true);
    setDraftOrder((prev) => {
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      if (!item) return prev;
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }, []);

  const handleSaveOrder = useCallback(async () => {
    if (!team || draftOrder.length === 0 || submitting !== null) return;
    setSubmitting('order');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/order', {
        method: 'POST',
        headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ order: draftOrder }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Could not save relay order.');
      }
      if (data.team) {
        setTeam(data.team as TeamInfo);
      } else {
        setTeam((prev) => (prev ? { ...prev, customOrder: draftOrder } : prev));
      }
      setIsOrderDirty(false);
      setStatusMsg(data.message || 'Relay order saved!');
      await onTeamUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save relay order.'
      );
    } finally {
      setSubmitting(null);
    }
  }, [team, draftOrder, submitting, onTeamUpdated]);

  const handleSeedDemoClick = useCallback(async () => {
    if (!onSeedDemo || submitting !== null) return;
    setSubmitting('seed');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onSeedDemo();
      await Promise.all([fetchLatestTeam(), fetchPublicTeams()]);
      setStatusMsg('Demo crews seeded!');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not seed demo data.'
      );
    } finally {
      setSubmitting(null);
    }
  }, [onSeedDemo, submitting, fetchLatestTeam, fetchPublicTeams]);

  const handleCreateTeam = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setSubmitting('create');
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const res = await fetch('/api/team/create', {
          method: 'POST',
          headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            name: teamNameInput.trim() || `${route.me.username}'s Crew`,
            isPublic: createIsPublic,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.status === 'error') {
          throw new Error(data.message || 'Could not start team.');
        }
        if (data.team) {
          setTeam(data.team as TeamInfo);
        }
        setIsOrderDirty(false);
        setTeamNameInput('');
        setStatusMsg(data.message || 'Team created!');
        await fetchPublicTeams();
        await onTeamUpdated?.();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not start team.'
        );
      } finally {
        setSubmitting(null);
      }
    },
    [
      teamNameInput,
      createIsPublic,
      route.me.username,
      fetchPublicTeams,
      onTeamUpdated,
    ]
  );

  const joinTeamById = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) {
        setErrorMsg('Enter a team code to join.');
        return;
      }
      setSubmitting('join');
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const res = await fetch('/api/team/join', {
          method: 'POST',
          headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ teamId: trimmed }),
        });
        const data = await res.json();
        if (!res.ok || data.status === 'error') {
          throw new Error(data.message || 'Could not join team.');
        }
        if (data.team) {
          setTeam(data.team as TeamInfo);
        }
        setIsOrderDirty(false);
        setJoinCodeInput('');
        setStatusMsg(data.message || 'Joined team!');
        await fetchPublicTeams();
        await onTeamUpdated?.();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not join team.'
        );
      } finally {
        setSubmitting(null);
      }
    },
    [fetchPublicTeams, onTeamUpdated]
  );

  const handleJoinTeam = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      await joinTeamById(joinCodeInput);
    },
    [joinCodeInput, joinTeamById]
  );

  const handleToggleVisibility = useCallback(async () => {
    if (!team || submitting !== null) return;
    const nextPublic = !isPublicTeam;
    setSubmitting('visibility');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/visibility', {
        method: 'POST',
        headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ isPublic: nextPublic }),
      });
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Could not update visibility.');
      }
      if (data.team) {
        setTeam(data.team as TeamInfo);
      }
      setStatusMsg(
        data.message ||
          (nextPublic ? 'Crew set to public.' : 'Crew set to private.')
      );
      await fetchPublicTeams();
      await onTeamUpdated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not update visibility.'
      );
    } finally {
      setSubmitting(null);
    }
  }, [team, submitting, isPublicTeam, fetchPublicTeams, onTeamUpdated]);

  const handleKickMember = useCallback(
    async (targetUsername: string) => {
      if (!team || !targetUsername || submitting !== null) return;
      setSubmitting('kick');
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const res = await fetch('/api/team/kick', {
          method: 'POST',
          headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ targetUsername }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.status === 'error') {
          throw new Error(data.message || 'Could not kick member.');
        }
        if (data.team) {
          setTeam(data.team as TeamInfo);
        }
        setIsOrderDirty(false);
        setStatusMsg(data.message || `Removed u/${targetUsername} from crew.`);
        await Promise.all([fetchLatestTeam(), fetchPublicTeams()]);
        await onTeamUpdated?.();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not kick member.'
        );
      } finally {
        setSubmitting(null);
      }
    },
    [team, submitting, fetchLatestTeam, fetchPublicTeams, onTeamUpdated]
  );

  const handleLeaveTeam = useCallback(async () => {
    setSubmitting('leave');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/leave', {
        method: 'POST',
        headers: withGuestHeaders(),
      });
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Could not leave team.');
      }
      setIsOrderDirty(false);
      setDraftOrder([]);
      setTeam(null);
      setStatusMsg(data.message || 'Left team and reset leg progress.');
      await fetchPublicTeams();
      await onTeamUpdated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not leave team.');
    } finally {
      setSubmitting(null);
    }
  }, [fetchPublicTeams, onTeamUpdated]);

  return (
    <section
      aria-label="Crew Lineup"
      className="pixel-frame relative flex w-full flex-col gap-4 overflow-hidden p-3.5 sm:p-5"
      style={{
        background: isLight
          ? 'linear-gradient(180deg, #e0e7ff 0%, #f1f5f9 100%)'
          : 'linear-gradient(180deg, #1b204d 0%, #14183a 100%)',
        borderColor: outlineInk,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div
            className="text-[10px] font-bold uppercase tracking-widest"
            style={{ color: palette.muted }}
          >
            {team
              ? `${isPublicTeam ? 'PUBLIC' : 'PRIVATE'} • TEAM CODE: ${team.teamId} • ${team.legsCompletedToday}/${orderedMembers.length} RAN TODAY`
              : '5-RUNNER CREW REQUIRED'}
          </div>
          <h2
            className="font-pixel-title pixel-text-shadow text-sm uppercase sm:text-lg"
            style={{ color: palette.accent }}
          >
            {team
              ? `${team.name} (${orderedMembers.length}/${maxMembers})`
              : 'JOIN OR START A TEAM'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {team && (
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => void handleToggleVisibility()}
              className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1.5 text-[10px] font-bold uppercase disabled:opacity-50 sm:text-xs"
              style={{
                backgroundColor: isPublicTeam
                  ? palette.badgeBg
                  : palette.elevatedBg,
                borderColor: outlineInk,
                color: isPublicTeam ? palette.accent : palette.muted,
              }}
            >
              {submitting === 'visibility'
                ? 'SAVING...'
                : isPublicTeam
                  ? '🌐 PUBLIC'
                  : '🔒 PRIVATE'}
            </button>
          )}

          {team && (
            <button
              type="button"
              onClick={handleCopyTeamCode}
              className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase sm:text-xs"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.accent,
              }}
            >
              {copiedCode ? '✓ COPIED' : `CODE: ${team.teamId}`}
            </button>
          )}

          {team && (
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => void handleLeaveTeam()}
              className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1.5 text-[10px] font-bold uppercase disabled:opacity-50 sm:text-xs"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
                color: palette.muted,
              }}
            >
              {submitting === 'leave' ? 'LEAVING...' : 'LEAVE'}
            </button>
          )}

          {team && onGoToRoute && (
            <button
              type="button"
              onClick={onGoToRoute}
              className="pixel-btn min-h-9 cursor-pointer px-3 py-1.5 text-xs font-bold uppercase"
              style={{
                backgroundColor: palette.lineLit,
                borderColor: outlineInk,
                color: '#ffffff',
              }}
            >
              ▶ ROUTE
            </button>
          )}
        </div>
      </div>

      {team?.activeLeg && (
        <div
          className="border-2 px-3 py-2 text-xs font-bold uppercase"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: palette.lineLit,
            color: palette.text,
          }}
        >
          ⚡ LIVE RUN: u/{team.activeLeg.username} IS CURRENTLY PLAYING STATION{' '}
          {team.activeLeg.nodeIndex}
        </div>
      )}

      {team?.assignedRunnerForFrontier && (
        <div
          className="border-2 px-3 py-1.5 text-[11px] font-bold uppercase"
          style={{
            backgroundColor: palette.badgeBg,
            borderColor: outlineInk,
            color: palette.accent,
          }}
        >
          RELAY BATON (STATION {route.frontier}): u/
          {team.assignedRunnerForFrontier}
        </div>
      )}

      {errorMsg && (
        <div
          className="border-2 px-3 py-2 text-xs font-bold"
          style={{
            backgroundColor: isLight ? '#ffe4e6' : '#4c0519',
            borderColor: outlineInk,
            color: isLight ? '#be123c' : '#fda4af',
          }}
        >
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div
          className="border-2 px-3 py-2 text-xs font-bold uppercase"
          style={{
            backgroundColor: palette.elevatedBg,
            borderColor: palette.accent,
            color: palette.accent,
          }}
        >
          {statusMsg}
        </div>
      )}

      {!team ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <form
              onSubmit={(e) => void handleCreateTeam(e)}
              className="pixel-frame flex flex-col justify-between gap-3 p-4"
              style={{
                backgroundColor: palette.cardBg,
                borderColor: outlineInk,
              }}
            >
              <div className="flex flex-col gap-2">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: palette.accent }}
                >
                  NEW CREW • UP TO 5 RUNNERS
                </span>
                <h3 className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm">
                  START A TEAM
                </h3>
                <p className="text-xs" style={{ color: palette.muted }}>
                  Create today’s crew and share your team code or list it as
                  public.
                </p>
                <label
                  htmlFor="start-team-name"
                  className="mt-1 text-[10px] font-bold uppercase"
                  style={{ color: palette.text }}
                >
                  TEAM NAME
                </label>
                <input
                  id="start-team-name"
                  type="text"
                  maxLength={32}
                  placeholder={`${route.me.username}'s Crew`}
                  value={teamNameInput}
                  onChange={(e) => setTeamNameInput(e.target.value)}
                  className="border-2 px-3 py-2 text-xs font-bold"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.text,
                  }}
                />

                <button
                  type="button"
                  onClick={() => setCreateIsPublic((prev) => !prev)}
                  className="pixel-btn mt-1 min-h-9 cursor-pointer px-2.5 py-1.5 text-[10px] font-bold uppercase"
                  style={{
                    backgroundColor: createIsPublic
                      ? palette.badgeBg
                      : palette.elevatedBg,
                    borderColor: outlineInk,
                    color: createIsPublic ? palette.accent : palette.muted,
                  }}
                >
                  {createIsPublic
                    ? '🌐 PUBLIC CREW (LISTED)'
                    : '🔒 PRIVATE CREW (CODE ONLY)'}
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting !== null}
                className="pixel-btn min-h-11 w-full cursor-pointer px-4 py-2 text-xs font-bold uppercase disabled:opacity-50"
                style={{
                  backgroundColor: palette.lineLit,
                  borderColor: outlineInk,
                  color: '#ffffff',
                }}
              >
                {submitting === 'create' ? 'CREATING...' : '▶ START TEAM'}
              </button>
            </form>

            <form
              onSubmit={(e) => void handleJoinTeam(e)}
              className="pixel-frame flex flex-col justify-between gap-3 p-4"
              style={{
                backgroundColor: palette.cardBg,
                borderColor: outlineInk,
              }}
            >
              <div className="flex flex-col gap-2">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: palette.accent }}
                >
                  HAVE AN INVITE?
                </span>
                <h3 className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm">
                  JOIN A TEAM
                </h3>
                <p className="text-xs" style={{ color: palette.muted }}>
                  Enter a teammate’s crew code to join an open squad (max 5
                  members).
                </p>
                <label
                  htmlFor="join-team-code"
                  className="mt-1 text-[10px] font-bold uppercase"
                  style={{ color: palette.text }}
                >
                  TEAM CODE
                </label>
                <input
                  id="join-team-code"
                  type="text"
                  maxLength={32}
                  placeholder="e.g. t-1a2b3c"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  className="border-2 px-3 py-2 font-mono text-xs font-bold uppercase"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.text,
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting !== null}
                className="pixel-btn min-h-11 w-full cursor-pointer px-4 py-2 text-xs font-bold uppercase disabled:opacity-50"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: outlineInk,
                  color: palette.accent,
                }}
              >
                {submitting === 'join' ? 'JOINING...' : 'JOIN WITH CODE'}
              </button>
            </form>
          </div>

          <div
            className="pixel-frame flex flex-col gap-2.5 p-4"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: palette.accent }}
              >
                OPEN PUBLIC CREWS ({publicTeams.length})
              </span>
              <div className="flex items-center gap-1.5">
                {onSeedDemo && (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => void handleSeedDemoClick()}
                    className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase disabled:opacity-50"
                    style={{
                      backgroundColor: palette.badgeBg,
                      borderColor: outlineInk,
                      color: palette.accent,
                    }}
                  >
                    {submitting === 'seed' ? 'SEEDING...' : 'SEED DEMO'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void fetchPublicTeams()}
                  className="pixel-btn min-h-8 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.text,
                  }}
                >
                  REFRESH
                </button>
              </div>
            </div>

            {publicTeams.length === 0 ? (
              <p className="text-xs" style={{ color: palette.muted }}>
                No public crews with open slots right now—start one or join by
                code.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {publicTeams.map((pt) => (
                  <div
                    key={pt.teamId}
                    className="flex items-center justify-between gap-2 border-2 px-3 py-2"
                    style={{
                      backgroundColor: palette.elevatedBg,
                      borderColor: outlineInk,
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-black uppercase"
                        style={{ color: palette.text }}
                      >
                        {pt.name}
                      </div>
                      <div
                        className="text-[10px] font-bold"
                        style={{ color: palette.muted }}
                      >
                        u/{pt.createdBy} • {pt.memberCount}/{pt.maxMembers}{' '}
                        RUNNERS
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => void joinTeamById(pt.teamId)}
                      className="pixel-btn min-h-9 shrink-0 cursor-pointer px-3 py-1 text-[10px] font-black uppercase disabled:opacity-50"
                      style={{
                        backgroundColor: palette.lineLit,
                        borderColor: outlineInk,
                        color: '#ffffff',
                      }}
                    >
                      JOIN
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div
            className="pixel-frame flex flex-col gap-2.5 p-3"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: outlineInk,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: palette.accent }}
              >
                CHOOSE RELAY ORDER (LEG 1 → {orderedMembers.length})
              </span>
              <button
                type="button"
                disabled={submitting !== null || draftOrder.length <= 1}
                onClick={() => void handleSaveOrder()}
                className="pixel-btn min-h-8 cursor-pointer px-3 py-1 text-[10px] font-black uppercase disabled:opacity-50"
                style={{
                  backgroundColor: palette.lineLit,
                  borderColor: outlineInk,
                  color: '#ffffff',
                }}
              >
                {submitting === 'order' ? 'SAVING...' : 'SAVE ORDER'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {draftOrder.map((runnerName, idx) => (
                <div
                  key={runnerName}
                  className="flex items-center gap-1.5 border-2 px-2 py-1 text-[10px] font-bold"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.text,
                  }}
                >
                  <span style={{ color: palette.accent }}>#{idx + 1}</span>
                  <span>u/{runnerName}</span>
                  <button
                    type="button"
                    disabled={idx === 0 || submitting !== null}
                    onClick={() => moveRunnerInOrder(idx, -1)}
                    aria-label={`Move u/${runnerName} earlier in order`}
                    className="cursor-pointer border px-1.5 py-0.5 text-[9px] font-black disabled:opacity-30"
                    style={{
                      backgroundColor: palette.badgeBg,
                      borderColor: outlineInk,
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={
                      idx === draftOrder.length - 1 || submitting !== null
                    }
                    onClick={() => moveRunnerInOrder(idx, 1)}
                    aria-label={`Move u/${runnerName} later in order`}
                    className="cursor-pointer border px-1.5 py-0.5 text-[9px] font-black disabled:opacity-30"
                    style={{
                      backgroundColor: palette.badgeBg,
                      borderColor: outlineInk,
                    }}
                  >
                    ↓
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
              orderedMembers.length >= 5
                ? 'lg:grid-cols-5'
                : orderedMembers.length === 4
                  ? 'lg:grid-cols-4'
                  : orderedMembers.length === 3
                    ? 'lg:grid-cols-3'
                    : 'lg:grid-cols-2'
            }`}
          >
            {orderedMembers.map((member, idx) => {
              const themeCfg =
                CREW_SLOT_THEMES[idx % CREW_SLOT_THEMES.length]!;
              const isCurrentUser = member.username === route.me.username;
              const hasBaton =
                team.assignedRunnerForFrontier === member.username;
              const isRunningNow =
                team.activeLeg?.username === member.username;
              const canKickMember =
                team.createdBy === route.me.username && !isCurrentUser;

              return (
                <div
                  key={member.username}
                  className={`relative flex min-h-64 flex-col justify-end overflow-hidden border-3 transition sm:min-h-72 ${themeCfg.offsetClass}`}
                  style={{
                    backgroundColor: isLight ? '#eef2ff' : '#22285c',
                    borderColor: isRunningNow
                      ? palette.lineLit
                      : hasBaton || isCurrentUser
                        ? palette.accent
                        : outlineInk,
                    boxShadow: `4px 4px 0px ${outlineInk}`,
                  }}
                >
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <CrewRunnerPortrait
                      member={member}
                      slotIndex={idx}
                      accent={themeCfg.accent}
                    />
                  </div>

                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 220"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <polygon
                      points="0,24 22,34 0,44"
                      fill={themeCfg.accent}
                      opacity="0.45"
                    />
                    <polygon
                      points="120,76 98,86 120,96"
                      fill={themeCfg.accent}
                      opacity="0.35"
                    />
                    <polygon
                      points="0,126 120,104 120,220 0,220"
                      fill={themeCfg.wedge}
                      fillOpacity="0.92"
                      stroke={outlineInk}
                      strokeWidth="3"
                    />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-1 p-2.5 text-left">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className="inline-flex items-center gap-1 border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: themeCfg.badgeBg,
                          borderColor: outlineInk,
                          color: themeCfg.accent,
                        }}
                      >
                        <span
                          className="inline-block h-2 w-2"
                          style={{ backgroundColor: themeCfg.accent }}
                        />
                        #{idx + 1} • {themeCfg.roleLabel}
                      </span>

                      <div className="flex items-center gap-1">
                        {isRunningNow && (
                          <span
                            className="border px-1 py-0.5 text-[8px] font-black uppercase"
                            style={{
                              backgroundColor: palette.lineLit,
                              borderColor: outlineInk,
                              color: '#ffffff',
                            }}
                          >
                            LIVE
                          </span>
                        )}
                        {hasBaton && (
                          <span
                            className="border px-1 py-0.5 text-[8px] font-black uppercase"
                            style={{
                              backgroundColor: palette.accent,
                              borderColor: outlineInk,
                              color: '#1e1b4b',
                            }}
                          >
                            NEXT
                          </span>
                        )}
                        {isCurrentUser && (
                          <span
                            className="border px-1 py-0.5 text-[8px] font-black uppercase"
                            style={{
                              backgroundColor: '#ffffff',
                              borderColor: outlineInk,
                              color: '#1e1b4b',
                            }}
                          >
                            YOU
                          </span>
                        )}
                        {canKickMember && (
                          <button
                            type="button"
                            disabled={submitting !== null}
                            onClick={() => void handleKickMember(member.username)}
                            aria-label={`Kick u/${member.username} from crew`}
                            className="cursor-pointer border px-1 py-0.5 text-[8px] font-black uppercase disabled:opacity-40"
                            style={{
                              backgroundColor: isLight ? '#ffe4e6' : '#4c0519',
                              borderColor: outlineInk,
                              color: isLight ? '#be123c' : '#fda4af',
                            }}
                          >
                            {submitting === 'kick' ? '...' : 'KICK'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className="font-pixel-title pixel-text-shadow truncate text-xs uppercase sm:text-sm"
                      style={{ color: '#ffffff' }}
                    >
                      u/{member.username}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-white/90">
                      <span>{member.lifetimePoints} PTS</span>
                      <span>
                        {isRunningNow
                          ? 'RUNNING NOW'
                          : member.ranLegToday
                            ? '✓ RAN TODAY'
                            : 'READY'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}