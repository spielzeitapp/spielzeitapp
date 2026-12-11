import { resolveEndAtFromNotes } from './calendar/calendarUtils';
import { isHallTraining } from '../lib/hallTraining';
import { AttendanceThumbControls } from '../components/events/AttendanceThumbControls';
import { TeamReminderSettingsPanel } from '../components/TeamReminderSettingsPanel';
import { CenterAttendanceSurface } from '../components/center/CenterAttendanceSurface';
import { MatchPreparationAssistant } from '../components/center/MatchPreparationAssistant';
import { tournamentChangeNotice, tournamentCanBeCanceled } from '../lib/tournamentEventChanges';
import { fetchTournamentMatchSlots } from '../lib/tournamentPlan';
import { MatchFeedSwitches } from '../components/match/MatchFeedSwitches';
import { eventSaveTask } from '../lib/eventSaveTask';
import { OefbConflictNotice } from '../components/match/OefbConflictNotice';
import { useOefbLiveReport } from '../components/match/OefbLiveReport';
import { finishedOefbFallback, OefbFinishedMatchSection } from '../components/match/OefbFinishedMatchSection';
import { ClubLogo } from '../components/branding/ClubLogo';
import { useClubOpponentLogos, preferredClubLogo } from '../hooks/useClubOpponentLogos';
import { useMatchClubBranding } from '../hooks/useMatchClubBranding';
import '../components/match/finishedClubTheme.css';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Ban,
  Bus,
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  CalendarPlus,
  Clapperboard,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  FileText,
  Clock3,
  MapPin,
  Navigation,
  PartyPopper,
  Pencil,
  Pizza,
  Radio,
  Shirt,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useActiveTeamSeason } from '../hooks/useActiveTeamSeason';
import { usePlayers } from '../hooks/usePlayers';
import { useHistoricalTrainingRoster } from '../hooks/useHistoricalTrainingRoster';
import { useLinkedPlayerIsLaz } from '../hooks/useLinkedPlayerIsLaz';
import { useAvailabilityPermissions } from '../hooks/useAvailabilityPermissions';
import { useMatchSquadStatus } from '../hooks/useMatchSquadStatus';
import { normalizeRole, canSeeMeetup, canManageMatches } from '../lib/roles';
import { deleteEventAndRelatedData } from '../lib/deleteEventCascade';
import { assertTeamSeasonWritable, getTeamSeasonWritableState } from '../lib/seasonTransition';
import { safeOptionalText, safeText } from '../lib/safeText';
import { getClubLogo, getOurTeamDisplayName, sameClubIdentity, isPlaceholderLogoUrl } from '../lib/teamLogos';
import { setOpponentLogoForSeason } from '../lib/championshipFixtures';
import { OpponentLogoField } from '../components/events';
import {
  formatVisibleClubName,
  formatVisibleMatchEncounter,
  normalizeOefbImportedTeamName,
} from '../lib/oefbTeamNameNormalize';
import { maybePublishChampionshipMatchChangedFeed } from '../lib/championshipScheduleFeed';
import { MatchCardLigaportal } from '../app/components/MatchCardLigaportal';
import { Card, CardTitle } from '../app/components/ui/Card';
import { Button } from '../app/components/ui/Button';
import { Modal } from '../app/ui/Modal';
import { MATCH_PREPARATION_ACTIONS_CLASS, MatchPreparationActions, MatchPreparationHeader } from '../components/match/MatchPreparationChrome';
import { MatchPlayerRow } from '../components/match/MatchPlayerRow';
import { FinishedMatchScorers } from '../components/match/FinishedMatchScorers';
import { OefbMatchReportPanel } from '../components/match/OefbMatchReportPanel';
import { MatchVideosPanel } from '../components/match/MatchVideosPanel';
import { MatchTypeHeading } from '../components/match/MatchTypeHeading';
import { AppButton } from '../components/ui/AppButton';
import type { EventRow, EventKind, EventStatus } from '../hooks/useEvents';
import type { PlayerItem } from '../hooks/usePlayers';
import { downloadSingleEventFullCalendarIcs } from '../lib/ics';
import { isTrainingAbsenceDeadlinePassed } from '../lib/trainingAbsence';
import { upsertEventAttendanceMinimal } from '../lib/rsvp/writeEventAttendance';
import {
  playerAvailabilityFromItem,
  matchScheduleCardCounts,
  resolveMatchEventRsvpStatus,
  buildPlayerAvailabilityMap,
} from '../lib/playerAvailability';
import {
  resolveTrainingAttendanceStatus,
  trainingAttendanceToDb,
  dbStatusToTrainingAttendance,
  type TrainingAttendanceStatus,
} from '../lib/trainingAttendance';
import { FinishedMatchAttendance } from '../components/match/FinishedMatchAttendance';
import { MatchHeadToHead } from '../components/match/MatchHeadToHead';
import { AudienceMatchdayDetailCard } from '../components/events/AudienceMatchdayDetailCard';
import { TournamentDetailSections } from '../components/tournament/TournamentDetailSections';
import { TournamentCenterHeader } from '../components/tournament/TournamentCenterHeader';
import { TournamentQuickActionBar, TournamentHeaderQuickActions, TournamentAttendanceButton } from '../components/tournament/TournamentQuickActionBar';
import { TournamentCompactAttendancePanel } from '../components/tournament/TournamentCompactAttendancePanel';
import { CenterHeader } from '../components/center/CenterHeader';
import { CenterQuickActionBar } from '../components/center/CenterQuickActionBar';
import { TrainingCompactHero } from '../components/training/TrainingCompactHero';
import { TrainingDetailSections } from '../components/training/TrainingDetailSections';
import { shareEventCenter } from '../components/tournament/tournamentCenterUtils';
import { TrainingAttendancePanel } from '../components/events/TrainingAttendancePanel';
import { EventFeedCommunicationSection } from '../components/events/EventFeedCommunicationSection';
import { EventCarpoolCard } from '../components/events/EventCarpoolCard';
import { useSession } from '../auth/useSession';
import { ScheduleEventActionsPanel } from '../components/schedule/ScheduleEventActionsPanel';
import { PremiumStatusBadge } from '../components/player/PremiumStatusBadge';
import { premiumPlayerDisplayName } from '../lib/premiumPlayerCard';
import { useDemoMode } from '../demo/DemoContext';
import { useInternalBasePath } from '../demo/demoPaths';
import { getDemoMatchLite, getDemoMatchStatus } from '../demo/demoMatchState';
import { getDemoLiveEventRows } from '../demo/demoLiveRuntime';
import {
  dsPageAtmosphereClass,
  dsPageContentClass,
  dsPageShellClass,
  dsPrimaryCtaClass,
  dsActionButtonClass,
  dsRsvpChoiceClass,
  dsRsvpLazChoiceClass,
  dsScheduleGlassButtonClass,
  dsSecondaryCtaClass,
  dsSectionLabelClass,
  dsStatusChipClass,
  DS_LIST_GAP,
  DS_STAT_GRID_GAP,
  type DsChipTone,
} from '../lib/premiumDesignSystem';
import { upsertMatchForSetup } from '../lib/liveMatchService';
import { fetchKickoffLineupPlayerIds, fetchMatchById, updateMatchRow } from '../lib/liveMatchService';
import { MinimumPlaytimeMatchSettings } from '../components/live/MinimumPlaytimeMatchSettings';
import {
  DEFAULT_MINIMUM_PLAYTIME_MINUTES,
  DEFAULT_PLANNED_MATCH_MINUTES,
} from '../lib/minimumPlaytime';
import {
  buildPauseDelimitedPeriodScoreLine,
  computePlayerPlaytimeFromEvents,
  resolveReplayAtMatchSecond,
  statsMatchEventRowToEngine,
  type MatchEngineEvent,
} from '../lib/matchEngine';
import {
  countStadiumGoalsFromMatchEventRows,
  debugAssertMatchEventDbType,
  FINISHED_REPORT_MAX_MINUTE,
  finishedReportMinuteDbFromInput,
  finishedReportMinuteDisplayFromDb,
  finishedReportUncappedDisplayMinuteFromSeconds,
  formatPeriodScoresBracket,
  friendlyMatchEventWriteError,
  mapUiGoalTypeToMatchEventDbType,
  normalizeMatchEventGoalType,
  parsePeriodScores,
  sumPeriodScoresTriplet,
} from '../lib/matchEventScores';
import { combineLocationParts, formatFeedVenueShort, splitCombinedLocation } from '../lib/eventLocation';
import {
  eventNotesTitle,
  eventTrainingEndDisplay,
  formatHeroDateParts,
  formatTimeHHmmDe,
  scheduleMetaTimeDisplay,
} from '../components/schedule/scheduleEventViewUtils';
import { normalizeEventKind, normalizeEventTypeField } from '../lib/eventTypeUtils';
import { formatMeetupTimeOnlyDe, getMatchTypeLabel } from '../components/match/matchCardLabels';
import {
  buildMapsNavigationUrl,
  openMapsNavigation,
  resolveEventMapsCoords,
} from '../lib/mapsNavigation';
import {
  defaultEventEndsAt,
  deleteEventFieldAssignment,
  getAssignmentForEvent,
  upsertEventFieldAssignment,
  type EventFieldAssignmentRow,
} from '../lib/eventFieldAssignments';
import {
  getVenueById,
  locationTextFromVenue,
  resolveClubIdForTeamSeason,
  venueMapsOpts,
  type VenueRow,
} from '../lib/venues';
import { VenuePicker } from '../components/venues/VenuePicker';
import {
  TrainingFacilityFields,
  type TrainingFacilitySelection,
} from '../components/venues/TrainingFacilityFields';
import {
  meetupUtcIsoOnViennaEventDay,
  parseViennaDateTimeLocalToUtcIso,
  utcIsoToViennaDateTimeLocal,
  utcIsoToViennaTimeHHmm,
} from '../lib/viennaTime';

type EventDbRow = {
  id: string;
  team_season_id: string;
  kind: string;
  type?: string | null;
  match_type?: string | null;
  opponent: string | null;
  is_home: boolean | null;
  location: string | null;
  venue_id?: string | null;
  starts_at: string;
  meeting_at: string | null;
  status: string | null;
  attendance_mode: string | null;
  notes: string | null;
  match_id: string | null;
  opponent_logo_url?: string | null;
  /** Optional: offizieller externer Turnierplan (Migration 20260615120000) */
  official_tournament_url?: string | null;
  fixture_status?: string | null;
  created_by: string | null;
  created_at: string | null;
  updated_at: string | null;
};

const EVENTS_SELECT =
  'id, team_season_id, kind, type, match_type, opponent, is_home, location, venue_id, starts_at, meeting_at, status, attendance_mode, notes, match_id, opponent_logo_url, official_tournament_url, fixture_status, created_by, created_at, updated_at';


function getDomainEventLabel(event: EventRow): string {
  const t = safeText(event.type).toLowerCase();
  if (event.kind === 'match') {
    const matchLabel = getMatchTypeLabel(event.match_type);
    if (matchLabel) return matchLabel;
    if (!t || t === 'game') return 'Meisterschaftsspiel';
    if (t === 'friendly') return 'Freundschaftsspiel';
    if (t === 'cup') return 'Pokal';
    if (t === 'tournament') return 'Turnier';
    if (t === 'test') return 'Testspiel';
    return 'Spiel';
  }
  if (t === 'training' || event.kind === 'training') return 'Training';
  if (event.kind === 'tournament') return 'Turnier';
  if (t === 'event' || event.kind === 'event') return 'Event';
  return 'Termin';
}

function extractAudienceTrainerNotes(notes: unknown): string | null {
  const parts = safeText(notes)
    .split(' · ')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !p.toLowerCase().startsWith('ende:'));
  if (parts.length === 0) return null;
  const text = parts.length > 1 ? parts.slice(1).join(' · ') : parts[0];
  return safeText(text) || null;
}

function parseEditableNotes(notes: unknown): { title: string; endTime: string; details: string } {
  const parts = safeText(notes)
    .split(' · ')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { title: '', endTime: '', details: '' };
  const title = parts[0] ?? '';
  const endRaw = parts.find((p) => /^ende:\s*/i.test(p)) ?? '';
  const endTime = endRaw.replace(/^ende:\s*/i, '').replace(/\s*uhr\s*$/i, '').trim();
  const details = parts
    .slice(1)
    .filter((p) => !/^ende:\s*/i.test(p))
    .join(' · ');
  return { title, endTime, details };
}

function normalizeInfoText(value: unknown): string {
  return safeText(value).replace(/\s+/g, ' ').toLowerCase();
}

function parseEventDisplayNotes(notes: unknown): {
  detailsPrimary: string | null;
  detailsFurther: string | null;
} {
  const { details } = parseEditableNotes(notes);
  const segments = details
    ? details
        .split(' · ')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  const detailsPrimary = segments[0] ?? null;
  const detailsFurther = segments.length > 1 ? segments.slice(1).join(' · ') : null;
  return { detailsPrimary, detailsFurther };
}

const EVENT_TYPE_CHIPS: Array<{
  value: 'event' | 'other';
  label: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { value: 'event', label: 'Film/Kino', keywords: ['film', 'kino'], icon: Clapperboard },
  { value: 'event', label: 'Elternabend', keywords: ['eltern'], icon: Users },
  { value: 'event', label: 'Fest/Abschluss', keywords: ['abschluss', 'fest', 'feier'], icon: PartyPopper },
  { value: 'event', label: 'Essen', keywords: ['essen', 'pizza'], icon: Pizza },
  { value: 'event', label: 'Ausflug', keywords: ['ausflug', 'fahrt', 'bus'], icon: Bus },
  { value: 'event', label: 'Besprechung', keywords: ['besprech', 'meeting'], icon: ClipboardList },
  { value: 'other', label: 'Sonstiges', keywords: [], icon: CalendarPlus },
];

/** Gegner-Name im Spielbericht: Saison-Suffix entfernen, Altersklasse behalten falls im Gegnernamen. */
function compactTeamNameForMatchHeader(name: string | null | undefined): string {
  let s = (name ?? '').trim();
  if (!s) return 'Team';
  s = s.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  s = s.replace(/\s*·\s*\d{4}\s*\/\s*\d{2,4}\s*$/g, '').trim();
  s = s.replace(/\s+\d{4}\s*\/\s*\d{2,4}\s*$/g, '').trim();
  return s || (name ?? '').trim() || 'Team';
}

function tokenLooksLikeAbbrev(token: string): boolean {
  const t = (token || '').trim();
  if (t.length < 2 || t.length > 8) return false;
  const plain = t.replace(/\./g, '');
  if (plain.length < 2) return false;
  if (/^[A-Z0-9.]+$/.test(t) && plain.length <= 6) return true;
  return /^[A-ZÄÖÜ]{2,6}$/.test(t);
}

function splitPrefixAndName(full: string): { prefix: string; name: string } {
  const trimmed = (full || '').trim();
  if (!trimmed) return { prefix: '', name: '' };
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return { prefix: '', name: trimmed };
  const first = parts[0];
  const last = parts[parts.length - 1];
  const firstIsAbbrev = tokenLooksLikeAbbrev(first);
  const lastIsAbbrev = tokenLooksLikeAbbrev(last);
  if (firstIsAbbrev && !lastIsAbbrev) return { prefix: first, name: parts.slice(1).join(' ') };
  if (lastIsAbbrev && !firstIsAbbrev) return { prefix: last, name: parts.slice(0, -1).join(' ') };
  return { prefix: first, name: parts.slice(1).join(' ') };
}

function formatEventDateTimeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('de-AT', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Vienna',
  }).format(d);
}

function appendPersonalPushText(template: string, addition: string): string {
  const extra = addition.trim();
  return extra ? `${template}\n\n${extra}` : template;
}

function eventStartMinuteChanged(before: string, after: string): boolean {
  return Math.floor(new Date(before).getTime() / 60_000) !==
    Math.floor(new Date(after).getTime() / 60_000);
}

function cancellationPushText(event: EventRow, addition: string): string {
  const eventLabel = event.kind === 'training'
    ? 'Das Training'
    : event.kind === 'tournament' ? `Das Turnier „${eventNotesTitle(event.notes) || 'Turnier'}“` : `Das Spiel gegen ${event.opponent || 'den Gegner'}`;
  return appendPersonalPushText(
    `${eventLabel} am ${formatEventDateTimeLabel(event.starts_at)} Uhr wurde abgesagt.`,
    addition,
  );
}

function reschedulePushText(event: EventRow, newStartsAt: string, newLocation: string | null, addition: string): string {
  const eventLabel = event.kind === 'training'
    ? 'Training'
    : `Spiel gegen ${event.opponent || 'den Gegner'}`;
  const locationNote = newLocation !== event.location
    ? ` Neuer Ort: ${newLocation || 'wird bekannt gegeben'}.`
    : '';
  return appendPersonalPushText(
    `${eventLabel} wurde von ${formatEventDateTimeLabel(event.starts_at)} Uhr auf ${formatEventDateTimeLabel(newStartsAt)} Uhr verschoben.${locationNote}`,
    addition,
  );
}

function normalizeEventStatus(s: string | null): EventStatus {
  const v = (s ?? '').trim().toLowerCase();
  if (v === 'live') return 'live';
  if (v === 'finished') return 'finished';
  if (v === 'canceled') return 'canceled';
  return 'upcoming';
}

function mapRowToEventRow(r: EventDbRow): EventRow {
  return {
    id: r.id,
    team_season_id: r.team_season_id,
    kind: normalizeEventKind(r.kind),
    type: normalizeEventTypeField(r.kind, r.type),
    match_type: (() => {
      const s = String(r.match_type ?? '').trim();
      return s === '' ? null : s;
    })(),
    opponent: r.opponent ?? null,
    is_home: r.is_home ?? null,
    location: r.location ?? null,
    venue_id: r.venue_id ?? null,
    starts_at: r.starts_at,
    meeting_at: r.meeting_at ?? null,
    status: normalizeEventStatus(r.status),
    attendance_mode: (r.attendance_mode === 'opt_out' ? 'opt_out' : 'opt_in') as 'opt_in' | 'opt_out',
    notes: r.notes ?? null,
    match_id: r.match_id ?? null,
    opponent_logo_url: r.opponent_logo_url ?? null,
    official_tournament_url: r.official_tournament_url ?? null,
    training_absence_deadline_disabled: null,
    fixture_status: (r.fixture_status === 'open' ||
    r.fixture_status === 'agreed' ||
    r.fixture_status === 'published'
      ? r.fixture_status
      : null) as EventRow['fixture_status'],
    created_by: r.created_by ?? null,
    created_at: r.created_at ?? null,
    updated_at: r.updated_at ?? null,
  };
}

type AttendanceBucket = 'open' | 'yes' | 'no';

function bucketRank(s: AttendanceBucket): number {
  // Trainer-Flow: Offen zuerst, dann Dabei, dann Abwesend.
  return s === 'open' ? 0 : s === 'yes' ? 1 : 2;
}

function statusBucket(getStatus: (playerId: string) => 'yes' | 'no' | null, playerId: string): AttendanceBucket {
  const s = getStatus(playerId);
  return s === 'yes' ? 'yes' : s === 'no' ? 'no' : 'open';
}

function comparePlayersInBucket(a: PlayerItem, b: PlayerItem): number {
  const an = a.jersey_number != null ? Number(a.jersey_number) : null;
  const bn = b.jersey_number != null ? Number(b.jersey_number) : null;
  if (an != null && bn != null && an !== bn) return an - bn;
  if (an != null && bn == null) return -1;
  if (an == null && bn != null) return 1;

  const aLast = (a.last_name ?? '').trim().toLocaleLowerCase('de-AT');
  const bLast = (b.last_name ?? '').trim().toLocaleLowerCase('de-AT');
  const byLast = aLast.localeCompare(bLast, 'de-AT');
  if (byLast !== 0) return byLast;

  const aFirst = (a.first_name ?? '').trim().toLocaleLowerCase('de-AT');
  const bFirst = (b.first_name ?? '').trim().toLocaleLowerCase('de-AT');
  const byFirst = aFirst.localeCompare(bFirst, 'de-AT');
  if (byFirst !== 0) return byFirst;

  return (a.display_name ?? '').trim().toLocaleLowerCase('de-AT').localeCompare((b.display_name ?? '').trim().toLocaleLowerCase('de-AT'), 'de-AT');
}

/** Sortierung RSVP-Spielerliste: OFFEN → DABEI → ABWESEND; innerhalb Gruppe: # aufsteigend, sonst Nachname/Vorname. */
function sortPlayersByRsvpBuckets(players: PlayerItem[], getStatus: (playerId: string) => 'yes' | 'no' | null): PlayerItem[] {
  return [...players].sort((a, b) => {
    const ba = statusBucket(getStatus, a.id);
    const bb = statusBucket(getStatus, b.id);
    const byBucket = bucketRank(ba) - bucketRank(bb);
    if (byBucket !== 0) return byBucket;
    return comparePlayersInBucket(a, b);
  });
}

export const EventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const attendanceViewRequested = searchParams.get('ansicht') === 'verfuegbarkeit';

  // Die App scrollt im eigenen .appMain-Container; beim Routenwechsel bleibt
  // dessen alte Position sonst erhalten (besonders nach einem Spielerprofil).
  useLayoutEffect(() => {
    const resetScroll = () => {
      document.querySelector<HTMLElement>('.appMain')?.scrollTo(0, 0);
      window.scrollTo(0, 0);
    };
    resetScroll();
    const frame = requestAnimationFrame(resetScroll);
    const afterPaint = window.setTimeout(resetScroll, 80);
    const afterRestore = window.setTimeout(resetScroll, 250);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(afterPaint);
      window.clearTimeout(afterRestore);
    };
  }, [eventId, attendanceViewRequested]);
  const navigate = useNavigate();
  const demo = useDemoMode();
  const isDemo = Boolean(demo);
  const basePath = useInternalBasePath();
  const [event, setEvent] = useState<EventRow | null>(null);
  const matchClub = useMatchClubBranding(isDemo ? null : event?.team_season_id);
  const matchOpponentLogos = useClubOpponentLogos(event?.opponent ? [event.opponent] : [], isDemo ? null : event?.team_season_id ?? null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [trainingCancelOpen, setTrainingCancelOpen] = useState(false);
  const [trainingCancelBusy, setTrainingCancelBusy] = useState(false);
  const [cancellationPushExtra, setCancellationPushExtra] = useState('');
  const [trainingCancelError, setTrainingCancelError] = useState<string | null>(null);
  const [trainingCancelFeedback, setTrainingCancelFeedback] = useState<string | null>(null);
  const [trainingPushRetryAvailable, setTrainingPushRetryAvailable] = useState(false);
  const [reschedulePushFeedback, setReschedulePushFeedback] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<EventRow | null>(null);
  const [editOpponent, setEditOpponent] = useState('');
  const [editOpponentLogoUrl, setEditOpponentLogoUrl] = useState<string | null>(null);
  const [editClubId, setEditClubId] = useState<string | null>(null);
  const [editLogoUploadError, setEditLogoUploadError] = useState<string | null>(null);
  const [editSheetEventType, setEditSheetEventType] = useState<'event' | 'other'>('event');
  const [editTitle, setEditTitle] = useState('');
  const [editDateTime, setEditDateTime] = useState('');
  const [reschedulePushExtra, setReschedulePushExtra] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editLocationAddress, setEditLocationAddress] = useState('');
  const [editVenue, setEditVenue] = useState<VenueRow | null>(null);
  const [editFacilitySelection, setEditFacilitySelection] = useState<TrainingFacilitySelection>({
    fieldId: null,
    zoneId: null,
  });
  const [editAssignment, setEditAssignment] = useState<EventFieldAssignmentRow | null>(null);
  const [editUseExternalLocation, setEditUseExternalLocation] = useState(false);
  const editIsHallTraining = editEvent?.kind === 'training' && isHallTraining(editTitle, editLocation);
  const editIsExternalLocation = !editIsHallTraining && editUseExternalLocation;
  const [linkedVenue, setLinkedVenue] = useState<VenueRow | null>(null);
  const [editMeetupAt, setEditMeetupAt] = useState('');
  const [editDetails, setEditDetails] = useState('');
  const [editTrainingDeadlineDisabled, setEditTrainingDeadlineDisabled] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [calendarActionError, setCalendarActionError] = useState<string | null>(null);

  type MatchEventRow = {
    id: string;
    match_id: string;
    type: string;
    minute: number | null;
    period: number | null;
    player_id: string | null;
    created_at: string;
    payload?: unknown;
  };
  const location = useLocation();
  const [finishedTab, setFinishedTab] = useState<'hub' | 'overview' | 'lineup' | 'timeline' | 'stats' | 'videos' | 'comparison'>('hub');
  useEffect(() => {
    setFinishedTab(searchParams.get('tab') === 'videos' ? 'videos' : 'hub');
  }, [searchParams]);
  const [matchRowLite, setMatchRowLite] = useState<{
    id: string;
    status: string | null;
    score_home: number | null;
    score_away: number | null;
    location: string | null;
    period_scores: unknown | null;
    live_elapsed_seconds: number | null;
    planned_match_minutes: number | null;
  } | null>(null);
  const [matchEvents, setMatchEvents] = useState<MatchEventRow[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [pendingMatchEventDeletes, setPendingMatchEventDeletes] = useState<MatchEventRow[] | null>(null);
  const [matchEventSingleDeleteBusy, setMatchEventSingleDeleteBusy] = useState(false);
  const [reportEditOpen, setReportEditOpen] = useState(false);
  const [goalMinute, setGoalMinute] = useState(''); // Anzeige-Minute (1..)
  const [goalTeam, setGoalTeam] = useState<'stadium_home' | 'stadium_away'>('stadium_home');
  const [goalPlayerId, setGoalPlayerId] = useState<string>('');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editEventMinute, setEditEventMinute] = useState('');
  const [editEventType, setEditEventType] = useState<'stadium_home' | 'stadium_away' | 'switch'>('stadium_home');
  const [editEventPlayerId, setEditEventPlayerId] = useState(''); // goal scorer
  const [editSwitchOutPlayerId, setEditSwitchOutPlayerId] = useState('');
  const [editSwitchInPlayerId, setEditSwitchInPlayerId] = useState('');
  const [lineupRows, setLineupRows] = useState<Array<{ player_id: string | null; slot: string | null }>>([]);
  const [attendanceRevision, setAttendanceRevision] = useState(0);
  const [benchRows, setBenchRows] = useState<Array<{ player_id: string | null }>>([]);
  const [kickoffPlayerIds, setKickoffPlayerIds] = useState<string[]>([]);
  const [lineupLoading, setLineupLoading] = useState(false);
  const [lineupError, setLineupError] = useState<string | null>(null);
  const [p1h, setP1h] = useState('');
  const [p1a, setP1a] = useState('');
  const [p2h, setP2h] = useState('');
  const [p2a, setP2a] = useState('');
  const [p3h, setP3h] = useState('');
  const [p3a, setP3a] = useState('');
  const [newSwitchMinute, setNewSwitchMinute] = useState('');
  const [newSwitchOutPlayerId, setNewSwitchOutPlayerId] = useState('');
  const [newSwitchInPlayerId, setNewSwitchInPlayerId] = useState('');
  const [newCardMinute, setNewCardMinute] = useState('');
  const [newCardType, setNewCardType] = useState<'yellow_card' | 'red_card'>('yellow_card');
  const [newCardPlayerId, setNewCardPlayerId] = useState('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editCardMinute, setEditCardMinute] = useState('');
  const [editCardType, setEditCardType] = useState<'yellow_card' | 'red_card'>('yellow_card');
  const [editCardPlayerId, setEditCardPlayerId] = useState('');

  const [rsvpStatus, setRsvpStatus] = useState<'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training' | null>(null);
  const [loadingRsvp, setLoadingRsvp] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  /** Für Trainer: alle Zu-/Absagen dieses Events aus event_attendance. */
  const [eventAttendanceByPlayerId, setEventAttendanceByPlayerId] = useState<
    Record<string, 'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training'>
  >({});
  const [eventAttendanceReasonByPlayerId, setEventAttendanceReasonByPlayerId] = useState<Record<string, string | null>>({});
  const [loadingEventAttendance, setLoadingEventAttendance] = useState(false);
  /** Spiel-Termine ohne events.match_id: einmalig Match-Zeile anlegen und verknüpfen (RLS: matches_insert). */
  const [matchLinkBusy, setMatchLinkBusy] = useState(false);
  const [matchLinkError, setMatchLinkError] = useState<string | null>(null);
  const [matchMinPlaytime, setMatchMinPlaytime] = useState<{
    plannedMinutes: number;
    enabled: boolean;
    minutes: number;
  } | null>(null);

  const [centerAttendanceOpen, setCenterAttendanceOpen] = useState(false);
  const matchAttendanceInFlight = useRef(new Set<string>());
  const currentAttendanceEvent = useRef(eventId);
  currentAttendanceEvent.current = eventId;
  const [matchAttendancePending, setMatchAttendancePending] = useState<Set<string>>(() => new Set());
  const [matchAttendanceErrors, setMatchAttendanceErrors] = useState<Set<string>>(() => new Set());
  const [matchAttendanceExpanded, setMatchAttendanceExpanded] = useState(true);

  const { teamSeasons } = useActiveTeamSeason();
  const { user: sessionUser, isViewOnlyPlayer, memberships, backendRole } = useSession();
  const eventMembershipRole = normalizeRole(
    memberships.find((membership) => membership.team_season_id === event?.team_season_id)?.role ?? null,
  );
  const effectiveRole = isDemo
    ? 'trainer'
    : String(backendRole ?? '').trim().toLowerCase() === 'admin'
      ? 'admin'
      : eventMembershipRole;
  const canShowSelfRsvp = isDemo
    ? true
    : (effectiveRole === 'player' || effectiveRole === 'parent') && !isViewOnlyPlayer;
  const showMeetup = canSeeMeetup(effectiveRole);
  const isFan = !isDemo && effectiveRole === 'fan';
  /** Soft-Lock: Archiv-Saison → keine Trainer-Writes (Edit/Delete/Kader/Live-Prep). */
  const [seasonWritable, setSeasonWritable] = useState(true);
  /** Trainer/Chef/Co/Admin: Lesen (auch Archiv). */
  const canTrainerViewEvent = isDemo || canManageMatches(effectiveRole);
  /** Trainer-Writes nur in beschreibbarer Saison. */
  const canTrainerManageEvent = canTrainerViewEvent && seasonWritable;
  /** Match-/Karten-Teamname: immer Club-Identität, nie U11/U12/Saison. */
  const eventTeamSeason = teamSeasons.find((teamSeason) => teamSeason.id === event?.team_season_id);
  const ourTeamName = isDemo && demo
    ? demo.data.teamName
    : eventTeamSeason?.team?.name ?? getOurTeamDisplayName();

  const teamSeasonId = event?.team_season_id ?? null;
  useEffect(() => {
    if (isDemo) {
      setSeasonWritable(true);
      return;
    }
    if (!teamSeasonId) {
      setSeasonWritable(true);
      return;
    }
    let cancelled = false;
    void getTeamSeasonWritableState(teamSeasonId).then((state) => {
      if (cancelled) return;
      if ('error' in state) {
        setSeasonWritable(false);
        return;
      }
      setSeasonWritable(state.writable);
    });
    return () => {
      cancelled = true;
    };
  }, [teamSeasonId, isDemo]);
  const archiveTrainingRoster =
    !isDemo && !seasonWritable && Boolean(teamSeasonId) && event?.kind === 'training';
  const { players: livePlayers, loading: playersLoadingLive } = usePlayers(
    isDemo || archiveTrainingRoster ? null : teamSeasonId,
    { mode: 'active' },
  );
  const {
    players: historicalTrainingPlayers,
    loading: historicalTrainingLoading,
  } = useHistoricalTrainingRoster(teamSeasonId, {
    enabled: Boolean(archiveTrainingRoster),
    eventId: archiveTrainingRoster ? eventId : null,
  });
  const players =
    isDemo && demo
      ? demo.players
      : archiveTrainingRoster
        ? historicalTrainingPlayers
        : livePlayers;
  const playersLoading = isDemo
    ? false
    : archiveTrainingRoster
      ? historicalTrainingLoading
      : playersLoadingLive;
  const { myAttendancePlayerIds: liveAttendancePlayerIds } = useAvailabilityPermissions({
    role: effectiveRole,
    teamSeasonId: isDemo ? null : teamSeasonId,
    viewOnlyPlayer: isViewOnlyPlayer,
  });
  const myAttendancePlayerIds = isDemo && demo ? [demo.selfPlayerId] : liveAttendancePlayerIds;
  const personalSquadStatusByMatchId = useMatchSquadStatus(
    isDemo || !event?.match_id ? [] : [event.match_id],
    myAttendancePlayerIds,
  );
  const playerId = myAttendancePlayerIds[0] ?? null;
  const { isLazPlayer: linkedPlayerIsLazLive } = useLinkedPlayerIsLaz(isDemo ? null : playerId);
  const linkedPlayerIsLaz = isDemo
    ? Boolean(players.find((p) => p.id === playerId)?.is_laz_player)
    : linkedPlayerIsLazLive;

  const isTraining = event?.kind === 'training';
  const trainingCancelCutoffPassed =
    event?.kind === 'training'
      ? isTrainingAbsenceDeadlinePassed(event.starts_at, event.training_absence_deadline_disabled)
      : false;
  const trainingCancellationAllowed = event?.kind === 'training' ? !trainingCancelCutoffPassed : false;
  const loadEvent = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError(null);

    if (isDemo) {
      const found = demo?.data.events.find((e) => e.id === eventId) ?? null;
      if (!found) {
        setError('Termin nicht gefunden.');
        setEvent(null);
        setLinkedVenue(null);
      } else {
        setEvent(found);
        setLinkedVenue(null);
      }
      setLoading(false);
      return;
    }

    let select = EVENTS_SELECT;
    let { data, error: err } = await supabase
      .from('events')
      .select(select)
      .eq('id', eventId)
      .maybeSingle();

    if (err && /venue_id|column/i.test(String(err.message ?? ''))) {
      select =
        'id, team_season_id, kind, type, match_type, opponent, is_home, location, starts_at, meeting_at, status, attendance_mode, notes, match_id, official_tournament_url, created_by, created_at, updated_at';
      const retry = await supabase.from('events').select(select).eq('id', eventId).maybeSingle();
      data = retry.data;
      err = retry.error;
    }

    if (err && /opponent_logo_url|column|schema cache/i.test(String(err.message ?? ''))) {
      select =
        'id, team_season_id, kind, type, match_type, opponent, is_home, location, venue_id, starts_at, meeting_at, status, attendance_mode, notes, match_id, official_tournament_url, fixture_status, created_by, created_at, updated_at';
      const retry = await supabase.from('events').select(select).eq('id', eventId).maybeSingle();
      data = retry.data;
      err = retry.error;
    }

    if (err) {
      setError(err.message);
      setEvent(null);
      setLinkedVenue(null);
    } else {
      const mapped = data ? mapRowToEventRow(data as EventDbRow) : null;
      setEvent(mapped);
      if (mapped?.venue_id) {
        const v = await getVenueById(mapped.venue_id);
        setLinkedVenue(v.data);
      } else {
        setLinkedVenue(null);
      }
    }
    setLoading(false);
  }, [eventId, isDemo, demo?.data.events]);

  const handleAddSingleEventToCalendar = useCallback(async () => {
    if (!event) return;

    try {
      downloadSingleEventFullCalendarIcs(event as any, {
        appBaseUrl: window.location.origin,
      });
    } catch (error) {
      console.error('Event ICS download failed', error, event);
      alert(
        'Kalender-Fehler: ' +
          ((error as { message?: string })?.message ?? String(error)),
      );
      setCalendarActionError('Kalenderdatei konnte nicht erstellt werden.');
    }
  }, [event]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const isFinishedMatchEvent = useMemo(() => {
    if (!event) return false;
    const t = safeText(event.type).toLowerCase();
    if (t !== 'game' || !event.match_id) return false;
    // Demo: beendete lokale Live-Session zählt wie ein abgeschlossener Termin (DEMO.2F).
    if (isDemo && getDemoMatchStatus(event.match_id) === 'finished') return true;
    return event.status === 'finished';
  }, [event, isDemo, demo?.liveRuntimeVersion]);

  const oefbSource = useOefbLiveReport(event?.match_id ?? null, !isDemo && isFinishedMatchEvent);

  useEffect(() => {
    if (isDemo) {
      if (isFinishedMatchEvent && event?.match_id) {
        const lite = getDemoMatchLite(event.match_id);
        setMatchRowLite({
          id: event.match_id,
          status: lite?.status ?? 'finished',
          score_home: lite?.score_home ?? null,
          score_away: lite?.score_away ?? null,
          location: event.location,
          period_scores: event.match_id.endsWith('matchstveit')
            ? { p1: { h: 1, a: 0 }, p2: { h: 0, a: 1 }, p3: { h: 2, a: 0 } }
            : event.match_id.endsWith('matchlangenrohr')
              ? { p1: { h: 0, a: 1 }, p2: { h: 1, a: 0 }, p3: { h: 0, a: 0 } }
              : null,
          live_elapsed_seconds: null,
          planned_match_minutes: null,
        });
        // DEMO.2F: Ticker-Ereignisse der lokalen Live-Session (leer für Katalog-Spiele)
        setMatchEvents(getDemoLiveEventRows(event.match_id));
        setMatchError(null);
        setMatchLoading(false);
      }
      return;
    }
    if (!isFinishedMatchEvent || !event?.match_id) return;
    let cancelled = false;
    setMatchLoading(true);
    setMatchError(null);
    const mid = event.match_id;
    (async () => {
      const res = await fetchMatchById(mid);
      if (cancelled) return;
      if (res.error) {
        setMatchRowLite(null);
        setMatchEvents([]);
        setMatchError(res.error);
        setMatchLoading(false);
        return;
      }
      const row = res.data;
      setMatchRowLite(
        row
          ? {
              id: row.id,
              status: row.status ?? null,
              score_home: row.score_home ?? null,
              score_away: row.score_away ?? null,
              location: row.location ?? null,
              period_scores: row.period_scores ?? null,
              live_elapsed_seconds: row.live_elapsed_seconds ?? null,
              planned_match_minutes: row.planned_match_minutes ?? null,
            }
          : null,
      );

      const { data, error } = await supabase
        .from('match_events')
        .select('id, match_id, type, minute, period, player_id, created_at, payload')
        .eq('match_id', mid)
        .order('minute', { ascending: true, nullsFirst: true })
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (error) {
        setMatchEvents([]);
        setMatchError(error.message);
        setMatchLoading(false);
        return;
      }
      setMatchEvents((data ?? []) as MatchEventRow[]);
      setMatchLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [event, isFinishedMatchEvent, isDemo]);

  useEffect(() => {
    if (isDemo || !event?.match_id || event.kind !== 'match' || !canTrainerManageEvent) {
      setMatchMinPlaytime(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const res = await fetchMatchById(event.match_id!);
      if (cancelled) return;
      if (res.data) {
        setMatchMinPlaytime({
          plannedMinutes: res.data.planned_match_minutes ?? DEFAULT_PLANNED_MATCH_MINUTES,
          enabled: Boolean(res.data.minimum_playtime_enabled),
          minutes: res.data.minimum_playtime_minutes ?? DEFAULT_MINIMUM_PLAYTIME_MINUTES,
        });
      } else {
        setMatchMinPlaytime(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [event?.match_id, event?.kind, canTrainerManageEvent]);

  useEffect(() => {
    if (isDemo || !isFinishedMatchEvent || !event?.match_id) return;
    let cancelled = false;
    setLineupLoading(true);
    setLineupError(null);
    (async () => {
      const [lineupRes, benchRes, kickoffIds] = await Promise.all([
        supabase.from('match_lineup').select('player_id, slot').eq('match_id', event.match_id!),
        supabase.from('match_bench').select('player_id').eq('match_id', event.match_id!),
        fetchKickoffLineupPlayerIds(event.match_id!),
      ]);
      if (cancelled) return;
      if (lineupRes.error) {
        setLineupRows([]);
        setBenchRows([]);
        setLineupError(lineupRes.error.message);
        setLineupLoading(false);
        return;
      }
      if (benchRes.error) {
        setLineupRows((lineupRes.data ?? []) as Array<{ player_id: string | null; slot: string | null }>);
        setBenchRows([]);
        setLineupError(benchRes.error.message);
        setLineupLoading(false);
        return;
      }
      setLineupRows((lineupRes.data ?? []) as Array<{ player_id: string | null; slot: string | null }>);
      setBenchRows((benchRes.data ?? []) as Array<{ player_id: string | null }>);
      setKickoffPlayerIds(kickoffIds ?? []);
      setLineupLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [event?.match_id, isFinishedMatchEvent, attendanceRevision]);

  const recomputeTotalsFromMatchEvents = useCallback((rows: MatchEventRow[]) => countStadiumGoalsFromMatchEventRows(rows), []);

  const parsedDbPeriodScores = useMemo(
    () => (isFinishedMatchEvent ? parsePeriodScores(matchRowLite?.period_scores) : null),
    [isFinishedMatchEvent, matchRowLite?.period_scores],
  );

  const periodLine = useMemo(() => {
    if (!matchRowLite) return null;
    try {
      const fromDb = parsePeriodScores(matchRowLite.period_scores);
      if (fromDb) return formatPeriodScoresBracket(fromDb);
      const engineLike = matchEvents
        .map((r) => {
          const ts = Math.max(0, Math.floor(Number(r.minute ?? 0) || 0));
          const type = String(r.type ?? '').trim();
          if (type === 'kickoff') return { id: r.id, type: 'start' as const, timestamp: ts, playerId: undefined };
          if (type === 'final_whistle') return { id: r.id, type: 'end' as const, timestamp: ts, playerId: undefined };
          if (type === 'period_start') return { id: r.id, type: 'resume' as const, timestamp: ts, playerId: undefined };
          if (type === 'period_end') return { id: r.id, type: 'pause' as const, timestamp: ts, playerId: undefined };
          const gEngine = normalizeMatchEventGoalType(r.type);
          if (gEngine === 'goal_away')
            return {
              id: r.id,
              type: 'goal_away' as const,
              timestamp: ts,
              playerId: r.player_id ?? undefined,
            };
          if (gEngine === 'goal')
            return { id: r.id, type: 'goal' as const, timestamp: ts, playerId: r.player_id ?? undefined };
          const tl = String(type).trim().toLowerCase();
          if (tl === 'sub_out' || tl === 'substitution_out')
            return { id: r.id, type: 'sub_out' as const, timestamp: ts, playerId: r.player_id ?? undefined };
          if (tl === 'sub_in' || tl === 'substitution_in')
            return { id: r.id, type: 'sub_in' as const, timestamp: ts, playerId: r.player_id ?? undefined };
          return null;
        })
        .filter(Boolean) as MatchEngineEvent[];
      if (engineLike.length === 0) return null;
      return buildPauseDelimitedPeriodScoreLine(engineLike, true);
    } catch {
      return null;
    }
  }, [matchEvents, matchRowLite]);

  /** Abgeschlossene Spiele: vollständige Abschnitte in DB → Endstand kommt aus Summe Abschnitte, nicht aus match_events. */
  const hasManualPeriodScores = Boolean(parsedDbPeriodScores);

  useEffect(() => {
    if (!reportEditOpen) return;
    const ps = matchRowLite?.period_scores;
    if (ps && typeof ps === 'object') {
      const o = ps as Record<string, unknown>;
      const fromPair = (k: string): [string, string] | null => {
        const v = o[k];
        if (!v || typeof v !== 'object') return null;
        const p = v as { h?: unknown; a?: unknown };
        const h = p.h;
        const a = p.a;
        if (h === undefined && a === undefined) return null;
        return [String(h ?? '0'), String(a ?? '0')];
      };
      const a = fromPair('p1');
      const b = fromPair('p2');
      const c = fromPair('p3');
      if (a && b && c) {
        setP1h(a[0]);
        setP1a(a[1]);
        setP2h(b[0]);
        setP2a(b[1]);
        setP3h(c[0]);
        setP3a(c[1]);
        return;
      }
      const legacyH = (key: string) => (o[key] !== undefined && o[key] !== null ? String(o[key]) : '');
      if (legacyH('p1h') !== '' || legacyH('p1a') !== '') {
        setP1h(legacyH('p1h'));
        setP1a(legacyH('p1a'));
        setP2h(legacyH('p2h'));
        setP2a(legacyH('p2a'));
        setP3h(legacyH('p3h'));
        setP3a(legacyH('p3a'));
        return;
      }
    }
    const match = /\((\d+):(\d+)\s*\|\s*(\d+):(\d+)\s*\|\s*(\d+):(\d+)\)/.exec(periodLine ?? '');
    if (!match) return;
    setP1h(match[1] ?? '');
    setP1a(match[2] ?? '');
    setP2h(match[3] ?? '');
    setP2a(match[4] ?? '');
    setP3h(match[5] ?? '');
    setP3a(match[6] ?? '');
  }, [periodLine, reportEditOpen, matchRowLite?.period_scores]);

  // Viewing a report must never rewrite its saved/imported score from an empty or partial ticker.
  // Explicit trainer edits continue to synchronize scores in syncScoreFromEvents below.

  useEffect(() => {
    if (isDemo) {
      setMatchLinkBusy(false);
      setMatchLinkError(null);
      return;
    }
    if (!event || event.kind !== 'match' || event.status === 'canceled' || !canTrainerManageEvent || event.match_id) {
      setMatchLinkBusy(false);
      setMatchLinkError(null);
      return;
    }
    const fs = String(event.fixture_status ?? '').trim().toLowerCase();
    if (fs === 'open' || fs === 'agreed') {
      setMatchLinkBusy(false);
      setMatchLinkError(null);
      return;
    }
    const ts = event.team_season_id;
    if (!ts) return;

    let cancelled = false;
    setMatchLinkBusy(true);
    setMatchLinkError(null);

    const evId = event.id;
    (async () => {
      const starts = new Date(event.starts_at);
      if (Number.isNaN(starts.getTime())) {
        if (!cancelled) {
          setMatchLinkError('Ungültiges Spiel-Datum.');
          setMatchLinkBusy(false);
        }
        return;
      }
      const y = starts.getFullYear();
      const mo = String(starts.getMonth() + 1).padStart(2, '0');
      const da = String(starts.getDate()).padStart(2, '0');
      const matchDate = `${y}-${mo}-${da}`;
      const hh = String(starts.getHours()).padStart(2, '0');
      const mi = String(starts.getMinutes()).padStart(2, '0');
      const matchTime = `${hh}:${mi}`;

      const { matchId, error: createErr } = await upsertMatchForSetup({
        matchId: null,
        teamSeasonId: ts,
        opponent: event.opponent ?? '',
        matchDate,
        matchTime,
        locationNote: event.location ?? '',
      });
      if (cancelled) return;
      if (createErr || !matchId) {
        setMatchLinkError(createErr ?? 'Spiel konnte nicht angelegt werden.');
        setMatchLinkBusy(false);
        return;
      }
      const { error: linkErr } = await supabase.from('events').update({ match_id: matchId }).eq('id', evId);
      if (cancelled) return;
      if (linkErr) {
        setMatchLinkError(linkErr.message);
        setMatchLinkBusy(false);
        return;
      }
      setEvent((prev) => (prev && prev.id === evId ? { ...prev, match_id: matchId } : prev));
      setMatchLinkBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    event?.id,
    event?.kind,
    event?.status,
    event?.match_id,
    event?.team_season_id,
    event?.starts_at,
    event?.opponent,
    event?.location,
    canTrainerManageEvent,
    isDemo,
  ]);

  useEffect(() => {
    const loadRsvp = async () => {
      if (!eventId || !playerId) {
        setRsvpStatus(null);
        setLoadingRsvp(false);
        return;
      }
      if (isDemo && demo) {
        const byPlayer =
          demo.getAttendanceByEventIds([eventId])[eventId]?.availabilityByPlayerId ?? {};
        const st = byPlayer[playerId.toLowerCase()] ?? byPlayer[playerId] ?? null;
        if (st === 'yes' || st === 'no' || st === 'sick' || st === 'injured' || st === 'other_team_training' || st === 'external_training') {
          setRsvpStatus(st);
        } else {
          setRsvpStatus(null);
        }
        setLoadingRsvp(false);
        return;
      }
      setLoadingRsvp(true);
      const { data, error: err } = await supabase
        .from('event_attendance')
        .select('status')
        .eq('event_id', eventId)
        .eq('player_id', playerId)
        .maybeSingle();

      if (!err && data) {
        const st = String(data.status ?? '').toLowerCase();
        if (st === 'yes' || st === 'no' || st === 'sick' || st === 'injured' || st === 'other_team_training' || st === 'external_training') {
          setRsvpStatus(st as 'yes' | 'no' | 'sick' | 'injured' | 'external_training');
        } else {
          setRsvpStatus(null);
        }
      } else {
        setRsvpStatus(null);
      }
      setLoadingRsvp(false);
    };
    loadRsvp();
  }, [eventId, playerId, isDemo, demo]);

  const loadEventAttendance = useCallback(async () => {
    if (!eventId || !canTrainerViewEvent) {
      setEventAttendanceByPlayerId({});
      setEventAttendanceReasonByPlayerId({});
      setLoadingEventAttendance(false);
      return;
    }
    setLoadingEventAttendance(true);
    if (isDemo && demo) {
      const byPlayer =
        demo.getAttendanceByEventIds([eventId])[eventId]?.availabilityByPlayerId ?? {};
      const normalized: Record<string, 'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training'> = {};
      for (const [pid, st] of Object.entries(byPlayer)) {
        if (st === 'yes' || st === 'no' || st === 'sick' || st === 'injured' || st === 'other_team_training' || st === 'external_training') {
          normalized[pid.toLowerCase()] = st;
        }
      }
      setEventAttendanceByPlayerId(normalized);
      setEventAttendanceReasonByPlayerId({});
      setLoadingEventAttendance(false);
      return;
    }
    const { data, error: err } = await supabase
      .from('event_attendance')
      .select('player_id, status, note')
      .eq('event_id', eventId);
    if (!err && data) {
        const notes: Record<string, string> = {};
        const byPlayer: Record<string, 'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training'> = {};
        for (const row of data as { player_id: string; status: string; note?: string }[]) {
          const pid = (row.player_id ?? '').toLowerCase();
          const st = String(row.status ?? '').toLowerCase();
          if (row.note) notes[pid] = row.note;
          if (st === 'yes' || st === 'no' || st === 'sick' || st === 'injured' || st === 'other_team_training' || st === 'external_training') {
            byPlayer[pid] = st as 'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training';
          }
        }
        setEventAttendanceByPlayerId(byPlayer);
        setEventAttendanceReasonByPlayerId(notes);
      } else {
        setEventAttendanceByPlayerId({});
        setEventAttendanceReasonByPlayerId({});
      }
    setLoadingEventAttendance(false);
  }, [eventId, canTrainerViewEvent, isDemo, demo]);

  useEffect(() => {
    loadEventAttendance();
  }, [loadEventAttendance]);

  const handleRsvp = useCallback(
    async (status: 'yes' | 'no' | 'sick' | 'injured' | 'other_team_training' | 'external_training', _reason?: string) => {
      const shouldResetToOpen = rsvpStatus === status && status !== 'other_team_training';
      console.log('[ATTENDANCE FLOW] handleRsvp invoked', {
        caller: 'EventDetailPage.handleRsvp',
        table: isDemo ? 'demo-local' : 'event_attendance',
        eventId,
        status,
        action: shouldResetToOpen ? 'reset-to-open' : 'set-status',
        effectiveRole,
      });
      let resolvedPlayerId = playerId ?? null;
      if (!eventId) return;

      if (isDemo && demo) {
        if (!resolvedPlayerId) resolvedPlayerId = demo.selfPlayerId;
        if (shouldResetToOpen) {
          demo.setDemoAttendance(eventId, resolvedPlayerId, null);
          setRsvpStatus(null);
          setEventAttendanceByPlayerId((prev) => {
            const next = { ...prev };
            delete next[(resolvedPlayerId ?? '').toLowerCase()];
            return next;
          });
          setAttendanceModalOpen(false);
          setCancelReason('');
          await loadEventAttendance();
          return;
        }
        if (status === 'external_training' && event?.kind === 'training') {
          const p = players.find((x) => x.id === resolvedPlayerId);
          if (!p?.is_laz_player) return;
        }
        demo.setDemoAttendance(eventId, resolvedPlayerId, status);
        setRsvpStatus(status);
        setEventAttendanceByPlayerId((prev) => ({
          ...prev,
          [(resolvedPlayerId ?? '').toLowerCase()]: status,
        }));
        setAttendanceModalOpen(false);
        setCancelReason('');
        await loadEventAttendance();
        return;
      }

      if (!resolvedPlayerId) {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes?.user?.id;
        if (uid) {
          const byGuardian = await supabase.from('player_guardians').select('player_id').eq('user_id', uid);
          if (!byGuardian.error && byGuardian.data?.length) resolvedPlayerId = byGuardian.data[0].player_id;
          if (!resolvedPlayerId) {
            const byPlayer = await supabase.from('player_users').select('player_id').eq('user_id', uid);
            if (!byPlayer.error && byPlayer.data?.length) resolvedPlayerId = byPlayer.data[0].player_id;
          }
        }
      }
      if (!resolvedPlayerId) return;

      if (shouldResetToOpen) {
        const result = await supabase
          .from('event_attendance')
          .delete()
          .eq('event_id', eventId)
          .eq('player_id', resolvedPlayerId);
        if (result.error) return;
        setRsvpStatus(null);
        setEventAttendanceByPlayerId((prev) => {
          const next = { ...prev };
          delete next[(resolvedPlayerId ?? '').toLowerCase()];
          return next;
        });
        setAttendanceModalOpen(false);
        setCancelReason('');
        await loadEventAttendance();
        return;
      }

      if (status === 'external_training' && event?.kind === 'training') {
        const { data: lazRow, error: lazErr } = await supabase
          .from('players')
          .select('is_laz_player')
          .eq('id', resolvedPlayerId)
          .maybeSingle();
        if (lazErr || !lazRow?.is_laz_player) return;
      }

      const payload = {
        event_id: eventId,
        player_id: resolvedPlayerId,
        status,
        note: status === 'other_team_training' ? (_reason?.trim() || null) : null,
      };
      console.log('[ATTENDANCE FLOW] upsert request', {
        table: 'event_attendance',
        onConflict: 'event_id,player_id',
        payload,
        payloadKeys: Object.keys(payload),
      });
      const result = await upsertEventAttendanceMinimal(supabase, payload);

      if (result.error) return;
      setRsvpStatus(status);
      setEventAttendanceByPlayerId((prev) => ({ ...prev, [(resolvedPlayerId ?? '').toLowerCase()]: status }));
      setAttendanceModalOpen(false);
      setCancelReason('');
      await loadEventAttendance();
    },
    [eventId, playerId, rsvpStatus, effectiveRole, loadEventAttendance, event?.kind, isDemo, demo, players]
  );

  /** Trainer/Admin: RSVP für einen beliebigen Spieler des Teams setzen. */
  const handleTrainerRsvp = useCallback(
    async (targetPlayerId: string, status: 'yes' | 'no') => {
      const pidKey = (targetPlayerId ?? '').toLowerCase();
      const shouldResetToOpen = eventAttendanceByPlayerId[pidKey] === status;
      console.log('[ATTENDANCE FLOW] handleTrainerRsvp invoked', {
        caller: 'EventDetailPage.handleTrainerRsvp',
        table: isDemo ? 'demo-local' : 'event_attendance',
        eventId,
        targetPlayerId,
        status,
        action: shouldResetToOpen ? 'reset-to-open' : 'set-status',
      });
      if (!eventId || !canTrainerManageEvent) return;

      if (isDemo && demo) {
        demo.setDemoAttendance(eventId, targetPlayerId, shouldResetToOpen ? null : status);
        setEventAttendanceByPlayerId((prev) => {
          const next = { ...prev };
          if (shouldResetToOpen) delete next[pidKey];
          else next[pidKey] = status;
          return next;
        });
        await loadEventAttendance();
        return;
      }

      if (shouldResetToOpen) {
        const result = await supabase
          .from('event_attendance')
          .delete()
          .eq('event_id', eventId)
          .eq('player_id', targetPlayerId);
        if (result.error) return;
        setEventAttendanceByPlayerId((prev) => {
          const next = { ...prev };
          delete next[pidKey];
          return next;
        });
        await loadEventAttendance();
        return;
      }

      const payload = {
        event_id: eventId,
        player_id: targetPlayerId,
        status,
      };
      console.log('[ATTENDANCE FLOW] trainer upsert request', {
        table: 'event_attendance',
        onConflict: 'event_id,player_id',
        payload,
        payloadKeys: Object.keys(payload),
      });
      const result = await upsertEventAttendanceMinimal(supabase, payload);
      if (result.error) return;
      setEventAttendanceByPlayerId((prev) => ({ ...prev, [pidKey]: status }));
      await loadEventAttendance();
    },
    [eventId, canTrainerManageEvent, eventAttendanceByPlayerId, loadEventAttendance, isDemo, demo]
  );

  const getMatchRsvpDisplay = useCallback(
    (pid: string) => {
      const player = players.find((p) => p.id.toLowerCase() === (pid ?? '').toLowerCase());
      const raw = eventAttendanceByPlayerId[(pid ?? '').toLowerCase()];
      return resolveMatchEventRsvpStatus(
        raw,
        player ? playerAvailabilityFromItem(player) : null,
        event?.starts_at ?? null,
      );
    },
    [eventAttendanceByPlayerId, event?.starts_at, players],
  );

  const eventRsvpCounts = useMemo(() => matchScheduleCardCounts({
    rosterPlayerIds: players.map(player => player.id),
    availabilityByPlayerId: eventAttendanceByPlayerId,
    playerAvailabilityById: buildPlayerAvailabilityMap(players),
    startsAtIso: event?.starts_at,
  }), [players, eventAttendanceByPlayerId, event?.starts_at]);

  const getAttendanceStatus = useCallback(
    (pid: string): 'yes' | 'no' | null => {
      const display = getMatchRsvpDisplay(pid);
      if (display === 'yes') return 'yes';
      if (
        display === 'no' ||
        display === 'sick' ||
        display === 'injured' ||
        display === 'external_training'
      ) {
        return 'no';
      }
      return null;
    },
    [getMatchRsvpDisplay],
  );

  const saveMatchAttendance = async (targetPlayerId: string, next: TrainingAttendanceStatus) => {
    if (!eventId || !canTrainerManageEvent) return;
    const pid = targetPlayerId.toLowerCase();
    const key = `${eventId}:${pid}`;
    if (matchAttendanceInFlight.current.has(key)) return;
    matchAttendanceInFlight.current.add(key);
    setMatchAttendancePending(previous => new Set(previous).add(key));

    try {
      const status = trainingAttendanceToDb(next);
      if (isDemo && demo) {
        demo.setDemoAttendance(eventId, targetPlayerId, status);
      } else {
        const result = status === null
          ? await supabase.from('event_attendance').delete().eq('event_id', eventId).eq('player_id', targetPlayerId)
          : await upsertEventAttendanceMinimal(supabase, { event_id: eventId, player_id: targetPlayerId, status, note: null });
        if (result.error) throw result.error;
      }
      if (currentAttendanceEvent.current !== eventId) return;
      setEventAttendanceByPlayerId(previous => {
        const updated = { ...previous };
        if (status === null) delete updated[pid];
        else updated[pid] = status;
        return updated;
      });
      setMatchAttendanceErrors(previous => {
        const updated = new Set(previous);
        updated.delete(key);
        return updated;
      });
    } catch {
      if (currentAttendanceEvent.current === eventId) {
        setMatchAttendanceErrors(previous => new Set(previous).add(key));
      }
    } finally {
      matchAttendanceInFlight.current.delete(key);
      setMatchAttendancePending(previous => {
        const updated = new Set(previous);
        updated.delete(key);
        return updated;
      });
    }
  };

  const getTrainingAttendanceStatus = useCallback(
    (pid: string): TrainingAttendanceStatus => {
      const player = players.find((p) => p.id.toLowerCase() === (pid ?? '').toLowerCase());
      return resolveTrainingAttendanceStatus(
        eventAttendanceByPlayerId[(pid ?? '').toLowerCase()],
        {
          eventStartsAtIso: event?.starts_at ?? null,
          player: player ? playerAvailabilityFromItem(player) : null,
        },
      );
    },
    [eventAttendanceByPlayerId, event?.starts_at, players],
  );

  const handleTrainerTrainingStatus = useCallback(
    async (targetPlayerId: string, next: TrainingAttendanceStatus, note?: string) => {
      if (!eventId || !canTrainerManageEvent) return;
      const pidKey = (targetPlayerId ?? '').toLowerCase();
      const dbStatus = trainingAttendanceToDb(next);

      if (isDemo && demo) {
        demo.setDemoAttendance(eventId, targetPlayerId, dbStatus);
        if (dbStatus === null) {
          setEventAttendanceByPlayerId((prev) => {
            const n = { ...prev };
            delete n[pidKey];
            return n;
          });
        } else {
          setEventAttendanceByPlayerId((prev) => ({ ...prev, [pidKey]: dbStatus }));
        }
        await loadEventAttendance();
        return;
      }

      if (dbStatus === null) {
        const del = await supabase
          .from('event_attendance')
          .delete()
          .eq('event_id', eventId)
          .eq('player_id', targetPlayerId);
        if (del.error) return;
        setEventAttendanceByPlayerId((prev) => {
          const n = { ...prev };
          delete n[pidKey];
          return n;
        });
      } else {
        const result = await upsertEventAttendanceMinimal(supabase, {
          event_id: eventId,
          player_id: targetPlayerId,
          status: dbStatus,
          note: next === 'other_team' ? (note ?? null) : null,
        });
        if (result.error) return;
        setEventAttendanceByPlayerId((prev) => ({ ...prev, [pidKey]: dbStatus }));
      }
      await loadEventAttendance();
    },
    [eventId, canTrainerManageEvent, loadEventAttendance, isDemo, demo],
  );

  const onEditOpponentLogoUrlChange = useCallback((url: string | null) => {
    setEditOpponentLogoUrl(url);
  }, []);

  const openEditModal = useCallback(async (e: EventRow) => {
    if (isDemo) {
      alert('In der Demo nicht verfügbar');
      return;
    }
    const parsedLocation = splitCombinedLocation(e.location ?? '');
    const noteFields = parseEditableNotes(e.notes);
    setEditEvent(e);
    setEditOpponent(e.opponent ?? '');
    setEditOpponentLogoUrl(
      e.opponent_logo_url && !isPlaceholderLogoUrl(e.opponent_logo_url)
        ? e.opponent_logo_url
        : null,
    );
    setEditLogoUploadError(null);
    setEditClubId(null);
    setEditSheetEventType((e.type === 'other' ? 'other' : 'event') as 'event' | 'other');
    setEditTitle(noteFields.title);
    setEditDateTime(utcIsoToViennaDateTimeLocal(e.starts_at));
    setReschedulePushExtra('');
    setEditEndTime(noteFields.endTime);
    setEditLocation(parsedLocation.place);
    setEditLocationAddress(parsedLocation.address);
    setEditMeetupAt(utcIsoToViennaTimeHHmm(e.meeting_at ?? ''));
    setEditDetails(noteFields.details);
    setEditTrainingDeadlineDisabled(e.training_absence_deadline_disabled ?? false);
    setEditFacilitySelection({ fieldId: null, zoneId: null });
    setEditAssignment(null);
    setEditUseExternalLocation(false);
    setEditError(null);
    setEditModalOpen(true);
    void resolveClubIdForTeamSeason(e.team_season_id).then((res) => {
      setEditClubId(res.clubId);
    });
    const assignmentRes = await getAssignmentForEvent(e.id);
    if (assignmentRes.error) {
      setEditError(assignmentRes.error);
      return;
    }
    setEditAssignment(assignmentRes.data);
    setEditFacilitySelection({
      fieldId: assignmentRes.data?.field_id ?? null,
      zoneId: assignmentRes.data?.zone_id ?? null,
    });
    if ((e.kind === 'training' || (e.kind === 'match' && e.is_home === true)) && !assignmentRes.data && !e.venue_id) {
      setEditUseExternalLocation(true);
    }
    if (e.venue_id) {
      const v = await getVenueById(e.venue_id);
      setEditVenue(v.data);
      if (v.data) {
        setEditLocation(v.data.name);
        const addr = [
          v.data.address,
          [v.data.postal_code, v.data.city].filter(Boolean).join(' '),
        ]
          .filter(Boolean)
          .join(', ');
        setEditLocationAddress(addr);
      }
    } else {
      setEditVenue(null);
    }
  }, [isDemo]);

  const closeEditModal = useCallback(() => {
    setEditModalOpen(false);
    setEditEvent(null);
    setEditOpponent('');
    setEditOpponentLogoUrl(null);
    setEditClubId(null);
    setEditLogoUploadError(null);
    setEditSheetEventType('event');
    setEditTitle('');
    setEditDateTime('');
    setReschedulePushExtra('');
    setEditEndTime('');
    setEditLocation('');
    setEditLocationAddress('');
    setEditVenue(null);
    setEditFacilitySelection({ fieldId: null, zoneId: null });
    setEditAssignment(null);
    setEditUseExternalLocation(false);
    setEditMeetupAt('');
    setEditDetails('');
    setEditError(null);
  }, []);

  const handleEditSubmit = useCallback(async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!editEvent) return;
    if (isDemo) {
      setEditError('In der Demo nicht verfügbar');
      alert('In der Demo nicht verfügbar');
      return;
    }
    const writable = await assertTeamSeasonWritable(editEvent.team_season_id);
    if (!writable.ok) {
      setEditError(writable.message);
      return;
    }
    const startsAt = parseViennaDateTimeLocalToUtcIso((editDateTime ?? '').trim());
    if (!startsAt) {
      setEditError('Ungültiges Datumsformat.');
      return;
    }
    if (editEvent.kind === 'tournament' && eventStartMinuteChanged(editEvent.starts_at, startsAt)) {
      try {
        const slots = await eventSaveTask('Turnierstatus prüfen', fetchTournamentMatchSlots(editEvent.id));
        if (slots.error || !tournamentCanBeCanceled(editEvent.status, slots.data)) throw new Error(slots.error || 'Ein bereits gestartetes oder abgesagtes Turnier kann nicht verschoben werden.');
      } catch (checkError) {
        setEditError(checkError instanceof Error ? checkError.message : 'Turnierstatus konnte nicht geprüft werden.');
        return;
      }
    }
    if (editEvent.kind === 'match' && editEvent.match_id && eventStartMinuteChanged(editEvent.starts_at, startsAt)) {
      if (editEvent.status !== 'upcoming') {
        setEditError('Ein gestartetes oder abgeschlossenes Spiel kann nicht verschoben werden.');
        return;
      }
      const { data: linkedMatch, error: matchReadError } = await supabase.from('matches')
        .select('status, live_is_running, live_started_at').eq('id', editEvent.match_id).maybeSingle();
      if (matchReadError || !linkedMatch || linkedMatch.status !== 'upcoming' || linkedMatch.live_is_running || linkedMatch.live_started_at) {
        setEditError('Spielstatus konnte nicht geprüft werden oder das Spiel wurde bereits gestartet.');
        return;
      }
    }
    const needsInternalAssignment =
      !editIsHallTraining && !editIsExternalLocation &&
      (editEvent.kind === 'training' || (editEvent.kind === 'match' && editEvent.is_home === true));
    if (needsInternalAssignment && !editVenue?.id) {
      setEditError('Bitte eine freigegebene Sportanlage auswählen.');
      return;
    }
    if (needsInternalAssignment && !editFacilitySelection.fieldId) {
      setEditError('Bitte einen konkreten Platz auswählen.');
      return;
    }
    setSavingEdit(true);
    let eventPersisted = false;
    try {
    setEditError(null);
    const locationVal =
      editIsExternalLocation || !editVenue
        ? combineLocationParts(editLocation, editLocationAddress)
        : locationTextFromVenue(editVenue);
    const meetupRaw = (editMeetupAt ?? '').trim();
    const meetingAt = meetupRaw ? meetupUtcIsoOnViennaEventDay(startsAt, meetupRaw) : null;

    const payload: Record<string, unknown> = {
      starts_at: startsAt,
      meeting_at: meetingAt,
      location: locationVal,
      venue_id: editIsExternalLocation ? null : editVenue?.id ?? null,
      opponent: (editOpponent ?? '').trim() || null,
    };
    eventPersisted = true;
    if (editEvent.kind === 'match') {
      const logo =
        editOpponentLogoUrl && !isPlaceholderLogoUrl(editOpponentLogoUrl)
          ? editOpponentLogoUrl.trim()
          : null;
      payload.opponent_logo_url = logo;
    }
    if (editEvent.kind === 'event') {
      payload.type = editSheetEventType;
      const notesParts: string[] = [];
      const title = (editTitle ?? '').trim();
      const end = (editEndTime ?? '').trim();
      const details = (editDetails ?? '').trim();
      if (title) notesParts.push(title);
      if (end) notesParts.push(`Ende: ${end} Uhr`);
      if (details) notesParts.push(details);
      payload.notes = notesParts.length > 0 ? notesParts.join(' · ') : null;
      payload.opponent = title || null;
    }
    if (editEvent.kind === 'tournament') {
      payload.type = 'tournament';
      payload.opponent = null;
      payload.is_home = null;
      payload.match_type = null;
      const notesParts: string[] = [];
      const title = (editTitle ?? '').trim();
      const end = (editEndTime ?? '').trim();
      const details = (editDetails ?? '').trim();
      if (title) notesParts.push(title);
      if (end) notesParts.push(`Ende: ${end} Uhr`);
      if (details) notesParts.push(details);
      payload.notes = notesParts.length > 0 ? notesParts.join(' · ') : null;
    }
    if (editEvent.kind === 'training') {
      payload.training_absence_deadline_disabled = editTrainingDeadlineDisabled;
      payload.opponent = null;
      const notesParts: string[] = [];
      const title = (editTitle ?? '').trim();
      const end = (editEndTime ?? '').trim();
      const details = (editDetails ?? '').trim();
      if (title) notesParts.push(title);
      if (end) notesParts.push(`Ende: ${end} Uhr`);
      if (details) notesParts.push(details);
      payload.notes = notesParts.length > 0 ? notesParts.join(' · ') : null;
    }
    console.log('saved event kind', editEvent.kind);
    let error: { message?: string } | null = null;
    const firstTry = await eventSaveTask('Termindaten speichern', supabase.from('events').update(payload).eq('id', editEvent.id));
    error = firstTry.error;

    // Fallback: Manche Deployments haben die Spalte noch nicht im Schema-Cache.
    // Dann speichern wir ohne dieses Feld, statt den gesamten Save zu blockieren.
    if (
      error &&
      editEvent.kind === 'training' &&
      String(error.message ?? '').includes('training_absence_deadline_disabled')
    ) {
      const { training_absence_deadline_disabled: _ignored, ...payloadWithoutTrainingFlag } = payload as Record<
        string,
        unknown
      >;
      const retry = await eventSaveTask('Termindaten speichern', supabase.from('events').update(payloadWithoutTrainingFlag).eq('id', editEvent.id));
      error = retry.error;
    }

    if (error && /venue_id|column/i.test(String(error.message ?? ''))) {
      const { venue_id: _ignoredVenue, ...withoutVenue } = payload;
      const retryVenue = await eventSaveTask('Termindaten speichern', supabase.from('events').update(withoutVenue).eq('id', editEvent.id));
      error = retryVenue.error;
    }

    if (error && /opponent_logo_url|column|schema cache/i.test(String(error.message ?? ''))) {
      const { opponent_logo_url: _ignoredLogo, ...withoutLogo } = payload;
      const retryLogo = await eventSaveTask('Termindaten speichern', supabase.from('events').update(withoutLogo).eq('id', editEvent.id));
      error = retryLogo.error;
    }

    if (!error && editEvent.kind === 'tournament') {
      const saved = await eventSaveTask('Gespeicherten Turniertermin prüfen', supabase.from('events').select('id,starts_at,meeting_at,location').eq('id', editEvent.id).maybeSingle());
      if (saved.error || !saved.data || tournamentChangeNotice({ starts_at: startsAt, meeting_at: meetingAt, location: locationVal }, saved.data, editTitle)) {
        error = { message: saved.error?.message || 'Die Änderung konnte nicht als gespeichert bestätigt werden. Es wurde keine Änderungsnachricht versendet. Bitte neu laden.' };
      }
    }
    if (error) {
      setEditError(error.message ?? 'Speichern fehlgeschlagen.');
      setSavingEdit(false);
      return;
    }

    if (editEvent.kind === 'match') {
      const logo =
        editOpponentLogoUrl && !isPlaceholderLogoUrl(editOpponentLogoUrl)
          ? editOpponentLogoUrl.trim()
          : null;
      const oppName = (editOpponent ?? '').trim() || editEvent.opponent || '';
      const previousLogo = editEvent.opponent_logo_url && !isPlaceholderLogoUrl(editEvent.opponent_logo_url) ? editEvent.opponent_logo_url.trim() : null;
      if (oppName && (logo !== previousLogo || oppName !== (editEvent.opponent ?? '').trim())) {
        await eventSaveTask('Gegnerlogo synchronisieren', setOpponentLogoForSeason({
          teamSeasonId: editEvent.team_season_id,
          opponentName: oppName,
          logoUrl: logo,
        }));
      }
      setEditOpponentLogoUrl(logo);
    }

    if (editEvent.kind === 'training' || (editEvent.kind === 'match' && editEvent.is_home === true)) {
      const notesForEndsAt =
        editEvent.kind === 'training' || editEvent.kind === 'event' || editEvent.kind === 'tournament'
          ? (payload.notes as string | null | undefined) ?? editEvent.notes ?? null
          : editEvent.notes ?? null;
      const previousPayload: Record<string, unknown> = {
        starts_at: editEvent.starts_at,
        meeting_at: editEvent.meeting_at,
        location: editEvent.location,
        venue_id: editEvent.venue_id ?? null,
        opponent: editEvent.opponent,
      };
      if (editEvent.kind === 'event' || editEvent.kind === 'training' || editEvent.kind === 'tournament') {
        previousPayload.notes = editEvent.notes ?? null;
      }
      if (editEvent.kind === 'training') {
        previousPayload.training_absence_deadline_disabled = editEvent.training_absence_deadline_disabled ?? null;
      }
      if (editIsHallTraining || editIsExternalLocation) {
        if (editAssignment?.id) {
          const deleteRes = await eventSaveTask('Platzzuordnung entfernen', deleteEventFieldAssignment(editAssignment.id));
          if (!deleteRes.ok) {
            await eventSaveTask('Termindaten speichern', supabase.from('events').update(previousPayload).eq('id', editEvent.id));
            setEditError(deleteRes.error ?? 'Platzzuordnung konnte nicht entfernt werden.');
            setSavingEdit(false);
            return;
          }
        }
      } else {
        const clubRes = await eventSaveTask('Verein laden', resolveClubIdForTeamSeason(editEvent.team_season_id));
        if (!clubRes.clubId) {
          await eventSaveTask('Termindaten speichern', supabase.from('events').update(previousPayload).eq('id', editEvent.id));
          setEditError('Club zur Team-Saison konnte nicht aufgelöst werden.');
          setSavingEdit(false);
          return;
        }
        const assignRes = await eventSaveTask('Platzzuordnung speichern', upsertEventFieldAssignment({
          clubId: clubRes.clubId,
          eventId: editEvent.id,
          venueId: editVenue!.id,
          fieldId: editFacilitySelection.fieldId!,
          zoneId: editFacilitySelection.zoneId,
          startsAt,
          endsAt: defaultEventEndsAt({
            startsAtIso: startsAt,
            kind: editEvent.kind,
            type: editEvent.type,
            notes: notesForEndsAt,
          }),
          existingId: editAssignment?.id ?? null,
          grantCheck: {
            teamSeasonId: editEvent.team_season_id,
            purpose: editEvent.kind === 'training' ? 'training' : 'home_match',
          },
        }));
        if (assignRes.error) {
          await eventSaveTask('Termindaten speichern', supabase.from('events').update(previousPayload).eq('id', editEvent.id));
          setEditError(assignRes.error);
          setSavingEdit(false);
          return;
        }
      }
    }

    if (editEvent.kind === 'match' && editEvent.match_id && eventStartMinuteChanged(editEvent.starts_at, startsAt)) {
      const { data: updatedMatch, error: matchDateError } = await eventSaveTask('Termindaten speichern', supabase.from('matches')
        .update({ match_date: startsAt })
        .eq('id', editEvent.match_id).select('id'));
      if (matchDateError || !updatedMatch?.length) {
        setEditError(`Termin gespeichert, Matchdatum konnte nicht synchronisiert werden: ${matchDateError?.message || 'Keine Berechtigung oder Match nicht gefunden'}. Bitte den Support informieren.`);
        setSavingEdit(false);
        await eventSaveTask('Termin neu laden', loadEvent());
        return;
      }
    }

    const tournamentNotice = editEvent.kind === 'tournament' ? tournamentChangeNotice(editEvent, { starts_at: startsAt, meeting_at: meetingAt, location: locationVal }, (editTitle ?? '').trim()) : null;
    const moved = editEvent.status === 'upcoming' && eventStartMinuteChanged(editEvent.starts_at, startsAt) &&
      (editEvent.kind === 'training' || editEvent.kind === 'match');
    if (moved || (editEvent.status === 'upcoming' && tournamentNotice)) {
      try {
        const { data: { session } } = await eventSaveTask('Sitzung prüfen', supabase.auth.getSession(), 8000);
        if (!session?.access_token) throw new Error('Bitte erneut anmelden und die Nachricht manuell senden.');
        const controller = new AbortController();
        const abortPush = setTimeout(() => controller.abort(), 10000);
        let response: Response;
        try { response = await fetch('/api/push/send-team', {
          signal: controller.signal,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({
            team_season_id: editEvent.team_season_id,
            recipient_group: 'all',
            title: tournamentNotice?.title ?? `${editEvent.kind === 'training' ? 'Training' : 'Spiel'} verschoben`,
            body: tournamentNotice ? appendPersonalPushText(tournamentNotice.body, reschedulePushExtra) : reschedulePushText(editEvent, startsAt, locationVal, reschedulePushExtra),
            url: `${isDemo ? '/demo' : '/app'}/events/${encodeURIComponent(editEvent.id)}`,
            related_event_id: editEvent.id,
          }),
        });
        } finally { clearTimeout(abortPush); }
        const push = await eventSaveTask('Benachrichtigung bestätigen', response.json(), 8000) as { ok?: boolean; skipped?: boolean; error?: string; sent?: number; notificationsInserted?: number; messagesSaved?: number; hint?: string };
        if (!response.ok || push.ok !== true) throw new Error(push.error || `HTTP ${response.status}`);
        setReschedulePushFeedback(push.skipped
          ? 'Termin gespeichert. Auf Test ist der Push-Versand deaktiviert.'
          : (push.sent ?? 0) === 0 && (push.notificationsInserted ?? 0) === 0 && (push.messagesSaved ?? 0) === 0
            ? `Termin gespeichert, aber niemand benachrichtigt.${push.hint ? ` ${push.hint}` : ' Bitte Empfänger und Push-Einstellungen prüfen.'}`
            : `Termin gespeichert. ${push.sent ?? 0} Push-Gerät(e) und ${push.notificationsInserted ?? 0} In-App-Benachrichtigung(en) erreicht.`);
      } catch (pushError) {
        setReschedulePushFeedback(`Termin gespeichert, Benachrichtigung fehlgeschlagen: ${pushError instanceof Error ? pushError.message : 'Unbekannter Fehler'}`);
      }
    }


    const wasPublishedChampionship =
      String(editEvent.fixture_status ?? '').toLowerCase() === 'published';
    if (wasPublishedChampionship) {
      await eventSaveTask('Änderungsbeitrag veröffentlichen', maybePublishChampionshipMatchChangedFeed({
        teamSeasonId: editEvent.team_season_id,
        eventId: editEvent.id,
        before: {
          starts_at: editEvent.starts_at,
          meeting_at: editEvent.meeting_at,
          venue_id: editEvent.venue_id ?? null,
          location: editEvent.location,
          opponent: editEvent.opponent,
          is_home: editEvent.is_home,
        },
        after: {
          starts_at: startsAt,
          meeting_at: meetingAt,
          venue_id: editVenue?.id ?? null,
          location: locationVal,
          opponent: (editOpponent ?? '').trim() || editEvent.opponent,
          is_home: editEvent.is_home,
        },
        ourTeamName: getOurTeamDisplayName(),
      }));
    }

    closeEditModal();
    await eventSaveTask('Termin neu laden', loadEvent());
    setSavingEdit(false);
    } catch (saveError) {
      const detail = saveError instanceof Error ? saveError.message : 'Unbekannter Fehler';
      setEditError(`${eventPersisted ? 'Die Termindaten wurden gespeichert. Ein Folgeschritt ist fehlgeschlagen: ' : 'Speichern konnte nicht abgeschlossen werden: '}${detail}`);
    } finally {
      setSavingEdit(false);
    }
  }, [editIsHallTraining, editIsExternalLocation, editAssignment, editDetails, editEndTime, editEvent, editFacilitySelection.fieldId, editFacilitySelection.zoneId, editSheetEventType, editDateTime, editLocation, editLocationAddress, editUseExternalLocation, editVenue, editMeetupAt, editOpponent, editOpponentLogoUrl, editTitle, editTrainingDeadlineDisabled, reschedulePushExtra, closeEditModal, loadEvent, isDemo, basePath]);

  const handleDeleteEvent = useCallback(async () => {
    if (!eventId || !canTrainerManageEvent || !event) return;
    if (isDemo) {
      alert('In der Demo nicht verfügbar');
      return;
    }
    const writable = await assertTeamSeasonWritable(event.team_season_id);
    if (!writable.ok) {
      alert(writable.message);
      return;
    }
    setDeletingEvent(true);
    const { error: delErr } = await deleteEventAndRelatedData(event.id, event.match_id ?? null);
    setDeletingEvent(false);
    if (delErr) {
      alert(delErr);
      return;
    }
    setDeleteConfirmOpen(false);
    navigate(`${basePath}/termine`);
  }, [eventId, event, canTrainerManageEvent, navigate, isDemo, basePath]);

  const sendTrainingCancellationPush = useCallback(async () => {
    if (!event || (event.kind !== 'training' && event.kind !== 'match' && event.kind !== 'tournament') || !canTrainerManageEvent || isDemo) return;
    setTrainingCancelBusy(true);
    setTrainingPushRetryAvailable(false);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Sitzung abgelaufen. Bitte erneut anmelden und Push senden.');
      const response = await fetch('/api/push/send-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          team_season_id: event.team_season_id,
          recipient_group: 'all',
          title: `${event.kind === 'tournament' ? 'Turnier' : event.kind === 'training' ? 'Training' : 'Spiel'} abgesagt`,
          body: cancellationPushText(event, cancellationPushExtra),
          url: `${isDemo ? '/demo' : '/app'}/events/${encodeURIComponent(event.id)}`,
          related_event_id: event.id,
        }),
      });
      const result = await response.json() as {
        ok?: boolean; skipped?: boolean; error?: string; sent?: number; failed?: number;
        totalRecipients?: number; messagesSaved?: number; notificationsInserted?: number;
      };
      if (!response.ok || result.ok !== true) throw new Error(result.error || `HTTP ${response.status}`);
      if (result.skipped) {
        setTrainingCancelFeedback(`${event.kind === 'tournament' ? 'Turnier' : event.kind === 'training' ? 'Training' : 'Spiel'} abgesagt. Auf Test ist der Push-Versand deaktiviert.`);
      } else {
        if (event.kind === 'tournament' && (result.notificationsInserted ?? 0) === 0 && (result.messagesSaved ?? 0) === 0 && (result.sent ?? 0) === 0) throw new Error('Keine Beteiligten erreicht. Bitte Empfänger und Benachrichtigungseinstellungen prüfen.');
        const sent = result.sent ?? 0;
        const failed = result.failed ?? 0;
        setTrainingCancelFeedback(
          `${event.kind === 'tournament' ? 'Turnier' : event.kind === 'training' ? 'Training' : 'Spiel'} abgesagt. ${sent} Push-Gerät(e) erreicht, ${result.notificationsInserted ?? 0} In-App-Benachrichtigung(en) und ${result.messagesSaved ?? 0} Team-Nachricht(en) gespeichert.${failed ? ` ${failed} Push-Versuch(e) fehlgeschlagen.` : ''}`,
        );
        setTrainingPushRetryAvailable(sent === 0 && failed > 0);
      }
    } catch (pushError) {
      setTrainingCancelFeedback(`${event.kind === 'tournament' ? 'Turnier' : event.kind === 'training' ? 'Training' : 'Spiel'} abgesagt, Push fehlgeschlagen: ${pushError instanceof Error ? pushError.message : 'Unbekannter Fehler'}`);
      setTrainingPushRetryAvailable(true);
    } finally {
      setTrainingCancelBusy(false);
    }
  }, [event, canTrainerManageEvent, isDemo, cancellationPushExtra, basePath]);

  const handleCancelTraining = useCallback(async () => {
    if (!event || (event.kind !== 'training' && event.kind !== 'match' && event.kind !== 'tournament') || !canTrainerManageEvent || isDemo ||
        !(event.status === 'upcoming' || (event.kind === 'training' && event.status === 'live'))) return;
    setTrainingCancelBusy(true);
    setTrainingCancelError(null);
    try {
      const writable = await assertTeamSeasonWritable(event.team_season_id);
      if (!writable.ok) throw new Error(writable.message);
      if (event.kind === 'tournament') {
        const slots = await fetchTournamentMatchSlots(event.id);
        if (slots.error) throw new Error(slots.error);
        if (!tournamentCanBeCanceled(event.status, slots.data)) throw new Error('Das Turnier hat bereits begonnene oder abgeschlossene eigene Spiele. Eine Absage ist hier nicht mehr möglich.');
      }
      if (event.kind === 'match' && event.match_id) {
        const { data: linkedMatch, error: matchReadError } = await supabase.from('matches')
          .select('status, live_is_running, live_started_at').eq('id', event.match_id).maybeSingle();
        if (matchReadError || !linkedMatch || linkedMatch.status !== 'upcoming' || linkedMatch.live_is_running || linkedMatch.live_started_at) {
          throw new Error('Das Spiel wurde bereits gestartet oder der Spielstatus ist nicht prüfbar.');
        }
      }
      const { data, error: updateError } = await supabase.from('events')
        .update({ status: 'canceled' })
        .eq('id', event.id)
        .eq('team_season_id', event.team_season_id)
        .eq('kind', event.kind)
        .eq('status', event.status)
        .select('id');
      if (updateError) throw updateError;
      if (!data?.length) throw new Error('Der Termin wurde inzwischen geändert. Bitte die Seite neu laden.');
      setEvent((previous) => previous ? { ...previous, status: 'canceled' } : previous);
      setTrainingCancelOpen(false);
    } catch (cancelError) {
      setTrainingCancelError(cancelError instanceof Error ? cancelError.message : 'Termin konnte nicht abgesagt werden.');
      setTrainingCancelBusy(false);
      return;
    }
    await sendTrainingCancellationPush();
  }, [event, canTrainerManageEvent, isDemo, sendTrainingCancellationPush]);

  if (!eventId) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-2 py-4 pb-12 sm:px-4">
          <p>Keine Event-ID angegeben.</p>
          <Link to={`${basePath}/termine`} className="text-[14px] text-white/90 hover:text-white">
            ← Zurück zum Spielplan
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-2 py-4 pb-12 sm:px-4">
          <p>Lade Termin…</p>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-2 py-4 pb-12 sm:px-4">
          <p>{error ?? 'Termin nicht gefunden.'}</p>
          <Link to={`${basePath}/termine`} className="text-[14px] text-white/90 hover:text-white">
            ← Zurück zum Spielplan
          </Link>
        </div>
      </div>
    );
  }

  {
    const fs = String(event.fixture_status ?? '').trim().toLowerCase();
    const isInternalChamp = fs === 'open' || fs === 'agreed';
    if (isInternalChamp && !canTrainerManageEvent) {
      return (
        <div className="min-h-screen bg-black text-white">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-2 py-4 pb-12 sm:px-4">
            <p>Dieser Meisterschaftstermin ist noch nicht veröffentlicht.</p>
            <Link to={`${basePath}/termine`} className="text-[14px] text-white/90 hover:text-white">
              ← Zurück zum Spielplan
            </Link>
          </div>
        </div>
      );
    }
  }

  if (isFinishedMatchEvent) {
    const opponentName =
      normalizeOefbImportedTeamName(event.opponent ?? 'Gegner') || 'Gegner';
    const eventGoalTotals = countStadiumGoalsFromMatchEventRows(matchEvents);
    const hasAnyGoalEvent = matchEvents.some((r) => {
      const g = normalizeMatchEventGoalType(r.type);
      return g === 'goal' || g === 'goal_away';
    });
    const rowHasScore =
      matchRowLite?.score_home != null && matchRowLite?.score_away != null;
    const displayedScore = hasManualPeriodScores
      ? sumPeriodScoresTriplet(parsedDbPeriodScores!)
      : hasAnyGoalEvent
        ? eventGoalTotals
        : rowHasScore
          ? { home: Number(matchRowLite!.score_home), away: Number(matchRowLite!.score_away) }
          : eventGoalTotals;
    const scoreHome = displayedScore.home;
    const scoreAway = displayedScore.away;
    const venue = (() => {
      const raw = matchRowLite?.location ?? event.location ?? '';
      return formatFeedVenueShort(raw) || splitCombinedLocation(raw).place || null;
    })();
    const homeAway = event.is_home === true ? 'Heim' : event.is_home === false ? 'Auswärts' : null;
    const enc = formatVisibleMatchEncounter({
      isHome: event.is_home,
      ourTeamName,
      opponentName,
    });
    const compactOurTeamName = enc.ourTeam;
    const compactOpponentName = compactTeamNameForMatchHeader(formatVisibleClubName(enc.opponent));
    /** Links im Spielbericht = Stadion-Heim → DB type goal; rechts = Stadion-Auswärts → goal_away (unabhängig von event.is_home). */
    const homeTeamName = event.is_home === false ? compactOpponentName : compactOurTeamName;
    const awayTeamName = event.is_home === false ? compactOurTeamName : compactOpponentName;
    const homeSplit = splitPrefixAndName(homeTeamName);
    const awaySplit = splitPrefixAndName(awayTeamName);
    const ownLogo = getClubLogo(ourTeamName, { logoUrl: matchClub.brand?.logo_url });
    const opponentLogo = sameClubIdentity(ourTeamName, opponentName) ? ownLogo : getClubLogo(opponentName, { logoUrl: preferredClubLogo(opponentName, matchOpponentLogos, event.opponent_logo_url) });
    const homeLogoSrc =
      event.is_home === false
        ? opponentLogo
        : ownLogo;
    const awayLogoSrc =
      event.is_home === false
        ? ownLogo
        : opponentLogo;
    const scoreStr = `${scoreHome}:${scoreAway}`;
    const oefbFallback = finishedOefbFallback(oefbSource, rowHasScore ? scoreStr : null, {
      lineup: Boolean(lineupRows.length || benchRows.length || kickoffPlayerIds.length),
      events: Boolean(matchEvents.length),
    }, !isDemo && !matchLoading && !lineupLoading && !matchError && !lineupError);
    const sourceSection = (view: 'lineup' | 'timeline' | 'stats') => <OefbFinishedMatchSection source={oefbFallback.source} view={view} matchId={event.match_id!} players={players.map(p => ({ id: p.id, name: p.display_name || p.name || 'Spieler' }))} />;

    const finishedDate = formatHeroDateParts(event.starts_at);
    const finishedYear = event.starts_at && !Number.isNaN(new Date(event.starts_at).getTime())
      ? new Intl.DateTimeFormat('de-AT', { year: 'numeric', timeZone: 'Europe/Vienna' }).format(new Date(event.starts_at))
      : '';

    const finishedModules = [
      { id: 'overview', label: 'Übersicht', detail: 'Spielbericht', icon: FileText },
      { id: 'lineup', label: 'Aufstellung', detail: 'Formation', icon: Shirt },
      { id: 'timeline', label: 'Liveticker', detail: 'Spielverlauf', icon: Radio },
      { id: 'stats', label: 'Statistik', detail: 'Einsatzzeiten', icon: BarChart3 },
      ...(!isDemo && event.team_season_id ? [{ id: 'comparison', label: 'Vergleich', detail: 'Bisherige Begegnungen', icon: ArrowLeftRight }] : []),
      ...(event.match_id ? [{ id: 'videos', label: 'Videos', detail: 'Highlights · Spielszenen · Analyse', icon: Clapperboard }] : []),
    ] as const;

    const finishedMinuteLabel = (raw: number | null) => {
      const m = finishedReportMinuteDisplayFromDb(raw) ?? 0;
      return `${m}'`;
    };

    const FINISHED_SUB_PAIR_GAP_SEC = 5;
    const matchEventStoredSeconds = (r: Pick<MatchEventRow, 'minute'>) =>
      Math.max(0, Math.floor(Number(r.minute ?? 0) || 0));
    const normalizeSubEventType = (type: string | null | undefined): string => {
      const t = String(type ?? '').trim().toLowerCase();
      if (t === 'substitution_out') return 'sub_out';
      if (t === 'substitution_in') return 'sub_in';
      if (t === 'substitution') return 'substitution';
      return t;
    };
    const substitutionInPlayerIdFromRow = (row: MatchEventRow): string => {
      const p = row.payload && typeof row.payload === 'object' ? (row.payload as Record<string, unknown>) : {};
      return typeof p.player_in_id === 'string' ? p.player_in_id.trim() : '';
    };
    const sameSubstitutionEditWindow = (a: MatchEventRow, b: MatchEventRow): boolean =>
      Math.abs(matchEventStoredSeconds(a) - matchEventStoredSeconds(b)) <= FINISHED_SUB_PAIR_GAP_SEC;

    const playerName = (playerId: string | null) => {
      if (!playerId) return null;
      const p = players.find((x) => x.id === playerId);
      return (p?.display_name ?? p?.name ?? '').trim() || null;
    };

    const squadPlayerIds = (() => {
      const ids = new Set<string>();
      for (const r of lineupRows) {
        if (r.player_id) ids.add(r.player_id);
      }
      for (const r of benchRows) {
        if (r.player_id) ids.add(r.player_id);
      }
      return ids;
    })();

    const requireSquadPlayer = (id: string | null | undefined, ctx: string): boolean => {
      const t = String(id ?? '').trim();
      if (!t) return true;
      if (squadPlayerIds.size === 0) return true;
      if (!squadPlayerIds.has(t)) {
        setMatchError(`${ctx}: nur Spieler aus dem Matchkader (Startelf + Bank).`);
        return false;
      }
      return true;
    };

    const editorPlayerSelectExtras = new Set<string>();
    const noteExtra = (id: string | null | undefined) => {
      const t = (id ?? '').trim();
      if (t) editorPlayerSelectExtras.add(t);
    };
    noteExtra(goalPlayerId);
    noteExtra(editEventPlayerId);
    noteExtra(editSwitchOutPlayerId);
    noteExtra(editSwitchInPlayerId);
    noteExtra(newSwitchOutPlayerId);
    noteExtra(newSwitchInPlayerId);
    noteExtra(newCardPlayerId);
    noteExtra(editCardPlayerId);

    const editorPlayers =
      squadPlayerIds.size > 0
        ? (() => {
            const list = players.filter((p) => squadPlayerIds.has(p.id));
            const out = [...list];
            for (const pid of editorPlayerSelectExtras) {
              if (squadPlayerIds.has(pid)) continue;
              const p = players.find((x) => x.id === pid);
              if (p && !out.some((x) => x.id === p.id)) out.push(p);
            }
            return out;
          })()
        : [];

    const renderEditorPlayerOptions = () =>
      editorPlayers.map((p) => (
        <option key={p.id} value={p.id}>
          {(p.display_name ?? p.name ?? 'Spieler').trim()}
        </option>
      ));

    const compareFinishedMatchEventsChrono = (x: MatchEventRow, y: MatchEventRow): number => {
      const sx = matchEventStoredSeconds(x);
      const sy = matchEventStoredSeconds(y);
      if (sx !== sy) return sx - sy;
      return String(x.id).localeCompare(String(y.id));
    };

    const timelineEvents = [...matchEvents].sort(compareFinishedMatchEventsChrono);
    const playtimeEngineEvents = timelineEvents
      .map((row) => statsMatchEventRowToEngine(row))
      .filter((row): row is MatchEngineEvent => row !== null);
    const playtimeFinalSecond = resolveReplayAtMatchSecond(
      playtimeEngineEvents,
      matchRowLite?.live_elapsed_seconds,
    );
    const playtimeStartingIds = kickoffPlayerIds.length > 0
      ? kickoffPlayerIds
      : lineupRows.map((row) => row.player_id).filter((id): id is string => Boolean(id));
    const playtimeSecondsByPlayerId = computePlayerPlaytimeFromEvents({
      kickoffStartingPlayerIds: playtimeStartingIds,
      fallbackStartingPlayerIds: playtimeStartingIds,
      squadPlayerIds: [...squadPlayerIds],
      events: playtimeEngineEvents,
      finalMatchSecond: playtimeFinalSecond,
    });
    const playtimeRows = [...squadPlayerIds]
      .map((id) => {
        const player = players.find((candidate) => candidate.id === id);
        return {
          id,
          name: (player?.display_name ?? player?.name ?? 'Spieler').trim(),
          jerseyNumber: player?.jersey_number ?? null,
          avatarUrl: player?.cutout_url?.trim() || player?.avatar_url?.trim() || null,
          position: player?.position ?? null,
          seconds: Math.max(0, playtimeSecondsByPlayerId[id] ?? 0),
        };
      })
      .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'de'));
    const playedMatchMinutes = playtimeFinalSecond > 0 ? Math.max(1, Math.ceil(playtimeFinalSecond / 60)) : 0;
    const periodLineFromInputs =
      p1h !== '' && p1a !== '' && p2h !== '' && p2a !== '' && p3h !== '' && p3a !== ''
        ? `(${p1h}:${p1a} | ${p2h}:${p2a} | ${p3h}:${p3a})`
        : null;
    /** Nur gespeicherte oder Engine-Klammer auf dem Spielbericht — nicht unfertige Modal-Eingabe. */
    const savedOrEngineBracket = periodLine;
    const shownPeriodLineModalPreview = periodLineFromInputs || savedOrEngineBracket;
    const goalScorerDisplayRows = timelineEvents
      .filter((r) => normalizeMatchEventGoalType(r.type) && r.player_id)
      .map((r) => {
        const g = normalizeMatchEventGoalType(r.type);
        const teamLabel = g === 'goal_away' ? awayTeamName : homeTeamName;
        const n = playerName(r.player_id) ?? '?';
        const m = finishedReportMinuteDisplayFromDb(r.minute) ?? 0;
        return { name: n, teamLabel, minute: `${m}'` };
      });
    const ownGoalScorerEntries = goalScorerDisplayRows;
    const reportGoalScorerLines = goalScorerDisplayRows.map((r) => ({
      name: r.name,
      team: r.teamLabel,
      minute: r.minute,
    }));
    const sourceOwnScorers = oefbFallback.source.report?.events.filter(e => e.type === 'goal' && !e.ownGoal && e.side === (event.is_home === false ? 'away' : 'home')).map(e => ({ name: e.player || 'Ohne Torschütze', minute: e.minute == null ? null : `${e.minute}′` })) ?? [];
    const finishedOwnScorers = !hasAnyGoalEvent && sourceOwnScorers.length ? sourceOwnScorers : timelineEvents
      .filter((r) => normalizeMatchEventGoalType(r.type) === (event.is_home === false ? 'goal_away' : 'goal'))
      .map((r) => ({
        name: (r.payload as { own_goal?: boolean } | null)?.own_goal ? 'Eigentor des Gegners' : playerName(r.player_id) ?? 'Ohne Torschütze',
        minute: `${finishedReportMinuteDisplayFromDb(r.minute) ?? 0}′`,
      }));

    const goalCount = timelineEvents.filter((r) => normalizeMatchEventGoalType(r.type)).length;
    const tickerRows = (() => {
      const rows: Array<{ key: string; items: MatchEventRow[] }> = [];
      const used = new Set<string>();
      const GAP = FINISHED_SUB_PAIR_GAP_SEC;
      for (let i = 0; i < timelineEvents.length; i++) {
        const cur = timelineEvents[i];
        if (used.has(cur.id)) continue;
        const ct = normalizeSubEventType(cur.type);
        if (ct === 'position_swap') {
          used.add(cur.id);
          rows.push({ key: cur.id, items: [cur] });
          continue;
        }
        if (ct === 'substitution') {
          used.add(cur.id);
          rows.push({ key: cur.id, items: [cur] });
          continue;
        }
        if (ct === 'sub_out') {
          let pairJ = -1;
          for (let j = i + 1; j < timelineEvents.length; j++) {
            const cand = timelineEvents[j];
            if (used.has(cand.id)) continue;
            const nt = normalizeSubEventType(cand.type);
            if (nt === 'sub_in' && Math.abs(matchEventStoredSeconds(cur) - matchEventStoredSeconds(cand)) <= GAP) {
              pairJ = j;
              break;
            }
          }
          if (pairJ >= 0) {
            const inn = timelineEvents[pairJ];
            used.add(cur.id);
            used.add(inn.id);
            rows.push({ key: `subpair_${cur.id}_${inn.id}`, items: [cur, inn] });
            continue;
          }
        }
        if (ct === 'sub_in') {
          let pairJ = -1;
          for (let j = i - 1; j >= 0; j--) {
            const cand = timelineEvents[j];
            if (used.has(cand.id)) continue;
            const pt = normalizeSubEventType(cand.type);
            if (pt === 'sub_out' && Math.abs(matchEventStoredSeconds(cur) - matchEventStoredSeconds(cand)) <= GAP) {
              pairJ = j;
              break;
            }
          }
          if (pairJ >= 0) {
            const outt = timelineEvents[pairJ];
            used.add(cur.id);
            used.add(outt.id);
            rows.push({ key: `subpair_${outt.id}_${cur.id}`, items: [outt, cur] });
            continue;
          }
        }
        used.add(cur.id);
        rows.push({ key: cur.id, items: [cur] });
      }
      return rows;
    })();
    const subCount = tickerRows.filter((row) => {
      const t0 = normalizeSubEventType(row.items[0]?.type);
      if (row.items.length === 1 && t0 === 'substitution') return true;
      if (row.items.length !== 2) return false;
      const t1 = normalizeSubEventType(row.items[1]?.type);
      return t0 === 'sub_out' && t1 === 'sub_in';
    }).length;
    if (typeof import.meta !== 'undefined' && import.meta.env.DEV) {
      for (const r of timelineEvents) {
        const u = finishedReportUncappedDisplayMinuteFromSeconds(r.minute);
        if (u > FINISHED_REPORT_MAX_MINUTE) {
          console.warn('[EventDetail finished report] Spielminute > 90 (ungeclampft)', {
            id: r.id,
            type: r.type,
            seconds: matchEventStoredSeconds(r),
            uncappedDisplayMinute: u,
          });
        }
      }
      for (const row of tickerRows) {
        if (row.items.length !== 1) continue;
        const t = normalizeSubEventType(row.items[0]?.type);
        if (t === 'sub_out' || t === 'sub_in') {
          console.warn('[EventDetail finished report] Wechsel ohne Paar (sub_out/sub_in einzeln)', row.items[0]);
        }
      }
    }
    const totalEvents = timelineEvents.length;
    const yellowCardCount = timelineEvents.filter((x) =>
      ['yellow_card', 'card_yellow', 'yellow'].includes(String(x.type ?? '').toLowerCase()),
    ).length;
    const redCardCount = timelineEvents.filter((x) =>
      ['red_card', 'card_red', 'red'].includes(String(x.type ?? '').toLowerCase()),
    ).length;
    const goalEvents = timelineEvents.filter((r) => normalizeMatchEventGoalType(r.type));
    const switchRows = tickerRows.filter((row) => {
      const t0 = normalizeSubEventType(row.items[0]?.type);
      if (row.items.length === 1 && t0 === 'substitution') return true;
      if (row.items.length === 2) {
        const t1 = normalizeSubEventType(row.items[1]?.type);
        return t0 === 'sub_out' && t1 === 'sub_in';
      }
      const t = normalizeSubEventType(row.items[0]?.type);
      return t === 'sub_out' || t === 'sub_in';
    });
    const cardEvents = timelineEvents.filter((r) => {
      const t = String(r.type ?? '').toLowerCase();
      return ['yellow_card', 'card_yellow', 'yellow', 'red_card', 'card_red', 'red'].includes(t);
    });
    const scoreBadgeByEventId = (() => {
      let h = 0;
      let a = 0;
      const map = new Map<string, string>();
      for (const ev of timelineEvents) {
        const g = normalizeMatchEventGoalType(ev.type);
        if (g === 'goal') {
          h += 1;
          map.set(ev.id, `${h}:${a}`);
        } else if (g === 'goal_away') {
          a += 1;
          map.set(ev.id, `${h}:${a}`);
        }
      }
      return map;
    })();

    const reloadMatchEvents = async (): Promise<MatchEventRow[] | null> => {
      if (!event.match_id) return null;
      const { data, error: fetchErr } = await supabase
        .from('match_events')
        .select('id, match_id, type, minute, period, player_id, created_at, payload')
        .eq('match_id', event.match_id)
        .order('minute', { ascending: true, nullsFirst: true })
        .order('created_at', { ascending: true });
      if (fetchErr) {
        setMatchError(fetchErr.message);
        return null;
      }
      const rows = (data ?? []) as MatchEventRow[];
      setMatchEvents(rows);
      return rows;
    };

    const syncScoreFromEvents = async (rows: MatchEventRow[]): Promise<boolean> => {
      if (!event.match_id) return true;
      if (parsePeriodScores(matchRowLite?.period_scores)) return true;
      const totals = recomputeTotalsFromMatchEvents(rows);
      const { error: updErr } = await updateMatchRow(event.match_id, {
        score_home: totals.home,
        score_away: totals.away,
      });
      if (updErr) {
        setMatchError(friendlyMatchEventWriteError(updErr));
        return false;
      }
      setMatchError(null);
      setMatchRowLite((prev) =>
        prev ? { ...prev, score_home: totals.home, score_away: totals.away } : prev,
      );
      return true;
    };

    const addGoal = async () => {
      if (!event.match_id) return;
      try {
        setMatchError(null);
        if (goalPlayerId !== '__own_goal__' && !requireSquadPlayer(goalPlayerId, 'Torschütze')) return;
        const dbMinute = finishedReportMinuteDbFromInput(goalMinute.trim());
        if (dbMinute < 0) {
          setMatchError(`Minute muss zwischen 1 und ${FINISHED_REPORT_MAX_MINUTE} liegen.`);
          return;
        }
        const dbType = mapUiGoalTypeToMatchEventDbType(goalTeam);
        debugAssertMatchEventDbType('addGoal', dbType);
        const { error: insErr } = await supabase.from('match_events').insert({
          match_id: event.match_id,
          type: dbType,
          minute: dbMinute,
          period: null,
          player_id: goalPlayerId === '__own_goal__' ? null : goalPlayerId.trim() || null,
          payload: { own_goal: goalPlayerId === '__own_goal__' },
        });
        if (insErr) {
          setMatchError(friendlyMatchEventWriteError(insErr.message));
          return;
        }
        const rows = await reloadMatchEvents();
        if (!rows) return;
        const synced = await syncScoreFromEvents(rows);
        if (!synced) return;
        setMatchError(null);
        setGoalMinute('');
        setGoalPlayerId('');
      } catch (e: any) {
        console.error('[FinishedMatchReport] addGoal', e);
        setMatchError(friendlyMatchEventWriteError(e?.message));
      }
    };

    const requestDeleteTickerRows = (items: MatchEventRow[]) => {
      if (items.length === 0) return;
      setPendingMatchEventDeletes(items);
    };

    const executeDeleteTickerRows = async (items: MatchEventRow[]): Promise<boolean> => {
      if (!event.match_id || items.length === 0) return false;
      const ids = items.map((x) => x.id);
      const didTouchGoals = items.some((x) => normalizeMatchEventGoalType(x.type) !== null);
      const { error: delErr } = await supabase.from('match_events').delete().in('id', ids);
      if (delErr) {
        setMatchError(friendlyMatchEventWriteError(delErr.message));
        return false;
      }
      const rows = await reloadMatchEvents();
      if (!rows) return false;
      if (didTouchGoals) {
        const synced = await syncScoreFromEvents(rows);
        if (!synced) return false;
      }
      setMatchError(null);
      return true;
    };

    const confirmPendingMatchEventDelete = async () => {
      const items = pendingMatchEventDeletes;
      if (!items?.length) return;
      setMatchEventSingleDeleteBusy(true);
      try {
        const ok = await executeDeleteTickerRows(items);
        if (ok) setPendingMatchEventDeletes(null);
      } finally {
        setMatchEventSingleDeleteBusy(false);
      }
    };

    const addSwitch = async () => {
      if (!event.match_id) return;
      setMatchError(null);
      if (!requireSquadPlayer(newSwitchOutPlayerId, 'Auswechselnder')) return;
      if (!requireSquadPlayer(newSwitchInPlayerId, 'Einwechselnder')) return;
      const dbMinute = finishedReportMinuteDbFromInput(newSwitchMinute.trim());
      if (dbMinute < 0) {
        setMatchError(`Minute muss zwischen 1 und ${FINISHED_REPORT_MAX_MINUTE} liegen.`);
        return;
      }
      const payloads: Array<{ match_id: string; type: string; minute: number; period: null; player_id: string | null }> = [];
      if (newSwitchOutPlayerId.trim()) {
        payloads.push({
          match_id: event.match_id,
          type: 'sub_out',
          minute: dbMinute,
          period: null,
          player_id: newSwitchOutPlayerId.trim(),
        });
      }
      if (newSwitchInPlayerId.trim()) {
        payloads.push({
          match_id: event.match_id,
          type: 'sub_in',
          minute: dbMinute,
          period: null,
          player_id: newSwitchInPlayerId.trim(),
        });
      }
      if (payloads.length === 0) return;
      const { error: insErr } = await supabase.from('match_events').insert(payloads);
      if (insErr) {
        setMatchError(friendlyMatchEventWriteError(insErr.message));
        return;
      }
      await reloadMatchEvents();
      setMatchError(null);
      setNewSwitchMinute('');
      setNewSwitchOutPlayerId('');
      setNewSwitchInPlayerId('');
    };

    const addCard = async () => {
      if (!event.match_id) return;
      setMatchError(null);
      if (!requireSquadPlayer(newCardPlayerId, 'Karte')) return;
      const dbMinute = finishedReportMinuteDbFromInput(newCardMinute.trim());
      if (dbMinute < 0) {
        setMatchError(`Minute muss zwischen 1 und ${FINISHED_REPORT_MAX_MINUTE} liegen.`);
        return;
      }
      const { error: insErr } = await supabase.from('match_events').insert({
        match_id: event.match_id,
        type: newCardType,
        minute: dbMinute,
        period: null,
        player_id: newCardPlayerId.trim() || null,
      });
      if (insErr) {
        setMatchError(friendlyMatchEventWriteError(insErr.message));
        return;
      }
      await reloadMatchEvents();
      setMatchError(null);
      setNewCardMinute('');
      setNewCardPlayerId('');
      setNewCardType('yellow_card');
    };

    const beginEditCard = (r: MatchEventRow) => {
      const t = String(r.type ?? '').toLowerCase();
      setEditingCardId(r.id);
      setEditCardMinute(String(finishedReportMinuteDisplayFromDb(r.minute) ?? 0));
      setEditCardType(t === 'red_card' || t === 'card_red' || t === 'red' ? 'red_card' : 'yellow_card');
      setEditCardPlayerId(r.player_id ?? '');
    };

    const saveCardEdit = async () => {
      if (!editingCardId) return;
      setMatchError(null);
      if (!requireSquadPlayer(editCardPlayerId, 'Karte')) return;
      const dbMinute = finishedReportMinuteDbFromInput(editCardMinute.trim());
      if (dbMinute < 0) {
        setMatchError(`Minute muss zwischen 1 und ${FINISHED_REPORT_MAX_MINUTE} liegen.`);
        return;
      }
      const { error: updErr } = await supabase
        .from('match_events')
        .update({
          minute: dbMinute,
          type: editCardType,
          player_id: editCardPlayerId.trim() || null,
        })
        .eq('id', editingCardId);
      if (updErr) {
        setMatchError(friendlyMatchEventWriteError(updErr.message));
        return;
      }
      await reloadMatchEvents();
      setMatchError(null);
      setEditingCardId(null);
    };

    const savePeriodScores = async () => {
      if (!event.match_id) return;
      const parseCell = (v: string) => {
        const t = v.trim();
        if (t === '') return 0;
        const n = Number(t);
        return Number.isNaN(n) ? NaN : Math.floor(n);
      };
      const h1 = parseCell(p1h);
      const a1 = parseCell(p1a);
      const h2 = parseCell(p2h);
      const a2 = parseCell(p2a);
      const h3 = parseCell(p3h);
      const a3 = parseCell(p3a);
      if ([h1, a1, h2, a2, h3, a3].some((n) => Number.isNaN(n) || n < 0)) {
        setMatchError('Abschnitte müssen gültige Zahlen >= 0 sein (leer = 0).');
        return;
      }
      const sumH = h1 + h2 + h3;
      const sumA = a1 + a2 + a3;
      const period_scores = {
        p1: { h: h1, a: a1 },
        p2: { h: h2, a: a2 },
        p3: { h: h3, a: a3 },
      };
      const { error: updErr } = await updateMatchRow(event.match_id, {
        period_scores,
        score_home: sumH,
        score_away: sumA,
      });
      if (updErr) {
        setMatchError(updErr.message ?? String(updErr));
        return;
      }
      setMatchError(null);
      setMatchRowLite((prev) =>
        prev ? { ...prev, period_scores, score_home: sumH, score_away: sumA } : prev,
      );
      await reloadMatchEvents();
    };

    const beginEditEvent = (r: MatchEventRow) => {
      setEditingEventId(r.id);
      setEditEventMinute(String(finishedReportMinuteDisplayFromDb(r.minute) ?? 0));
      const t = normalizeSubEventType(r.type);
      if (t === 'sub_out' || t === 'sub_in') {
        setEditEventType('switch');
        setEditEventPlayerId('');
        const sameMinute = timelineEvents.filter((x) => sameSubstitutionEditWindow(x, r));
        const out = sameMinute.find((x) => normalizeSubEventType(x.type) === 'sub_out');
        const inn = sameMinute.find((x) => normalizeSubEventType(x.type) === 'sub_in');
        setEditSwitchOutPlayerId(out?.player_id ?? '');
        setEditSwitchInPlayerId(inn?.player_id ?? '');
      } else {
        setEditSwitchOutPlayerId('');
        setEditSwitchInPlayerId('');
        const gType = normalizeMatchEventGoalType(r.type);
        if (gType === 'goal_away') setEditEventType('stadium_away');
        else if (gType === 'goal') setEditEventType('stadium_home');
        else setEditEventType('stadium_home');
        setEditEventPlayerId(gType ? ((r.payload as { own_goal?: boolean } | null)?.own_goal ? '__own_goal__' : r.player_id ?? '') : '');
      }
    };

    const saveEventEdit = async () => {
      if (!editingEventId) return;
      if (!event.id || !event.match_id) {
        setMatchError('Termin oder Spiel nicht vollständig zugeordnet.');
        return;
      }
      setMatchError(null);
      const editMinuteRaw = editEventMinute.trim();
      const dbMinute = finishedReportMinuteDbFromInput(editMinuteRaw);
      if (dbMinute < 0) {
        setMatchError(`Minute muss zwischen 1 und ${FINISHED_REPORT_MAX_MINUTE} liegen.`);
        return;
      }
      const old = timelineEvents.find((x) => x.id === editingEventId);
      let didTouchGoals = normalizeMatchEventGoalType(old?.type) !== null;

      if (editEventType === 'switch') {
        if (!requireSquadPlayer(editSwitchOutPlayerId, 'Auswechselnder')) return;
        if (!requireSquadPlayer(editSwitchInPlayerId, 'Einwechselnder')) return;
        const companionIds = timelineEvents
          .filter(
            (x) =>
              x.id !== editingEventId &&
              old != null &&
              sameSubstitutionEditWindow(x, old) &&
              ['sub_out', 'sub_in', 'substitution_out', 'substitution_in'].includes(String(x.type ?? '').toLowerCase()),
          )
          .map((x) => x.id);
        if (companionIds.length > 0) {
          const { error } = await supabase.from('match_events').delete().in('id', companionIds);
          if (error) {
            setMatchError(friendlyMatchEventWriteError(error.message));
            return;
          }
        }
        const { error: delErr } = await supabase.from('match_events').delete().eq('id', editingEventId);
        if (delErr) {
          setMatchError(friendlyMatchEventWriteError(delErr.message));
          return;
        }
        const payloads: Array<{ match_id: string; type: string; minute: number; period: null; player_id: string | null }> = [];
        if (editSwitchOutPlayerId.trim()) {
          payloads.push({
            match_id: event.match_id,
            type: 'sub_out',
            minute: dbMinute,
            period: null,
            player_id: editSwitchOutPlayerId.trim(),
          });
        }
        if (editSwitchInPlayerId.trim()) {
          payloads.push({
            match_id: event.match_id,
            type: 'sub_in',
            minute: dbMinute,
            period: null,
            player_id: editSwitchInPlayerId.trim(),
          });
        }
        if (payloads.length > 0) {
          const { error: insErr } = await supabase.from('match_events').insert(payloads);
          if (insErr) {
            setMatchError(friendlyMatchEventWriteError(insErr.message));
            return;
          }
        }
      } else if (editEventType === 'stadium_home' || editEventType === 'stadium_away') {
        if (editEventPlayerId !== '__own_goal__' && !requireSquadPlayer(editEventPlayerId, 'Torschütze')) return;
        didTouchGoals = true;
        const newDbType = mapUiGoalTypeToMatchEventDbType(editEventType);
        debugAssertMatchEventDbType('saveEventEdit goal', newDbType);
        const { data: updatedRows, error: updErr } = await supabase
          .from('match_events')
          .update({
            minute: dbMinute,
            type: newDbType,
            player_id: editEventPlayerId === '__own_goal__' ? null : editEventPlayerId.trim() || null,
            payload: { ...((old?.payload as Record<string, unknown>) ?? {}), own_goal: editEventPlayerId === '__own_goal__' },
          })
          .eq('id', editingEventId)
          .select('id');
        if (import.meta.env.DEV) {
          console.debug('[FinishedMatchReport] saveGoal', {
            eventId: event.id,
            matchId: event.match_id,
            matchEventId: editingEventId,
            oldMinute: old?.minute ?? null,
            editMinute: editMinuteRaw,
            dbMinute,
            selectedTeam: editEventType,
            dbType: newDbType,
            playerId: editEventPlayerId.trim() || null,
            updateError: updErr?.message ?? null,
            updateReturnedIds: updatedRows?.map((x) => x.id) ?? [],
          });
        }
        if (updErr) {
          setMatchError(friendlyMatchEventWriteError(updErr.message));
          return;
        }
        if (!updatedRows || updatedRows.length === 0) {
          setMatchError('Ereignis konnte nicht aktualisiert werden. Bitte Rechte/Team prüfen.');
          return;
        }
      } else {
        setMatchError('Unbekannter Ereignistyp.');
        return;
      }
      const rows = await reloadMatchEvents();
      if (!rows) return;
      if (didTouchGoals) {
        const synced = await syncScoreFromEvents(rows);
        if (!synced) return;
      }
      setMatchError(null);
      setEditingEventId(null);
    };

    return (
      <div data-manager-match-summary style={matchClub.style} className="sz-finished-club sz-match-summary min-h-screen text-white">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 overflow-x-hidden px-2 py-2 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] sm:px-4">
          <div>
            <Link to={`${basePath}/termine`} className="inline-flex min-h-10 items-center rounded-xl border border-white/15 bg-black/70 px-3.5 text-sm font-bold text-white">
              <span className="mr-2 text-red-400">←</span> Termine
            </Link>
          </div>

          {!isDemo && canTrainerManageEvent ? <OefbConflictNotice key={event.id} eventId={event.id} onResolved={() => void loadEvent()} /> : null}

          <section className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-red-500/30 bg-black/82 shadow-[0_0_40px_rgba(239,68,68,0.18),0_8px_40px_rgba(0,0,0,0.45)]">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-red-950/65 to-black/85" />
            <div className="relative px-3 pb-3 pt-3 sm:px-4">
              <div className="grid grid-cols-[58px_minmax(0,1fr)_58px] items-start gap-2">
                <div className="flex w-[58px] flex-col items-center border-r border-white/10 pr-2 text-center leading-none">
                  <span className="text-[11px] font-black uppercase tracking-[0.18em] text-red-300">{finishedDate.wd}</span>
                  <span className="mt-0.5 text-[30px] font-black tabular-nums text-white">{finishedDate.day}</span>
                  <span className="mt-0.5 text-[11px] font-bold uppercase text-white/65">{finishedDate.mon}</span>
                  <span className="mt-0.5 text-[10px] text-white/45">{finishedYear}</span>
                </div>
                <div className="flex justify-center pt-0.5"><MatchTypeHeading label={getDomainEventLabel(event)} ageGroup={eventTeamSeason?.age_group} /></div>
                <span aria-hidden="true" />
              </div>
              <div className="mt-3 flex justify-center">
                <span className="text-[14px] font-black uppercase tracking-[0.2em] text-white">Endstand</span>
              </div>
              <div className="mt-2 flex items-start justify-between gap-1.5">
                  <div className="flex w-[34%] min-w-0 flex-col items-center text-center">
                      <ClubLogo
                        src={homeLogoSrc}
                        alt=""
                        className="h-[76px] w-[76px] max-w-full object-contain drop-shadow sm:h-24 sm:w-24"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.src.endsWith('/logos/placeholder-shield-a.png')) return;
                          img.src = '/logos/placeholder-shield-a.png';
                        }}
                      />
                      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/65">
                        {homeSplit.prefix || ' '}
                      </p>
                      <p className="mt-0.5 w-full min-w-0 whitespace-nowrap text-center text-[clamp(10px,3.1vw,14px)] font-bold leading-[1.2] tracking-tight text-white sm:text-lg">
                        {homeSplit.name || homeTeamName}
                      </p>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col items-center pt-1 text-center">
                      <p className={`whitespace-nowrap font-black leading-none tabular-nums text-white ${scoreStr.length >= 4 ? 'text-[2.65rem] min-[390px]:text-[3.25rem] sm:text-[4rem]' : 'text-[3.2rem] min-[390px]:text-[4rem] sm:text-[4.5rem]'}`}>
                        {scoreStr}
                      </p>
                      {savedOrEngineBracket ? (
                        <p className="mt-0 text-[11px] tabular-nums leading-tight text-white/58">{savedOrEngineBracket}</p>
                      ) : null}
                    </div>

                    <div className="flex w-[34%] min-w-0 flex-col items-center text-center">
                      <ClubLogo
                        src={awayLogoSrc}
                        alt=""
                        className="h-[76px] w-[76px] max-w-full object-contain drop-shadow sm:h-24 sm:w-24"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.src.endsWith('/logos/placeholder-shield-a.png')) return;
                          img.src = '/logos/placeholder-shield-a.png';
                        }}
                      />
                      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/65">
                        {awaySplit.prefix || ' '}
                      </p>
                      <p className="mt-0.5 w-full min-w-0 whitespace-nowrap text-center text-[clamp(10px,3.1vw,14px)] font-bold leading-[1.2] tracking-tight text-white sm:text-lg">
                        {awaySplit.name || awayTeamName}
                      </p>
                    </div>
              </div>
              <FinishedMatchScorers scorers={finishedOwnScorers} ownGoals={event.is_home === false ? scoreAway : scoreHome} />
              {venue ? (
                <div className="mt-3 flex min-h-11 items-center gap-2 border-t border-white/10 px-1 pt-2.5 text-[14px] font-semibold text-white/68">
                  <MapPin className="h-5 w-5 shrink-0 text-red-400" aria-hidden />
                  <span className="min-w-0 truncate">{venue}</span>
                </div>
              ) : null}
            </div>
          </section>

          {finishedTab === 'hub' ? (
            <nav aria-label="Spielbereiche" className="grid grid-cols-2 gap-2.5">
              {finishedModules.map(({ id, label, detail, icon: Icon }) => (
                <button key={id} type="button" onClick={() => setFinishedTab(id)} className={`flex min-h-[98px] items-center gap-3 rounded-[18px] border border-white/[0.08] bg-[rgba(12,12,16,0.9)] px-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_22px_rgba(0,0,0,0.42)] backdrop-blur-xl transition hover:border-red-400/40 ${id === 'videos' ? 'col-span-2' : ''}`}>
                  <Icon className="h-8 w-8 shrink-0 text-red-400" aria-hidden />
                  <span className="min-w-0"><span className="block text-base font-bold text-white">{label}</span><span className="mt-1 block text-xs font-medium text-white/48">{detail}</span></span>
                </button>
              ))}
            </nav>
          ) : (
            <button type="button" onClick={() => setFinishedTab('hub')} className="inline-flex min-h-11 items-center rounded-xl border border-white/15 bg-black/60 px-4 text-sm font-semibold text-white">← Spielübersicht</button>
          )}
          {finishedTab === 'overview' && canTrainerManageEvent ? (
            <div className="mt-1 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="text-[11px] font-medium text-red-300/70 underline-offset-2 hover:text-red-200 hover:underline"
              >
                Termin löschen
              </button>
              <button
                type="button"
                onClick={() => setReportEditOpen(true)}
                className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-[15px] font-semibold text-white/85 transition hover:border-red-400/35 hover:shadow-[0_0_12px_rgba(220,38,38,0.2)] active:scale-[0.99]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                Spielbericht bearbeiten
              </button>
            </div>
          ) : null}

          {finishedTab !== 'hub' && matchLoading ? <p className="text-sm text-white/70">Lade Spielbericht…</p> : null}
          {matchError ? (
            <div className="rounded-2xl border border-red-500/25 bg-red-950/40 p-3 text-sm text-red-100">
              {matchError}
            </div>
          ) : null}

          {finishedTab === 'comparison' && !isDemo && event.team_season_id ? (
            <MatchHeadToHead title="Vergleich" eventId={event.id} matchId={event.match_id ?? undefined}
              teamSeasonId={event.team_season_id} ownTeamName={ourTeamName}
              opponentName={event.opponent ?? undefined}
              opponentLogoSrc={getClubLogo(event.opponent ?? '', { logoUrl: event.opponent_logo_url })}
              canManage={canTrainerManageEvent}
              onOpenMatch={(id) => navigate(`${basePath}/live?matchId=${encodeURIComponent(id)}`)} />
          ) : null}

          {finishedTab === 'videos' && event.match_id ? (
            <MatchVideosPanel onBack={() => setFinishedTab('hub')} matchId={event.match_id} teamSeasonId={event.team_season_id} canManage={canTrainerManageEvent} demoMode={isDemo} matchInfo={{ homeTeam: homeTeamName, awayTeam: awayTeamName, homeLogoUrl: homeLogoSrc, awayLogoUrl: awayLogoSrc, date: new Intl.DateTimeFormat('de-AT', { dateStyle: 'medium', timeZone: 'Europe/Vienna' }).format(new Date(event.starts_at)), location: venue, score: scoreStr }} />
          ) : null}

          {finishedTab === 'overview' ? (
            <div className="rounded-2xl border border-white/10 bg-black/45 p-4 text-white/85 shadow-[0_12px_28px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-sm">
              <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-white/60">Spielbericht</p>
              {!isDemo ? <OefbMatchReportPanel key={event.id} eventId={event.id} /> : null}
              <div className="mt-1.5 divide-y divide-white/[0.07] text-[13px]">
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">⚽ Ergebnis</span>
                  <span className="text-right font-semibold text-white/95 tabular-nums">
                    {scoreHome} : {scoreAway}
                  </span>
                </div>
                {hasManualPeriodScores ? (
                  <p className="py-2 text-[12px] text-white/50">Endstand aus Abschnitten</p>
                ) : null}
                {savedOrEngineBracket ? (
                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <span className="shrink-0 text-white/70">⏱ Abschnitte</span>
                    <span className="text-right text-sm tabular-nums text-white/88">{savedOrEngineBracket}</span>
                  </div>
                ) : null}
                {reportGoalScorerLines.length > 0 ? (
                  <div className="py-3.5">
                    <p className="text-white/70">⚽ Torschützen</p>
                    <div className="mt-1.5 space-y-1">
                      {reportGoalScorerLines.map((line, i) => (
                        <p key={`${line.name}-${line.team}-${i}`} className="text-[13px]">
                          <span className="text-white/85">{line.name}</span>
                          <span className="text-white/50"> · {line.team}</span>
                          {line.minute ? <span className="text-white/55"> · {line.minute}</span> : null}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">🕒 Datum</span>
                  <span className="max-w-[min(100%,14rem)] text-right text-white/90 sm:max-w-none">
                    {formatEventDateTimeLabel(event.starts_at)}
                  </span>
                </div>
                {venue ? (
                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <span className="shrink-0 text-white/70">Spielort</span>
                    <span className="max-w-[min(100%,14rem)] text-right text-white/90 sm:max-w-none">{venue}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">🏟 Heim/Auswärts</span>
                  <span className="text-white/90">{homeAway ?? '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">⚽ Tore</span>
                  <span className="tabular-nums text-white/90">{goalCount}</span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">🔁 Wechsel</span>
                  <span className="tabular-nums text-white/90">{subCount}</span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">🟨/🟥 Karten</span>
                  <span className="tabular-nums text-white/90">
                    {yellowCardCount} / {redCardCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="shrink-0 text-white/70">🏆 Bewerb</span>
                  <span className="text-right text-white/90">
                    {event.match_type ? getDomainEventLabel(event) : 'Meisterschaftsspiel'}
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {finishedTab === 'lineup' ? oefbFallback.lineup ? sourceSection('lineup') : (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-white/75">
              <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-white/60">Kader</p>
              {lineupLoading ? <p className="mt-2 text-[14px] text-white/70">Lade Aufstellung…</p> : null}
              {lineupError ? <p className="mt-2 text-[14px] text-red-200">{lineupError}</p> : null}
              {!lineupLoading && !lineupError ? (
                lineupRows.length === 0 && benchRows.length === 0 ? (
                  <p className="mt-2 text-[14px] text-white/70">Keine Aufstellung gespeichert.</p>
                ) : (
                  <div className="mt-2 grid gap-3">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-white/55">Startelf</p>
                      <ul className="mt-1.5 space-y-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.04] p-2 shadow-[0_0_20px_rgba(16,185,129,0.08)]">
                        {lineupRows.map((r, idx) => {
                          const p = players.find((x) => x.id === r.player_id);
                          return (
                            <li key={`${r.player_id ?? 'na'}-${idx}`}>
                              <MatchPlayerRow
                                player={{
                                  id: r.player_id ?? `lineup-${idx}`,
                                  display_name: p?.display_name ?? p?.name ?? 'Spieler',
                                  name: p?.name ?? p?.display_name ?? 'Spieler',
                                  first_name: p?.first_name ?? null,
                                  last_name: p?.last_name ?? null,
                                  position: p?.position ?? null,
                                  avatar_url: p?.avatar_url ?? null,
                                  cutout_url: p?.cutout_url ?? null,
                                  jersey_number: p?.jersey_number ?? null,
                                }}
                                rightLabel={(r.slot ?? '').trim() || null}
                                layout="team-roster"
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-white/55">Bank</p>
                      <ul className="mt-1.5 space-y-2 rounded-2xl border border-white/10 bg-black/25 p-2 shadow-[0_0_16px_rgba(0,0,0,0.35)]">
                        {benchRows.map((r, idx) => {
                          const p = players.find((x) => x.id === r.player_id);
                          return (
                            <li key={`${r.player_id ?? 'na'}-${idx}`}>
                              <MatchPlayerRow
                                player={{
                                  id: r.player_id ?? `bench-${idx}`,
                                  display_name: p?.display_name ?? p?.name ?? 'Spieler',
                                  name: p?.name ?? p?.display_name ?? 'Spieler',
                                  first_name: p?.first_name ?? null,
                                  last_name: p?.last_name ?? null,
                                  position: p?.position ?? null,
                                  avatar_url: p?.avatar_url ?? null,
                                  cutout_url: p?.cutout_url ?? null,
                                  jersey_number: p?.jersey_number ?? null,
                                }}
                                layout="team-roster"
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                )
              ) : null}
            </div>
          ) : null}

          {finishedTab === 'lineup' && !oefbFallback.lineup && !isDemo && event.match_id ? (
            <FinishedMatchAttendance key={event.match_id} matchId={event.match_id}
              players={players.map(p => ({ id: p.id, name: p.display_name || p.name || 'Spieler' }))}
              benchIds={benchRows.map(p => p.player_id).filter((id): id is string => Boolean(id))}
              canManage={canTrainerManageEvent} onChanged={() => setAttendanceRevision(value => value + 1)} />
          ) : null}

          {finishedTab === 'stats' ? oefbFallback.stats ? sourceSection('stats') : (
            <div className="rounded-[1.5rem] border border-red-500/20 bg-black/55 p-4 text-white/75 shadow-[0_16px_38px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.04)]">
              <p className="text-[12px] font-black uppercase tracking-[0.2em] text-red-300/85">Spielstatistik</p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[14px]">
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Tore Heim</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">{scoreHome}</p>
                </div>
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Tore Auswärts</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">{scoreAway}</p>
                </div>
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Wechsel</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">{subCount}</p>
                </div>
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Ereignisse</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">{totalEvents}</p>
                </div>
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Torschützen</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">{ownGoalScorerEntries.length}</p>
                </div>
                <div className="rounded-xl border border-red-500/25 bg-gradient-to-br from-black/50 to-red-950/25 px-3 py-3 shadow-[0_0_16px_rgba(220,38,38,0.12)]">
                  <p className="text-[11px] font-medium text-white/55">Gelbe Karten</p>
                  <p className="mt-1 text-2xl font-black tabular-nums text-white">
                    {timelineEvents.filter((x) => ['yellow_card', 'card_yellow', 'yellow'].includes(String(x.type ?? '').toLowerCase())).length}
                  </p>
                </div>
              </div>

              {!isFan ? (
                <section className="mt-4">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-[12px] font-black uppercase tracking-[0.16em] text-white">Spielerliste</h3>
                      <p className="mt-1 text-[11px] text-white/50">Effektive Spielzeit · ohne Pausen</p>
                    </div>
                    {playedMatchMinutes > 0 ? (
                      <span className="shrink-0 rounded-full border border-red-400/25 bg-red-500/10 px-2.5 py-1 text-[11px] font-bold tabular-nums text-red-100">
                        {playedMatchMinutes} Min. Spielzeit
                      </span>
                    ) : null}
                  </div>
                  {playtimeRows.length === 0 || playedMatchMinutes === 0 ? (
                    <p className="py-4 text-[13px] leading-relaxed text-white/55">
                      Für dieses Spiel sind keine vollständigen Live-Spielzeiten gespeichert.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {playtimeRows.map((row) => {
                        const seconds = Math.floor(Math.max(0, row.seconds));
                        const clock = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
                        const placeholder = row.jerseyNumber === 1 || row.jerseyNumber === 21
                          ? '/avatars/player-placeholder-goalkeeper.png'
                          : '/avatars/player-placeholder.png';
                        return (
                          <li key={row.id} className="relative overflow-hidden rounded-2xl border border-red-500/40 bg-[linear-gradient(110deg,rgba(12,10,14,0.98),rgba(83,15,27,0.48))] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                            <div className="relative flex min-w-0 items-center gap-2.5">
                              <div className="relative h-[58px] w-[58px] shrink-0 self-end overflow-hidden">
                                <img src={row.avatarUrl || placeholder} alt="" className="h-full w-full origin-top scale-[1.75] object-contain object-top" loading="lazy"
                                  onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = placeholder; }} />
                              </div>
                              <span className="w-8 shrink-0 border-r border-red-400/35 pr-2 text-center text-xl font-black tabular-nums text-white">
                                {row.jerseyNumber ?? '–'}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-extrabold leading-tight text-white">{row.name}</p>
                                <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white/55">Einsatzzeit</p>
                              </div>
                              <span className="shrink-0 font-mono text-[15px] font-bold tabular-nums text-white" aria-label={`${Math.floor(seconds / 60)} Minuten ${seconds % 60} Sekunden Einsatzzeit`}>
                                {clock}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              ) : null}
            </div>
          ) : null}

          {finishedTab === 'timeline' ? oefbFallback.timeline ? sourceSection('timeline') : (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-white/60">Liveticker</p>
                <span className="text-[12px] text-white/45">{timelineEvents.length} Ereignisse</span>
              </div>
              {timelineEvents.length === 0 ? (
                <p className="text-[14px] text-white/70">Noch keine Ereignisse erfasst.</p>
              ) : (
                <ul className="space-y-2">
                  {tickerRows.map((row, index) => {
                    const r = row.items[0];
                    const t0 = normalizeSubEventType(row.items[0]?.type);
                    const t1 = row.items[1] ? normalizeSubEventType(row.items[1]?.type) : '';
                    const stadiumGoal = normalizeMatchEventGoalType(r.type);
                    const t = String(r.type ?? '').toLowerCase();
                    const isAtomicSubstitution = row.items.length === 1 && t0 === 'substitution';
                    const isPairSwitch = row.items.length === 2 && t0 === 'sub_out' && t1 === 'sub_in';
                    const isPosSwap = t0 === 'position_swap';
                    const isSwitch =
                      isAtomicSubstitution ||
                      isPairSwitch ||
                      (!isPosSwap && (t0 === 'sub_out' || t0 === 'sub_in'));
                    const name = playerName(r.player_id);
                    const switchOutName = isAtomicSubstitution
                      ? playerName(row.items[0]?.player_id ?? null)
                      : isPairSwitch
                        ? playerName(row.items[0]?.player_id ?? null)
                        : t0 === 'sub_out'
                          ? name
                          : null;
                    const switchInName = isAtomicSubstitution
                      ? playerName(substitutionInPlayerIdFromRow(row.items[0]!) || null)
                      : isPairSwitch
                        ? playerName(row.items[1]?.player_id ?? null)
                        : t0 === 'sub_in'
                          ? name
                          : null;
                    const swapWithId =
                      isPosSwap && r.payload && typeof r.payload === 'object'
                        ? String((r.payload as Record<string, unknown>).swap_player_id ?? '').trim()
                        : '';
                    const swapWithName = swapWithId ? playerName(swapWithId) : null;
                    const minuteSourceSec = isPairSwitch
                      ? Math.max(matchEventStoredSeconds(row.items[0]!), matchEventStoredSeconds(row.items[1]!))
                      : matchEventStoredSeconds(r);
                    const scoreBadge = scoreBadgeByEventId.get(r.id) ?? null;
                    const isLast = index === tickerRows.length - 1;
                    const isGoalEv = stadiumGoal !== null;
                    const isYellow = ['yellow_card', 'card_yellow', 'yellow'].includes(t);
                    const isRedCard = ['red_card', 'card_red', 'red'].includes(t);
                    const eventCardClass = [
                      'min-w-0 flex-1 rounded-2xl bg-gradient-to-br from-zinc-950/95 via-zinc-950/80 to-black px-3 py-2.5',
                      isGoalEv
                        ? 'border border-red-500/30 shadow-[0_0_22px_rgba(220,38,38,0.22)]'
                        : isSwitch
                          ? 'border border-white/[0.08] shadow-[0_6px_24px_rgba(0,0,0,0.4)]'
                          : isPosSwap
                            ? 'border border-violet-400/20 shadow-[0_0_14px_rgba(139,92,246,0.12)]'
                            : isYellow
                              ? 'border border-amber-400/25 shadow-[0_0_14px_rgba(245,158,11,0.14)]'
                              : isRedCard
                                ? 'border border-red-500/35 shadow-[0_0_14px_rgba(220,38,38,0.18)]'
                                : 'border border-white/[0.08] shadow-[0_6px_28px_rgba(0,0,0,0.35)]',
                    ].join(' ');
                    return (
                      <li key={row.key} className="flex gap-2 pb-2 last:pb-0">
                        <div className="w-12 shrink-0 pt-0.5 text-right text-[15px] font-black tabular-nums leading-none text-red-200/90">
                          {finishedMinuteLabel(minuteSourceSec)}
                        </div>
                        <div className="relative flex w-3 shrink-0 flex-col items-center pt-1">
                          {!isLast ? (
                            <div className="absolute bottom-0 left-1/2 top-2 w-px -translate-x-1/2 bg-red-600/35" />
                          ) : null}
                          <div className="relative z-10 mt-0.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                        </div>
                        <div className={eventCardClass}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {isPosSwap ? (
                                <>
                                  <p className="text-[10px] font-black uppercase tracking-wide text-violet-300">⇄ Positionswechsel</p>
                                  <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-white/90">
                                    {(name ?? '—') + ' ↔ ' + (swapWithName ?? '—')}
                                  </p>
                                </>
                              ) : isSwitch ? (
                                <>
                                  <p className="text-[10px] font-black uppercase tracking-wide text-sky-300">🔁 Wechsel</p>
                                  {switchOutName || switchInName ? (
                                    <p className="mt-1 text-[12px] font-semibold leading-snug text-white/90">
                                      <span className="text-red-200/95">Raus {switchOutName ?? '—'}</span>
                                      <span className="mx-1.5 text-white/35">→</span>
                                      <span className="text-emerald-300/95">Rein {switchInName ?? '—'}</span>
                                    </p>
                                  ) : (
                                    <p className="mt-1 text-[13px] text-white/75">Wechsel</p>
                                  )}
                                </>
                              ) : stadiumGoal ? (
                                <>
                                  <p className="line-clamp-2 text-[15px] font-bold leading-snug text-white">
                                    Team {stadiumGoal === 'goal_away' ? awayTeamName : homeTeamName}
                                  </p>
                                  <p className="mt-1 line-clamp-2 text-[12px] font-medium leading-snug text-white/65">
                                    {(r.payload as { own_goal?: boolean } | null)?.own_goal ? 'Eigentor' : name ? `Torschütze: ${name}` : 'Ohne Torschütze'}
                                  </p>
                                </>
                              ) : isYellow ? (
                                <>
                                  <p className="text-[10px] font-black uppercase tracking-wide text-amber-300">🟨 Gelb</p>
                                  <p className="mt-1 line-clamp-2 text-sm font-bold text-white">{name ?? 'Spieler'}</p>
                                </>
                              ) : isRedCard ? (
                                <>
                                  <p className="text-[10px] font-black uppercase tracking-wide text-red-300">🟥 Rot</p>
                                  <p className="mt-1 line-clamp-2 text-sm font-bold text-white">{name ?? 'Spieler'}</p>
                                </>
                              ) : (
                                <p className="text-[13px] font-semibold leading-snug text-gray-200">
                                  {t === 'period_end'
                                    ? 'Pause'
                                    : t === 'period_start'
                                      ? 'Start'
                                      : t === 'final_whistle'
                                        ? 'Abpfiff'
                                        : t === 'kickoff'
                                          ? 'Anpfiff'
                                          : 'Info'}
                                </p>
                              )}
                            </div>
                            {!hasManualPeriodScores && scoreBadge ? (
                              <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-white/90">
                                {scoreBadge}
                              </span>
                            ) : null}
                          </div>
                          {canTrainerManageEvent ? (
                            <div className="mt-2 flex justify-end gap-1.5">
                              {!isPosSwap ? (
                                <button
                                  type="button"
                                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-white/70 hover:bg-white/[0.07]"
                                  onClick={() => {
                                    beginEditEvent(r);
                                    setReportEditOpen(true);
                                  }}
                                  title="Ereignis bearbeiten"
                                >
                                  Bearbeiten
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-white/70 hover:bg-white/[0.07]"
                                onClick={() => requestDeleteTickerRows(row.items)}
                                title="Ereignis löschen"
                              >
                                Löschen
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          <Modal
            isOpen={reportEditOpen}
            title="Spielbericht bearbeiten"
            titleClassName="!text-[22px] !font-bold !leading-tight tracking-tight text-white"
            onClose={() => setReportEditOpen(false)}
            footer={
              <Button variant="ghost" className="min-h-[48px] px-5 text-[16px] font-semibold" onClick={() => setReportEditOpen(false)}>
                Schließen
              </Button>
            }
          >
            <div className="space-y-6 pb-1">
              <div className="rounded-2xl border border-white/10 bg-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-[14px] font-bold uppercase tracking-[0.22em] text-white/55">Ergebnis</p>
                <div className="mt-3 rounded-xl border border-white/10 bg-black/40 px-4 py-4 text-center">
                  {hasManualPeriodScores ? (
                    <p className="text-[22px] font-black tabular-nums leading-tight text-white sm:text-[28px]">
                      Endstand aus Abschnitten: {scoreHome} : {scoreAway}
                    </p>
                  ) : (
                    <>
                      <p className="text-[15px] font-medium text-white/65">Endstand</p>
                      <p className="mt-1 text-[34px] font-black tabular-nums leading-none text-white">
                        {scoreHome} : {scoreAway}
                      </p>
                    </>
                  )}
                  <p className="mt-2 text-[15px] leading-snug text-white/60">
                    {hasManualPeriodScores
                      ? 'Die Abschnitte bestimmen den Endstand. Tore sind nur für Liveticker/Torschützen.'
                      : 'Wird aus den Toren berechnet, solange keine vollständigen Abschnitte gespeichert sind.'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-[14px] font-bold uppercase tracking-[0.22em] text-white/55">Abschnitte</p>
                <p className="mt-2 text-[15px] leading-snug text-white/65">Optional – für Klammerergebnis.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A1 Heim</span>
                    <input value={p1h} onChange={(e) => setP1h(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A1 Ausw.</span>
                    <input value={p1a} onChange={(e) => setP1a(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A2 Heim</span>
                    <input value={p2h} onChange={(e) => setP2h(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A2 Ausw.</span>
                    <input value={p2a} onChange={(e) => setP2a(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A3 Heim</span>
                    <input value={p3h} onChange={(e) => setP3h(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">A3 Ausw.</span>
                    <input value={p3a} onChange={(e) => setP3a(e.target.value)} inputMode="numeric" className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90" />
                  </label>
                </div>
                <Button variant="secondary" className="mt-4 min-h-[48px] w-full text-[16px] font-semibold" onClick={() => void savePeriodScores()}>
                  Abschnitte speichern
                </Button>
                {shownPeriodLineModalPreview ? (
                  <p className="mt-3 text-center text-[15px] tabular-nums text-white/60">{shownPeriodLineModalPreview}</p>
                ) : null}
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-[14px] font-bold uppercase tracking-[0.22em] text-white/55">Tore</p>
                <p className="mt-2 text-[12px] leading-snug text-white/50">
                  Team wie im Spielbericht: links = Stadion-Heim (wird als <span className="text-white/65">goal</span> gespeichert), rechts =
                  Stadion-Auswärts (<span className="text-white/65">goal_away</span>).
                </p>

                {editingEventId && (editEventType === 'stadium_home' || editEventType === 'stadium_away') ? (
                  <div className="mb-4 mt-4 rounded-2xl border border-red-500/20 bg-red-950/15 p-4 shadow-[0_0_24px_rgba(220,38,38,0.12)]">
                    <p className="text-[14px] font-bold uppercase tracking-[0.2em] text-white/55">Tor bearbeiten</p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Minute</span>
                        <input
                          value={editEventMinute}
                          onChange={(e) => setEditEventMinute(e.target.value)}
                          inputMode="numeric"
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        />
                      </label>
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Team</span>
                        <select
                          value={editEventType}
                          onChange={(e) =>
                            setEditEventType(e.target.value === 'stadium_away' ? 'stadium_away' : 'stadium_home')
                          }
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        >
                          <option value="stadium_home">{homeTeamName}</option>
                          <option value="stadium_away">{awayTeamName}</option>
                        </select>
                      </label>
                    </div>
                    <label className="mt-3 flex flex-col gap-2">
                      <span className="text-[15px] font-medium text-white/70">Torschütze (optional)</span>
                      <select
                        value={editEventPlayerId}
                        onChange={(e) => setEditEventPlayerId(e.target.value)}
                        className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                      >
                        <option value="">—</option><option value="__own_goal__">Eigentor des Gegners (für gewähltes Team)</option>
                        {renderEditorPlayerOptions()}
                      </select>
                    </label>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <Button variant="ghost" className="min-h-[48px] text-[16px] font-semibold" onClick={() => setEditingEventId(null)}>
                        Abbrechen
                      </Button>
                      <Button variant="primary" className="min-h-[48px] text-[16px] font-semibold" onClick={() => void saveEventEdit()}>
                        Speichern
                      </Button>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 space-y-3">
                  {goalEvents.length === 0 ? (
                    <p className="text-[16px] text-white/55">Keine Tore erfasst.</p>
                  ) : (
                    goalEvents.map((g) => (
                      <div
                        key={g.id}
                        className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-xl font-bold text-white">
                            <span className="mr-1.5" aria-hidden>
                              ⚽
                            </span>
                            {finishedMinuteLabel(g.minute)}
                          </p>
                          <p className="mt-1 text-[17px] font-semibold text-white/95">
                            Team {normalizeMatchEventGoalType(g.type) === 'goal_away' ? awayTeamName : homeTeamName}
                          </p>
                          <p className="mt-1 text-[14px] text-white/60">
                            {playerName(g.player_id) ? `Torschütze: ${playerName(g.player_id)}` : 'Ohne Torschütze'}
                          </p>
                        </div>
                        <div className="flex gap-2 sm:flex-shrink-0">
                          <button
                            type="button"
                            className="min-h-[48px] flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-4 text-[16px] font-semibold text-white/85 hover:bg-white/[0.1] sm:flex-initial"
                            onClick={() => beginEditEvent(g)}
                          >
                            Bearbeiten
                          </button>
                          <button
                            type="button"
                            className="min-h-[48px] flex-1 rounded-xl border border-red-400/35 bg-red-500/12 px-4 text-[16px] font-semibold text-red-100 hover:bg-red-500/18 sm:flex-initial"
                            onClick={() => requestDeleteTickerRows([g])}
                          >
                            Löschen
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">Minute</span>
                    <input
                      value={goalMinute}
                      onChange={(e) => setGoalMinute(e.target.value)}
                      inputMode="numeric"
                      className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                      placeholder="z. B. 12"
                    />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="text-[15px] font-medium text-white/70">Team</span>
                    <select
                      value={goalTeam}
                      onChange={(e) => setGoalTeam(e.target.value === 'stadium_away' ? 'stadium_away' : 'stadium_home')}
                      className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                    >
                      <option value="stadium_home">{homeTeamName}</option>
                      <option value="stadium_away">{awayTeamName}</option>
                    </select>
                  </label>
                </div>
                <label className="mt-3 flex flex-col gap-2">
                  <span className="text-[15px] font-medium text-white/70">Torschütze (optional)</span>
                  <select
                    value={goalPlayerId}
                    onChange={(e) => setGoalPlayerId(e.target.value)}
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  >
                    <option value="">—</option><option value="__own_goal__">Eigentor des Gegners (für gewähltes Team)</option>
                    {renderEditorPlayerOptions()}
                  </select>
                </label>
                <Button variant="primary" className="mt-4 min-h-[48px] w-full text-[16px] font-semibold" onClick={() => void addGoal()}>
                  + Neues Tor
                </Button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-[14px] font-bold uppercase tracking-[0.22em] text-white/55">Wechsel</p>

                {editingEventId && editEventType === 'switch' ? (
                  <div className="mb-4 mt-4 rounded-2xl border border-emerald-500/20 bg-emerald-950/15 p-4 shadow-[0_0_24px_rgba(16,185,129,0.1)]">
                    <p className="text-[14px] font-bold uppercase tracking-[0.2em] text-white/55">Wechsel bearbeiten</p>
                    <label className="mt-3 flex flex-col gap-2">
                      <span className="text-[15px] font-medium text-white/70">Minute</span>
                      <input
                        value={editEventMinute}
                        onChange={(e) => setEditEventMinute(e.target.value)}
                        inputMode="numeric"
                        className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                      />
                    </label>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Spieler raus</span>
                        <select
                          value={editSwitchOutPlayerId}
                          onChange={(e) => setEditSwitchOutPlayerId(e.target.value)}
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        >
                          <option value="">—</option>
                          {renderEditorPlayerOptions()}
                        </select>
                      </label>
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Spieler rein</span>
                        <select
                          value={editSwitchInPlayerId}
                          onChange={(e) => setEditSwitchInPlayerId(e.target.value)}
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        >
                          <option value="">—</option>
                          {renderEditorPlayerOptions()}
                        </select>
                      </label>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <Button variant="ghost" className="min-h-[48px] text-[16px] font-semibold" onClick={() => setEditingEventId(null)}>
                        Abbrechen
                      </Button>
                      <Button variant="primary" className="min-h-[48px] text-[16px] font-semibold" onClick={() => void saveEventEdit()}>
                        Speichern
                      </Button>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 space-y-3">
                  {switchRows.length === 0 ? (
                    <p className="text-[16px] text-white/55">Keine Wechsel erfasst.</p>
                  ) : (
                    switchRows.map((row) => {
                      const isAtomic =
                        row.items.length === 1 &&
                        normalizeSubEventType(row.items[0]?.type) === 'substitution';
                      const outEvent =
                        row.items.find((x) => {
                          const t = normalizeSubEventType(x.type);
                          return t === 'sub_out' || t === 'substitution';
                        }) ?? row.items[0]!;
                      const inEvent = isAtomic
                        ? ({
                            ...outEvent,
                            player_id: substitutionInPlayerIdFromRow(outEvent) || outEvent.player_id,
                          } as MatchEventRow)
                        : (row.items.find((x) => normalizeSubEventType(x.type) === 'sub_in') ?? row.items[0]!);
                      return (
                        <div
                          key={row.key}
                          className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-xl font-bold text-white">
                              <span className="mr-1.5" aria-hidden>
                                🔁
                              </span>
                              {finishedMinuteLabel(outEvent.minute)}
                            </p>
                            <p className="mt-1 text-[16px] font-semibold leading-snug text-white/90">
                              <span className="text-red-200/90">Raus {playerName(outEvent.player_id) ?? '—'}</span>
                              <span className="mx-1.5 text-white/35">→</span>
                              <span className="text-emerald-300/90">Rein {playerName(inEvent.player_id) ?? '—'}</span>
                            </p>
                          </div>
                          <div className="flex gap-2 sm:flex-shrink-0">
                            <button
                              type="button"
                              className="min-h-[48px] flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-4 text-[16px] font-semibold text-white/85 hover:bg-white/[0.1] sm:flex-initial"
                              onClick={() => beginEditEvent(outEvent)}
                            >
                              Bearbeiten
                            </button>
                            <button
                              type="button"
                              className="min-h-[48px] flex-1 rounded-xl border border-red-400/35 bg-red-500/12 px-4 text-[16px] font-semibold text-red-100 hover:bg-red-500/18 sm:flex-initial"
                              onClick={() => requestDeleteTickerRows(row.items)}
                            >
                              Löschen
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    value={newSwitchMinute}
                    onChange={(e) => setNewSwitchMinute(e.target.value)}
                    inputMode="numeric"
                    placeholder="Minute"
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  />
                  <select
                    value={newSwitchOutPlayerId}
                    onChange={(e) => setNewSwitchOutPlayerId(e.target.value)}
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  >
                    <option value="">Raus</option>
                    {renderEditorPlayerOptions()}
                  </select>
                  <select
                    value={newSwitchInPlayerId}
                    onChange={(e) => setNewSwitchInPlayerId(e.target.value)}
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  >
                    <option value="">Rein</option>
                    {renderEditorPlayerOptions()}
                  </select>
                </div>
                <Button variant="secondary" className="mt-4 min-h-[48px] w-full text-[16px] font-semibold" onClick={() => void addSwitch()}>
                  + Neuer Wechsel
                </Button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-[14px] font-bold uppercase tracking-[0.22em] text-white/55">Karten</p>

                {editingCardId ? (
                  <div className="mb-4 mt-4 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-4 shadow-[0_0_24px_rgba(245,158,11,0.12)]">
                    <p className="text-[14px] font-bold uppercase tracking-[0.2em] text-white/55">Karte bearbeiten</p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Minute</span>
                        <input
                          value={editCardMinute}
                          onChange={(e) => setEditCardMinute(e.target.value)}
                          inputMode="numeric"
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        />
                      </label>
                      <label className="flex flex-col gap-2">
                        <span className="text-[15px] font-medium text-white/70">Typ</span>
                        <select
                          value={editCardType}
                          onChange={(e) => setEditCardType(e.target.value === 'red_card' ? 'red_card' : 'yellow_card')}
                          className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                        >
                          <option value="yellow_card">Gelb</option>
                          <option value="red_card">Rot</option>
                        </select>
                      </label>
                    </div>
                    <label className="mt-3 flex flex-col gap-2">
                      <span className="text-[15px] font-medium text-white/70">Spieler</span>
                      <select
                        value={editCardPlayerId}
                        onChange={(e) => setEditCardPlayerId(e.target.value)}
                        className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                      >
                        <option value="">—</option>
                        {renderEditorPlayerOptions()}
                      </select>
                    </label>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <Button variant="ghost" className="min-h-[48px] text-[16px] font-semibold" onClick={() => setEditingCardId(null)}>
                        Abbrechen
                      </Button>
                      <Button variant="primary" className="min-h-[48px] text-[16px] font-semibold" onClick={() => void saveCardEdit()}>
                        Speichern
                      </Button>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 space-y-3">
                  {cardEvents.length === 0 ? (
                    <p className="text-[16px] text-white/55">Keine Karten erfasst.</p>
                  ) : (
                    cardEvents.map((c) => {
                      const t = String(c.type ?? '').toLowerCase();
                      const isRed = ['red_card', 'card_red', 'red'].includes(t);
                      return (
                        <div
                          key={c.id}
                          className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-xl font-bold text-white">
                              <span className="mr-1.5" aria-hidden>
                                {isRed ? '🟥' : '🟨'}
                              </span>
                              {finishedMinuteLabel(c.minute)}
                            </p>
                            <p className="mt-1 text-[17px] font-medium text-white/90">{playerName(c.player_id) ?? 'Spieler offen'}</p>
                          </div>
                          <div className="flex gap-2 sm:flex-shrink-0">
                            <button
                              type="button"
                              className="min-h-[48px] flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-4 text-[16px] font-semibold text-white/85 hover:bg-white/[0.1] sm:flex-initial"
                              onClick={() => beginEditCard(c)}
                            >
                              Bearbeiten
                            </button>
                            <button
                              type="button"
                              className="min-h-[48px] flex-1 rounded-xl border border-red-400/35 bg-red-500/12 px-4 text-[16px] font-semibold text-red-100 hover:bg-red-500/18 sm:flex-initial"
                              onClick={() => requestDeleteTickerRows([c])}
                            >
                              Löschen
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    value={newCardMinute}
                    onChange={(e) => setNewCardMinute(e.target.value)}
                    inputMode="numeric"
                    placeholder="Minute"
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  />
                  <select
                    value={newCardType}
                    onChange={(e) => setNewCardType(e.target.value === 'red_card' ? 'red_card' : 'yellow_card')}
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  >
                    <option value="yellow_card">Gelb</option>
                    <option value="red_card">Rot</option>
                  </select>
                  <select
                    value={newCardPlayerId}
                    onChange={(e) => setNewCardPlayerId(e.target.value)}
                    className="min-h-[48px] rounded-xl border border-white/12 bg-black/45 px-3 text-[17px] text-white/90"
                  >
                    <option value="">Spieler</option>
                    {renderEditorPlayerOptions()}
                  </select>
                </div>
                <Button variant="secondary" className="mt-4 min-h-[48px] w-full text-[16px] font-semibold" onClick={() => void addCard()}>
                  + Neue Karte
                </Button>
              </div>
            </div>
          </Modal>

          <Modal
            isOpen={pendingMatchEventDeletes != null && pendingMatchEventDeletes.length > 0}
            title="Ereignis löschen?"
            onClose={() => {
              if (!matchEventSingleDeleteBusy) setPendingMatchEventDeletes(null);
            }}
            footer={
              <div className="flex justify-end gap-2">
                <AppButton
                  variant="secondary"
                  onClick={() => !matchEventSingleDeleteBusy && setPendingMatchEventDeletes(null)}
                  disabled={matchEventSingleDeleteBusy}
                >
                  Abbrechen
                </AppButton>
                <AppButton
                  variant="danger"
                  onClick={() => void confirmPendingMatchEventDelete()}
                  disabled={matchEventSingleDeleteBusy}
                >
                  {matchEventSingleDeleteBusy ? 'Löschen…' : 'Löschen'}
                </AppButton>
              </div>
            }
          >
            <p className="text-[14px] text-white/75">Dieses Ereignis wirklich löschen?</p>
          </Modal>

          <Modal
            isOpen={deleteConfirmOpen}
            title="Termin löschen?"
            onClose={() => {
              if (!deletingEvent) setDeleteConfirmOpen(false);
            }}
            footer={
              <div className="flex justify-end gap-2">
                <AppButton variant="secondary" onClick={() => setDeleteConfirmOpen(false)} disabled={deletingEvent}>
                  Abbrechen
                </AppButton>
                <AppButton variant="danger" onClick={() => void handleDeleteEvent()} disabled={deletingEvent}>
                  {deletingEvent ? 'Löschen…' : 'Endgültig löschen'}
                </AppButton>
              </div>
            }
          >
            <p className="text-[14px] text-white/75">
              Diesen Termin wirklich löschen? Alle zugehörigen Spielbericht-, Liveticker-, Aufstellungs- und Statistikdaten
              werden entfernt.
            </p>
          </Modal>
        </div>
      </div>
    );
  }

  const isAudienceMatchDetail = event.kind === 'match' && !canTrainerManageEvent;
  const isTournament = event.kind === 'tournament';
  const isEventOrOther = event.kind === 'event';
  const showCarpooling =
    !isDemo &&
    Boolean(sessionUser?.id) &&
    !['finished', 'canceled', 'cancelled'].includes(safeText(event.status).toLowerCase()) &&
    ['parent', 'player', 'trainer', 'admin'].includes(effectiveRole) &&
    (event.kind === 'match' || event.kind === 'tournament' || event.kind === 'training');
  const carpoolingCard = showCarpooling && sessionUser?.id ? (
    <EventCarpoolCard
      eventId={event.id}
      defaultExpanded
      eventStartsAt={event.starts_at}
      meetingAt={event.meeting_at}
      defaultLocation={null}
      currentUserId={sessionUser.id}
      myPlayerIds={myAttendancePlayerIds}
      players={players}
      canOffer={['parent', 'trainer', 'admin'].includes(effectiveRole)}
      canManage={canTrainerManageEvent}
    />
  ) : null;
  const tournamentTitle = safeText(eventNotesTitle(event.notes) ?? 'Turnier');
  const tournamentEndLabel = eventTrainingEndDisplay(event.notes);
  const tournamentMeetupLabel = event.meeting_at ? formatMeetupTimeOnlyDe(event.meeting_at) : null;
  const tournamentNotesText = extractAudienceTrainerNotes(event.notes);
  const audienceLocation = linkedVenue
    ? {
        place: linkedVenue.name,
        address: [
          linkedVenue.address,
          [linkedVenue.postal_code, linkedVenue.city].filter(Boolean).join(' '),
        ]
          .filter(Boolean)
          .join(', '),
      }
    : splitCombinedLocation(event.location);
  const audienceMapsCoords = linkedVenue
    ? linkedVenue.latitude != null && linkedVenue.longitude != null
      ? { lat: Number(linkedVenue.latitude), lng: Number(linkedVenue.longitude) }
      : null
    : resolveEventMapsCoords(event.location, event.notes);
  const audienceTrainerNotes = extractAudienceTrainerNotes(event.notes);
  const audienceNavOpts = linkedVenue
    ? venueMapsOpts(linkedVenue)
    : {
        lat: audienceMapsCoords?.lat,
        lng: audienceMapsCoords?.lng,
        place: audienceLocation.place,
        address: audienceLocation.address,
        locationRaw: event.location,
      };
  const canStartNavigation = Boolean(buildMapsNavigationUrl(audienceNavOpts));

  const tournamentTrainerAttendanceSection =
    isTournament && canTrainerViewEvent ? (
      <TournamentCompactAttendancePanel
        players={players}
        playersLoading={playersLoading}
        loadingAttendance={loadingEventAttendance}
        yesCount={eventRsvpCounts.yes}
        noCount={eventRsvpCounts.no}
        openCount={eventRsvpCounts.open}
        injuredCount={eventRsvpCounts.injured}
        getAttendanceStatus={getAttendanceStatus}
        getMatchRsvpDisplay={getMatchRsvpDisplay}
        onSetDetailedStatus={(playerId, status) => { if (canTrainerManageEvent) void handleTrainerTrainingStatus(playerId, status); }}
        onSetAttendance={(playerId, status) => {
          if (!canTrainerManageEvent) return;
          handleTrainerRsvp(playerId, status);
        }}
        sortPlayers={sortPlayersByRsvpBuckets}
        statusBucket={statusBucket}
        readOnly={!canTrainerManageEvent}
      />
    ) : null;

  const trainingTrainerAttendanceSection =
    isTraining && canTrainerViewEvent ? (
      <TrainingAttendancePanel
        players={players}
        getStatus={getTrainingAttendanceStatus}
        getNote={playerId => eventAttendanceReasonByPlayerId[playerId.toLowerCase()] ?? undefined}
        onSetStatus={(playerId, status, note) => {
          if (!canTrainerManageEvent) return;
          void handleTrainerTrainingStatus(playerId, status, note);
        }}
        loading={playersLoading || loadingEventAttendance}
        readOnly={!canTrainerManageEvent}
        className="-mx-1 min-w-0 pb-[max(5.5rem,calc(env(safe-area-inset-bottom,0px)+0.5rem))] sm:-mx-1.5"
      />
    ) : null;

  const handleStartNavigation = () => {
    const opened = openMapsNavigation(audienceNavOpts);
    if (!opened) {
      alert('Kein navigierbarer Spielort hinterlegt.');
    }
  };
  const eventStartTimeLabel = event.starts_at
    ? new Intl.DateTimeFormat('de-AT', {
        timeZone: 'Europe/Vienna',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(event.starts_at))
    : '—';
  const eventMeetupLabel = event.meeting_at
    ? new Intl.DateTimeFormat('de-AT', {
        timeZone: 'Europe/Vienna',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(event.meeting_at))
    : null;
  const { detailsPrimary: eventDetailsPrimary, detailsFurther: eventDetailsFurther } = parseEventDisplayNotes(event.notes);
  const eventFurtherInfoText = safeText(eventDetailsFurther);
  const showFurtherEventInfo =
    isEventOrOther &&
    eventFurtherInfoText.length > 0 &&
    normalizeInfoText(eventFurtherInfoText) !== normalizeInfoText(eventDetailsPrimary);
  const eventCompactTitle =
    safeText(
      eventNotesTitle(event.notes) ??
        safeOptionalText(event.opponent) ??
        getDomainEventLabel(event),
    ) || 'Termin';
  const eventCompactTitleLen = eventCompactTitle.length;
  const eventCompactTitleSizeClass =
    eventCompactTitleLen > 42
      ? 'text-[15px]'
      : eventCompactTitleLen > 30
        ? 'text-[16px]'
        : 'text-[17px]';
  const eventHeroDate = formatHeroDateParts(event.starts_at);
  const eventHeroYear = event.starts_at ? new Date(event.starts_at).getFullYear().toString() : '';
  const eventPlaceLine = safeText(audienceLocation.place);
  const eventAddressLine = safeText(audienceLocation.address);
  const eventTypeRaw = `${eventCompactTitle} ${(event.type ?? '')}`.toLowerCase();
  const EventDetailIcon =
    eventTypeRaw.includes('film') || eventTypeRaw.includes('kino')
      ? Clapperboard
      : eventTypeRaw.includes('eltern')
        ? Users
        : eventTypeRaw.includes('abschluss') || eventTypeRaw.includes('fest') || eventTypeRaw.includes('feier')
          ? PartyPopper
          : eventTypeRaw.includes('essen') || eventTypeRaw.includes('pizza')
            ? Pizza
            : eventTypeRaw.includes('ausflug') || eventTypeRaw.includes('fahrt') || eventTypeRaw.includes('bus')
              ? Bus
              : eventTypeRaw.includes('besprech') || eventTypeRaw.includes('meeting')
                ? ClipboardList
                : CalendarPlus;

  const hasMatchAttendancePage = event.kind === 'match' && canTrainerManageEvent && event.status === 'upcoming';
  const showMatchAttendancePage = hasMatchAttendancePage && attendanceViewRequested;
  const openMatchAttendancePage = () => {
    const next = new URLSearchParams(searchParams);
    next.set('ansicht', 'verfuegbarkeit');
    setSearchParams(next, { state: { matchAttendanceFrom: event.id } });
  };
  const returnFromMatchAttendancePage = () => {
    if (location.state?.matchAttendanceFrom === event.id) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('ansicht');
    setSearchParams(next, { replace: true });
  };

  const renderAttendanceCard = () => (
    <Card
      className={
        isTraining
          ? 'relative flex flex-col gap-4 overflow-hidden border border-[rgba(122,29,42,0.12)] bg-[rgba(18,18,20,0.94)] shadow-[0_0_32px_rgba(122,29,42,0.08),inset_0_1px_0_rgba(255,255,255,0.03)]'
          : isEventOrOther
            ? 'flex flex-col gap-3 border border-white/[0.06] bg-[rgba(10,10,14,0.97)]'
            : `sz-club-event-section relative flex flex-col gap-3 overflow-hidden border ${event.kind === 'match' && canTrainerManageEvent ? '!p-2 sm:!p-4' : ''}`
      }
    >
      {isTraining ? (
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_0%,rgba(122,29,42,0.08)_0%,transparent_58%)]"
          aria-hidden
        />
      ) : null}
      {event.kind === 'match' && !(canTrainerManageEvent && event.status === 'upcoming') ? (
        <button
          type="button"
          className="flex w-full items-center gap-2.5 text-left"
          onClick={() => setMatchAttendanceExpanded((expanded) => !expanded)}
          aria-expanded={matchAttendanceExpanded}
        >
          <span className="sz-club-event-section-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <Users className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden />
          </span>
          <span className="flex-1 text-[19px] font-bold text-white">Zu-/Absagen</span>
          {matchAttendanceExpanded ? (
            <ChevronUp className="h-5 w-5 text-white/55" aria-hidden />
          ) : (
            <ChevronDown className="h-5 w-5 text-white/55" aria-hidden />
          )}
        </button>
      ) : !showMatchAttendancePage ? (
        <CardTitle className={isTraining ? 'relative z-[1]' : undefined}>
          {isTraining ? 'Training-Teilnahme' : 'Zu-/Absagen'}
        </CardTitle>
      ) : null}

      {event.kind !== 'match' || showMatchAttendancePage || matchAttendanceExpanded ? canTrainerManageEvent ? (
        <div className={`flex flex-col gap-3 ${isTraining ? 'relative z-[1]' : ''}`}>
          {isTraining ? (
            <TrainingAttendancePanel
              players={players}
              getStatus={getTrainingAttendanceStatus}
              getNote={playerId => eventAttendanceReasonByPlayerId[playerId.toLowerCase()] ?? undefined} onSetStatus={(playerId, status, note) => void handleTrainerTrainingStatus(playerId, status, note)}
              loading={playersLoading || loadingEventAttendance}
              className="-mx-1 min-w-0 pb-[max(5.5rem,calc(env(safe-area-inset-bottom,0px)+0.5rem))] sm:-mx-1.5"
            />
          ) : (
            <>
          <div className={`mt-1 grid grid-cols-2 gap-2.5 ${eventRsvpCounts.injured > 0 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} [&>div]:min-h-[70px] [&_span]:!text-xs [&_span]:!text-white/80`}>
              <div className="sz-club-rsvp-stat sz-club-rsvp-stat--yes">
                <span>Zugesagt</span>
                <strong>{eventRsvpCounts.yes}</strong>
              </div>
              <div className="sz-club-rsvp-stat sz-club-rsvp-stat--open">
                <span>Offen</span>
                <strong>{eventRsvpCounts.open}</strong>
              </div>
              <div className="sz-club-rsvp-stat sz-club-rsvp-stat--no">
                <span>Abgesagt</span>
                <strong>{eventRsvpCounts.no}</strong>
              </div>
              {eventRsvpCounts.injured > 0 && (
                <div className="sz-club-rsvp-stat border border-orange-500/30 bg-orange-950/20">
                  <span>Verletzt</span>
                  <strong className="!text-orange-300">{eventRsvpCounts.injured}</strong>
                </div>
              )}
            </div>
          <div className={`flex min-w-0 flex-col ${DS_LIST_GAP} border-t border-[#2a2a2e]/60 pt-3`}>
            {(playersLoading || loadingEventAttendance) && (
              <p className="text-[14px] text-white/70">Lade…</p>
            )}
            {!playersLoading && !loadingEventAttendance && players.length === 0 && (
              <p className="text-[14px] text-white/70">Keine Spieler im Kader.</p>
            )}
            {!playersLoading && !loadingEventAttendance && players.length > 0 && (
              (() => {
                const sorted = sortPlayersByRsvpBuckets(players, getAttendanceStatus);
                const openPlayers = sorted.filter((p) => statusBucket(getAttendanceStatus, p.id) === 'open');
                const yesPlayers = sorted.filter((p) => statusBucket(getAttendanceStatus, p.id) === 'yes');
                const injuredPlayers = sorted.filter((p) => getMatchRsvpDisplay(p.id) === 'injured');
                const noPlayers = sorted.filter((p) =>
                  statusBucket(getAttendanceStatus, p.id) === 'no' && getMatchRsvpDisplay(p.id) !== 'injured',
                );

                const renderGroup = (title: 'OFFEN' | 'DABEI' | 'ABWESEND' | 'VERLETZT', group: PlayerItem[]) => {
                  if (group.length === 0) return null;
                  return (
                    <div className={`flex flex-col ${DS_LIST_GAP}`}>
                      <p className="mb-0.5 mt-3 text-sm font-extrabold tracking-wide text-white/90">{title}</p>
                      <ul className={`flex flex-col ${DS_LIST_GAP}`}>
                        {group.map((player) => {
                          const bucket = statusBucket(getAttendanceStatus, player.id);
                          const rsvpDisplay = getMatchRsvpDisplay(player.id);
                          const badge =
                            rsvpDisplay === 'yes'
                              ? 'DABEI'
                              : rsvpDisplay === 'injured'
                                ? 'VERLETZT'
                                : rsvpDisplay === 'sick'
                                  ? 'KRANK'
                                  : bucket === 'no'
                                    ? 'ABWESEND'
                                    : 'OFFEN';
                          const chipTone: DsChipTone =
                            rsvpDisplay === 'yes'
                              ? 'present'
                              : rsvpDisplay === 'injured'
                                ? 'injured'
                                : bucket === 'no'
                                  ? 'absent'
                                  : 'open';
                          return (
                            <li key={player.id} className="w-full">
                              <MatchPlayerRow
                                player={player}
                                status={bucket}
                                layout="team-roster"
                                hideSubline
                                roomy
                                 nameStatus={<PremiumStatusBadge label={badge} tone={chipTone} />}
                                trailing={<AttendanceThumbControls large name={premiumPlayerDisplayName(player)} status={dbStatusToTrainingAttendance(rsvpDisplay) ?? 'open'} isLaz={player.is_laz_player} disabled={matchAttendancePending.has(`${event.id}:${player.id.toLowerCase()}`)}
                                   onSelect={next => void (event.kind === 'match' ? saveMatchAttendance(player.id, next) : handleTrainerTrainingStatus(player.id, next))} />}
                              />
                              {showMatchAttendancePage && matchAttendanceErrors.has(`${event.id}:${player.id.toLowerCase()}`) ? (
                                <p role="alert" className="mt-1 px-2 text-sm text-red-300">
                                  Auswahl konnte nicht gespeichert werden. Bitte tippe erneut.
                                </p>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                };

                return (
                  <div className="flex flex-col gap-1">
                    {renderGroup('DABEI', yesPlayers)}
                    {renderGroup('OFFEN', openPlayers)}
                    {renderGroup('ABWESEND', noPlayers)}
                    {renderGroup('VERLETZT', injuredPlayers)}
                  </div>
                );
              })()
            )}
          </div>
            </>
          )}
        </div>
      ) : canShowSelfRsvp && !isAudienceMatchDetail ? (
        <div className="flex flex-col gap-2">
          {!playerId ? (
            <p className="text-[14px] text-white/90">Kein Spieler zugeordnet. Bitte beim Trainer melden.</p>
          ) : loadingRsvp ? (
            <p className="text-[14px] text-white/70">Lade Status…</p>
          ) : (
            <div className="flex flex-col gap-2">
              {isTraining ? (
                <>
                  <p className="text-[12px] text-white/70">
                    {event.training_absence_deadline_disabled
                      ? 'Absage jederzeit möglich.'
                      : 'Absage bis 12:00 Uhr am Trainingstag möglich (Europe/Vienna).'}
                  </p>
                  {rsvpStatus === 'other_team_training' ? <p className="text-[14px] text-violet-200">Training bei anderer Mannschaft · Einheit angerechnet</p> : null}
                  <details className="rounded-xl border border-white/15 p-3">
                    <summary className="min-h-11 cursor-pointer text-[15px] font-bold">Training bei anderer Mannschaft</summary>
                    <label className="block text-[14px]">Mannschaft / Hinweis<input maxLength={80} placeholder="z. B. U13 · Fahrgemeinschaft" value={cancelReason} onChange={e => setCancelReason(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-white/20 bg-black/40 px-3 text-white" /></label>
                    <p className="my-2 text-[13px] text-white/65">Beim eigenen Team abwesend, Trainingseinheit wird wie LAZ angerechnet.</p>
                    <button type="button" disabled={!trainingCancellationAllowed || !cancelReason.trim()} className="sz-club-event-action min-h-12 w-full rounded-full border disabled:opacity-40" onClick={() => void handleRsvp('other_team_training', cancelReason)}>Andere Mannschaft speichern</button>
                  </details>
                  {!trainingCancellationAllowed &&
                  rsvpStatus !== 'no' &&
                  rsvpStatus !== 'sick' &&
                  rsvpStatus !== 'injured' &&
                  rsvpStatus !== 'other_team_training' &&
                  rsvpStatus !== 'external_training' ? (
                    <p className="mt-1 text-[12px] text-amber-200/90">Absagefrist ist vorbei – Teilnahme gilt als „Dabei“.</p>
                  ) : null}
                  <div
                    className={`mt-3 grid grid-cols-2 ${DS_STAT_GRID_GAP}`}
                  >
                    {rsvpStatus === 'no' ||
                    rsvpStatus === 'sick' ||
                    rsvpStatus === 'injured' ||
                    rsvpStatus === 'other_team_training' ||
                    rsvpStatus === 'external_training' ? (
                      <button
                        type="button"
                        className={`${dsRsvpChoiceClass('yes', true)} col-span-2`}
                        onClick={() => void handleRsvp('yes')}
                      >
                        <ThumbsUp className="h-4 w-4" aria-hidden />
                        Wieder dabei
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={!trainingCancellationAllowed && rsvpStatus !== 'no'}
                      className={`${dsRsvpChoiceClass('no', rsvpStatus === 'no')} col-span-2`}
                      onClick={() => {
                        if (!trainingCancellationAllowed && rsvpStatus !== 'no') return;
                        void handleRsvp('no');
                      }}
                    >
                      <ThumbsDown className="h-4 w-4" aria-hidden />
                      Abwesend
                    </button>
                    <button
                      type="button"
                      className={`${dsActionButtonClass('sick', rsvpStatus === 'sick')} !h-11 !rounded-[16px] !text-sm`}
                      onClick={() => void handleRsvp('sick')}
                    >
                      Krank
                    </button>
                    <button
                      type="button"
                      className={`${dsActionButtonClass('injured', rsvpStatus === 'injured')} !h-11 !rounded-[16px] !text-sm`}
                      onClick={() => void handleRsvp('injured')}
                    >
                      Verletzt
                    </button>
                    {linkedPlayerIsLaz ? (
                      <button
                        type="button"
                        className={`${dsRsvpLazChoiceClass(rsvpStatus === 'external_training')} col-span-2`}
                        onClick={() => void handleRsvp('external_training')}
                      >
                        LAZ
                      </button>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <div className={`mt-1 grid grid-cols-2 ${DS_STAT_GRID_GAP}`}>
                    <button
                      type="button"
                      className={dsRsvpChoiceClass('yes', rsvpStatus === 'yes')}
                      onClick={() => void handleRsvp('yes')}
                    >
                      <ThumbsUp className="h-4 w-4" aria-hidden />
                      Zusage
                    </button>
                    <button
                      type="button"
                      className={dsRsvpChoiceClass('no', rsvpStatus === 'no')}
                      onClick={() => void handleRsvp('no')}
                    >
                      <ThumbsDown className="h-4 w-4" aria-hidden />
                      Absage
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      ) : null : null}
    </Card>
  );

  if (showMatchAttendancePage) {
    const writePending = [...matchAttendancePending].some(key => key.startsWith(`${event.id}:`));
    return (
      <div className={dsPageShellClass()} style={matchClub.style}>
        <div className={dsPageAtmosphereClass()} aria-hidden />
        <MatchPreparationHeader
          title="Verfügbarkeit klären"
          opponent={event.opponent}
          onBack={returnFromMatchAttendancePage}
          hasMatchCenter
          backDisabled={writePending}
        />
        <div className={dsPageContentClass('mx-auto w-full max-w-xl px-4 pb-6 pt-5')}>
          <p className="mb-3 text-sm font-semibold text-white/75">Zu- und Absagen werden direkt gespeichert.</p>
          {renderAttendanceCard()}
          <MatchPreparationActions>
            <div className={MATCH_PREPARATION_ACTIONS_CLASS}>
              <button type="button" onClick={returnFromMatchAttendancePage} disabled={writePending} className={dsPrimaryCtaClass()}>
                {writePending ? 'Speichert…' : 'Fertig'}
              </button>
            </div>
          </MatchPreparationActions>
        </div>
      </div>
    );
  }

  return (
    <div style={matchClub.style} className={`min-h-screen text-white ${event.kind === 'match' || isTraining || isTournament ? 'sz-club-event-detail' : 'bg-black'}`}>
      <div
        className={`mx-auto flex w-full max-w-2xl flex-col overflow-x-hidden px-2 sm:px-4 ${
          isTournament || isTraining || event.kind === 'match'
            ? 'gap-2.5 py-2.5 pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))]'
            : isAudienceMatchDetail
              ? 'gap-3 py-4'
              : 'gap-5 py-5 pb-28'
        }`}
      >
        {!isDemo && event.kind === 'match' && canTrainerManageEvent ? <OefbConflictNotice key={event.id} eventId={event.id} onResolved={() => void loadEvent()} /> : null}
        {event.kind === 'match' ? (
          <CenterHeader title="Matchcenter" />
        ) : !isTournament && !isTraining ? (
          <div className="flex flex-col gap-3">
            <Link to={`${basePath}/termine`} className="text-[14px] text-white/90 hover:text-white">
              ← Zurück zum Spielplan
            </Link>
            <ScheduleEventActionsPanel
              className="w-full"
              rows={[
                {
                  key: 'calendar',
                  label: 'Zum Kalender hinzufügen',
                  icon: <CalendarPlus className="h-4 w-4" strokeWidth={2} aria-hidden />,
                  onClick: () => void handleAddSingleEventToCalendar(),
                },
                ...(canStartNavigation
                  ? [
                      {
                        key: 'navigate',
                        label: 'Navigation starten',
                        icon: <Navigation className="h-4 w-4" strokeWidth={2} aria-hidden />,
                        onClick: handleStartNavigation,
                      },
                    ]
                  : []),
                ...(canTrainerManageEvent
                  ? [
                      {
                        key: 'edit',
                        label: 'Bearbeiten',
                        icon: <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden />,
                        onClick: () => openEditModal(event),
                      },
                      {
                        key: 'delete',
                        label: 'Löschen',
                        icon: <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />,
                        danger: true,
                        onClick: () => setDeleteConfirmOpen(true),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        ) : null}

        {isTournament ? (
          <div className="contents" style={matchClub.style}>
            <TournamentCenterHeader logoUrl={matchClub.brand?.logo_url} />
            {event.status === 'canceled' ? <p role="status" className="rounded-2xl border border-red-400/30 bg-red-950/30 p-4 text-[18px] font-bold text-red-100">Turnier abgesagt</p> : null}
            {reschedulePushFeedback || trainingCancelFeedback ? <div role="status" className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-[16px] text-white/85">
              {reschedulePushFeedback ? <p>{reschedulePushFeedback}</p> : null}
              {trainingCancelFeedback ? <p>{trainingCancelFeedback}</p> : null}
              {trainingPushRetryAvailable && canTrainerManageEvent ? <button type="button" disabled={trainingCancelBusy} className="mt-3 min-h-12 rounded-full border border-white/20 px-4 font-bold" onClick={() => void sendTrainingCancellationPush()}>Benachrichtigung erneut senden</button> : null}
            </div> : null}
            {event.team_season_id ? (
              <TournamentDetailSections
                tournamentEventId={event.id}
                teamSeasonId={event.team_season_id}
                tournamentDayIso={event.starts_at}
                tournamentTitle={tournamentTitle}
                tournamentCanceled={event.status === 'canceled'}
                ourTeamName={ourTeamName}
                location={safeOptionalText(event.location)}
                meetingAt={safeOptionalText(event.meeting_at)}
                officialTournamentUrl={safeOptionalText(event.official_tournament_url)}
                tournamentCoverUrl={safeOptionalText((event as { tournament_cover_url?: unknown }).tournament_cover_url)}
                tournamentNotes={tournamentNotesText}
                headerActions={
                  <><TournamentHeaderQuickActions kind="calendar" onAddToCalendar={() => void handleAddSingleEventToCalendar()} />
                  {!canTrainerViewEvent && canShowSelfRsvp && event.status !== 'canceled' ? <TournamentAttendanceButton status={rsvpStatus} onOpen={()=>setCenterAttendanceOpen(true)}/>:null}</>
                }
                navigationAction={
                  <TournamentHeaderQuickActions kind="navigation" onNavigate={handleStartNavigation} showNavigation={canStartNavigation} />
                }
                quickActions={
                  <TournamentQuickActionBar
                    location={[safeOptionalText(event.location),safeOptionalText(event.address)].filter(Boolean).join(' · ')}
                    dateLabel={new Date(event.starts_at).toLocaleDateString('de-AT',{timeZone:'Europe/Vienna',weekday:'short',day:'2-digit',month:'long',year:'numeric'})}
                    startLabel={eventStartTimeLabel}
                    meetingLabel={eventMeetupLabel}
                    shareTitle={tournamentTitle}
                    tournamentEventId={event.id}
                  />
                }
                canManage={canTrainerManageEvent}
                userId={sessionUser?.id ?? null}
                trainerAttendanceSection={tournamentTrainerAttendanceSection}
                carpoolSection={carpoolingCard}
                attendanceSummary={{
                  playerCount: players.length,
                  yesCount: eventRsvpCounts.yes,
                  noCount: eventRsvpCounts.no,
                  openCount: eventRsvpCounts.open,
                  injuredCount: eventRsvpCounts.injured,
                }}
                trainerFeedSection={
                  canTrainerManageEvent && event.status !== 'canceled' ? (
                    <EventFeedCommunicationSection
                      event={event}
                      userId={sessionUser?.id ?? null}
                      embedded
                    />
                  ) : null
                }
                trainerActions={
                  <ScheduleEventActionsPanel
                    className="mt-0 w-full"
                    aria-label="Turnier bearbeiten"
                    rows={[
                      ...(canTrainerManageEvent
                        ? [
                            {
                              key: 'edit',
                              label: 'Bearbeiten / Verschieben',
                              icon: <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden />,
                              onClick: () => openEditModal(event),
                            },
                            ...(event.status === 'upcoming' ? [{
                              key: 'cancel', label: 'Turnier absagen',
                              icon: <Ban className="h-4 w-4" aria-hidden />,
                              danger: true,
                              onClick: () => { setTrainingCancelError(null); setTrainingCancelFeedback(null); setCancellationPushExtra(''); setTrainingCancelOpen(true); },
                            }] : []),
                            {
                              key: 'delete',
                              label: 'Turnier löschen',
                              icon: <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />,
                              danger: true,
                              onClick: () => setDeleteConfirmOpen(true),
                            },
                          ]
                        : []),
                    ]}
                  />
                }
                onOpenMatchPreparation={(matchId) => {
                  // Eltern/Fans: nur read-only Aufstellung; Trainer: Vorbereitung.
                  if (canTrainerManageEvent && event.status !== 'canceled') {
                    navigate(`${basePath}/match-preparation?matchId=${encodeURIComponent(matchId)}`);
                    return;
                  }
                  navigate(`${basePath}/match-lineup?matchId=${encodeURIComponent(matchId)}`);
                }}
                onOfficialTournamentUrlUpdated={(url) =>
                  setEvent((prev) => (prev ? { ...prev, official_tournament_url: url } : prev))
                }
              />
            ) : null}
          </div>
        ) : isTraining ? (
          <>
            <CenterHeader title="Trainingscenter" />
            <TrainingCompactHero
              title={eventCompactTitle}
              startsAt={event.starts_at}
              location={event.location}
              status={event.status}
              coverUrl={(event as { training_cover_url?: unknown }).training_cover_url}
              actions={<CenterQuickActionBar
              layout="round"
              carpool={carpoolingCard}
              reminders={canTrainerManageEvent && !isDemo ? <><p className="mb-4 text-[16px] text-white/70">Diese Erinnerungen gelten für die gesamte Mannschaft.</p><TeamReminderSettingsPanel teamSeasonId={event.team_season_id} embedded /></> : null}
              onAddToCalendar={() => void handleAddSingleEventToCalendar()}
              onEdit={canTrainerManageEvent ? () => openEditModal(event) : undefined}
              onReschedule={canTrainerManageEvent && event.status === 'upcoming' ? () => openEditModal(event) : undefined}
              onCancel={canTrainerManageEvent && (event.status === 'upcoming' || event.status === 'live')
                ? () => { setTrainingCancelError(null); setCancellationPushExtra(''); setTrainingCancelOpen(true); }
                : undefined}
              onDelete={canTrainerManageEvent ? () => setDeleteConfirmOpen(true) : undefined}
              />}
            />
            {event.status === 'canceled' && trainingCancelFeedback ? (
              <div role="status" className="rounded-xl border border-red-400/30 bg-red-950/30 px-3 py-3 text-[13px] text-red-100">
                <p>{trainingCancelFeedback}</p>
                {trainingPushRetryAvailable && canTrainerManageEvent ? (
                  <AppButton variant="secondary" className="mt-2" disabled={trainingCancelBusy}
                    onClick={() => void sendTrainingCancellationPush()}>
                    {trainingCancelBusy ? 'Sende Push…' : 'Push erneut senden'}
                  </AppButton>
                ) : null}
              </div>
            ) : null}
            {event.team_season_id ? (
              <TrainingDetailSections
                eventId={event.id}
                teamSeasonId={event.team_season_id}
                startsAtIso={event.starts_at}
                endsAtIso={resolveEndAtFromNotes({ startsAtIso: event.starts_at, eventType: 'training', notes: event.notes })}
                status={event.status}
                attendanceSummary={{ playerCount: players.length, yesCount: eventRsvpCounts.yes, openCount: eventRsvpCounts.open, loading: playersLoading || loadingEventAttendance }}
                availablePlayerIds={players.filter(player => getTrainingAttendanceStatus(player.id) === 'present').map(player => player.id)}
                trainingTitle={eventCompactTitle}
                trainingTopics={eventDetailsPrimary}
                trainingLocation={event.location}
                canManage={canTrainerManageEvent && event.status !== 'canceled'}
                canViewHistory={canTrainerViewEvent && !seasonWritable}
                trainerAttendanceSection={event.status === 'canceled' ? null : trainingTrainerAttendanceSection}
              />
            ) : null}
          </>
        ) : isEventOrOther ? (
          <div className="-mx-1 overflow-hidden rounded-[16px] border border-white/[0.1] bg-[linear-gradient(165deg,#16141a_0%,#0a0a0c_52%,#140a10_100%)] px-4 py-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.06)] sm:mx-0">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex w-[52px] shrink-0 flex-col items-center justify-center gap-0 text-center">
                <span className="text-[13px] font-semibold uppercase leading-none tracking-[0.12em] text-[#B85C68]">{eventHeroDate.wd}</span>
                <span className="text-[34px] font-bold tabular-nums leading-none text-white">{eventHeroDate.day}</span>
                <span className="text-[13px] font-medium leading-tight text-white/70">{eventHeroDate.mon}</span>
                {eventHeroYear ? <span className="text-[12px] font-medium leading-tight text-white/45">{eventHeroYear}</span> : null}
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[rgba(255,95,122,0.24)] bg-[radial-gradient(ellipse_70%_65%_at_30%_10%,rgba(255,120,160,0.22)_0%,rgba(68,18,30,0.42)_55%,rgba(14,14,18,0.92)_100%)] shadow-[0_0_18px_rgba(255,84,124,0.16),inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <EventDetailIcon className="h-5 w-5 text-[#FF9CB1]" strokeWidth={2.1} aria-hidden />
                </div>
                <p
                  className={`min-w-0 flex-1 line-clamp-2 font-bold leading-[1.14] text-white break-words ${eventCompactTitleSizeClass}`}
                  title={eventCompactTitle}
                >
                  {eventCompactTitle}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex w-full min-w-0 flex-col">
            <MatchCardLigaportal
              className="sz-club-event-match-card relative z-[1] w-full max-w-full rounded-[20px]"
              compactDetailGame
              ourTeamName={ourTeamName}
              ageGroup={eventTeamSeason?.age_group}
              opponent={event.opponent}
              opponentLogoUrl={event.opponent_logo_url ?? null}
              isHome={event.is_home}
              startsAt={event.starts_at}
              status={event.status}
              kind={event.kind}
              eventType={(event as any).type ?? undefined}
              matchType={
                event.kind === 'match'
                  ? (event.match_type ??
                      (!event.type || event.type === 'game' ? 'league' : event.type))
                  : null
              }
              notes={event.notes}
              location={event.location}
              address={event.location}
              meetupAt={event.meeting_at}
              showMeetup={showMeetup}
              role={effectiveRole}
              squadStatus={event.match_id ? personalSquadStatusByMatchId[event.match_id] ?? null : null}
              isPublicView={true}
            />
        {event.kind === 'match' ? (
          <CenterQuickActionBar
            layout="round"
              communication={canTrainerManageEvent && event.status !== 'canceled' ? <div className="space-y-4"><MatchFeedSwitches eventId={event.id} /><EventFeedCommunicationSection event={event} userId={sessionUser?.id ?? null} embedded /></div> : null}
              carpool={carpoolingCard}
              reminders={canTrainerManageEvent && !isDemo ? <><p className="mb-4 text-[16px] text-white/70">Diese Erinnerungen gelten für die gesamte Mannschaft.</p><TeamReminderSettingsPanel teamSeasonId={event.team_season_id} embedded /></> : null}
            managementSettings={canTrainerManageEvent && event.status !== 'canceled' && event.match_id && matchMinPlaytime && !isDemo ? (
              <MinimumPlaytimeMatchSettings matchId={event.match_id} plannedMinutes={matchMinPlaytime.plannedMinutes}
                enabled={matchMinPlaytime.enabled} minutes={matchMinPlaytime.minutes} onSaved={setMatchMinPlaytime} />
            ) : null}
            cancelLabel="Spiel absagen"
            onAddToCalendar={() => void handleAddSingleEventToCalendar()}
            onNavigate={canStartNavigation ? handleStartNavigation : undefined}
            showNavigation={canStartNavigation}
            onEdit={canTrainerManageEvent ? () => openEditModal(event) : undefined}
            onReschedule={canTrainerManageEvent && event.status === 'upcoming' ? () => openEditModal(event) : undefined}
            onCancel={canTrainerManageEvent && event.status === 'upcoming'
              ? () => { setTrainingCancelError(null); setCancellationPushExtra(''); setTrainingCancelOpen(true); }
              : undefined}
            onDelete={canTrainerManageEvent ? () => setDeleteConfirmOpen(true) : undefined}
          />
        ) : null}

          </div>
        )}

        {event.kind === 'match' && canTrainerManageEvent && event.status === 'upcoming' ? <MatchPreparationAssistant
          matchId={event.match_id} centerEventId={event.id} matchLabel={event.is_home === false ? `${event.opponent || 'Gegner'} · ${ourTeamName}` : `${ourTeamName} · ${event.opponent || 'Gegner'}`} basePath={basePath} playerCount={players.length} yesCount={eventRsvpCounts.yes} openCount={eventRsvpCounts.open}
          injuredCount={eventRsvpCounts.injured} attendanceLoading={playersLoading || loadingEventAttendance} onOpenAttendance={openMatchAttendancePage}
        /> : null}

        {!isDemo && event.kind === 'match' && event.status !== 'canceled' && event.team_season_id && (
          <MatchHeadToHead eventId={event.id} matchId={event.match_id ?? undefined} teamSeasonId={event.team_season_id} ownTeamName={ourTeamName} opponentName={event.opponent ?? undefined} opponentLogoSrc={getClubLogo(event.opponent ?? '', { logoUrl: event.opponent_logo_url })} canManage={canTrainerManageEvent} preview />
        )}

        {(event.kind === 'match' || event.kind === 'training') && reschedulePushFeedback ? (
          <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-950/25 px-3 py-2 text-[13px] text-amber-100">
            {reschedulePushFeedback}
          </p>
        ) : null}
        {event.kind === 'match' && event.status === 'canceled' ? (
          <div role="status" className="rounded-xl border border-red-400/35 bg-red-950/35 px-3 py-3 text-center text-[14px] font-bold uppercase tracking-widest text-red-100">
            Spiel abgesagt
          </div>
        ) : null}
        {event.kind === 'match' && event.status === 'canceled' && trainingCancelFeedback ? (
          <p role="status" className="rounded-xl border border-red-400/30 bg-red-950/25 px-3 py-2 text-[13px] text-red-100">{trainingCancelFeedback}</p>
        ) : null}

        {isEventOrOther ? (
          <Card className="flex flex-col gap-3 border border-white/[0.06] bg-[rgba(10,10,14,0.97)]">
            <CardTitle>Event Infos</CardTitle>
            <div className={`grid grid-cols-1 ${DS_STAT_GRID_GAP}`}>
              <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B85C68]" strokeWidth={2} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Ort</p>
                  <p className="text-[14px] font-medium leading-snug text-white/88">{eventPlaceLine || '—'}</p>
                  {eventAddressLine ? (
                    <p className="mt-0.5 text-[14px] font-medium leading-snug text-white/62">{eventAddressLine}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#B85C68]" strokeWidth={2} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Beginn</p>
                  <p className="text-[14px] font-medium leading-snug text-white/88">{eventStartTimeLabel} Uhr</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-[#B85C68]" strokeWidth={2} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Details</p>
                  <p className="break-words text-[14px] font-medium leading-snug text-white/88">
                    {eventDetailsPrimary?.trim() || '—'}
                  </p>
                </div>
              </div>
              {eventMeetupLabel ? (
                <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#B85C68]" strokeWidth={2} aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55">Treffpunkt</p>
                    <p className="text-[14px] font-medium leading-snug text-white/88">{eventMeetupLabel} Uhr</p>
                  </div>
                </div>
              ) : null}
            </div>
          </Card>
        ) : null}


        {isAudienceMatchDetail && event.status !== 'canceled' && canShowSelfRsvp ? (
          <Card className="flex flex-col gap-3 border border-white/[0.06] bg-[rgba(10,10,14,0.97)]">
            <CardTitle>Zu-/Absagen</CardTitle>
            {!playerId ? (
              <p className="text-[14px] text-white/90">Kein Spieler zugeordnet. Bitte beim Trainer melden.</p>
            ) : loadingRsvp ? (
              <p className="text-[14px] text-white/70">Lade Status…</p>
            ) : (
              <>
                <div className={`grid grid-cols-2 ${DS_STAT_GRID_GAP}`}>
                  <button
                    type="button"
                    className={dsRsvpChoiceClass('yes', rsvpStatus === 'yes')}
                    onClick={() => void handleRsvp('yes')}
                  >
                    <ThumbsUp className="h-4 w-4" aria-hidden />
                    Zusage
                  </button>
                  <button
                    type="button"
                    className={dsRsvpChoiceClass('no', rsvpStatus === 'no')}
                    onClick={() => void handleRsvp('no')}
                  >
                    <ThumbsDown className="h-4 w-4" aria-hidden />
                    Absage
                  </button>
                </div>
                {rsvpStatus === 'yes' || rsvpStatus === 'no' ? (
                  <p className="text-center text-[12px] text-white/48">
                    Aktive Auswahl erneut tippen = Offen
                  </p>
                ) : null}
              </>
            )}
          </Card>
        ) : null}



        {isAudienceMatchDetail && event.status === 'live' && event.match_id ? (
          <div className="flex flex-col gap-2.5 rounded-[14px] border border-red-500/28 bg-[linear-gradient(135deg,rgba(58,18,24,0.55)_0%,rgba(12,12,14,0.96)_100%)] px-3.5 py-3.5 shadow-[0_0_22px_rgba(220,38,38,0.14)]">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" aria-hidden />
              <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-red-400">Live</span>
              <span className="text-[13px] text-white/65">Spiel läuft gerade</span>
            </div>
            <button
              type="button"
              className={`flex w-full min-h-[48px] items-center justify-center gap-2 ${dsPrimaryCtaClass()}`}
              onClick={() =>
                navigate(`${basePath}/live?matchId=${encodeURIComponent(event.match_id!)}`)
              }
            >
              <Radio className="h-4 w-4" strokeWidth={2} aria-hidden />
              Livespiel öffnen
              <ChevronRight className="h-4 w-4 shrink-0 opacity-80" strokeWidth={2} aria-hidden />
            </button>
          </div>
        ) : null}

        {isAudienceMatchDetail && event.status !== 'canceled' ? (
          <AudienceMatchdayDetailCard
            showMeetup={showMeetup}
            meetupAt={event.meeting_at}
            meetupPlaceLine={audienceLocation.place}
            placeLine={audienceLocation.place}
            addressLine={audienceLocation.address}
            trainerNotes={audienceTrainerNotes}
            status={event.status}
            matchId={event.match_id}
            onOpenLive={
              event.status === 'live' && event.match_id
                ? () => navigate(`${basePath}/live?matchId=${encodeURIComponent(event.match_id!)}`)
                : undefined
            }
          />
        ) : null}

        {!hasMatchAttendancePage && !isFan &&
        !(isTraining && event.status === 'canceled') &&
        !(event.kind === 'match' && event.status === 'canceled') &&
        !(isAudienceMatchDetail && canShowSelfRsvp) &&
        !(isTournament && (canTrainerViewEvent || event.status === 'canceled')) &&
        !(isTraining && canTrainerViewEvent) ? (
          <CenterAttendanceSurface
            title={isTournament ? 'Zu-/Absage' : undefined}
            className={isTournament ? 'tournamentWorkflowModal' : event.kind === 'match' ? 'matchAttendanceModal' : undefined}
            dialog={isTournament && !canTrainerViewEvent && canShowSelfRsvp}
            open={centerAttendanceOpen}
            onClose={() => setCenterAttendanceOpen(false)}
          >
            {renderAttendanceCard()}
          </CenterAttendanceSurface>
        ) : null}



        {isEventOrOther && showFurtherEventInfo ? (
          <Card className="flex flex-col gap-2 border border-white/[0.06] bg-[rgba(10,10,14,0.97)]">
            <CardTitle>Weitere Infos</CardTitle>
            <p className="break-words text-[14px] leading-snug text-white/80">{eventFurtherInfoText}</p>
          </Card>
        ) : null}

        {event.kind === 'match' && event.status === 'live' && event.match_id && !isAudienceMatchDetail ? (
          <Card className="flex flex-col gap-3">
            <CardTitle>Livespiel</CardTitle>
            <p className="text-[14px] text-white/75">
              Aufstellung, Spielstand und Ereignisse findest du im zentralen Livespiel unter „Live“.
            </p>
            <Link
              to={`${basePath}/live?matchId=${encodeURIComponent(event.match_id)}`}
              className={`flex w-full min-h-[48px] items-center justify-center gap-2 ${dsPrimaryCtaClass()}`}
            >
              Zum Livespiel
              <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
            </Link>
            {canTrainerManageEvent ? (
              <Link
                to={`${basePath}/match-preparation?matchId=${encodeURIComponent(event.match_id)}`}
                className={`flex w-full min-h-[44px] items-center justify-center ${dsSecondaryCtaClass()}`}
              >
                Vorbereitung bearbeiten
              </Link>
            ) : null}
          </Card>
        ) : null}

        <Modal
          isOpen={attendanceModalOpen}
          title={isTraining ? 'Absage (Training)' : 'Zu-/Absage'}
          onClose={() => {
            setAttendanceModalOpen(false);
            setCancelReason('');
          }}
          footer={
            <Button
              variant="soft"
              onClick={() => {
                setAttendanceModalOpen(false);
                setCancelReason('');
              }}
            >
              Schließen
            </Button>
          }
        >
          {isTraining ? (
            <>
              <p className="mb-4 text-[14px] text-white/75">
                Standard ist „Dabei“. Nur Absagen werden gespeichert.{' '}
                {event?.training_absence_deadline_disabled
                  ? 'Absage jederzeit möglich.'
                  : 'Absage bis 12:00 Uhr am Trainingstag möglich (Europe/Vienna).'}
              </p>
              <div>
                <label className="mb-1 block text-[14px] font-medium text-white/90">
                  Grund (optional)
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(ev) => setCancelReason(ev.target.value)}
                  className="w-full min-h-[80px] px-3 py-2 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--text-main)]"
                  placeholder="z. B. Krankheit, keine Zeit, etc."
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {rsvpStatus === 'no' ||
                rsvpStatus === 'sick' ||
                rsvpStatus === 'injured' ||
                rsvpStatus === 'external_training' ? (
                  <Button
                    variant="positive"
                    className="col-span-2"
                    onClick={() => handleRsvp('yes')}
                  >
                    Wieder dabei
                  </Button>
                ) : null}
                <Button
                  variant="negative"
                  className="col-span-2"
                  disabled={!trainingCancellationAllowed || rsvpStatus === 'no'}
                  onClick={() => handleRsvp('no', cancelReason)}
                >
                  Abwesend
                </Button>
                <Button
                  variant="soft"
                  className={dsActionButtonClass('sick', rsvpStatus === 'sick')}
                  onClick={() => handleRsvp('sick', cancelReason)}
                >
                  Krank
                </Button>
                <Button
                  variant="soft"
                  className={dsActionButtonClass('injured', rsvpStatus === 'injured')}
                  onClick={() => handleRsvp('injured', cancelReason)}
                >
                  Verletzt
                </Button>
                {linkedPlayerIsLaz ? (
                  <Button
                    variant="soft"
                    className={`${dsRsvpLazChoiceClass(rsvpStatus === 'external_training')} col-span-2`}
                    onClick={() => handleRsvp('external_training')}
                  >
                    LAZ
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <p className="mb-4 text-[14px] text-white/75">
                Standard ist „Offen“, bis du zusagst oder absagst.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="positive"
                  onClick={() => {
                    console.log('[ATTENDANCE BUTTON CLICKED]', 'yes');
                    handleRsvp('yes');
                  }}
                >
                  Zusage
                </Button>
                <Button
                  variant="negative"
                  onClick={() => {
                    console.log('[ATTENDANCE BUTTON CLICKED]', 'no');
                    handleRsvp('no');
                  }}
                >
                  Absage
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          isOpen={Boolean(calendarActionError)}
          title="Kalenderaktion"
          onClose={() => setCalendarActionError(null)}
          footer={
            <Button variant="soft" onClick={() => setCalendarActionError(null)}>
              OK
            </Button>
          }
        >
          <p className="text-[14px] text-white/75">{calendarActionError}</p>
        </Modal>
        <Modal
          isOpen={trainingCancelOpen}
          title={event.kind === 'tournament' ? 'Turnier absagen und Beteiligte informieren?' : `${event.kind === 'training' ? 'Training' : 'Spiel'} absagen und Push senden?`}
          onClose={() => { if (!trainingCancelBusy) setTrainingCancelOpen(false); }}
          footer={
            <div className="flex justify-end gap-2">
              <AppButton variant="secondary" disabled={trainingCancelBusy} onClick={() => setTrainingCancelOpen(false)}>Zurück</AppButton>
              <AppButton variant="danger" disabled={trainingCancelBusy} onClick={() => void handleCancelTraining()}>
                {trainingCancelBusy ? 'Bitte warten…' : event.kind === 'tournament' ? 'Absagen & informieren' : 'Absagen und Push senden'}
              </AppButton>
            </div>
          }
        >
          <p className="text-[14px] text-white/75">
            {event.kind === 'tournament' ? tournamentTitle : event.kind === 'training' ? eventCompactTitle : `Spiel gegen ${event.opponent || 'den Gegner'}`}  am {new Intl.DateTimeFormat('de-AT', {
              timeZone: 'Europe/Vienna', day: '2-digit', month: '2-digit', year: 'numeric',
              hour: '2-digit', minute: '2-digit',
            }).format(new Date(event.starts_at))} Uhr wird abgesagt. Der Termin bleibt als abgesagt gespeichert. Eltern und Spieler erhalten eine Team-Nachricht und, falls aktiviert, eine Push-Benachrichtigung.
          </p>
          <div className="mt-3 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-[13px] text-white/80">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-white/50">Nachrichtenvorschau</p>
            <p className="whitespace-pre-wrap">{cancellationPushText(event, cancellationPushExtra)}</p>
          </div>
          <label className="mt-3 block text-[13px] text-white/80">
            Zusätzliche Nachricht (optional)
            <textarea value={cancellationPushExtra} onChange={(e) => setCancellationPushExtra(e.target.value)}
              maxLength={500} rows={3} placeholder="z. B. Der Platz ist gesperrt. Nächstes Training wie gewohnt am Donnerstag."
              className="mt-1 block w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-white placeholder:text-white/35" />
          </label>
          {trainingCancelError ? <p role="alert" className="mt-2 text-[13px] text-red-300">{trainingCancelError}</p> : null}
        </Modal>
        <Modal
          isOpen={deleteConfirmOpen}
          title={isTournament ? 'Turnier wirklich löschen?' : isTraining ? 'Trainingstermin wirklich löschen?' : 'Termin löschen?'}
          onClose={() => {
            if (!deletingEvent) setDeleteConfirmOpen(false);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <AppButton
                variant="secondary"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deletingEvent}
              >
                Abbrechen
              </AppButton>
              <AppButton
                variant="danger"
                onClick={() => void handleDeleteEvent()}
                disabled={deletingEvent}
              >
                {deletingEvent ? 'Löschen…' : isTournament ? 'Turnier löschen' : isTraining ? 'Trainingstermin löschen' : 'Endgültig löschen'}
              </AppButton>
            </div>
          }
        >
          <p className="text-[14px] text-white/75">
            {isTournament
              ? 'Nur für irrtümlich angelegte Termine. Dabei werden Turnierdaten und zugehörige Spiele entfernt. Für ein ausfallendes Turnier bitte „Turnier absagen“ verwenden, damit die Beteiligten informiert werden.'
              : isTraining
                ? 'Diesen Trainingstermin wirklich löschen? Die Verknüpfung zur Trainingsplanung und alle zugehörigen Termindaten werden entfernt.'
                : 'Diesen Termin wirklich löschen? Alle zugehörigen Spielbericht-, Liveticker-, Aufstellungs- und Statistikdaten werden entfernt.'}
          </p>
        </Modal>
        <Modal
          isOpen={editModalOpen}
          title="Termin bearbeiten"
          className="eventEditModal"
          onClose={closeEditModal}
          footer={
            <div className="flex w-full min-w-0 gap-2.5">
              <AppButton variant="secondary" onClick={closeEditModal} className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-white/15">
                Abbrechen
              </AppButton>
              <AppButton type="submit" form="event-detail-edit-form" variant="primary" disabled={savingEdit} className="min-h-[46px] min-w-0 flex-1 rounded-xl">
                {savingEdit ? 'Speichern…' : 'Speichern'}
              </AppButton>
            </div>
          }
        >
          <form id="event-detail-edit-form" onSubmit={handleEditSubmit} className="min-w-0 space-y-4">
            {editEvent?.status === 'upcoming' && (editEvent.kind === 'match' || editEvent.kind === 'training' || editEvent.kind === 'tournament') ? (
              <section className="rounded-xl border border-amber-400/25 bg-amber-950/20 px-3 py-3 text-[16px] text-amber-100">
                <p>Änderungen werden nach dem Speichern automatisch an Eltern und Spieler gemeldet:</p>
                <p className="mt-2 whitespace-pre-wrap rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-white/85">
                  {(() => {
                    const previewStartsAt = parseViennaDateTimeLocalToUtcIso(editDateTime);
                    if (!previewStartsAt) return 'Bitte gültiges Datum und Uhrzeit eingeben.';
                    const previewLocation = editIsExternalLocation || !editVenue
                      ? combineLocationParts(editLocation, editLocationAddress)
                      : locationTextFromVenue(editVenue);
                    if (editEvent.kind === 'tournament') {
                      const previewMeeting = editMeetupAt.trim() ? meetupUtcIsoOnViennaEventDay(previewStartsAt, editMeetupAt.trim()) : null;
                      const notice = tournamentChangeNotice(editEvent, { starts_at: previewStartsAt, meeting_at: previewMeeting, location: previewLocation }, editTitle);
                      return notice ? appendPersonalPushText(notice.body, reschedulePushExtra) : 'Datum, Beginn, Treffpunkt und Spielort unverändert – keine Benachrichtigung beim Speichern.';
                    }
                    if (!eventStartMinuteChanged(editEvent.starts_at, previewStartsAt)) return 'Datum/Uhrzeit noch unverändert – kein Push beim Speichern.';
                    return reschedulePushText(editEvent, previewStartsAt, previewLocation, reschedulePushExtra);
                  })()}
                </p>
                {editEvent.kind === 'tournament' ? <p className="mt-3 text-[15px]">Bei einer Verschiebung bitte auch den Turnierplan prüfen und bei Bedarf neu importieren. Einzelne Spielzeiten bleiben erhalten.</p> : null}
                <label className="mt-3 block text-white/85">
                  Zusätzliche Nachricht (optional)
                  <textarea value={reschedulePushExtra} onChange={(e) => setReschedulePushExtra(e.target.value)}
                    maxLength={500} rows={2} placeholder="z. B. Bitte die neue Treffpunktzeit beachten."
                    className="mt-1 block w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-white placeholder:text-white/35" />
                </label>
              </section>
            ) : null}
            <section className="eventEditSection rounded-xl border p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">Basisdaten</p>
              <div className="space-y-3">
                <div>
                  <label htmlFor="event-detail-edit-opponent" className="mb-1 block text-sm font-medium text-[var(--text-main)]">
                    {editEvent?.kind === 'match' ? 'Gegner / Bezeichnung' : 'Titel / Bezeichnung'}
                  </label>
                  <input
                    id="event-detail-edit-opponent"
                    type="text"
                    value={editEvent?.kind === 'match' ? editOpponent : editTitle}
                    onChange={(e) =>
                      editEvent?.kind === 'match'
                        ? setEditOpponent(e.target.value)
                        : setEditTitle(e.target.value)
                    }
                    className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                  />
                  {editEvent?.kind === 'match' ? (
                    <div className="mt-3">
                      <OpponentLogoField
                        opponentName={editOpponent}
                        clubId={editClubId}
                        logoUrl={editOpponentLogoUrl}
                        onLogoUrlChange={onEditOpponentLogoUrlChange}
                        disabled={savingEdit}
                        onUploadError={setEditLogoUploadError}
                      />
                      {editLogoUploadError ? (
                        <p className="mt-1 text-[12px] text-red-300" role="alert">
                          {editLogoUploadError}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {editEvent?.kind !== 'match' ? (
                    <p className="mt-1 text-xs text-white/50">Steuert die Überschrift auf der Termine-Karte.</p>
                  ) : null}
                </div>
                {editEvent?.kind === 'event' ? (
                  <div>
                    <p className="mb-1 block text-sm font-medium text-[var(--text-main)]">Eventtyp</p>
                    <div className="grid grid-cols-2 gap-2">
                      {EVENT_TYPE_CHIPS.map((chip) => {
                        const Icon = chip.icon;
                        const titleLc = (editTitle ?? '').toLowerCase();
                        const keywordMatch = chip.keywords.some((k) => titleLc.includes(k));
                        const selected = editSheetEventType === chip.value && (chip.keywords.length === 0 || keywordMatch || chip.label === 'Sonstiges');
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => setEditSheetEventType(chip.value)}
                            className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-2.5 text-[12px] font-semibold transition ${
                              selected
                                ? 'border-red-400/45 bg-red-900/25 text-red-100 shadow-[0_0_14px_rgba(220,38,38,0.22)]'
                                : 'border-white/[0.12] bg-white/[0.03] text-white/80'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
                            <span className="text-left leading-tight">{chip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="eventEditSection rounded-xl border p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">Zeiten</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="event-detail-edit-datetime" className="mb-1 block text-sm font-medium text-[var(--text-main)]">
                    Beginn *
                  </label>
                  <input
                    id="event-detail-edit-datetime"
                    type="datetime-local"
                    required
                    value={editDateTime}
                    onChange={(e) => setEditDateTime(e.target.value)}
                    className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label htmlFor="event-detail-edit-end-time" className="mb-1 block text-sm font-medium text-[var(--text-main)]">
                    Ende (optional)
                  </label>
                  <input
                    id="event-detail-edit-end-time"
                    type="time"
                    value={editEndTime}
                    onChange={(e) => setEditEndTime(e.target.value)}
                    className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                  />
                </div>
                <div>
                  <label htmlFor="event-detail-edit-meetup" className="mb-1 block text-sm font-medium text-[var(--text-main)]">
                    Treffpunkt (optional)
                  </label>
                  <input
                    id="event-detail-edit-meetup"
                    type="time"
                    value={editMeetupAt}
                    onChange={(e) => setEditMeetupAt(e.target.value)}
                    className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                  />
                </div>
              </div>
            </section>

            <section className="eventEditSection rounded-xl border p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">Ort</p>
              {!editIsHallTraining && (editEvent?.kind === 'training' || (editEvent?.kind === 'match' && editEvent.is_home === true)) ? (
                <label className="mb-3 flex cursor-pointer items-start gap-2 text-sm text-[var(--text-main)]">
                  <input
                    type="checkbox"
                    className="mt-1 rounded border-[var(--glass-border)]"
                    checked={editUseExternalLocation}
                    onChange={(e) => {
                      setEditUseExternalLocation(e.target.checked);
                      setEditFacilitySelection({ fieldId: null, zoneId: null });
                      if (e.target.checked) setEditVenue(null);
                    }}
                  />
                  <span>Externer Ort – keine interne Platzreservierung</span>
                </label>
              ) : null}
              <VenuePicker
                hallOnly={editIsHallTraining}
                teamSeasonId={editEvent?.team_season_id ?? null}
                venueId={editVenue?.id ?? null}
                onVenueChange={(v) => {
                  setEditVenue(v);
                  setEditFacilitySelection({ fieldId: null, zoneId: null });
                }}
                locationName={editLocation}
                locationAddress={editLocationAddress}
                onLocationNameChange={setEditLocation}
                onLocationAddressChange={setEditLocationAddress}
                matchContext={
                  editEvent?.kind === 'match'
                    ? {
                        isHome: editEvent.is_home,
                        opponentName: editOpponent || editEvent.opponent || '',
                      }
                    : null
                }
                purpose={
                  editEvent?.kind === 'training'
                    ? 'training'
                    : editEvent?.kind === 'match' && editEvent.is_home === true
                      ? 'home_match'
                      : 'general'
                }
                exclusiveExternal={
                  Boolean(
                    (editEvent?.kind === 'training' ||
                      (editEvent?.kind === 'match' && editEvent.is_home === true)) &&
                      editUseExternalLocation,
                  )
                }
                labelClass="mb-1 block text-sm font-medium text-[var(--text-main)]"
                inputClass="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                disabled={savingEdit}
              />
              {(editEvent?.kind === 'training' || (editEvent?.kind === 'match' && editEvent.is_home === true)) &&
              !editIsHallTraining && !editIsExternalLocation ? (
                <div className="mt-3">
                  <TrainingFacilityFields
                    venueId={editVenue?.id ?? null}
                    value={editFacilitySelection}
                    onChange={setEditFacilitySelection}
                    labelClass="mb-1 block text-sm font-medium text-[var(--text-main)]"
                    inputClass="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
                    disabled={savingEdit}
                  />
                </div>
              ) : null}
            </section>

            <section className="eventEditSection rounded-xl border p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55">Details</p>
              <textarea
                value={editDetails}
                onChange={(e) => setEditDetails(e.target.value)}
                rows={4}
                placeholder="Beschreibung / Hinweise / Zusatzinfos"
                className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-[var(--text-main)]"
              />
            </section>
            {editEvent?.kind === 'training' ? (
              <label className="flex cursor-pointer items-start gap-2 text-sm text-[var(--text-main)]">
                <input
                  type="checkbox"
                  className="mt-1 rounded border-[var(--glass-border)]"
                  checked={editTrainingDeadlineDisabled}
                  onChange={(e) => setEditTrainingDeadlineDisabled(e.target.checked)}
                />
                <span>
                  Keine Absagefrist (Absage jederzeit möglich). Wenn nicht angehakt: Absage bis 12:00 Uhr am Trainingstag (Europe/Vienna).
                </span>
              </label>
            ) : null}
            {editError ? (
              <p className="text-sm text-red-600" role="alert">
                {editError}
              </p>
            ) : null}
          </form>
        </Modal>

        {isFan && (
          <p className="text-center text-sm text-white/70">
            Nur Matchinformationen. Zu-/Absage steht nur Spielern, Eltern und Trainern zur Verfügung.
          </p>
        )}
      </div>
    </div>
  );
};
