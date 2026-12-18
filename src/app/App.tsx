import { ManagerMarketPage } from '../manager/ManagerMarketPage';
import {MarketManagerPage} from '../features/marketManager/MarketManagerPage';
import {TournamentRegistrationPage} from '../features/tournamentRegistration/RegistrationPage';
import {TournamentRegistrationAdminPage} from '../features/tournamentRegistration/AdminPage';
import {MarketSplash} from '../features/club/MarketSplash';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { AppLayout } from './layout/AppLayout';
import { InternalLayout } from './layout/InternalLayout.tsx';
import { IntroAppOutlet } from './intro/IntroAppOutlet';
import { IntroEntryRedirect } from './intro/IntroEntryRedirect';
import { SplashScreen } from './intro/SplashScreen';
import { WelcomeScreen } from './intro/WelcomeScreen';
import { CompetitionProvider } from './components/CompetitionContext';
import { CompetitionPage } from '../pages/CompetitionPage';
import { RoleProvider } from './role/RoleContext';
import { RequireAuth } from '../auth/RequireAuth';
import { useViewportRecovery } from '../hooks/useViewportRecovery';
import { HomePage } from '../pages/HomePage';
import { AppHomePage } from '../pages/AppHomePage';
import { SchedulePage } from '../pages/SchedulePage';
import { CalendarPage } from '../pages/CalendarPage';
import { TermineLayout } from '../pages/TermineLayout';
import { MoreLayout } from '../pages/MoreLayout';
import { MorePage } from '../pages/MorePage';
import { SuperfanPreviewPage } from '../pages/SuperfanPreviewPage';
import { ParentOnboardingPage } from '../pages/ParentOnboardingPage';
import { ParentInviteAcceptPage } from '../pages/ParentInviteAcceptPage';
import { FanOnboardingPage } from '../pages/FanOnboardingPage';
import { PlayerOnboardingPage } from '../pages/PlayerOnboardingPage';
import { RoleChoicePage } from '../pages/RoleChoicePage';
import { MatchDetailPage } from '../pages/MatchDetail/MatchDetailPage';
import { MatchPreparationPage } from '../pages/match/MatchPreparationPage';
import { MatchLineupPage } from '../pages/match/MatchLineupPage';
import { EventDetailPage } from '../pages/EventDetailPage';
import { MatchSetupScreen } from '../pages/live/MatchSetupScreen';
import { LivePage } from '../pages/LivePage';
import { TeamPage } from '../pages/TeamPage';
import { TrainerProfilePage } from '../pages/TrainerProfilePage';
import { TablePage } from '../pages/TablePage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { ProfilePage } from '../pages/ProfilePage';
import { AppPlatzbelegungPage } from '../pages/AppPlatzbelegungPage';
import { TrainerTeamPushPage } from '../pages/TrainerTeamPushPage';
import { TrainerTemplatesPage } from '../pages/TrainerTemplatesPage';
import { TrainerRemindersPage } from '../pages/TrainerRemindersPage';
import { TrainerPreviewPage } from '../pages/TrainerPreviewPage';
import { PlayerMatchdayPosterPreviewPage } from '../pages/dev/PlayerMatchdayPosterPreviewPage';
import { SeasonManagementPage } from '../pages/SeasonManagementPage';
import { SeasonManagerEntry } from '../manager/SeasonManagerEntry';
import { ChampionshipManagementPage } from '../pages/ChampionshipManagementPage';
import { TeamSchedulePage } from '../pages/TeamSchedulePage';
import { ParentAccessPage } from '../pages/ParentAccessPage';
import { ParentAccessPlayerPage } from '../pages/ParentAccessPlayerPage';
import { SprintChallengePage } from '../pages/SprintChallengePage';
import { JugglingChallengePage } from '../pages/JugglingChallengePage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { SetPasswordPage } from '../pages/SetPasswordPage';
import { AuthMinimalLayout } from './layout/AuthMinimalLayout';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { SetupAdminPage } from '../pages/SetupAdminPage';
import { ManagerShopPage } from '../manager/ManagerShopPage';
import { ManagerLayout } from '../manager/ManagerLayout';
import { ManagerAppWorkspace } from '../manager/ManagerAppWorkspace';
import { ManagerSpeakerStudioPage } from '../manager/ManagerSpeakerStudioPage';
import { ManagerSocialMediaPage } from '../manager/ManagerSocialMediaPage';
import { ManagerMediaStudioPage } from '../manager/ManagerMediaStudioPage';
import { ManagerDashboardPage } from '../manager/ManagerDashboardPage';
import { ManagerHomeRoute } from '../manager/ManagerHomeRoute';
import { ManagerSplashScreen, ManagerWelcomeScreen } from '../manager/ManagerIntroScreens';
import { ManagerPlatzbelegungPage } from '../manager/ManagerPlatzbelegungPage';
import { ManagerTrainingLibraryPage } from '../manager/ManagerTrainingLibraryPage';
import { ManagerTrainingSessionsPage } from '../manager/ManagerTrainingSessionsPage';
import { ManagerTrainingSessionEditorPage } from '../manager/ManagerTrainingSessionEditorPage';
import { ManagerTrainingTemplatesPage } from '../manager/ManagerTrainingTemplatesPage';
import { ManagerTrainingChroniclePage } from '../manager/ManagerTrainingChroniclePage';
import { ManagerSeasonsPage } from '../manager/ManagerSeasonsPage';
import { ManagerSeasonAccessPage } from '../manager/ManagerSeasonAccessPage';
import { ManagerSeasonRosterPage } from '../manager/ManagerSeasonRosterPage';
import { ManagerOefbImportPage } from '../manager/ManagerOefbImportPage';
import { ManagerClubsPage } from '../manager/ManagerClubsPage';
import { ManagerClubDetailPage } from '../manager/ManagerClubDetailPage';
import { ManagerPlatformDashboardPage } from '../manager/ManagerPlatformDashboardPage';
import { ManagerMatchVideosPage } from '../manager/ManagerMatchVideosPage';
import { ManagerMobileSchedulePage } from '../manager/mobile/ManagerMobileSchedulePage';
import { ManagerMobileTeamsPage } from '../manager/mobile/ManagerMobileTeamsPage';
import { ManagerMobileMorePage } from '../manager/mobile/ManagerMobileMorePage';
import { ManagerCompetitionPage } from '../manager/ManagerCompetitionPage';
import { RolesAdminPage } from '../pages/RolesAdminPage';
import { JoinRequestsAdminPage } from '../pages/JoinRequestsAdminPage';
import { PlayerAccessRedeemPage } from '../pages/PlayerAccessRedeemPage';
import { PublicTeamTournamentPage } from '../pages/public/PublicTeamTournamentPage';
import { DemoLayout, DemoParentEntry, DemoTrainerOnly } from '../demo/DemoLayout';
import { DemoDesktopTrainerPage } from '../demo/pages/DemoDesktopTrainerPage';
import { DemoTrainingPlanPage } from '../demo/pages/DemoTrainingPlanPage';
import { DemoTeamSchedulePage } from '../demo/pages/DemoTeamSchedulePage';
import { DemoU13TablePage } from '../demo/pages/DemoU13TablePage';
import { DemoEventPage } from '../demo/pages/DemoEventPage';
import { DemoTournamentPage } from '../demo/pages/DemoTournamentPage';
import { DEMO_MATCH_ID_LIVE } from '../demo/demoDataSource';

const PublicExchangePage = React.lazy(() => import('../features/club/PublicExchangePage'));
const UscClubApp = React.lazy(() => import('../features/club/UscClubApp').then(m => ({default:m.UscClubApp})));
const TrainerBillingPage = React.lazy(() => import('../pages/TrainerBillingPage').then(m => ({ default: m.TrainerBillingPage })));
const ClubExchangePage = React.lazy(() => import('../pages/ClubExchangePage').then(m => ({default:m.ClubExchangePage})));

/** /demo/players/:playerId → produktive TeamPage mit Profil-Modal */
function DemoPlayerProfileRedirect(): React.ReactElement {
  const { playerId } = useParams<{ playerId: string }>();
  const q = playerId ? `?player=${encodeURIComponent(playerId)}` : '';
  return <Navigate to={`/demo/team${q}`} replace />;
}

/** /demo/training → produktive Trainingszentrale (Team-Tab) */
function DemoTrainingRedirect(): React.ReactElement {
  return <Navigate to="/demo/team?tab=training" replace />;
}

/** /demo/match → produktives Match-Center (Heimspiel-Vorbereitung) */
function DemoMatchRedirect(): React.ReactElement {
  return (
    <Navigate
      to={`/demo/match-preparation?matchId=${encodeURIComponent(DEMO_MATCH_ID_LIVE)}`}
      replace
    />
  );
}

/** Freundliche Fallback-UI statt endloser „App lädt…“ nach Render-Crash */
function AppErrorFallback({
  error,
  componentStack,
}: {
  error: Error | null;
  componentStack: string;
}): React.ReactElement {
  const message = (error?.message ?? 'Unbekannter Fehler').trim() || 'Unbekannter Fehler';
  const stackLines = (error?.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 3);
  const componentLines = (componentStack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5);
  return (
    <div
      style={{
        padding: 24,
        color: '#fff',
        maxWidth: 420,
        margin: '0 auto',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <p style={{ marginBottom: 12, fontWeight: 600 }}>Die App konnte nicht geladen werden.</p>
      <p style={{ marginBottom: 16, fontSize: 14, opacity: 0.85 }}>
        Bitte öffne die Terminübersicht oder lade die Seite neu.
      </p>
      <div
        style={{
          marginBottom: 16,
          border: '1px solid rgba(248,113,113,0.45)',
          borderRadius: 8,
          padding: 10,
          background: 'rgba(0,0,0,0.35)',
          fontSize: 12,
          lineHeight: 1.45,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Debug-Info</div>
        <div><strong>error.message:</strong> {message}</div>
        <div style={{ marginTop: 6 }}>
          <strong>error.stack (erste 3 Zeilen):</strong>
          <div>{stackLines.length > 0 ? stackLines.join('\n') : '-'}</div>
        </div>
        <div style={{ marginTop: 6 }}>
          <strong>componentStack (erste 5 Zeilen):</strong>
          <div>{componentLines.length > 0 ? componentLines.join('\n') : '-'}</div>
        </div>
      </div>
      <a
        href="/app/termine"
        style={{ color: '#f87171', fontWeight: 600, marginRight: 16 }}
      >
        Zu Termine
      </a>
      <button
        type="button"
        style={{
          background: 'transparent',
          border: '1px solid rgba(255,255,255,0.35)',
          color: '#fff',
          padding: '8px 12px',
          borderRadius: 8,
          cursor: 'pointer',
        }}
        onClick={() => window.location.reload()}
      >
        Neu laden
      </button>
    </div>
  );
}

/** Kurz-URL `/live?…` → `/app/live?…` (Query beibehalten, z. B. matchId). */
function LiveShortcutRedirect(): React.ReactElement {
  const [sp] = useSearchParams();
  const q = sp.toString();
  return <Navigate to={q ? `/app/live?${q}` : '/app/live'} replace />;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error: Error | null; componentStack: string }
> {
  state = { hasError: false, error: null, componentStack: '' };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ error, componentStack: errorInfo.componentStack ?? '' });
    console.error('AppErrorBoundary', error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return <AppErrorFallback error={this.state.error} componentStack={this.state.componentStack} />;
    }
    return this.props.children;
  }
}

/** Nur internen Bereich: /app, Login, Admin. Keine Public-Landingpage. */
function InternalRoutes(): React.ReactElement {
  return (
    <Routes>
      <Route path="marktplatz/*" element={<LegacyMarketRedirect />} />
      <Route path="vereinsmarkt/:clubId/anmelden" element={<LoginPage />} />
      <Route path="vereinsmarkt/:clubId/registrieren" element={<RegisterPage />} />
      <Route path="vereinsmarkt/:clubId/passwort-vergessen" element={<ForgotPasswordPage />} />
      <Route path="vereinsmarkt-manager/anmelden" element={<LoginPage/>}/><Route path="vereinsmarkt-manager/:clubId/anmelden" element={<LoginPage/>}/><Route path="vereinsmarkt-manager/passwort-vergessen" element={<ForgotPasswordPage/>}/><Route path="vereinsmarkt-manager/:clubId/passwort-vergessen" element={<ForgotPasswordPage/>}/>
      <Route path="vereinsmarkt-manager" element={<MarketManagerPage/>}/><Route path="vereinsmarkt-manager/:clubId" element={<MarketManagerPage/>}/>
      <Route path="vereinsmarkt/:clubId" element={<React.Suspense fallback={<MarketSplash/>}><PublicExchangePage /></React.Suspense>} />
      <Route path="app/usc-rohrbach/anmelden" element={<LoginPage />} />
      <Route path="app/usc-rohrbach/registrieren" element={<RegisterPage />} />
      <Route path="app/usc-rohrbach/passwort-vergessen" element={<ForgotPasswordPage />} />
      <Route path="app/usc-rohrbach" element={<React.Suspense fallback={<p className="p-6 text-white/70">USC-App wird geladen…</p>}><UscClubApp /></React.Suspense>} />
      <Route path="app.html" element={<Navigate to="/app" replace />} />
      {/* Öffentliche Trainer-Demo – gemeinsamer Einstieg + produktives Layout, kein Login */}
      <Route path="demo" element={<DemoLayout />}>
        <Route index element={<Navigate to="intro/splash" replace />} />
        <Route path="desktop" element={<DemoTrainerOnly><DemoDesktopTrainerPage /></DemoTrainerOnly>} />
        <Route path="eltern" element={<DemoParentEntry />} />
        <Route path="intro/splash" element={<SplashScreen />} />
        <Route path="intro/welcome" element={<WelcomeScreen />} />
        <Route element={<InternalLayout />}>
          <Route path="home" element={<AppHomePage />} />
          <Route path="termine" element={<TermineLayout />}>
            <Route index element={<SchedulePage />} />
            <Route path="calendar" element={<CalendarPage />} />
          </Route>
          <Route path="events/:eventId" element={<EventDetailPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="team/favorite/sc-melk" element={<Navigate to="../.." relative="path" replace />} />
          <Route path="team/trainer/:userId" element={<TrainerProfilePage />} />
          <Route path="players/:playerId" element={<DemoPlayerProfileRedirect />} />
          <Route path="spielplan" element={<DemoTeamSchedulePage />} />
          <Route path="tabelle" element={<DemoU13TablePage />} />
          <Route element={<DemoTrainerOnly />}>
            <Route path="training" element={<DemoTrainingRedirect />} />
            <Route path="trainingsplanung" element={<DemoTrainingPlanPage />} />
            <Route path="match" element={<DemoMatchRedirect />} />
            <Route path="match-preparation" element={<MatchPreparationPage />} />
            <Route path="match-lineup" element={<MatchLineupPage />} />
            <Route path="event" element={<DemoEventPage />} />
            <Route path="turnier" element={<DemoTournamentPage />} />
          </Route>
          <Route path="live" element={<LivePage />} />
          <Route path="tour/*" element={<Navigate to="/demo/home" replace />} />
          <Route path="mehr" element={<MoreLayout />}>
            <Route index element={<MorePage />} />
          </Route>
        </Route>
      </Route>
      {/* Kurz-URLs → interne App */}
      <Route path="/home" element={<Navigate to="/app/termine" replace />} />
      <Route path="/team" element={<Navigate to="/app/team" replace />} />
      <Route path="/termine" element={<Navigate to="/app/termine" replace />} />
      <Route path="/mehr" element={<Navigate to="/app/mehr" replace />} />
      <Route path="/more" element={<Navigate to="/app/mehr" replace />} />
      <Route path="/" element={<Navigate to="/app" replace />} />
      {/* TURNIER.1 – öffentliche Team-Turnierseite (ohne Login) */}
      <Route path="turnier/:publicId" element={<PublicTeamTournamentPage />} />
      <Route path="turnier-meldung/:token" element={<TournamentRegistrationPage />} />
      <Route path="turnier-verwaltung/:eventId" element={<TournamentRegistrationAdminPage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="app/player-access" element={<PlayerAccessRedeemPage />} />
      <Route path="app/parent-invite/:token" element={<ParentInviteAcceptPage />} />
      <Route path="app/parent-invite" element={<ParentInviteAcceptPage />} />
      <Route path="schedule" element={<Navigate to="/app/termine" replace />} />
      <Route path="live" element={<LiveShortcutRedirect />} />
      <Route path="app" element={<RequireAuth><IntroAppOutlet /></RequireAuth>}>
        <Route index element={<IntroEntryRedirect />} />
        <Route path="intro/splash" element={<SplashScreen />} />
        <Route path="intro/welcome" element={<WelcomeScreen />} />
        <Route element={<AuthMinimalLayout />}>
          <Route path="set-password" element={<SetPasswordPage />} />
        </Route>
        <Route element={<InternalLayout />}>
        <Route path="home" element={<AppHomePage />} />
        <Route path="platzbelegung" element={<AppPlatzbelegungPage />} />
        <Route path="tauschboerse" element={<React.Suspense fallback={<p className="p-6 text-white/70">Vereinsmarkt wird geladen…</p>}><ClubExchangePage /></React.Suspense>} />
        <Route path="termine" element={<TermineLayout />}>
          <Route index element={<SchedulePage />} />
          <Route path="superfan" element={<SuperfanPreviewPage />} />
          <Route path="calendar" element={<CalendarPage />} />
        </Route>
        <Route path="schedule" element={<Navigate to="/app/termine" replace />} />
        <Route path="calendar" element={<Navigate to="/app/termine/calendar" replace />} />
        <Route path="role-choice" element={<RoleChoicePage />} />
        <Route path="parent-onboarding" element={<ParentOnboardingPage />} />
        <Route path="fan-onboarding" element={<FanOnboardingPage />} />
        <Route path="player-onboarding" element={<PlayerOnboardingPage />} />
        <Route path="events/:eventId" element={<EventDetailPage />} />
        <Route path="match/:id" element={<MatchDetailPage />} />
        <Route path="aufstellung" element={<Navigate to="/app/match-lineup" replace />} />
        <Route path="match-preparation" element={<MatchPreparationPage />} />
        <Route path="match-lineup" element={<MatchLineupPage />} />
        <Route path="live/match" element={<Navigate to="/app/live/setup" replace />} />
        <Route path="live/setup" element={<MatchSetupScreen />} />
        <Route path="live" element={<LivePage />} />
        <Route path="live/:id" element={<LivePage />} />
        <Route path="team" element={<TeamPage />} />
          <Route path="team/favorite/sc-melk" element={<Navigate to="../.." relative="path" replace />} />
        <Route path="team/juggling-challenge" element={<JugglingChallengePage />} />
        <Route path="team/sprint-challenge" element={<SprintChallengePage />} />
        <Route
          path="team-management/parent-access"
          element={<Navigate to="/app/mehr/parent-access" replace />}
        />
        <Route path="team/trainer/:userId" element={<TrainerProfilePage />} />
        <Route path="table" element={<TablePage />} />
        <Route path="spielplan" element={<TeamSchedulePage />} />
        <Route path="tabelle" element={<CompetitionPage />} />
        <Route path="mehr" element={<MoreLayout />}>
          <Route index element={<MorePage />} />
          <Route path="superfan" element={<Navigate to="/app/termine/superfan" replace />} />
          <Route path="trainer/team-push" element={<TrainerTeamPushPage />} />
          <Route path="trainer/vorlagen" element={<TrainerTemplatesPage />} />
          <Route path="trainer/erinnerungen" element={<TrainerRemindersPage />} />
          <Route path="trainer/abrechnung" element={<React.Suspense fallback={<p className="p-6">Trainerabrechnung wird geladen …</p>}><TrainerBillingPage /></React.Suspense>} />
          <Route path="trainer/preview" element={<TrainerPreviewPage />} />
          <Route path="seasons" element={<SeasonManagerEntry />} />
          <Route path="championship" element={<SeasonManagerEntry championship />} />
          <Route path="parent-access" element={<ParentAccessPage />} />
          <Route path="parent-access/player/:playerId" element={<ParentAccessPlayerPage />} />
          {/* Legacy: /app/mehr/notifications -> /app/nachrichten */}
          <Route path="notifications" element={<Navigate to="/app/nachrichten" replace />} />
          <Route path="profile" element={<Navigate to="/app/profile" replace />} />
        </Route>
        {/* Legacy: /app/notifications -> /app/nachrichten */}
        <Route path="notifications" element={<Navigate to="/app/nachrichten" replace />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="mehr/profile" element={<Navigate to="/app/profile" replace />} />

        <Route path="nachrichten" element={<NotificationsPage />} />
        <Route path="nachrichten/:messageId" element={<Navigate to="/app/nachrichten" replace />} />
        <Route path="dev/player-matchday-poster" element={<PlayerMatchdayPosterPreviewPage />} />
        </Route>
      </Route>
      <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
      <Route path="/manager/vereinsshop" element={<RequireAuth><ManagerShopPage /></RequireAuth>} />
      <Route path="/manager/login" element={<LoginPage />} />
      <Route path="/manager/intro/splash" element={<RequireAuth><ManagerSplashScreen /></RequireAuth>} />
      <Route path="/manager/intro/welcome" element={<RequireAuth><ManagerWelcomeScreen /></RequireAuth>} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/dashboard" element={<RequireAuth><AdminDashboardPage /></RequireAuth>} />
      <Route path="/admin/setup" element={<SetupAdminPage />} />
      <Route
        path="/admin/roles"
        element={
          <RequireAuth allowedBackendRoles={['admin', 'head_coach']}>
            <RolesAdminPage />
          </RequireAuth>
        }
      />
      <Route
        path="/admin/join-requests"
        element={
          <RequireAuth allowedBackendRoles={['admin', 'head_coach', 'trainer', 'co_trainer']}>
            <JoinRequestsAdminPage />
          </RequireAuth>
        }
      />
      <Route path="/manager/login" element={<LoginPage />} />
      <Route
        path="/manager"
        element={
          <RequireAuth>
            <ManagerLayout />
          </RequireAuth>
        }
      >
        <Route index element={<ManagerHomeRoute />} />
        <Route path="dashboard" element={<ManagerDashboardPage />} />
        <Route path="vereinsmarkt" element={<ManagerMarketPage />} />
        <Route path="termine" element={<ManagerMobileSchedulePage />} />
        <Route path="teams" element={<ManagerMobileTeamsPage />} />
        <Route path="team" element={<ManagerAppWorkspace><TeamPage /></ManagerAppWorkspace>} />
        <Route path="spieler" element={<ManagerAppWorkspace><TeamPage rosterOnly /></ManagerAppWorkspace>} />
        <Route path="team/trainer/:userId" element={<ManagerAppWorkspace><TrainerProfilePage /></ManagerAppWorkspace>} />
        <Route path="team/juggling-challenge" element={<ManagerAppWorkspace><JugglingChallengePage /></ManagerAppWorkspace>} />
        <Route path="team/sprint-challenge" element={<ManagerAppWorkspace><SprintChallengePage /></ManagerAppWorkspace>} />
        <Route path="mehr/parent-access" element={<ManagerAppWorkspace><ParentAccessPage /></ManagerAppWorkspace>} />
        <Route path="mehr/parent-access/player/:playerId" element={<ManagerAppWorkspace><ParentAccessPlayerPage /></ManagerAppWorkspace>} />
        <Route path="mehr/trainer/team-push" element={<ManagerAppWorkspace><TrainerTeamPushPage /></ManagerAppWorkspace>} />
        <Route path="mehr/trainer/erinnerungen" element={<ManagerAppWorkspace><TrainerRemindersPage /></ManagerAppWorkspace>} />
        <Route path="spiele" element={<ManagerAppWorkspace><SchedulePage eventKind="match" /></ManagerAppWorkspace>} />
        <Route path="turniere" element={<ManagerAppWorkspace><SchedulePage eventKind="tournament" /></ManagerAppWorkspace>} />
        <Route path="termine/calendar" element={<ManagerAppWorkspace><CalendarPage /></ManagerAppWorkspace>} />
        <Route path="events/:eventId" element={<ManagerAppWorkspace><EventDetailPage /></ManagerAppWorkspace>} />
        <Route path="match/:id" element={<ManagerAppWorkspace><MatchDetailPage /></ManagerAppWorkspace>} />
        <Route path="match-preparation" element={<ManagerAppWorkspace><MatchPreparationPage /></ManagerAppWorkspace>} />
        <Route path="match-lineup" element={<ManagerAppWorkspace><MatchLineupPage /></ManagerAppWorkspace>} />
        <Route path="live/setup" element={<ManagerAppWorkspace><MatchSetupScreen /></ManagerAppWorkspace>} />
        <Route path="live" element={<ManagerAppWorkspace><LivePage /></ManagerAppWorkspace>} />
        <Route path="live/:id" element={<ManagerAppWorkspace><LivePage /></ManagerAppWorkspace>} />
        <Route path="home" element={<ManagerAppWorkspace><AppHomePage /></ManagerAppWorkspace>} />
        <Route path="vereinsmedien" element={<ManagerMediaStudioPage />} />
        <Route path="sprecherstudio" element={<ManagerSpeakerStudioPage />} />
        <Route path="musikstudio" element={<ManagerSpeakerStudioPage musicOnly />} />
        <Route path="social-media" element={<ManagerSocialMediaPage />} />
        <Route path="spielplan" element={<ManagerAppWorkspace><TeamSchedulePage /></ManagerAppWorkspace>} />
        <Route path="nachrichten" element={<ManagerAppWorkspace><NotificationsPage /></ManagerAppWorkspace>} />
        <Route path="mehr" element={<ManagerMobileMorePage />} />
        <Route path="tabelle" element={<ManagerCompetitionPage />} />
        <Route path="platzbelegung" element={<ManagerPlatzbelegungPage />} />
        <Route path="video" element={<ManagerMatchVideosPage />} />
        <Route path="saisons" element={<ManagerSeasonsPage />} />
        <Route path="saisons/verwaltung" element={<SeasonManagementPage manager />} />
        <Route path="saisons/meisterschaft" element={<ChampionshipManagementPage manager />} />
        <Route path="saisons/:seasonId/zugaenge" element={<ManagerSeasonAccessPage />} />
        <Route path="saisons/:seasonId/kader" element={<ManagerSeasonRosterPage />} />
        <Route path="saisons/:seasonId/oefb-import" element={<ManagerOefbImportPage />} />
        <Route path="vereine" element={<ManagerClubsPage />} />
        <Route path="vereine/:clubId" element={<ManagerClubDetailPage />} />
        <Route path="plattform" element={<ManagerPlatformDashboardPage />} />
        <Route path="live-veroeffentlichung" element={<ManagerPlatformDashboardPage releaseOnly />} />
        <Route path="training" element={<Navigate to="/manager/training/einheiten" replace />} />
        <Route path="training/bibliothek" element={<ManagerTrainingLibraryPage />} />
        <Route path="training/vorlagen" element={<ManagerTrainingTemplatesPage />} />
        <Route path="training/chronik" element={<ManagerTrainingChroniclePage />} />
        <Route path="training/einheiten" element={<ManagerTrainingSessionsPage />} />
        <Route path="training/einheiten/neu" element={<ManagerTrainingSessionEditorPage />} />
        <Route path="training/einheiten/:id" element={<ManagerTrainingSessionEditorPage />} />
      </Route>
    </Routes>
  );
}

/** Nur öffentliche App: Landingpage, Spielplan. Kein /app, kein Login. */
function PublicRoutes(): React.ReactElement {
  return (
    <Routes>
      <Route path="marktplatz/*" element={<LegacyMarketRedirect />} />
      <Route path="vereinsmarkt/:clubId/anmelden" element={<LoginPage />} />
      <Route path="vereinsmarkt/:clubId/registrieren" element={<RegisterPage />} />
      <Route path="vereinsmarkt/:clubId/passwort-vergessen" element={<ForgotPasswordPage />} />
      <Route path="vereinsmarkt-manager/anmelden" element={<LoginPage/>}/><Route path="vereinsmarkt-manager/:clubId/anmelden" element={<LoginPage/>}/><Route path="vereinsmarkt-manager/passwort-vergessen" element={<ForgotPasswordPage/>}/><Route path="vereinsmarkt-manager/:clubId/passwort-vergessen" element={<ForgotPasswordPage/>}/>
      <Route path="vereinsmarkt-manager" element={<MarketManagerPage/>}/><Route path="vereinsmarkt-manager/:clubId" element={<MarketManagerPage/>}/>
      <Route path="vereinsmarkt/:clubId" element={<React.Suspense fallback={<MarketSplash/>}><PublicExchangePage /></React.Suspense>} />
      <Route path="app/usc-rohrbach/anmelden" element={<LoginPage />} />
      <Route path="app/usc-rohrbach/registrieren" element={<RegisterPage />} />
      <Route path="app/usc-rohrbach/passwort-vergessen" element={<ForgotPasswordPage />} />
      <Route path="app/usc-rohrbach" element={<React.Suspense fallback={<p className="p-6 text-white/70">USC-App wird geladen…</p>}><UscClubApp /></React.Suspense>} />
      <Route path="app.html" element={<Navigate to="/" replace />} />
      <Route path="demo" element={<DemoLayout />}>
        <Route index element={<Navigate to="intro/splash" replace />} />
        <Route path="desktop" element={<DemoTrainerOnly><DemoDesktopTrainerPage /></DemoTrainerOnly>} />
        <Route path="eltern" element={<DemoParentEntry />} />
        <Route path="intro/splash" element={<SplashScreen />} />
        <Route path="intro/welcome" element={<WelcomeScreen />} />
        <Route element={<InternalLayout />}>
          <Route path="home" element={<AppHomePage />} />
          <Route path="termine" element={<TermineLayout />}>
            <Route index element={<SchedulePage />} />
            <Route path="calendar" element={<CalendarPage />} />
          </Route>
          <Route path="events/:eventId" element={<EventDetailPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="team/favorite/sc-melk" element={<Navigate to="../.." relative="path" replace />} />
          <Route path="players/:playerId" element={<DemoPlayerProfileRedirect />} />
          <Route path="spielplan" element={<DemoTeamSchedulePage />} />
          <Route path="tabelle" element={<DemoU13TablePage />} />
          <Route element={<DemoTrainerOnly />}>
            <Route path="training" element={<DemoTrainingRedirect />} />
            <Route path="trainingsplanung" element={<DemoTrainingPlanPage />} />
            <Route path="match" element={<DemoMatchRedirect />} />
            <Route path="match-preparation" element={<MatchPreparationPage />} />
            <Route path="match-lineup" element={<MatchLineupPage />} />
            <Route path="event" element={<DemoEventPage />} />
            <Route path="turnier" element={<DemoTournamentPage />} />
          </Route>
          <Route path="live" element={<LivePage />} />
          <Route path="tour/*" element={<Navigate to="/demo/home" replace />} />
          <Route path="mehr" element={<MoreLayout />}>
            <Route index element={<MorePage />} />
          </Route>
        </Route>
      </Route>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="live" element={<SchedulePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      {/* TURNIER.1 – öffentliche Team-Turnierseite auch auf der Public-Domain */}
      <Route path="turnier/:publicId" element={<PublicTeamTournamentPage />} />
      <Route path="turnier-meldung/:token" element={<TournamentRegistrationPage />} />
      <Route path="turnier-verwaltung/:eventId" element={<TournamentRegistrationAdminPage />} />
      <Route path="app" element={<Navigate to="/" replace />} />
      <Route path="app/*" element={<Navigate to="/" replace />} />
      <Route path="/admin" element={<Navigate to="/" replace />} />
      <Route path="/admin/*" element={<Navigate to="/" replace />} />
      <Route path="/manager" element={<Navigate to="/login" replace />} />
      <Route path="/manager/*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

interface AppProps {
  isInternalDomain: boolean;
}

export default function App({ isInternalDomain }: AppProps): React.ReactElement {
  // iOS/PWA: Viewport-Variablen (--app-vh/--app-visual-vh) über den App-Lebenszyklus pflegen.
  useViewportRecovery();
  return (
    <AppErrorBoundary>
      <RoleProvider>
        <CompetitionProvider>{isInternalDomain ? <InternalRoutes /> : <PublicRoutes />}</CompetitionProvider>
      </RoleProvider>
    </AppErrorBoundary>
  );
}

function LegacyMarketRedirect() {
  const {pathname,search,hash}=useLocation();
  return <Navigate replace to={pathname.replace(/^\/marktplatz(?=\/|$)/,'/vereinsmarkt')+search+hash}/>;
}
