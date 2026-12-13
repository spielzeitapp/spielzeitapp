import {SeasonLifecycleAssistant} from '../../components/season/SeasonLifecycleAssistant';
import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import './tabletLayout.css';
import { AppBackground } from './AppBackground';
import { Header } from './Header';
import { BottomNav } from '../components/BottomNav';
import { AppFab } from '../components/AppFab';
import { TopNav } from '../components/TopNav';
import { useIsTouchLayout, useMediaQuery } from '../../hooks/useMediaQuery';
import { useAuth } from '../../auth/AuthProvider';
import { useSession, normalizeRole as normalizeSessionRole } from '../../auth/useSession';
import { useSyncPendingProfile } from '../../auth/useSyncPendingProfile';
import { useSyncProfileFromUserMetadata } from '../../auth/useSyncProfileFromUserMetadata';
import { TabletSidebar } from '../components/TabletSidebar';
import { PushOnboardingPrompt } from '../../components/PushOnboardingPrompt';
import { HomeScreenGuide } from '../../components/HomeScreenGuide';
import { recordHomeAppOpen } from '../../lib/homeAppUsage';
import { canManageMatches, normalizeRole as normalizeRoleKey } from '../../lib/roles';
import { useDemoMode } from '../../demo/DemoContext';
import {
  isParentLinkDeferred,
  isParentOnboardingSatisfied,
  isParentRoleChosen,
  userHasPlayerGuardian,
} from '../../lib/parentChildLink';
import { resolvePendingParentInvitePath, hasOpenParentEmailInviteForMe, markPendingParentEmailInvite, readPendingParentEmailInviteFlag } from '../../lib/parentLinkInvites';
import { supabase } from '../../lib/supabaseClient';
import { isProductionApp } from '../../lib/appEnvironment';

const ONBOARDING_EXEMPT_PATHS = [
  '/app/parent-onboarding',
  '/app/fan-onboarding',
  '/app/role-choice',
  '/app/player-onboarding',
  '/app/player-access',
] as const;

function isOnboardingExemptPath(pathname: string): boolean {
  return ONBOARDING_EXEMPT_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function hasStaffAccess(backendRole: string, memberships: { role?: string | null }[]): boolean {
  const backendKey = normalizeRoleKey(backendRole);
  if (backendKey === 'admin' || backendKey === 'trainer') return true;
  return memberships.some((m) => canManageMatches(normalizeRoleKey(m.role)));
}

/** Bottom-Nav-Tabs: nach bestandener Session-Gate-Prüfung kein erneuter Loader. */
function isAppShellTabPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const prefixes = [
    '/app/home',
    '/app/termine',
    '/app/team',
    '/app/live',
    '/app/mehr',
    '/app/tabelle',
  ] as const;
  return prefixes.some((p) => clean === p || clean.startsWith(`${p}/`));
}

/**
 * Layout für den internen Bereich /app/*.
 * Passwort-Seite liegt außerhalb (AuthMinimalLayout).
 */
export const InternalLayout: React.FC = () => {
  const isTouchLayout = useIsTouchLayout();
  const tabletLandscape = useMediaQuery('(min-width: 900px) and (min-height: 500px) and (orientation: landscape)');
  const useTabletRail = isTouchLayout && tabletLandscape;
  const navigate = useNavigate();
  const location = useLocation();
  const demo = useDemoMode();
  const isDemo = Boolean(demo) || location.pathname.startsWith('/demo');
  const { user } = useAuth();
  const { memberships, loading: sessionLoading, membershipError, backendRole, previewRole, selectedTeamSeasonId } = useSession();
  const [gateChecking, setGateChecking] = useState(true);
  /** user.id whose invite/onboarding gate already allowed the app shell (render). */
  const [gatePassedUserId, setGatePassedUserId] = useState<string | null>(null);
  /** Same cache for effect skip — reset on logout / user switch without extra effect loops. */
  const gatePassedUserIdRef = useRef<string | null>(null);
  const isLiveRoute =
    location.pathname.startsWith('/app/live') || location.pathname.startsWith('/demo/live');
  const pathClean = location.pathname.replace(/\/+$/, '') || '/';
  const isWideMobileShellRoute =
    pathClean === '/app/tabelle' ||
    pathClean === '/app/home' ||
    pathClean === '/demo/home' ||
    pathClean === '/app/team' ||
    pathClean === '/demo/team' ||
    pathClean.startsWith('/demo/players') ||
    pathClean.startsWith('/app/team/') ||
    pathClean.startsWith('/demo/team/') ||
    pathClean === '/app/mehr' ||
    pathClean === '/demo/mehr' ||
    pathClean.startsWith('/app/mehr/') ||
    pathClean.startsWith('/demo/mehr/') ||
    pathClean.startsWith('/app/events/') ||
    pathClean.startsWith('/demo/events/');

  useSyncPendingProfile(isDemo ? null : user ?? null);
  useSyncProfileFromUserMetadata(isDemo ? null : user ?? null);

  useEffect(() => {
    if (!isDemo && user?.id) void recordHomeAppOpen(user.id);
  }, [isDemo, user?.id]);

  const onExemptPath = isOnboardingExemptPath(location.pathname);

  useEffect(() => {
    if (isDemo) {
      setGateChecking(false);
      return;
    }
    let alive = true;
    const userId = user?.id ?? null;
    const pathname = location.pathname;

    if (gatePassedUserIdRef.current && gatePassedUserIdRef.current !== userId) {
      gatePassedUserIdRef.current = null;
      setGatePassedUserId(null);
    }
    if (!userId) {
      gatePassedUserIdRef.current = null;
      if (gatePassedUserId) setGatePassedUserId(null);
    }

    // Warm tab switch: already allowed for this user — no loader, no Guardian/Invite/getUser.
    if (userId && gatePassedUserIdRef.current === userId && isAppShellTabPath(pathname)) {
      setGateChecking(false);
      return;
    }

    const allowAppShell = () => {
      if (userId) {
        gatePassedUserIdRef.current = userId;
        setGatePassedUserId(userId);
      }
      setGateChecking(false);
    };

    async function gate() {
      // Persönliche Einladung hat Vorrang vor Rollenwahl UND Kind-Selbstverknüpfung —
      // auch wenn die aktuelle Route eigentlich onboarding-exempt ist.
      // Ausnahme: bereits verknüpfte Eltern (Guardian) nicht zurück zur Invite-Seite zwingen.
      const pendingInvitePath = resolvePendingParentInvitePath();
      const onInvitePage =
        pathname === '/app/parent-invite' ||
        pathname.startsWith('/app/parent-invite/');
      const pendingEmailInvite = !onInvitePage && readPendingParentEmailInviteFlag();

      if ((pendingInvitePath && !onInvitePage) || pendingEmailInvite) {
        if (sessionLoading) {
          if (alive) setGateChecking(true);
          return;
        }
        let skipPendingInvite = false;
        if (user) {
          const earlyGuardian = await userHasPlayerGuardian(user.id);
          if (!alive) return;
          skipPendingInvite = earlyGuardian.hasGuardian === true;
        }
        if (!skipPendingInvite) {
          if (pendingInvitePath && !onInvitePage) {
            if (alive) setGateChecking(false);
            window.location.replace(pendingInvitePath);
            return;
          }
          if (pendingEmailInvite) {
            if (alive) setGateChecking(false);
            window.location.replace('/app/parent-invite');
            return;
          }
        }
      }

      if (isOnboardingExemptPath(pathname)) {
        if (alive) setGateChecking(false);
        return;
      }

      if (!user || sessionLoading) {
        if (alive) setGateChecking(true);
        return;
      }

      // Bei einem Teamdaten-Timeout die angemeldete App nicht dauerhaft blockieren.
      // Die Datenrechte bleiben weiterhin durch Auth und Supabase-RLS geschützt.
      if (membershipError) {
        console.warn('[OnboardingGate] membership load failed — allowing app shell', membershipError);
        if (alive) allowAppShell();
        return;
      }

      if (alive) setGateChecking(true);

      const membershipList = memberships ?? [];
      if (hasStaffAccess(backendRole, membershipList)) {
        if (alive) allowAppShell();
        return;
      }

      const preview = normalizeSessionRole(previewRole ?? '') ?? '';
      const hasParentMembership = membershipList.some(
        (m) => normalizeSessionRole(m.role) === 'parent',
      );
      const hasPlayerMembership = membershipList.some(
        (m) => normalizeSessionRole(m.role) === 'player',
      );
      const hasFanMembership = membershipList.some(
        (m) => normalizeSessionRole(m.role) === 'fan',
      );

      const guardianRes = await userHasPlayerGuardian(user.id);
      const hasGuardian = guardianRes.hasGuardian;

      // Offene E-Mail-Einladung schlägt remembered route / Termine / Onboarding
      if (!hasGuardian && !onInvitePage) {
        const openEmailInvite = await hasOpenParentEmailInviteForMe();
        if (!alive) return;
        if (openEmailInvite) {
          markPendingParentEmailInvite();
          setGateChecking(false);
          window.location.replace('/app/parent-invite');
          return;
        }
      }

      // Frische Metadata (parent_link_deferred), falls Auth-Context noch stale ist
      let gateUser = user;
      try {
        const { data: fresh } = await supabase.auth.getUser();
        if (fresh?.user) gateUser = fresh.user;
      } catch {
        // ignore — Fallback auf Context-User
      }
      const deferred = isParentLinkDeferred(gateUser);

      if (!alive) return;

      // Bereits verknüpft (z. B. durch Trainer) → Onboarding nicht erzwingen
      if (hasGuardian) {
        allowAppShell();
        return;
      }

      if (hasFanMembership) {
        allowAppShell();
        return;
      }

      if (
        preview === 'fan' &&
        !hasParentMembership &&
        !hasPlayerMembership &&
        !hasGuardian
      ) {
        setGateChecking(false);
        navigate('/app/fan-onboarding', { replace: true });
        return;
      }

      if (preview === 'player' && !hasPlayerMembership) {
        setGateChecking(false);
        navigate('/app/player-onboarding', { replace: true });
        return;
      }
      if (hasPlayerMembership) {
        allowAppShell();
        return;
      }

      const parentSat = isParentOnboardingSatisfied({
        hasGuardian,
        hasParentMembership,
        deferred,
        previewIsParent: preview === 'parent',
        backendIsParent: normalizeSessionRole(backendRole) === 'parent',
        parentRoleChosen: isParentRoleChosen(gateUser),
      });

      if (parentSat.needsOnboardingUi) {
        setGateChecking(false);
        navigate('/app/parent-onboarding', { replace: true });
        return;
      }

      if (parentSat.complete && (deferred || hasParentMembership || preview === 'parent')) {
        allowAppShell();
        return;
      }

      if (membershipList.length === 0 && !hasGuardian && !deferred) {
        setGateChecking(false);
        navigate('/app/role-choice', { replace: true });
        return;
      }

      allowAppShell();
    }

    gate().catch((e) => {
      console.error('[OnboardingGate]', e);
      if (alive) setGateChecking(false);
    });

    return () => {
      alive = false;
    };
  }, [
    isDemo,
    onExemptPath,
    user,
    sessionLoading,
    membershipError,
    backendRole,
    previewRole,
    memberships,
    navigate,
  ]);

  const gatePassedForUser = Boolean(user?.id && gatePassedUserId === user.id);
  const blockContent =
    !isDemo &&
    !isOnboardingExemptPath(location.pathname) &&
    !gatePassedForUser &&
    (sessionLoading || gateChecking);

  return (
    <AppBackground filledControls={!isProductionApp() && /^\/(app|demo)\/(mehr|termine|team|live)$/.test(pathClean)}>
      {isTouchLayout || isDemo ? null : <TopNav />}

      <div className={`app app--internal min-h-screen bg-black text-white ${isTouchLayout ? 'app--touch' : ''} ${useTabletRail ? 'app--tablet-rail' : ''}`}>
        <Header />
        <main
          className={`app__content appMain pt-[var(--app-header-offset)] ${pathClean === '/app/tabelle' ? 'max-md:!px-0' : ''} ${pathClean === '/app/home' || pathClean === '/demo/home' ? 'max-sm:!px-0' : ''} ${isDemo && location.pathname === '/demo/home' ? 'max-md:!px-0' : ''} ${
            useTabletRail
              ? 'pb-6'
              : isTouchLayout
              ? 'pb-[max(10rem,calc(7.5rem+env(safe-area-inset-bottom,0px)))] lg:pb-24'
              : 'pb-24'
          }`}
        >
          <div
            className={`mx-auto w-full min-w-0 ${
              isTouchLayout
                ? 'max-w-none px-0'
                : isLiveRoute
                  ? 'max-w-none px-2 md:px-3 lg:px-4'
                  : isWideMobileShellRoute
                    ? 'max-w-none px-0 md:max-w-[96rem] md:px-6 lg:px-8'
                    : 'max-w-[96rem] px-3 md:px-6 lg:px-8'
            }`}
          >
            <div className={useTabletRail ? 'flex items-start gap-4' : 'lg:flex lg:items-start lg:gap-6'}>
              {useTabletRail ? <TabletSidebar rail /> : !isTouchLayout ? <TabletSidebar compact={isLiveRoute} /> : null}
              <div className="min-w-0 flex-1">
                {blockContent ? (
                  <p className="px-4 py-8 text-sm text-white/55">Lade…</p>
                ) : (
                  <>
                    {!isDemo && !onExemptPath && selectedTeamSeasonId && <SeasonLifecycleAssistant seasonId={selectedTeamSeasonId}/>}
                    <Outlet key={demo?.role} />
                  </>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {isTouchLayout && !useTabletRail ? <BottomNav /> : null}
      {isTouchLayout && !isDemo ? <AppFab /> : null}
      {!isDemo ? <PushOnboardingPrompt /> : null}
      {!isDemo && !blockContent && !isOnboardingExemptPath(location.pathname) ? <HomeScreenGuide /> : null}
    </AppBackground>
  );
};
