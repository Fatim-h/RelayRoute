import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { RouteTodayResponse } from '../shared/api';

const TOTAL_STATIONS = 5;

function playBingBongChime(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        resolve();
        return;
      }

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const now = ctx.currentTime;

      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, startTime);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.08, startTime);

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.28, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        overtone.start(startTime);
        osc.stop(startTime + duration + 0.02);
        overtone.stop(startTime + duration + 0.02);
      };

      playTone(659.25, now, 0.34);
      playTone(523.25, now + 0.28, 0.55);

      window.setTimeout(() => {
        void ctx.close();
        resolve();
      }, 420);
    } catch {
      resolve();
    }
  });
}

function SubwaySignalPost() {
  return (
    <div
      className="pointer-events-none flex flex-col items-center"
      aria-label="Animated red, yellow, and green subway signal"
    >
      <div className="pixel-frame relative flex flex-col items-center gap-1.5 border-[#0b0e26] bg-[#171b42] px-2 py-2.5">
        <div className="h-1.5 w-8 border border-[#0b0e26] bg-[#818cf8]" />
        <div className="relative flex h-6 w-6 items-center justify-center border-2 border-[#0b0e26] bg-rose-950">
          <span className="animate-signal-red h-3.5 w-3.5 bg-rose-500" />
        </div>
        <div className="relative flex h-6 w-6 items-center justify-center border-2 border-[#0b0e26] bg-amber-950">
          <span className="animate-signal-yellow h-3.5 w-3.5 bg-amber-400" />
        </div>
        <div className="relative flex h-6 w-6 items-center justify-center border-2 border-[#0b0e26] bg-emerald-950">
          <span className="animate-signal-green h-3.5 w-3.5 bg-emerald-400" />
        </div>
      </div>
      <div className="h-7 w-2 border-x-2 border-[#0b0e26] bg-[#94a3b8]" />
      <div className="h-2 w-6 border-2 border-[#0b0e26] bg-[#64748b]" />
    </div>
  );
}

function SubwayCarBay({ variant }: { variant: 'a' | 'b' }) {
  return (
    <div className="relative flex h-[230px] w-full flex-col justify-between border-b-3 border-[#0b0e26] bg-[#252b61]">
      <svg
        viewBox="0 0 600 18"
        preserveAspectRatio="none"
        className="h-3.5 w-full shrink-0"
        aria-hidden="true"
      >
        <rect x="0" y="3" width="600" height="4" fill="#ffd166" />
        <rect x="0" y="10" width="600" height="4" fill="#f59e0b" />
      </svg>

      <div className="relative flex flex-1 items-center justify-between gap-4 overflow-hidden px-5 py-2 sm:px-8">
        <svg
          viewBox="0 0 600 180"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d={
              variant === 'a'
                ? 'M 288 36 h 16 v 8 h -8 v 16 h -8 v -16 h -8 v -8 z'
                : 'M 240 116 h 16 v 8 h -8 v 16 h -8 v -16 h -8 v -8 z'
            }
            fill="#ffd166"
            opacity="0.9"
          />
          <rect x="336" y="32" width="6" height="6" fill="#f9a8d4" />
          <rect x="352" y="48" width="4" height="4" fill="#ffffff" />
          <rect x="468" y="28" width="6" height="6" fill="#ffd166" />
          <rect x="128" y="128" width="6" height="6" fill="#f9a8d4" />
        </svg>

        <div className="relative z-10 flex h-[142px] w-[72px] shrink-0 overflow-hidden border-3 border-[#0b0e26] bg-[#7e72b8] shadow-[3px_3px_0px_#0b0e26] sm:w-[82px]">
          <div className="flex h-full w-1/2 flex-col justify-between border-r-2 border-[#0b0e26] p-1.5">
            <div className="h-[68%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
            <div className="h-[22%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
          </div>
          <div className="flex h-full w-1/2 flex-col justify-between p-1.5">
            <div className="h-[68%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
            <div className="h-[22%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
          </div>
        </div>

        <div className="relative z-10 h-[106px] w-[116px] shrink-0 overflow-hidden border-3 border-[#0b0e26] bg-gradient-to-b from-[#5b67c4] via-[#c684b5] to-[#f6b87e] shadow-[3px_3px_0px_#0b0e26] sm:w-[132px]">
          <svg
            viewBox="0 0 140 110"
            className="h-full w-full"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <rect x="48" y="50" width="44" height="28" fill="#fef08a" opacity="0.8" />
            <rect x="4" y="54" width="16" height="56" fill="#1e1b4b" />
            <rect x="22" y="44" width="18" height="66" fill="#252a63" />
            <rect x="42" y="60" width="15" height="50" fill="#1e1b4b" />
            <rect x="59" y="38" width="20" height="72" fill="#2d3578" />
            <rect x="81" y="50" width="17" height="60" fill="#1e1b4b" />
            <rect x="100" y="42" width="18" height="68" fill="#252a63" />
            <rect x="120" y="56" width="16" height="54" fill="#1e1b4b" />
            <g fill="#fde047">
              <rect x="26" y="50" width="4" height="4" />
              <rect x="33" y="50" width="4" height="4" />
              <rect x="26" y="58" width="4" height="4" />
              <rect x="64" y="45" width="4" height="4" />
              <rect x="71" y="45" width="4" height="4" />
              <rect x="64" y="54" width="4" height="4" />
              <rect x="105" y="49" width="4" height="4" />
              <rect x="111" y="57" width="4" height="4" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 flex h-[142px] w-[72px] shrink-0 overflow-hidden border-3 border-[#0b0e26] bg-[#7e72b8] shadow-[3px_3px_0px_#0b0e26] sm:w-[82px]">
          <div className="flex h-full w-1/2 flex-col justify-between border-r-2 border-[#0b0e26] p-1.5">
            <div className="h-[68%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
            <div className="h-[22%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
          </div>
          <div className="flex h-full w-1/2 flex-col justify-between p-1.5">
            <div className="h-[68%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
            <div className="h-[22%] w-full border-2 border-[#0b0e26] bg-[#665aa8]" />
          </div>
        </div>
      </div>

      <svg
        viewBox="0 0 600 18"
        preserveAspectRatio="none"
        className="h-3.5 w-full shrink-0"
        aria-hidden="true"
      >
        <rect x="0" y="3" width="600" height="4" fill="#ffd166" />
        <rect x="0" y="10" width="600" height="4" fill="#f59e0b" />
      </svg>
    </div>
  );
}

export const Splash = () => {
  const [route, setRoute] = useState<RouteTodayResponse | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio('/subway-ambience.mp3');
    audio.loop = true;
    audio.volume = 0.45;
    audioRef.current = audio;

    audio
      .play()
      .then(() => setSoundOn(true))
      .catch(() => setSoundOn(false));

    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/route/today')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && data.status !== 'error') {
          setRoute(data as RouteTodayResponse);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleToggleSound() {
    const audio = audioRef.current;
    if (!audio) return;
    if (soundOn) {
      audio.pause();
      setSoundOn(false);
    } else {
      try {
        await audio.play();
        setSoundOn(true);
      } catch {
        setSoundOn(false);
      }
    }
  }

  async function handleBoardRoute(nativeEvent: MouseEvent) {
    if (starting) return;
    setStarting(true);

    if (audioRef.current) {
      audioRef.current.pause();
    }

    await playBingBongChime();
    requestExpandedMode(nativeEvent, 'game');
  }

  const litCount = Math.min(TOTAL_STATIONS, route?.litCount ?? 0);
  const totalStations = route?.totalStations ?? TOTAL_STATIONS;
  const routeNumber = route?.routeNumber;
  const themeLabel = route?.themeLabel ?? 'MIDNIGHT SUBWAY RELAY';

  return (
    <div
      onClick={() => {
        if (!soundOn && audioRef.current) {
          audioRef.current
            .play()
            .then(() => setSoundOn(true))
            .catch(() => {});
        }
      }}
      className="pixel-world relative flex min-h-screen w-full flex-col items-center justify-between overflow-hidden px-4 py-4 text-white select-none sm:py-5"
      style={{
        background:
          'linear-gradient(180deg, #3b469e 0%, #6d5bb8 45%, #c97da8 76%, #f0b27a 100%)',
      }}
    >
      <style>{`
        @keyframes subwayCarScroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(0, -50%, 0); }
        }
        @keyframes subtleDrift {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -8px, 0); }
        }
        @keyframes signalRedCycle {
          0%, 30% {
            opacity: 1;
            transform: scale(1.08);
            box-shadow: 0 0 12px rgba(244, 63, 94, 0.95);
          }
          34%, 100% {
            opacity: 0.22;
            transform: scale(0.92);
            box-shadow: none;
          }
        }
        @keyframes signalYellowCycle {
          0%, 31% {
            opacity: 0.22;
            transform: scale(0.92);
            box-shadow: none;
          }
          35%, 63% {
            opacity: 1;
            transform: scale(1.08);
            box-shadow: 0 0 12px rgba(250, 204, 21, 0.95);
          }
          67%, 100% {
            opacity: 0.22;
            transform: scale(0.92);
            box-shadow: none;
          }
        }
        @keyframes signalGreenCycle {
          0%, 64% {
            opacity: 0.22;
            transform: scale(0.92);
            box-shadow: none;
          }
          68%, 96% {
            opacity: 1;
            transform: scale(1.08);
            box-shadow: 0 0 12px rgba(52, 211, 153, 0.95);
          }
          100% {
            opacity: 0.22;
            transform: scale(0.92);
            box-shadow: none;
          }
        }
        .animate-subway-wall {
          animation: subwayCarScroll 11s linear infinite;
          will-change: transform;
        }
        .animate-ambient-drift {
          animation: subtleDrift 6s steps(6, end) infinite;
          will-change: transform;
        }
        .animate-signal-red {
          animation: signalRedCycle 2s steps(2, end) infinite;
        }
        .animate-signal-yellow {
          animation: signalYellowCycle 2s steps(2, end) infinite;
        }
        .animate-signal-green {
          animation: signalGreenCycle 2s steps(2, end) infinite;
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-75">
        <div className="animate-subway-wall flex w-full flex-col">
          <div className="flex w-full flex-col">
            <SubwayCarBay variant="a" />
            <SubwayCarBay variant="b" />
            <SubwayCarBay variant="a" />
          </div>
          <div className="flex w-full flex-col">
            <SubwayCarBay variant="a" />
            <SubwayCarBay variant="b" />
            <SubwayCarBay variant="a" />
          </div>
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(23,27,66,0.68) 0%, rgba(23,27,66,0.38) 58%, rgba(11,14,38,0.78) 100%)',
        }}
      />

      <header className="animate-ambient-drift z-10 flex w-full max-w-md items-center justify-between gap-2">
        <div className="pixel-frame flex items-center gap-2 border-[#0b0e26] bg-[#22285c] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ffd166]">
          <span className="h-2.5 w-2.5 border border-[#0b0e26] bg-[#f472b6]" />
          <span>{routeNumber ? `Route #${routeNumber}` : 'Daily Line'}</span>
          <span className="text-[#818cf8]">•</span>
          <span className="text-pink-300">
            {litCount}/{totalStations} Lit
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleToggleSound();
          }}
          aria-pressed={soundOn}
          className="pixel-btn min-h-[36px] cursor-pointer px-3 py-1 text-[10px] font-bold uppercase tracking-wide"
          style={{
            backgroundColor: soundOn ? '#f472b6' : '#22285c',
            borderColor: '#0b0e26',
            color: '#ffffff',
          }}
        >
          {soundOn ? '♪ Sound On' : '♪ Sound Off'}
        </button>
      </header>

      <div className="z-10 flex w-full max-w-lg items-center justify-center gap-2.5 sm:gap-4">
        <div className="hidden xs:block sm:block">
          <SubwaySignalPost />
        </div>

        <div
          className="pixel-frame flex max-w-sm flex-1 flex-col items-center border-[#0b0e26] bg-[#22285c]/95 px-4 py-4 text-center"
          style={{
            boxShadow: 'inset 0 0 0 2px #818cf8, 4px 4px 0px #0b0e26',
          }}
        >
          <h1 className="font-pixel-title pixel-text-shadow text-xl uppercase tracking-wider text-white sm:text-2xl">
            Relay Route
          </h1>
          <p className="mt-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ffd166]">
            ★ {themeLabel}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-indigo-100 sm:text-sm">
            Pass the baton with r/{context.subredditName ?? 'relay_route_dev'}{' '}
            to unlock all {totalStations} AITA post clues and cast your verdict.
          </p>

          <div className="rounded-station-track mt-3.5 flex flex-wrap items-center justify-center gap-1.5 border-2 border-[#0b0e26] bg-[#171b42] px-2.5 py-2">
            {Array.from({ length: totalStations }).map((_, idx) => {
              const stationNum = idx + 1;
              const isLit = idx < litCount;
              const isFrontier = route
                ? stationNum === route.frontier
                : idx === 0;
              return (
                <span
                  key={stationNum}
                  className={`rounded-station-tile flex h-6 w-6 items-center justify-center border-2 text-[11px] font-bold ${
                    isLit
                      ? 'border-[#0b0e26] bg-white text-[#f472b6]'
                      : isFrontier
                        ? 'border-[#ffd166] bg-[#f472b6] text-white'
                        : 'border-[#0b0e26] bg-[#28306b] text-indigo-300'
                  }`}
                >
                  {stationNum}
                </span>
              );
            })}
            <span className="ml-1 text-xs font-bold text-[#ffd166]">
              {litCount}/{totalStations}
            </span>
          </div>

          <button
            type="button"
            disabled={starting}
            onClick={(e) => {
              e.stopPropagation();
              void handleBoardRoute(e.nativeEvent);
            }}
            className="pixel-btn font-pixel-title pixel-text-shadow mt-4 min-h-[44px] w-full cursor-pointer px-5 py-2.5 text-xs uppercase tracking-wider text-white disabled:opacity-75"
            style={{
              backgroundColor: '#f472b6',
              borderColor: '#0b0e26',
            }}
          >
            {starting ? 'Boarding...' : '▶ Board Route'}
          </button>
        </div>
      </div>

      <footer className="pixel-frame z-10 border-[#0b0e26] bg-[#171b42]/95 px-3 py-1.5 text-center text-[10px] font-bold text-indigo-100">
        {route?.status === 'cracked'
          ? '★ AITA verdict cracked! Jump in to view results & leaderboard.'
          : '3m - 30s runner cooldown • Rally crew for faster legs • Resets 00:00 UTC'}
        <br />
        <span className="text-[#ffd166]">
          Audio: “Train station ambience – people &amp; train arriving” by Tomas
          Herudek (Uppbeat)
        </span>
      </footer>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);