import {MarketManagerSplash} from '../features/marketManager/MarketManagerSplash';
import {TournamentAuthBrand,tournamentAuthTarget} from '../features/tournamentRegistration/AuthBrand';
import { marketAuthContext, marketAuthPath } from '../features/club/marketAuth';
import { MarketAuthBrand } from '../features/club/MarketAuthBrand';
import { HomeScreenGuide } from '../components/HomeScreenGuide';
import { MarketLegalLinks } from '../features/club/MarketLegalLinks';
import { authErrorMessage, clearRecoveredCaptchaError } from '../lib/authErrorMessage';
import { managerComparisonHref } from '../lib/managerComparison';
import { uscAuthTarget, uscAuthPath } from '../features/club/uscAuth';
import { UscAuthBrand, UscAuthFooter } from '../features/club/UscAuthBrand';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../app/components/ui/Button';
import { PlayerLoginPanel } from '../components/auth/PlayerLoginPanel';
import {
  isTurnstileConfigured,
  TurnstileWidget,
} from '../components/auth/TurnstileWidget';
import {
  clearEmailConfirmFlow,
  isEmailConfirmFlow,
  isSafeAuthRedirectPath,
} from '../lib/authRedirect';
import { resolvePostAuthDestination } from '../lib/postAuthDestination';
import {
  buildParentInviteAuthNext,
  buildParentInviteAuthQuery,
  clearPendingParentEmailInviteFlag,
  clearStashedParentInviteToken,
  ensureParentInviteContextFromNext,
  isAppIntroEntryPath,
  readParentInviteTokenFromUserMetadata,
  readStashedParentInviteEmail,
  readStashedParentInviteToken,
  resolvePendingParentInvitePath,
  stashParentInviteEmail,
  stashParentInviteToken,
} from '../lib/parentLinkInvites';
import { clearAccountScopedClientState } from '../lib/accountScopedStorage';
import { isParentInviteTokenShape, normalizeParentInviteToken } from '../lib/parentChildLink';
import { isPlayerQrAccessEnabled } from '../lib/playerAccessFeature';
import { setRememberMePreference, supabase } from '../lib/supabaseClient';
import { useAuth } from '../auth/AuthProvider';
import '../styles/auth-login.css';
import { SpielzeitAppBrand } from '../components/branding/SpielzeitAppBrand';

const AUTH_PAGE_SHELL_CLASS =
  'auth-login-page flex min-h-[100dvh] min-h-screen w-full flex-col items-stretch overflow-y-auto overscroll-y-contain px-4 pb-[max(2rem,calc(env(safe-area-inset-bottom,0px)+1rem))] pt-[max(1rem,calc(env(safe-area-inset-top,0px)+0.75rem))] sm:py-10';
const AUTH_PAGE_CARD_CLASS =
  'relative mx-auto w-full max-w-md shrink-0 overflow-hidden rounded-[28px] border border-white/10 bg-[#111216]/95 px-5 pb-6 pt-5 shadow-[0_24px_80px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:px-7 sm:pb-7 sm:pt-6';
const inputClass =
  'auth-login-input h-12 w-full rounded-xl border border-white/10 bg-[#1b1d22] pl-11 pr-4 text-[16px] text-white placeholder:text-white/35 shadow-inner transition focus:border-red-400/70 focus:outline-none focus:ring-2 focus:ring-red-500/25';

const lockedEmailDisplayClass =
  'flex h-12 w-full items-center rounded-xl border border-white/10 bg-[#1b1d22] pl-11 pr-4 text-[16px] text-white select-none [user-select:none]';

// Staging-Auth kann nach einem Cold Start samt Turnstile-Prüfung deutlich länger
// als 15 Sekunden brauchen. Erst danach als echte Zeitüberschreitung behandeln.
const LOGIN_TIMEOUT_MS = 45_000;

class LoginTimeoutError extends Error {
  constructor() {
    super('LOGIN_TIMEOUT');
    this.name = 'LoginTimeoutError';
  }
}

async function signInWithTimeout(
  credentials: Parameters<typeof supabase.auth.signInWithPassword>[0],
) {
  let timeoutId: number | undefined;
  try {
    return await Promise.race([
      supabase.auth.signInWithPassword(credentials),
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new LoginTimeoutError()), LOGIN_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  }
}

function stashTokenIfValid(raw: string | null | undefined): string | null {
  const token = normalizeParentInviteToken(raw ?? '');
  if (!isParentInviteTokenShape(token)) return null;
  stashParentInviteToken(token);
  return token;
}

function pathLooksLikeParentInvite(path: string | null | undefined): boolean {
  if (!path) return false;
  return path.includes('/app/parent-invite');
}

export const LoginPage: React.FC = () => {
  const location = useLocation();
  const market=marketAuthContext(location.search,location.pathname);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPlayerLogin, setShowPlayerLogin] = useState(false);
  const [parentInviteDismissed, setParentInviteDismissed] = useState(false);
  const submittingRef = useRef(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const fromState = (location.state as { from?: { pathname: string; search?: string } })?.from;
  const fromStatePath = fromState?.pathname
    ? `${fromState.pathname}${fromState.search ?? ''}`
    : null;
  const clubReturnTo = uscAuthTarget(location.pathname,location.search);
  const isUscLogin = Boolean(clubReturnTo);
  const nextRaw = market?.next ?? clubReturnTo ?? searchParams.get('next') ?? '';
  const nextFromQuery = isSafeAuthRedirectPath(nextRaw) ? nextRaw : null;
  const orphanT = searchParams.get('t');
  const inviteConfirmedFlag =
    searchParams.get('invite_confirmed') === '1' || searchParams.get('invite_confirmed') === 'true';

  // Recover invite next from RequireAuth from-state or stash/metadata (Confirm Site-URL fallback).
  const pendingInvitePath = parentInviteDismissed ? null : resolvePendingParentInvitePath(user);
  const fromInvitePath =
    fromStatePath && pathLooksLikeParentInvite(fromStatePath) && isSafeAuthRedirectPath(fromStatePath)
      ? fromStatePath.split('?')[0] || fromStatePath
      : null;
  const nextSafe = nextFromQuery || fromInvitePath || pendingInvitePath ||
    (location.pathname === '/manager/login' ? '/manager?entry=platform' : null);

  const orphanTokenValid = isParentInviteTokenShape(normalizeParentInviteToken(orphanT ?? ''));
  const metaToken = readParentInviteTokenFromUserMetadata(user);
  const isParentInviteFlow = Boolean(
    !market?.manager && !parentInviteDismissed && (
      pendingInvitePath ||
      (nextSafe && pathLooksLikeParentInvite(nextSafe)) ||
      orphanTokenValid ||
      metaToken ||
      readStashedParentInviteEmail() ||
      (searchParams.get('email') ?? '').trim() ||
      inviteConfirmedFlag
    ),
  );

  const showInviteConfirmedHint = Boolean(
    isParentInviteFlow && (inviteConfirmedFlag || isEmailConfirmFlow()),
  );

  /** Nur echte RequireAuth-/Deep-Link-Herkunft — kein Termine-Default. */
  const safeFromState =
    fromStatePath &&
    isSafeAuthRedirectPath(fromStatePath) &&
    !(isParentInviteFlow && isAppIntroEntryPath(fromStatePath))
      ? fromStatePath
      : null;
  const tournamentReturnTo=tournamentAuthTarget(nextSafe);
  const isManagerLogin = location.pathname === '/manager/login' || [nextFromQuery, safeFromState].some(
    (path) => path === '/manager' || path?.startsWith('/manager/') || path?.startsWith('/manager?'),
  );

  const managerLogin = location.pathname === '/manager/login' ||
    Boolean(nextSafe?.startsWith('/manager') || safeFromState?.startsWith('/manager'));

  const showHomeScreenGuide = !market && !tournamentReturnTo && !isUscLogin && !isManagerLogin && !isParentInviteFlow;
  const nsgBrand = location.pathname === '/login' && searchParams.get('brand') === 'nsg';
  const playerLoginEnabled = isPlayerQrAccessEnabled();
  const lockedInviteEmail = useMemo(() => {
    if (market?.manager || parentInviteDismissed) return '';
    const fromQuery = (searchParams.get('email') ?? '').trim().toLowerCase();
    if (fromQuery) return fromQuery;
    const stashed = (readStashedParentInviteEmail() ?? '').trim().toLowerCase();
    if (stashed) return stashed;
    const fromUser = (user?.email ?? '').trim().toLowerCase();
    if (isParentInviteFlow && fromUser) return fromUser;
    return '';
  }, [searchParams, user?.email, isParentInviteFlow, parentInviteDismissed,market?.manager]);

  const inviteEmailLocked = Boolean(lockedInviteEmail);

  useEffect(() => {
    ensureParentInviteContextFromNext(nextSafe);
    stashTokenIfValid(orphanT);
    if (metaToken) stashParentInviteToken(metaToken);
    const stashedToken = readStashedParentInviteToken();
    if (stashedToken && isParentInviteTokenShape(stashedToken) && !nextFromQuery) {
      ensureParentInviteContextFromNext(buildParentInviteAuthNext(stashedToken));
    }
    if (lockedInviteEmail) {
      setEmail(lockedInviteEmail);
      stashParentInviteEmail(lockedInviteEmail);
    }
  }, [searchParams, nextSafe, orphanT, metaToken, lockedInviteEmail, nextFromQuery]);

  // Confirm / Magic-Link landete auf /login mit Session → Invite-Accept (kein Splash).
  useEffect(() => {
    if (authLoading || !user || !isParentInviteFlow) return;
    let cancelled = false;
    (async () => {
      const meta = readParentInviteTokenFromUserMetadata(user);
      if (meta) stashParentInviteToken(meta);
      ensureParentInviteContextFromNext(nextSafe);
      const dest = await resolvePostAuthDestination({
        user,
        next: nextSafe,
        from: safeFromState,
        consciousLogin: false,
        parentInviteFlowHint: true,
      });
      if (cancelled) return;
      clearEmailConfirmFlow();
      if (dest.hardReplace) {
        window.location.replace(managerComparisonHref(dest.path));
        return;
      }
      navigate(dest.path, { replace: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isParentInviteFlow, nextSafe, safeFromState, navigate]);

  useEffect(()=>{if(market&&user&&!authLoading&&!isParentInviteFlow)navigate(market.next,{replace:true});},[market?.next,user,authLoading,isParentInviteFlow,navigate]);

  useEffect(()=>{if(isUscLogin && user && !authLoading && !isParentInviteFlow)navigate(clubReturnTo!,{replace:true});},[isUscLogin,user,authLoading,isParentInviteFlow,clubReturnTo,navigate]);

  if(market?.manager&&authLoading)return <MarketManagerSplash/>;

  if (showPlayerLogin) {
    return (
      <div className={`${AUTH_PAGE_SHELL_CLASS} ${market ? 'market-auth-page' : isUscLogin ? 'usc-auth-page' : ''}`}>
        <PlayerLoginPanel onBack={() => setShowPlayerLogin(false)} />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError('');
    setLoading(true);
    setRememberMePreference(rememberMe);
    ensureParentInviteContextFromNext(nextSafe);
    stashTokenIfValid(orphanT);

    const trimmedEmail = email.trim().toLowerCase();
    if (isTurnstileConfigured && !captchaToken) {
      setLoading(false);
      setError('Bitte Sicherheitsprüfung abschließen.');
      return;
    }
    if (lockedInviteEmail && trimmedEmail !== lockedInviteEmail) {
      setLoading(false);
      setError('Für diese Einladung musst du die eingeladene E-Mail-Adresse verwenden.');
      return;
    }

    submittingRef.current = true;
    setCaptchaToken(null);
    try {
      const { data: signInData, error: signInError } = await signInWithTimeout({
        email: trimmedEmail,
        password,
        options: captchaToken ? { captchaToken } : undefined,
      });
      if (signInError) {
        setError(authErrorMessage(signInError));
        return;
      }

      clearAccountScopedClientState();

      const recoveredMeta = readParentInviteTokenFromUserMetadata(signInData.user);
      if (recoveredMeta) stashParentInviteToken(recoveredMeta);
      ensureParentInviteContextFromNext(nextSafe);
      stashTokenIfValid(orphanT);
      if (lockedInviteEmail) stashParentInviteEmail(lockedInviteEmail);

      const dest = await resolvePostAuthDestination({
        user: signInData.user,
        next: nextSafe,
        from: safeFromState,
        // Invite wins over splash inside resolvePostAuthDestination.
        consciousLogin: !isParentInviteFlow,
        parentInviteFlowHint: isParentInviteFlow,
      });

      clearEmailConfirmFlow();

      if (dest.hardReplace) {
        window.location.replace(managerComparisonHref(dest.path));
        return;
      }
      navigate(dest.path, { replace: true });
    } catch (loginError) {
      console.error('[login] sign-in request failed', loginError);
      setError(
        loginError instanceof LoginTimeoutError
          ? 'Die Anmeldung dauert ungewöhnlich lange. Bitte Seite neu laden und erneut versuchen.'
          : 'Die Anmeldung konnte nicht abgeschlossen werden. Bitte erneut versuchen.',
      );
    } finally {
      submittingRef.current = false;
      setCaptchaToken(null);
      setCaptchaResetKey((value) => value + 1);
      setLoading(false);
    }
  };

  const openNormalLogin = () => {
    clearStashedParentInviteToken();
    clearPendingParentEmailInviteFlag();
    clearEmailConfirmFlow();
    setEmail('');
    setPassword('');
    setParentInviteDismissed(true);
    navigate('/login', { replace: true });
  };

  return (
    <div className={`${AUTH_PAGE_SHELL_CLASS} ${market ? 'market-auth-page' : isUscLogin ? 'usc-auth-page' : ''}`}>
      <div className={`${AUTH_PAGE_CARD_CLASS} ${market ? 'market-auth-card' : isUscLogin ? 'usc-auth-card' : ''}`}>
        <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-700 via-red-500 to-red-800 ${isUscLogin ? 'usc-auth-accent' : ''}`} />
        <div className={`pointer-events-none absolute -right-20 -top-24 h-52 w-52 rounded-full bg-red-600/10 blur-3xl ${isUscLogin ? 'usc-auth-glow' : ''}`} />

        <header className="relative">
          {market ? <MarketAuthBrand back={market.back} manager={market.manager}/> : tournamentReturnTo ? <TournamentAuthBrand back={tournamentReturnTo}/> : isUscLogin ? <UscAuthBrand/> : isManagerLogin ? (
            <div className="flex items-center gap-3" aria-label="Spielzeit Manager">
              <img src="/manager-icon-192.png" alt="" className="h-[4.25rem] w-[4.25rem] rounded-2xl" />
              <span className="text-xl font-black tracking-tight text-white">Spielzeit <span className="text-red-500">Manager</span></span>
            </div>
          ) : (
            <SpielzeitAppBrand
              className="max-w-[76vw]"
              iconClassName="h-[4.25rem] w-[4.25rem]"
              wordmarkClassName="w-[10rem] min-[390px]:w-[11rem]"
            />
          )}
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
            {market?.manager ? 'Beim Vereinsmarkt-Manager anmelden' : market ? 'Willkommen im Vereinsmarkt' : tournamentReturnTo ? 'Zum Turnier anmelden' : isUscLogin ? 'Beim USC Rohrbach anmelden' : 'Willkommen zurück'}
          </h1>
        </header>

        <p className="relative mt-4 text-sm leading-6 text-white/60">
          {market?.manager ? 'Melde dich mit deinem bestehenden Konto an. Dein Vereinsadmin schaltet deine Verwaltungsaufgaben frei.' : market ? 'Melde dich mit deinem Vereinsmarkt- oder SpielzeitApp-Konto an. Beide Zugänge funktionieren hier.' : showInviteConfirmedHint
            ? 'E-Mail bestätigt. Melde dich jetzt an, um die Einladung anzunehmen.'
            : isParentInviteFlow
              ? 'Mit der eingeladenen E-Mail anmelden, um die Eltern-Einladung fortzusetzen.'
              : isManagerLogin
                ? 'Melde dich mit deinem bestehenden SpielzeitApp-Konto im Manager an.'
                : 'Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.'}
        </p>
        {isParentInviteFlow ? (
          <button
            type="button"
            onClick={openNormalLogin}
            className="relative mt-3 rounded-md text-sm font-semibold text-red-300 hover:text-red-200 hover:underline focus:outline-none focus:ring-2 focus:ring-red-500/50"
          >
            Zur normalen Anmeldung
          </button>
        ) : null}

        <form onSubmit={handleSubmit} className="relative mt-5 space-y-4">
          
          <div>
            <label
              htmlFor={inviteEmailLocked ? 'login-email-display' : 'login-email'}
              className="mb-1.5 block text-sm font-semibold text-white/80"
            >
              E-Mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" aria-hidden="true" />
              {inviteEmailLocked ? (
                <p id="login-email-display" className={lockedEmailDisplayClass} aria-readonly="true">
                  {email}
                </p>
              ) : (
                <input
                  id="login-email"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.trim().toLowerCase())}
                  placeholder="name@beispiel.at"
                  required
                  autoComplete="email"
                  inputMode="email"
                  className={inputClass}
                />
              )}
            </div>
            {inviteEmailLocked ? (
              <p className="mt-1 text-xs text-white/50">
                Diese Einladung ist an diese E-Mail-Adresse gebunden.
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-white/80">
              Passwort
            </label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35" aria-hidden="true" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-500/50"
                aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4">
            <label className="flex min-w-0 items-center gap-2.5 text-sm text-white/70">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded border border-white/25 bg-black/30 accent-red-500"
              />
              <span>Angemeldet bleiben</span>
            </label>
            <Link
              to={market ? marketAuthPath('forgot-password',location.search,location.pathname) : isUscLogin ? uscAuthPath('passwort-vergessen',clubReturnTo!) : '/forgot-password'}
              className="shrink-0 rounded text-sm font-semibold text-red-300 hover:text-red-200 hover:underline focus:outline-none focus:ring-2 focus:ring-red-500/50"
            >
              Passwort vergessen?
            </Link>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-2.5">
            <div className="mb-2 flex items-center gap-2 px-1 text-xs font-semibold text-white/50">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Sichere Anmeldung
            </div>
            <TurnstileWidget
              onTokenChange={token => {
                setCaptchaToken(token);
                if (token) setError(clearRecoveredCaptchaError);
              }}
              resetKey={captchaResetKey}
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-400/20 bg-red-500/10 px-3.5 py-3 text-sm text-red-200" role="alert">
              {error}
            </p>
          )}

          <Button
            type="submit"
            fullWidth
            disabled={loading || (isTurnstileConfigured && !captchaToken)}
            className="!h-12 !rounded-xl !text-base !font-bold shadow-[0_12px_28px_rgba(220,38,38,0.22)]"
          >
            {loading ? 'Wird angemeldet…' : isUscLogin ? 'Beim USC anmelden' : 'Anmelden'}
          </Button>
        </form>

        {playerLoginEnabled && !market && !isParentInviteFlow && !isManagerLogin && !isUscLogin ? (
          <div className="relative mt-5 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => setShowPlayerLogin(true)}
              className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-red-500/50"
            >
              Spieler-Login
            </button>
            <p className="mt-2 text-center text-[11px] leading-4 text-white/45">
              Für Kinder ohne E-Mail — mit Code und PIN der Eltern
            </p>
          </div>
        ) : null}

        <div className="relative mt-4 flex flex-col gap-2.5">
          {!market && !isParentInviteFlow && !isManagerLogin && !isUscLogin && window.location.hostname !== 'spielzeitapp.at' ? (
            <>
              <Link
                to="/demo"
                className="w-full rounded-xl border border-white/12 bg-transparent px-4 py-3 text-center text-sm font-semibold text-white/85 transition hover:border-white/20 hover:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-red-500/50"
              >
                Demo ohne Login ansehen
              </Link>
              <p className="text-center text-[11px] text-white/40">
                U12-Demoteam — gleiche App-Oberfläche
              </p>
            </>
          ) : null}

          {!market?.manager && !isParentInviteFlow && !isManagerLogin ? (
            <p className="mt-1 text-center text-sm text-white/55">
              Noch kein Konto?{' '}
              <Link
                to={
                  market ? marketAuthPath('register',location.search) : isUscLogin ? uscAuthPath('registrieren',clubReturnTo!) : nextSafe
                    ? `/register?${buildParentInviteAuthQuery({ next: nextSafe, email })}`
                    : '/register'
                }
                className="rounded font-bold text-white hover:text-red-200 hover:underline focus:outline-none focus:ring-2 focus:ring-red-500/50"
              >
                Jetzt registrieren
              </Link>
            </p>
          ) : null}
        </div>
        {market&&<div className="market-auth-footer"><MarketLegalLinks/><p>{market.manager?'Manager-Zugang erhältst du von deinem Vereinsadmin.':'Stöbern geht auch ohne Anmeldung.'}</p></div>}
        {showHomeScreenGuide && <HomeScreenGuide compact nsg={nsgBrand} />}
        {isUscLogin ? <UscAuthFooter/> : null}
      </div>
    </div>
  );
};
