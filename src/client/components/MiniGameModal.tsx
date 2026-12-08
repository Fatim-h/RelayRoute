import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ClientMiniGameChallenge,
  LegStartResponse,
  LegSubmitResponse,
} from '../../shared/api';
import { useAppTheme } from '../game';
import { withGuestHeaders } from '../guestIdentityHelper';

interface MiniGameModalProps {
  leg: LegStartResponse;
  onClose: () => void;
  onSolved: (result: LegSubmitResponse) => void;
}

export function MiniGameModal({ leg, onClose, onSolved }: MiniGameModalProps) {
  const { palette, colorMode } = useAppTheme();
  const isLight = colorMode === 'light';
  const outlineInk = isLight ? '#1e1b4b' : '#0b0e26';

  const [challenge, setChallenge] = useState<ClientMiniGameChallenge>(
    leg.challenge
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // sequence_lock state
  const [seqInput, setSeqInput] = useState<number[]>([]);

  // signal_path state
  const [pathInput, setPathInput] = useState<[number, number][]>([]);

  // pulse_sync state (0..1 oscillating cursor)
  const [cursorPos, setCursorPos] = useState(0);
  const [pulseHits, setPulseHits] = useState<number[]>([]);
  const dirRef = useRef<1 | -1>(1);
  const cursorRef = useRef(0);

  // code_relay state
  const [codeDigits, setCodeDigits] = useState<number[]>([]);

  useEffect(() => {
    setChallenge(leg.challenge);
    setSeqInput([]);
    setPathInput(
      leg.challenge.kind === 'signal_path' ? [leg.challenge.start] : []
    );
    setPulseHits([]);
    setCodeDigits([]);
    setFeedback(null);
  }, [leg]);

  useEffect(() => {
    if (challenge.kind !== 'pulse_sync') return;
    cursorRef.current = 0;
    dirRef.current = 1;
    setCursorPos(0);
    setPulseHits([]);

    let rafId = 0;
    let lastTime = performance.now();
    const speedPerSec = 0.72; // smooth full sweep in ~1.4s

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let next = cursorRef.current + dirRef.current * speedPerSec * dt;
      if (next >= 1) {
        next = 1;
        dirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        dirRef.current = 1;
      }

      cursorRef.current = next;
      setCursorPos(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [challenge.kind, leg.legToken]);

  const submitPayload = useCallback(
    async (body: Record<string, unknown>) => {
      setSubmitting(true);
      setFeedback(null);
      try {
        const res = await fetch('/api/leg/submit', {
          method: 'POST',
          headers: withGuestHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ nodeIndex: leg.nodeIndex, ...body }),
        });
        const data = (await res.json()) as LegSubmitResponse;
        if (!res.ok || data.status === 'error') {
          setFeedback(data.message || 'Submission failed.');
          return;
        }
        if (data.correct || data.solved) {
          onSolved(data);
          return;
        }
        setFeedback(data.message || 'Not quite — try again!');
        if (data.newChallenge) {
          setChallenge(data.newChallenge);
          setSeqInput([]);
          setPathInput(
            data.newChallenge.kind === 'signal_path'
              ? [data.newChallenge.start]
              : []
          );
          setPulseHits([]);
          setCodeDigits([]);
        }
      } catch (err) {
        setFeedback(
          err instanceof Error ? err.message : 'Network error submitting leg.'
        );
      } finally {
        setSubmitting(false);
      }
    },
    [leg.nodeIndex, onSolved]
  );

  const blockedSet = useMemo(() => {
    if (challenge.kind !== 'signal_path') return new Set<string>();
    return new Set(challenge.blocked.map(([r, c]) => `${r},${c}`));
  }, [challenge]);

  const requiredSet = useMemo(() => {
    if (challenge.kind !== 'signal_path') return new Set<string>();
    return new Set(challenge.requiredStops.map(([r, c]) => `${r},${c}`));
  }, [challenge]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${leg.nodeName} Minigame`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
    >
      <div
        className="pixel-frame flex w-full max-w-lg flex-col gap-3 p-4"
        style={{
          backgroundColor: palette.cardBg,
          borderColor: outlineInk,
          color: palette.text,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div
              className="text-[10px] font-bold uppercase"
              style={{ color: palette.accent }}
            >
              STATION {leg.nodeIndex} • {challenge.kind.replace('_', ' ')}
            </div>
            <h3 className="font-pixel-title pixel-text-shadow text-xs uppercase sm:text-sm">
              {leg.nodeName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        {challenge.kind === 'sequence_lock' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs" style={{ color: palette.muted }}>
              Tap {challenge.sequenceLength} nodes in order
              {challenge.sequence ? `: [${challenge.sequence.join(' → ')}]` : ''}.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: challenge.gridSize }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    const next = [...seqInput, idx];
                    setSeqInput(next);
                    if (next.length === challenge.sequenceLength) {
                      void submitPayload({ sequenceAnswer: next });
                    }
                  }}
                  className="pixel-btn min-h-11 cursor-pointer font-mono text-xs font-black"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.accent,
                  }}
                >
                  #{idx}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Picked: [{seqInput.join(', ')}]</span>
              <button
                type="button"
                onClick={() => setSeqInput([])}
                className="cursor-pointer underline"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {challenge.kind === 'signal_path' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs" style={{ color: palette.muted }}>
              Route from ({challenge.start[0]},{challenge.start[1]}) to (
              {challenge.end[0]},{challenge.end[1]}) visiting required stops ★
              without hitting ✕.
            </p>
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${challenge.cols}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: challenge.rows }).map((_, r) =>
                Array.from({ length: challenge.cols }).map((__, c) => {
                  const key = `${r},${c}`;
                  const isBlocked = blockedSet.has(key);
                  const isReq = requiredSet.has(key);
                  const isSelected = pathInput.some(
                    ([pr, pc]) => pr === r && pc === c
                  );
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={submitting || isBlocked}
                      onClick={() => {
                        const prev = pathInput[pathInput.length - 1];
                        if (
                          !prev ||
                          Math.abs(prev[0] - r) + Math.abs(prev[1] - c) !== 1
                        ) {
                          return;
                        }
                        if (isSelected) return;
                        setPathInput([...pathInput, [r, c]]);
                      }}
                      className="min-h-10 border-2 text-xs font-black"
                      style={{
                        backgroundColor: isBlocked
                          ? '#ef4444'
                          : isSelected
                            ? palette.lineLit
                            : isReq
                              ? palette.accent
                              : palette.elevatedBg,
                        borderColor: outlineInk,
                        color: isSelected ? '#ffffff' : '#1e1b4b',
                      }}
                    >
                      {isBlocked ? '✕' : isReq ? '★' : `${r},${c}`}
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPathInput([challenge.start])}
                className="pixel-btn min-h-9 cursor-pointer px-3 py-1 text-xs font-bold uppercase"
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderColor: outlineInk,
                }}
              >
                Reset Path
              </button>
              <button
                type="button"
                disabled={submitting || pathInput.length < 2}
                onClick={() => void submitPayload({ pathAnswer: pathInput })}
                className="pixel-btn min-h-9 cursor-pointer px-4 py-1 text-xs font-black uppercase"
                style={{
                  backgroundColor: palette.lineLit,
                  borderColor: outlineInk,
                  color: '#ffffff',
                }}
              >
                Submit Path
              </button>
            </div>
          </div>
        )}

        {challenge.kind === 'pulse_sync' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs" style={{ color: palette.muted }}>
              Hit PULSE {challenge.targetHits} time(s) while the marker is
              inside the green zone ({Math.round(challenge.windowStart * 100)}%–
              {Math.round(challenge.windowEnd * 100)}%).
            </p>

            <div
              className="relative h-9 w-full overflow-hidden border-2"
              style={{
                backgroundColor: palette.elevatedBg,
                borderColor: outlineInk,
              }}
            >
              <div
                className="absolute top-0 bottom-0"
                style={{
                  left: `${challenge.windowStart * 100}%`,
                  width: `${Math.max(0.05, challenge.windowEnd - challenge.windowStart) * 100}%`,
                  backgroundColor: 'rgba(74, 222, 128, 0.45)',
                  borderLeft: `2px solid ${outlineInk}`,
                  borderRight: `2px solid ${outlineInk}`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2"
                style={{
                  left: `${cursorPos * 100}%`,
                  backgroundColor: palette.lineLit,
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">
                Hits: {pulseHits.length} / {challenge.targetHits}
              </span>
              <div className="flex items-center gap-2">
                {pulseHits.length > 0 && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setPulseHits([])}
                    className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: palette.elevatedBg,
                      borderColor: outlineInk,
                      color: palette.muted,
                    }}
                  >
                    Reset Hits
                  </button>
                )}
                <button
                  type="button"
                  disabled={
                    submitting || pulseHits.length >= challenge.targetHits
                  }
                  onClick={() => {
                    const hitVal = Number(cursorRef.current.toFixed(3));
                    const next = [...pulseHits, hitVal];
                    setPulseHits(next);
                    if (next.length >= challenge.targetHits) {
                      void submitPayload({ pulseHits: next });
                    }
                  }}
                  className="pixel-btn min-h-10 cursor-pointer px-4 py-1.5 text-xs font-black uppercase disabled:opacity-50"
                  style={{
                    backgroundColor: palette.accent,
                    borderColor: outlineInk,
                    color: '#1e1b4b',
                  }}
                >
                  ⚡ PULSE
                </button>
              </div>
            </div>
          </div>
        )}

        {challenge.kind === 'code_relay' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs" style={{ color: palette.muted }}>
              Enter a {challenge.codeLength}-digit code (digits 1–9)
              {typeof challenge.targetSum === 'number'
                ? ` whose digits sum to ${challenge.targetSum}.`
                : '.'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (codeDigits.length >= challenge.codeLength) return;
                    setCodeDigits([...codeDigits, d]);
                  }}
                  className="pixel-btn min-h-10 cursor-pointer font-mono text-xs font-black"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                    color: palette.text,
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold">
                Code: [{codeDigits.join(' ')}] (Sum:{' '}
                {codeDigits.reduce((a, b) => a + b, 0)})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCodeDigits([])}
                  className="pixel-btn min-h-9 cursor-pointer px-2.5 py-1 text-xs font-bold uppercase"
                  style={{
                    backgroundColor: palette.elevatedBg,
                    borderColor: outlineInk,
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={
                    submitting || codeDigits.length !== challenge.codeLength
                  }
                  onClick={() => void submitPayload({ codeAnswer: codeDigits })}
                  className="pixel-btn min-h-9 cursor-pointer px-3 py-1 text-xs font-black uppercase"
                  style={{
                    backgroundColor: palette.lineLit,
                    borderColor: outlineInk,
                    color: '#ffffff',
                  }}
                >
                  Send Code
                </button>
              </div>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className="border-2 px-3 py-2 text-xs font-bold"
            style={{
              backgroundColor: palette.elevatedBg,
              borderColor: palette.accent,
              color: palette.accent,
            }}
          >
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
}