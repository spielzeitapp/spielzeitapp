import { AppAppearanceToggle } from '../../theme/AppAppearance';
import {MarketQuickSwitch} from '../../features/marketManager/MarketQuickSwitch';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, MoreHorizontal } from 'lucide-react';
import { useSession } from '../../auth/useSession';
import { useAuth } from '../../auth/AuthProvider';
import { supabase } from '../../lib/supabaseClient';
import { dsGlassIconButtonClass, dsTrainerPillClass } from '../../lib/premiumDesignSystem';
import { useCompetition } from '../components/CompetitionContext';
import { useUnreadCount } from '../../hooks/useUnreadCount';
import { TeamSwitcher } from '../components/TeamSwitcher';
import { TestEnvironmentNotice } from '../../components/TestEnvironmentNotice';
import { useDemoMode } from '../../demo/DemoContext';
import { DemoBadge } from '../../demo/components/DemoBadge';
import { SpielzeitAppBrand } from '../../components/branding/SpielzeitAppBrand';
import { showManagerShortcut } from '../../manager/canAccessManager';
import { DemoManagerPreview } from '../../demo/components/DemoManagerPreview';
import { LiveMusicDock } from '../../components/live/LiveMusicDock';

function AppHeaderBrand({ compactDemo = false }: { compactDemo?: boolean }) {
  return (
    <span className="app-header-brand inline-flex min-w-0 shrink-0 items-center gap-1.5 max-[359px]:gap-0.5">
      <SpielzeitAppBrand
        className="min-w-0 max-w-[10.75rem] max-[359px]:max-w-[2.25rem] sm:max-w-[12rem]"
        iconClassName={compactDemo ? 'h-11 w-11 max-[399px]:h-9 max-[399px]:w-9 sm:h-12 sm:w-12' : 'h-11 w-11 sm:h-12 sm:w-12'}
        wordmarkClassName={compactDemo ? 'w-[7.8rem] max-[399px]:w-[6.2rem] max-[359px]:hidden sm:w-[9.1rem]' : 'w-[7.8rem] max-[430px]:w-[6rem] max-[399px]:w-[5rem] max-[374px]:hidden sm:w-[9.1rem]'}
      />
      <span className="app-header-day-wordmark" aria-hidden>Spielzeit<strong>App</strong></span>
    </span>
  );
}

const ROLE_LABEL_DE: Record<string, string> = {
  admin: 'Admin',
  trainer: 'Trainer',
  head_coach: 'Cheftrainer',
  co_trainer: 'Co-Trainer',
  parent: 'Eltern',
  player: 'Spieler',
  fan: 'Fan',
};

const BACKEND_STAFF_BADGE_DE: Record<string, string> = {
  admin: 'Admin',
  head_coach: 'Cheftrainer',
  trainer: 'Trainer',
  co_trainer: 'Co-Trainer',
};

/** Öffentliche Routen: nur Logo + App-Name (Header wird dort nicht gerendert). */
function isPublicRoute(pathname: string): boolean {
  return pathname === '/' || pathname === '/schedule' || pathname === '/live';
}

/** Interner Bereich: Links mit /app-Prefix. */
const APP_PROFILE = '/app/profile';
const APP_LOGIN_REDIRECT = '/login';

export const Header: React.FC = () => {
  const headerRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = headerRef.current;
    if (!element) return;
    const root = document.documentElement;
    const previous = root.style.getPropertyValue('--app-header-offset');
    const measure = () => root.style.setProperty('--app-header-offset', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      if (previous) root.style.setProperty('--app-header-offset', previous);
      else root.style.removeProperty('--app-header-offset');
    };
  }, []);

  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const demo = useDemoMode();
  const isDemo = Boolean(demo) || pathname.startsWith('/demo');
  const {
    membershipError,
    effectiveRole,
    loading: sessionLoading,
    backendRole,
    memberships,
    teamSeasons,
  } = useSession();
  const { user, loading: authLoading } = useAuth();
  const { settings: competitionSettings } = useCompetition();
  const unreadCount = useUnreadCount(user?.id);
  const publicView = isPublicRoute(pathname);
  const isRoleChoice = pathname === '/app/role-choice';
  const roleLabel =
    !isDemo && !isRoleChoice && effectiveRole
      ? (ROLE_LABEL_DE[effectiveRole] ?? effectiveRole)
      : isDemo
        ? (demo?.role === 'parent' ? 'Eltern' : 'Trainer')
        : null;

  const isStaff =
    !isDemo &&
    !!backendRole &&
    ['admin', 'head_coach', 'trainer', 'co_trainer'].includes(backendRole.toLowerCase());

  const staffBackendBadge =
    isStaff && backendRole
      ? (BACKEND_STAFF_BADGE_DE[backendRole.toLowerCase()] ?? backendRole)
      : null;

  const [pendingRequestsCount, setPendingRequestsCount] = useState<number | null>(null);
  const [managerPreviewOpen, setManagerPreviewOpen] = useState(false);

  useEffect(() => {
    if (!isStaff || isDemo) {
      setPendingRequestsCount(null);
      return;
    }

    let cancelled = false;
    async function loadPendingCount() {
      try {
        const { count, error } = await supabase
          .from('join_requests')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending');
        if (cancelled) return;
        if (error) {
          console.warn('[HEADER] join_requests pending count error', error);
          setPendingRequestsCount(null);
        } else {
          setPendingRequestsCount(typeof count === 'number' ? count : 0);
        }
      } catch (e) {
        if (!cancelled) {
          console.warn('[HEADER] join_requests pending count exception', e);
          setPendingRequestsCount(null);
        }
      }
    }

    loadPendingCount();
    return () => {
      cancelled = true;
    };
  }, [isStaff, isDemo]);

  return (
    <header ref={headerRef} className="app-header fixed left-0 top-0 w-full border-b border-transparent bg-[rgba(6,6,8,0.88)] pt-[env(safe-area-inset-top,0px)] shadow-[0_10px_32px_-8px_rgba(0,0,0,0.65),inset_0_-1px_0_rgba(255,30,30,0.05)] backdrop-blur-xl backdrop-saturate-150 supports-[backdrop-filter]:bg-[rgba(6,6,8,0.72)]">
      <TestEnvironmentNotice />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-[radial-gradient(ellipse_70%_100%_at_18%_0%,rgba(255,30,30,0.07),transparent_68%)]"
        aria-hidden
      />
      <div className="relative mx-auto flex min-h-[2.75rem] w-full max-w-screen-2xl flex-wrap items-center justify-between gap-x-1 gap-y-1 md:flex-nowrap px-2 py-0.5 sm:gap-2 sm:px-3 md:px-8 md:py-1">
        {/* Links: Logo + Branding (im internen Bereich klickbar → /app/home bzw. /demo/home) */}
        <div className="order-1 flex min-w-0 flex-1 items-center gap-2 max-[359px]:flex-none max-[359px]:gap-1 sm:gap-2.5">
          {pathname.startsWith('/app') || isDemo ? (
            <>
              <Link
                to={isDemo ? '/demo/home' : '/app/home'}
                className="inline-flex min-w-0 items-center gap-1.5 overflow-hidden max-[359px]:gap-0.5"
              >
                <AppHeaderBrand compactDemo={isDemo} />
                {!isDemo && membershipError ? (
                  <span className="max-w-[min(50vw,10.25rem)] truncate text-[9px] text-amber-400/95 sm:max-w-[12rem]" role="alert">
                    {membershipError}
                  </span>
                ) : null}
              </Link>
              {isDemo ? <DemoBadge /> : null}
            </>
          ) : (
            <>
              <AppHeaderBrand />
              <div className="min-w-0">
                <div className="text-xs text-zinc-400">
                  NSG Gölsental
                </div>
                {!publicView && membershipError && (
                  <span className="text-xs text-amber-400" role="alert">
                    {membershipError}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Rechts: Staff / Demo-Trainer-Chrome (gleiche Höhe wie App) */}
        {!publicView && (
          <div className="order-2 flex shrink-0 flex-col items-end justify-center gap-0.5 md:order-3">
            <div className="app-header-actions flex items-start gap-1.5 sm:gap-2">
              <AppAppearanceToggle />
              {isDemo ? (
                <>
                  {demo?.role !== 'parent' ? <button
                    type="button"
                    onClick={() => setManagerPreviewOpen(true)}
                    className={dsGlassIconButtonClass()}
                    aria-label="SpielzeitManager Vorschau öffnen"
                    title="SpielzeitManager – Planung am Desktop"
                    aria-haspopup="dialog"
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-full bg-no-repeat"
                      style={{ backgroundImage: 'url(/manager-icon-512.png)', backgroundSize: '72px 72px', backgroundPosition: '-43px -43px' }}
                      aria-hidden
                    />
                  </button> : null}
                  <Link
                    to="/demo/mehr"
                    className={dsGlassIconButtonClass()}
                    aria-label="Nachrichten (Demo)"
                    title="In der Demo: Mehr-Menü"
                  >
                    <Bell className="h-[1.1rem] w-[1.1rem] sm:h-[1.15rem] sm:w-[1.15rem]" strokeWidth={2} aria-hidden />
                  </Link>
                  <div className="app-header-profile relative flex flex-col items-center gap-0.5">
                    <span
                      className={dsGlassIconButtonClass()}
                      aria-label="Profil (Demo)"
                      title="Profil in der Demo deaktiviert"
                    >
                      <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem] sm:h-[1.15rem] sm:w-[1.15rem]" stroke="currentColor" strokeWidth="1.85" fill="none" aria-hidden>
                        <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm0 2c-4 0-7 2-7 4.5V20h14v-1.5C19 16 16 14 12 14z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className={`${dsTrainerPillClass()} app-header-role`} title={roleLabel ?? undefined}>
                      {roleLabel}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => navigate('/admin/join-requests')}
                      className="hidden rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm transition-colors hover:bg-white/[0.1] sm:inline-flex"
                    >
                      Anfragen
                      {typeof pendingRequestsCount === 'number' && pendingRequestsCount > 0 && (
                        <span className="ml-1 rounded-full bg-red-600/85 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                          {pendingRequestsCount}
                        </span>
                      )}
                    </button>
                  )}
                  {!authLoading && !user && (
                    <button
                      type="button"
                      onClick={() => navigate(APP_LOGIN_REDIRECT)}
                      className="rounded-full border border-white/14 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:bg-white/[0.1]"
                    >
                      Login
                    </button>
                  )}
                  {authLoading || !user ? null : pathname.startsWith('/app') ? (
                    <>
                      {(teamSeasons?.length ?? 0) > 0 ? <TeamSwitcher iconOnly /> : null}
                      {!isRoleChoice&&<MarketQuickSwitch userId={user.id} staff={isStaff} returnTo={pathname+search} className={dsGlassIconButtonClass().replace('h-9 w-9','h-11 w-11').replace('sm:h-10 sm:w-10','sm:h-11 sm:w-11')}/>}
                      {showManagerShortcut(effectiveRole, backendRole, memberships ?? []) ? (
                        <Link
                          to="/manager"
                          className={dsGlassIconButtonClass()}
                          aria-label="Spielzeit Manager öffnen"
                          title="Spielzeit Manager"
                        >
                          <span
                            className="h-7 w-7 shrink-0 rounded-full bg-no-repeat"
                            style={{
                              // Exakter M-Ausschnitt aus dem vorhandenen Manager-Icon (512 px).
                              backgroundImage: 'url(/manager-icon-512.png)',
                              backgroundSize: '72px 72px',
                              backgroundPosition: '-43px -43px',
                            }}
                            aria-hidden
                          />
                        </Link>
                      ) : null}
                      <LiveMusicDock showButton={pathname === '/app/live' || pathname.startsWith('/app/live/')} />
                    </>
                  ) : null}
                  {!isDemo && competitionSettings && pathname.startsWith('/app') ? (
                    <Link to="/app/mehr" className={`${dsGlassIconButtonClass()} relative`} aria-label={unreadCount > 0 ? `Mehr · ${unreadCount} ungelesene Nachrichten` : 'Mehr'} title="Mehr – Einstellungen und weitere Bereiche">
                      <MoreHorizontal className="h-[1.1rem] w-[1.1rem]" aria-hidden />
                      {unreadCount > 0 ? <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
                    </Link>
                  ) : null}
                  {!authLoading && user && pathname.startsWith('/app') ? (
                    <Link to="/app/nachrichten" className={`${dsGlassIconButtonClass()} app-header-notifications`} aria-label="Nachrichten">
                      <Bell className="h-[1.1rem] w-[1.1rem] sm:h-[1.15rem] sm:w-[1.15rem]" strokeWidth={2} aria-hidden />
                    </Link>
                  ) : null}
                  {authLoading || !user ? null : (
                    <div className="app-header-profile relative flex flex-col items-center gap-0.5">
                      <Link
                        to={pathname.startsWith('/app') ? APP_PROFILE : '/profile'}
                        className={dsGlassIconButtonClass()}
                        aria-label="Profil"
                      >
                        <svg viewBox="0 0 24 24" className="h-[1.1rem] w-[1.1rem] sm:h-[1.15rem] sm:w-[1.15rem]" stroke="currentColor" strokeWidth="1.85" fill="none" aria-hidden>
                          <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm0 2c-4 0-7 2-7 4.5V20h14v-1.5C19 16 16 14 12 14z" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </Link>
                      {isStaff && staffBackendBadge ? (
                        <span className={`${dsTrainerPillClass()} app-header-role`} title={roleLabel ?? staffBackendBadge}>
                          {roleLabel ?? staffBackendBadge}
                        </span>
                      ) : null}
                    </div>
                  )}
                </>
              )}
            </div>
            {!isDemo && !sessionLoading && !authLoading && !isStaff && roleLabel ? (
              <span className={dsTrainerPillClass()}>
                {roleLabel}
              </span>
            ) : null}
          </div>
        )}
      </div>
      {isDemo && demo?.role !== 'parent' ? <DemoManagerPreview open={managerPreviewOpen} onClose={() => setManagerPreviewOpen(false)} /> : null}
    </header>
  );
};
