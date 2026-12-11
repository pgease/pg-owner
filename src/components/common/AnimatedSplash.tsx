import { useEffect, useState } from "react";

interface AnimatedSplashProps {
  appName: string;
  tagline: string;
  hydrated: boolean;
  onDone: () => void;
}

export function AnimatedSplash({
  appName,
  tagline,
  hydrated,
  onDone,
}: AnimatedSplashProps) {
  const [fading, setFading] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    const minMs = prefersReduced ? 1000 : 1850;
    const maxMs = prefersReduced ? 1200 : 2500;
    const hardStopMs = 3500;

    const minTimer = setTimeout(() => setMinElapsed(true), minMs);
    const maxTimer = setTimeout(() => setMaxElapsed(true), maxMs);
    const hardTimer = setTimeout(() => {
      setFading(true);
    }, hardStopMs - 260);
    const hardDoneTimer = setTimeout(() => onDone(), hardStopMs);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      clearTimeout(hardTimer);
      clearTimeout(hardDoneTimer);
    };
  }, [onDone]);

  useEffect(() => {
    if (!minElapsed) return;
    if (!hydrated && !maxElapsed) return;

    setFading(true);
    const fadeDone = setTimeout(() => onDone(), 260);
    return () => clearTimeout(fadeDone);
  }, [minElapsed, hydrated, maxElapsed, onDone]);

  return (
    <div
      role="status"
      aria-label={`Loading ${appName}`}
      className={`fixed inset-0 z-[240] flex flex-col justify-between overflow-hidden select-none text-white transition-opacity duration-250 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{
        background: "linear-gradient(180deg, #008080 0%, #006666 56%, #004242 100%)",
        ["--splash-window" as string]: "#FDE68A",
      }}
    >
      <style>{`
        @keyframes pgWinTwinkleA {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 0.95; }
        }
        @keyframes pgWinTwinkleB {
          0%, 100% { opacity: 0.9; }
          50% { opacity: 0.35; }
        }
        @keyframes pgSignFlipToLet {
          0%, 44% { opacity: 1; transform: rotateX(0deg); }
          54%, 100% { opacity: 0; transform: rotateX(90deg); }
        }
        @keyframes pgSignFlipFull {
          0%, 48% { opacity: 0; transform: rotateX(-90deg); }
          58%, 100% { opacity: 1; transform: rotateX(0deg); }
        }
        @keyframes pgScooterDrive {
          0% { transform: translateX(-18%); opacity: 0.9; }
          10% { opacity: 1; }
          92% { opacity: 1; }
          100% { transform: translateX(112%); opacity: 0.95; }
        }
        .pg-win-a { animation: pgWinTwinkleA 1.6s ease-in-out infinite; }
        .pg-win-b { animation: pgWinTwinkleB 2.0s ease-in-out infinite; }
        .pg-sign-tolet {
          backface-visibility: hidden;
          animation: pgSignFlipToLet 2.2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        .pg-sign-full {
          backface-visibility: hidden;
          animation: pgSignFlipFull 2.2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        }
        .pg-scooter-track {
          animation: pgScooterDrive 2.1s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .pg-win-a, .pg-win-b { animation: none; opacity: 0.85; }
          .pg-sign-tolet { animation: none; opacity: 0; }
          .pg-sign-full { animation: none; opacity: 1; transform: none; }
          .pg-scooter-track { animation: none; transform: translateX(42%); opacity: 1; }
        }
      `}</style>

      {/* Top safe spacer */}
      <div className="shrink-0" style={{ height: "max(24px, env(safe-area-inset-top))" }} />

      {/* Centered Brand Hero */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 my-auto">
        <div className="h-20 w-20 rounded-3xl bg-white/15 border border-white/25 backdrop-blur-sm shadow-xl flex items-center justify-center mb-4">
          <img
            src="/brand/pgease-mark-white.svg"
            alt={appName}
            className="h-12 w-auto object-contain"
          />
        </div>
        <h1 className="text-[26px] font-bold tracking-tight text-white leading-tight">
          {appName}
        </h1>
        <p className="mt-1.5 text-[13.5px] font-medium text-teal-100/90 max-w-[280px]">
          {tagline}
        </p>
      </div>

      {/* Bottom Skyline + TO LET -> FULL Sign + Driving Scooter */}
      <div
        className="relative w-full shrink-0"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {/* 3D Flip Sign anchored cleanly over the featured center-right PG building */}
        <div
          className="relative mx-auto w-full max-w-[560px] h-[148px] sm:h-[168px] overflow-hidden"
          style={{ perspective: "360px" }}
        >
          <svg
            viewBox="0 0 420 148"
            preserveAspectRatio="xMidYMax slice"
            className="w-full h-full block"
            aria-hidden="true"
          >
            {/* Horizon glow */}
            <rect x="0" y="118" width="420" height="30" fill="#06282A" />

            {/* 7 Skyline PG Buildings */}
            <rect x="10" y="62" width="44" height="60" rx="3" fill="#064A4A" />
            <rect x="58" y="38" width="52" height="84" rx="3" fill="#085959" />
            <rect x="115" y="54" width="46" height="68" rx="3" fill="#054141" />
            <rect x="166" y="24" width="60" height="98" rx="4" fill="#096666" />
            <rect x="232" y="42" width="64" height="80" rx="4" fill="#075454" />
            <rect x="302" y="34" width="50" height="88" rx="3" fill="#054646" />
            <rect x="357" y="56" width="52" height="66" rx="3" fill="#064B4B" />

            {/* Lit Window Grids using --splash-window */}
            <g fill="var(--splash-window)">
              {/* Building 1 */}
              <rect x="18" y="72" width="8" height="9" rx="1" className="pg-win-a" />
              <rect x="34" y="72" width="8" height="9" rx="1" className="pg-win-b" />
              <rect x="18" y="90" width="8" height="9" rx="1" className="pg-win-b" />
              <rect x="34" y="90" width="8" height="9" rx="1" opacity="0.25" />

              {/* Building 2 */}
              <rect x="68" y="50" width="9" height="10" rx="1" className="pg-win-b" />
              <rect x="88" y="50" width="9" height="10" rx="1" className="pg-win-a" />
              <rect x="68" y="68" width="9" height="10" rx="1" className="pg-win-a" />
              <rect x="88" y="68" width="9" height="10" rx="1" className="pg-win-b" />
              <rect x="68" y="88" width="9" height="10" rx="1" opacity="0.3" />
              <rect x="88" y="88" width="9" height="10" rx="1" className="pg-win-a" />

              {/* Building 4 (Tall center PG) */}
              <rect x="178" y="36" width="10" height="11" rx="1" className="pg-win-a" />
              <rect x="194" y="36" width="10" height="11" rx="1" className="pg-win-b" />
              <rect x="208" y="36" width="10" height="11" rx="1" className="pg-win-a" />
              <rect x="178" y="56" width="10" height="11" rx="1" className="pg-win-b" />
              <rect x="194" y="56" width="10" height="11" rx="1" opacity="0.3" />
              <rect x="208" y="56" width="10" height="11" rx="1" className="pg-win-b" />
              <rect x="178" y="76" width="10" height="11" rx="1" className="pg-win-a" />
              <rect x="194" y="76" width="10" height="11" rx="1" className="pg-win-a" />

              {/* Building 5 (with TO LET -> FULL sign) */}
              <rect x="244" y="76" width="10" height="10" rx="1" className="pg-win-a" />
              <rect x="260" y="76" width="10" height="10" rx="1" className="pg-win-b" />
              <rect x="276" y="76" width="10" height="10" rx="1" className="pg-win-a" />
              <rect x="244" y="94" width="10" height="10" rx="1" className="pg-win-b" />
              <rect x="276" y="94" width="10" height="10" rx="1" className="pg-win-a" />

              {/* Building 6 */}
              <rect x="312" y="48" width="9" height="10" rx="1" className="pg-win-a" />
              <rect x="332" y="48" width="9" height="10" rx="1" className="pg-win-b" />
              <rect x="312" y="68" width="9" height="10" rx="1" className="pg-win-b" />
              <rect x="332" y="68" width="9" height="10" rx="1" className="pg-win-a" />

              {/* Building 7 */}
              <rect x="368" y="68" width="9" height="10" rx="1" className="pg-win-b" />
              <rect x="388" y="68" width="9" height="10" rx="1" className="pg-win-a" />
            </g>

            {/* Road Strip & Lane Dashed Markings */}
            <rect x="0" y="120" width="420" height="28" fill="#071B1E" />
            <line
              x1="0"
              y1="134"
              x2="420"
              y2="134"
              stroke="#5EEAD4"
              strokeOpacity="0.35"
              strokeWidth="2"
              strokeDasharray="14 10"
            />
          </svg>

          {/* Animated TO LET -> FULL Sign */}
          <div
            className="absolute right-[29%] bottom-[82px] sm:bottom-[92px] w-[54px] h-[22px]"
            style={{ transformStyle: "preserve-3d" }}
          >
            <div className="pg-sign-tolet absolute inset-0 rounded-md bg-amber-500 border border-amber-200/70 shadow-md flex items-center justify-center text-[9.5px] font-extrabold tracking-wider text-white">
              TO LET
            </div>
            <div className="pg-sign-full absolute inset-0 rounded-md bg-emerald-500 border border-emerald-200/70 shadow-md flex items-center justify-center text-[9.5px] font-extrabold tracking-wider text-white">
              FULL
            </div>
          </div>

          {/* Driving Scooter Overlay along the Road */}
          <div className="pg-scooter-track absolute inset-x-0 bottom-[10px] pointer-events-none">
            <svg width="64" height="32" viewBox="0 0 64 32" fill="none" aria-hidden="true">
              {/* Soft headlight cone */}
              <polygon points="46,15 64,9 64,23" fill="#FDE68A" fillOpacity="0.28" />
              {/* Wheels */}
              <circle cx="14" cy="25" r="5" fill="#0F172A" stroke="#CCFBF1" strokeWidth="1.5" />
              <circle cx="40" cy="25" r="5" fill="#0F172A" stroke="#CCFBF1" strokeWidth="1.5" />
              {/* Scooter body */}
              <path d="M11 22 H26 L31 15 H40 L43 22 H45" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M35 8 L40 15" stroke="#5EEAD4" strokeWidth="2.5" strokeLinecap="round" />
              {/* Headlight */}
              <circle cx="44" cy="14" r="2.2" fill="#FDE68A" />
              {/* Rider */}
              <circle cx="24" cy="7" r="3.4" fill="#FFFFFF" />
              <path d="M23 11 L20 19 L29 19" stroke="#5EEAD4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
