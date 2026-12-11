import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Trophy, Users } from 'lucide-react';
import { useAppHasLiveMatch } from '../../hooks/useAppHasLiveMatch';
import { markIntroFlowCompleted } from './introFlowSession';
import {
  readPendingParentEmailInviteFlag,
  resolvePendingParentInvitePath,
} from '../../lib/parentLinkInvites';
import { isStandaloneDisplayMode } from '../../lib/pwaDisplayMode';
import spielzeitappIcon from '../../assets/branding/spielzeitapp-icon.png';
import { SpielzeitAppBrand } from '../../components/branding/SpielzeitAppBrand';
import { HomeScreenGuide } from '../../components/HomeScreenGuide';
import { useDemoMode } from '../../demo/DemoContext';

const WELCOME_HERO_PATH = `${import.meta.env.BASE_URL || '/'}intro/welcome-clean-numbers.jpg`;

/** Primär „Zur App“: gleiche Route wie BottomNav „Home“ (`AppHomePage`). */
const ROUTE_APP_HOME = '/app/home';

/** Liveticker: gleiche Route wie BottomNav „Live“ (`LiveMatchScreen`). */
const ROUTE_LIVE_TICKER = '/app/live';

/** Öffentliche Trainer-Demo — kein Login, gemeinsame App-Oberfläche. */
const ROUTE_DEMO_HOME = '/demo/home';
const ROUTE_DEMO_WELCOME = '/demo/intro/welcome';

function appIconBase(): string {
  const b = import.meta.env.BASE_URL || '/';
  return b.endsWith('/') ? b : `${b}/`;
}

function PremiumIntroButton({
  pulseGlow,
  liveActive,
  children,
  onClick,
}: {
  /** Liveticker: dezentes Pulsieren des roten Glows */
  pulseGlow?: boolean;
  /** Liveticker: verstärkter Live-Zustand (Glow, Border, Verlauf) */
  liveActive?: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'welcome-intro-cta group relative z-20 flex w-full min-h-[44px] touch-manipulation items-center gap-2.5 overflow-hidden rounded-xl px-4 py-2 text-left',
        liveActive ? 'welcome-intro-cta--live' : '',
        pulseGlow ? 'welcome-intro-cta--pulse' : '',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-black',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </button>
  );
}

export const WelcomeScreen: React.FC<{ previewOnly?: boolean }> = ({ previewOnly = false }) => {
  const heroFilterId = `welcome-club-${React.useId().replace(/:/g, "")}`;
  const navigate = useNavigate();
  const location = useLocation();
  const demo = useDemoMode();
  const isDemoWelcome =
    location.pathname.startsWith('/demo') || location.pathname === ROUTE_DEMO_WELCOME;
  const iconBase = appIconBase();
  /** Gemeinsamer Einstieg: gleiche Live-Anzeige wie Produktion (nur Lesen). */
  const hasLiveMatch = useAppHasLiveMatch({ fetchOutsideApp: !isDemoWelcome });
  const standaloneApp = isStandaloneDisplayMode();

  /** „Zur App“ — Pending Invite hat Vorrang vor Home. */
  const goHome = () => {
    if (previewOnly) { navigate(ROUTE_APP_HOME); return; }
    if (isDemoWelcome) {
      demo?.setRole('trainer');
      navigate(ROUTE_DEMO_HOME, { replace: true });
      return;
    }
    markIntroFlowCompleted();
    const pending = resolvePendingParentInvitePath();
    if (pending) {
      window.location.replace(pending);
      return;
    }
    if (readPendingParentEmailInviteFlag()) {
      window.location.replace('/app/parent-invite');
      return;
    }
    navigate(ROUTE_APP_HOME, { replace: true });
  };

  const goLive = () => {
    if (previewOnly) { navigate(ROUTE_LIVE_TICKER); return; }
    if (isDemoWelcome) {
      navigate('/demo/live', { replace: true });
      return;
    }
    markIntroFlowCompleted();
    navigate(ROUTE_LIVE_TICKER, { replace: true });
  };

  return (
    <div className="welcome-screen fixed inset-0 z-[90] flex flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain bg-black text-white [-webkit-overflow-scrolling:touch]">
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden focusable="false">
        <defs>
          <filter id={heroFilterId} colorInterpolationFilters="sRGB">
            {/* Select saturated reds, keeping neutral blacks and most skin tones. */}
            <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 -2 -1 0 0" result="redMask" />
            <feComponentTransfer in="redMask" result="selectedRed">
              <feFuncA type="linear" slope="10" intercept="0" />
            </feComponentTransfer>
            <feFlood floodColor="rgb(var(--club-accent-rgb))" result="clubColor" />
            <feBlend in="clubColor" in2="SourceGraphic" mode="color" result="coloredImage" />
            <feComposite in="coloredImage" in2="selectedRed" operator="in" result="coloredReds" />
            <feComposite in="coloredReds" in2="SourceGraphic" operator="over" />
          </filter>
        </defs>
      </svg>
      <style>{`
        :root[data-club-theme="custom"] .welcome-club-hero {
          filter: var(--welcome-hero-filter);
        }
        .welcome-blue-yellow-hero { display: none; }
        :root[data-club-welcome-kit="blue-yellow"] .welcome-club-hero { display: none; }
        :root[data-club-welcome-kit="blue-yellow"] .welcome-blue-yellow-hero { display: block; }
        /* Club palette applies to the welcome entry without changing the platform wordmark. */
        :root[data-club-theme="custom"] .welcome-screen {
          background: radial-gradient(circle at 50% 30%, rgb(var(--club-primary-rgb) / 0.28), #030407 70%);
        }
        :root[data-club-theme="custom"] .welcome-screen .welcome-intro-cta:focus-visible {
          outline: 2px solid rgb(var(--club-accent-rgb));
        }

        .welcome-intro-cta {
          background: linear-gradient(145deg, rgb(var(--club-accent-rgb) / 0.09), transparent 75%), linear-gradient(180deg, #101014, #070709);
          border: 1px solid rgb(var(--club-accent-rgb) / 0.25);
          box-shadow:
            0 0 32px rgb(var(--club-accent-rgb) / 0.136),
            0 1px 0 rgba(255, 255, 255, 0.05),
            inset 0 0 16px rgb(var(--club-accent-rgb) / 0.1);
          transition: transform 120ms ease-out, filter 120ms ease-out, box-shadow 0.2s ease;
          transform: translateY(0) scale(1);
          filter: brightness(1);
        }
        @media (hover: hover) and (pointer: fine) {
          .welcome-intro-cta:hover {
            transform: translateY(-2px);
            box-shadow:
              0 0 44px rgb(var(--club-accent-rgb) / 0.184),
              0 1px 0 rgba(255, 255, 255, 0.06),
              inset 0 0 22px rgb(var(--club-accent-rgb) / 0.15);
          }
          .welcome-intro-cta:hover:active {
            transform: translateY(-2px) scale(0.97);
            filter: brightness(1.07);
            box-shadow:
              0 0 44px rgb(var(--club-accent-rgb) / 0.192),
              inset 0 0 14px rgb(var(--club-accent-rgb) / 0.16);
          }
        }
        .welcome-intro-cta:active {
          transform: scale(0.97);
          filter: brightness(1.07);
          box-shadow:
            0 0 44px rgb(var(--club-accent-rgb) / 0.192),
            inset 0 0 14px rgb(var(--club-accent-rgb) / 0.16);
        }
        .welcome-intro-cta--live {
          background: linear-gradient(145deg, rgb(var(--club-accent-rgb) / 0.12), transparent 75%), linear-gradient(180deg, #101014, #070709);
          border: 1px solid rgb(var(--club-accent-rgb) / 0.58);
          box-shadow:
            0 0 20px rgb(var(--club-accent-rgb) / 0.16),
            0 0 36px rgb(var(--club-accent-rgb) / 0.128),
            0 1px 0 rgba(255, 255, 255, 0.06),
            inset 0 0 18px rgb(var(--club-accent-rgb) / 0.14);
        }
        @media (hover: hover) and (pointer: fine) {
          .welcome-intro-cta--live:hover {
            box-shadow:
              0 0 24px rgb(var(--club-accent-rgb) / 0.192),
              0 0 44px rgb(var(--club-accent-rgb) / 0.152),
              0 1px 0 rgba(255, 255, 255, 0.07),
              inset 0 0 22px rgb(var(--club-accent-rgb) / 0.18);
          }
          .welcome-intro-cta--live:hover:active {
            box-shadow:
              0 0 22px rgb(var(--club-accent-rgb) / 0.18),
              0 0 40px rgb(var(--club-accent-rgb) / 0.144),
              inset 0 0 14px rgb(var(--club-accent-rgb) / 0.18);
          }
        }
        .welcome-intro-cta--live:active {
          box-shadow:
            0 0 22px rgb(var(--club-accent-rgb) / 0.18),
            0 0 40px rgb(var(--club-accent-rgb) / 0.144),
            inset 0 0 14px rgb(var(--club-accent-rgb) / 0.18);
        }
        .welcome-intro-icon-shell {
          width: 60px;
          height: 60px;
          flex-shrink: 0;
          border-radius: 0.75rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgb(var(--club-accent-rgb) / 0.08);
          box-shadow:
            0 0 20px rgb(var(--club-accent-rgb) / 0.16),
            inset 0 0 14px rgb(var(--club-accent-rgb) / 0.14),
            inset 0 2px 18px rgb(var(--club-accent-rgb) / 0.07);
        }
        @keyframes pulse-red {
          0%,
          100% {
            box-shadow:
              0 0 20px rgb(var(--club-accent-rgb) / 0.152),
              0 0 34px rgb(var(--club-accent-rgb) / 0.12),
              0 1px 0 rgba(255, 255, 255, 0.06),
              inset 0 0 16px rgb(var(--club-accent-rgb) / 0.12);
          }
          50% {
            box-shadow:
              0 0 26px rgb(var(--club-accent-rgb) / 0.52),
              0 0 46px rgb(var(--club-accent-rgb) / 0.152),
              0 1px 0 rgba(255, 255, 255, 0.07),
              inset 0 0 22px rgb(var(--club-accent-rgb) / 0.2);
          }
        }
        .welcome-intro-cta--pulse {
          animation: pulse-red 2s ease-in-out infinite;
        }
        .welcome-intro-cta--pulse:hover {
          animation: none;
          box-shadow:
            0 0 20px rgb(var(--club-accent-rgb) / 0.16),
            0 0 40px rgb(var(--club-accent-rgb) / 0.168),
            0 1px 0 rgba(255, 255, 255, 0.06),
            inset 0 0 20px rgb(var(--club-accent-rgb) / 0.14);
        }
        @media (hover: hover) and (pointer: fine) {
          .welcome-intro-cta--pulse:hover {
            transform: translateY(-2px);
            box-shadow:
              0 0 24px rgb(var(--club-accent-rgb) / 0.192),
              0 0 48px rgb(var(--club-accent-rgb) / 0.176),
              0 1px 0 rgba(255, 255, 255, 0.06),
              inset 0 0 22px rgb(var(--club-accent-rgb) / 0.16);
          }
          .welcome-intro-cta--pulse:hover:active {
            transform: translateY(-2px) scale(0.97);
            filter: brightness(1.07);
          }
          .welcome-intro-cta--live.welcome-intro-cta--pulse:hover {
            box-shadow:
              0 0 26px rgb(var(--club-accent-rgb) / 0.52),
              0 0 50px rgb(var(--club-accent-rgb) / 0.184),
              0 1px 0 rgba(255, 255, 255, 0.07),
              inset 0 0 22px rgb(var(--club-accent-rgb) / 0.18);
          }
        }
        .welcome-intro-cta--pulse:active {
          animation: none;
          transform: scale(0.97);
          filter: brightness(1.07);
          box-shadow:
            0 0 22px rgb(var(--club-accent-rgb) / 0.18),
            0 0 40px rgb(var(--club-accent-rgb) / 0.144),
            inset 0 0 14px rgb(var(--club-accent-rgb) / 0.18);
        }
        @keyframes welcome-live-badge-pulse {
          0%,
          100% {
            transform: scale(1);
            opacity: 0.7;
          }
          50% {
            transform: scale(1.05);
            opacity: 1;
          }
        }
        .welcome-live-badge {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          border-radius: 0.375rem;
          border: 1px solid rgb(var(--club-accent-rgb) / 0.55);
          background: linear-gradient(180deg, rgb(var(--club-accent-rgb) / 0.9), rgb(var(--club-primary-rgb) / 0.9));
          padding: 0.4rem 0.65rem;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--club-on-accent, #fff);
          box-shadow:
            0 0 12px rgb(var(--club-accent-rgb) / 0.6),
            inset 0 1px 0 rgba(255, 255, 255, 0.14);
          transform-origin: center center;
        }
        @media (min-width: 640px) {
          .welcome-intro-icon-shell {
            width: 68px;
            height: 68px;
          }
          .welcome-live-badge {
            font-size: 11px;
            padding: 0.45rem 0.7rem;
          }
        }
        .welcome-live-badge--anim {
          animation: welcome-live-badge-pulse 1.2s ease-in-out infinite;
        }
      `}</style>

      <div
        className="relative mx-auto grid h-full min-h-[100dvh] w-full max-w-md grid-rows-[minmax(10rem,1fr)_auto_auto] px-5"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <img
          src={WELCOME_HERO_PATH}
          alt=""
          className="welcome-club-hero pointer-events-none absolute inset-0 h-full min-h-full w-full object-cover object-center"
          style={{ '--welcome-hero-filter': `url(#${heroFilterId})` } as React.CSSProperties}
          decoding="async"
          fetchPriority="high"
          aria-hidden
        />
        <div
          className="welcome-blue-yellow-hero pointer-events-none absolute inset-0 h-full min-h-full w-full bg-cover bg-center"
          style={{ backgroundImage: `url("${import.meta.env.BASE_URL || '/'}intro/welcome-blue-yellow-v2.jpg")` }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/80 via-black/35 to-transparent"
          aria-hidden
        />

        <div
          className="pointer-events-none absolute inset-x-5 z-10 flex flex-col items-center"
          style={{ top: 'max(4.75rem, 9svh)' }}
          aria-hidden
        >
          <p className="text-[14px] font-black uppercase tracking-[0.34em] text-white/95 min-[390px]:text-[15px] sm:text-base">
            Willkommen in der
          </p>
          <SpielzeitAppBrand
            className="mt-3 w-[94%] max-w-[23rem] justify-center drop-shadow-[0_0_22px_rgba(239,68,68,0.2)]"
            iconClassName="h-[4.75rem] w-[4.75rem]"
            wordmarkClassName="w-[17rem] max-w-[68vw]"
            label=""
          />
          <div className="mt-3 flex flex-col items-center">
            <p className="-skew-x-6 whitespace-nowrap text-[17px] font-black italic uppercase tracking-[-0.015em] min-[390px]:text-[18px] sm:text-[19px] [text-shadow:0_2px_8px_rgba(0,0,0,0.85)]">
              <span className="text-white">#GEMEINSAM</span>
              <span className="text-[rgb(var(--club-accent-rgb))]">EINTEAM</span>
            </p>
            <span
              className="mt-1 h-[3px] w-[82%] -skew-x-12 bg-gradient-to-r from-transparent via-[rgb(var(--club-accent-rgb))] to-transparent shadow-[0_0_8px_rgb(var(--club-accent-rgb)/0.7)]"
              aria-hidden
            />
          </div>
        </div>

        {/* Hero oben: Branding + Personengruppe. 1fr füllt den Zwischenraum. */}
        <div className="relative z-10 min-h-[10rem]" aria-hidden />

        <div className="relative z-20 w-full space-y-[6px] pointer-events-auto max-[667px]:space-y-[5px]">
            <>
              <PremiumIntroButton onClick={goHome}>
                <span className="welcome-intro-icon-shell relative z-10">
                  <img
                    src={spielzeitappIcon}
                    className="h-[52px] w-[52px] object-contain sm:h-14 sm:w-14"
                    alt=""
                    width={56}
                    height={56}
                    decoding="async"
                    draggable={false}
                  />
                </span>
                <span className="relative z-10 min-w-0 flex-1">
                  <span className="block text-[16px] font-bold leading-tight text-white sm:text-[17px]">
                    {isDemoWelcome ? 'Traineransicht' : 'Zur App'}
                  </span>
                  <span className="mt-0.5 block text-[12px] font-medium leading-snug text-white/58 sm:text-[13px]">
                    {isDemoWelcome ? 'Mannschaft planen und Spiele betreuen' : 'Alle Teams. Alle Funktionen.'}
                  </span>
                </span>
                <ChevronRight
                  className="relative z-10 h-5 w-5 shrink-0 text-white/55 transition group-hover:text-white/90"
                  strokeWidth={2.6}
                  aria-hidden
                />
              </PremiumIntroButton>

              {isDemoWelcome ? (
                <PremiumIntroButton onClick={() => navigate('/demo/eltern', { replace: true })}>
                  <span className="welcome-intro-icon-shell relative z-10">
                    <Users className="h-8 w-8 text-red-200" aria-hidden />
                  </span>
                  <span className="relative z-10 min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-tight text-white sm:text-[17px]">
                      Elternansicht
                    </span>
                    <span className="mt-0.5 block text-[12px] font-medium leading-snug text-white/58 sm:text-[13px]">
                      Termine, Zu- und Absagen, Liveticker
                    </span>
                  </span>
                  <ChevronRight className="relative z-10 h-5 w-5 shrink-0 text-white/55" strokeWidth={2.6} aria-hidden />
                </PremiumIntroButton>
              ) : null}

              <PremiumIntroButton pulseGlow={hasLiveMatch} liveActive={hasLiveMatch} onClick={goLive}>
                <span className="relative z-10 flex shrink-0 items-center gap-2.5">
                  <span className="welcome-intro-icon-shell">
                    <img
                      src={`${iconBase}icons/live.svg`}
                      className="h-8 w-8 shrink-0 opacity-95 sm:h-9 sm:w-9"
                      alt=""
                      width={36}
                      height={36}
                      decoding="async"
                      draggable={false}
                    />
                  </span>
                  {hasLiveMatch ? (
                    <span className="welcome-live-badge welcome-live-badge--anim">
                      <span className="text-[11px] leading-none text-red-100 sm:text-xs">●</span> Live
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded border border-red-500/40 bg-red-950/70 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-red-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_12px_rgba(220,38,38,0.25)]">
                      <span className="text-[10px] leading-none text-red-300">●</span> Live
                    </span>
                  )}
                </span>
                <span className="relative z-10 min-w-0 flex-1">
                  <span className="block text-[16px] font-bold leading-tight text-white/95 sm:text-[17px]">
                    Liveticker
                  </span>
                  <span className="mt-0.5 block text-[12px] font-medium leading-snug text-white/58 sm:text-[13px]">
                    Live dabei. Kein Tor verpassen.
                  </span>
                </span>
                <ChevronRight
                  className="relative z-10 h-5 w-5 shrink-0 text-white/45 transition group-hover:text-white/80"
                  strokeWidth={2.6}
                  aria-hidden
                />
              </PremiumIntroButton>
            </>

          {!isDemoWelcome ? (
            standaloneApp ? (
              <p className="px-0.5 pt-1 text-center text-[11px] leading-[1.35] text-zinc-300 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)] sm:text-[12px] sm:leading-snug">
                App-Modus aktiv.
              </p>
            ) : (
              <HomeScreenGuide compact />
            )
          ) : null}
        </div>

        <footer className="relative z-10 mt-2.5 flex shrink-0 flex-col items-center gap-1 px-1 pb-1 max-[667px]:mt-2 max-[667px]:gap-0.5">
          <div className="flex w-full max-w-[320px] items-center gap-2">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/14 to-white/5" />
            <Trophy className="h-3.5 w-3.5 shrink-0 text-red-500/80 sm:h-4 sm:w-4" strokeWidth={2} aria-hidden />
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-white/14 to-white/5" />
          </div>
          {isDemoWelcome ? (
            <p className="max-w-[320px] text-center text-[11px] leading-[1.35] text-zinc-300 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)] sm:text-[12px] sm:leading-snug">
              Demo-Modus · Fiktive Daten.
            </p>
          ) : null}
        </footer>
      </div>
    </div>
  );
};
