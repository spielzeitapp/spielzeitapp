import { Modal } from '../../app/ui/Modal';
import { DEFAULT_TOURNAMENT_MATCH_RULES, fetchTournamentMatchRules } from '../../lib/tournamentMatchRules';
import { fetchTournamentSquadPlayerIds } from '../../lib/tournamentSquad';
import { prepareTournamentMatchFromTemplate } from '../../lib/tournamentLineupTemplates';
import { fetchTournamentParticipants, tournamentOfficialOwnScore } from '../../lib/tournamentPlan';
import { TournamentShootout } from '../../components/tournament/TournamentShootout';
import { TournamentBlockControl } from '../../components/tournament/TournamentBlockControl';
import { TournamentGoalBackfillDialog } from '../../components/tournament/TournamentGoalBackfillDialog';
import { readTournamentMatchDecision, recordShootoutAttempt, undoShootoutAttempt, type TournamentMatchDecision } from '../../../server/lib/tournamentMatchDecision.js';
import { planBlockChange, type BlockChange } from '../../lib/tournamentBlocks';
import { DemoFormationPreview } from '../../demo/components/DemoFormationPreview';
import { ClubLogo } from '../../components/branding/ClubLogo';
import { useClubOpponentLogos, preferredClubLogo } from '../../hooks/useClubOpponentLogos';
import { useMatchClubBranding } from '../../hooks/useMatchClubBranding';
import '../../components/match/finishedClubTheme.css';
import { OefbLiveReport, useOefbLiveReport } from '../../components/match/OefbLiveReport';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { matchCenterPath, matchLineupPath, withMatchCenterEvent } from '../../lib/matchPreparationAccess';
import { FinishedMatchAttendance } from '../../components/match/FinishedMatchAttendance';
import { MatchHeadToHead } from '../../components/match/MatchHeadToHead';
import { ArrowLeft, ArrowLeftRight, BarChart3, CalendarDays, Clapperboard, ClipboardList, FileText, MapPin, Pause, Play, Radio, Shirt, Square } from 'lucide-react';
import { useSession } from '../../auth/useSession';
import { usePlayers, type PlayerItem } from '../../hooks/usePlayers';
import { PlayerProfileModal } from '../../components/team/PlayerProfileModal';
import {
  LivePageHeader,
  LivePremiumShell,
  LiveScheduleCtaLink,
} from '../../components/live/LivePremiumShell';
import { PremiumEmptyState } from '../../ui';
import { canManageRoster, normalizeRole } from '../../lib/roles';
import { useMatchTimer } from '../../hooks/useMatchTimer';
import { useResetScrollOnLiveEntry } from '../../hooks/useResetScrollOnLiveEntry';
import {
  applySubstitutionToSlots,
  collectLiveStatPlayerIds,
  deriveLiveMatchReplayState,
  liveStatPlayerSortRank,
  resolvePlaytimeFinalMatchSecond,
  resolveReplayAtMatchSecond,
  clampEffectiveMatchSeconds,
  type PlayerPlaytimeMap,
  displayMatchMinuteFromEffectiveSeconds,
  fieldSlotMapToStartingIds,
  getBenchPlayers,
  getOnFieldIdsInSlotOrder,
  getPlaytimeStatus,
  handleSubstitution,
  replaySubstitutionEventsOnSlots,
  fairPlayRemovedPlayerIdFromEvent,
  sortMatchEventsChronologically,
  startingLineupToSlotMap,
  swapTwoOccupiedFieldSlots,
  type MatchEngineEvent,
  type MatchEventType,
} from '../../lib/matchEngine';
import {
  engineEventToInsertPayload,
  fetchEventIsHomeByMatchId,
  fetchFirstLiveMatch,
  ensureKickoffLineupSnapshot,
  fetchKickoffLineupPlayerIds,
  fetchLineupForLiveMatch,
  fetchMatchById,
  deleteMatchEventById,
  fetchMatchEvents,
  tournamentGoalBackfillMaxMinute,
  getMatchLiveClockStatus,
  LIVE_FIELD_SLOT_ORDER,
  persistExtraPlayerOff,
  persistExtraPlayerOn,
  persistFairPlayExtraSessionTransfer,
  lineupPersistInProgress,
  persistLiveLineupAndBenchSafe,
  repairLiveMatchLineupBenchIfNeeded,
  syncFinalLineupBenchFromEventReplay,
  persistPositionSwap,
  saveMatchEvent,
  saveMatchEvents,
  updateGoalScorer,
  updateSubstitutionPlayers,
  updatePositionSwap,
  updateMatchRow,
  startMatchClock,
  matchEventDbRowToEngine,
  type LiveMatchRow,
} from '../../lib/liveMatchService';
import { ensureLiveFeedPostForMatch } from '../../lib/ensureLiveFeedPost';
import { ensureLineupFeedPostForMatch } from '../../lib/ensureLineupFeedPost';
import { startLineupFeedRecovery } from '../../lib/lineupFeedRecovery';
import { forceReleaseBodyScrollLocks, lockBodyScroll } from '../../lib/bodyScrollLock';
import { getMatchSides } from '../../lib/matchSides';
import { getMatchTypeLabel } from '../../components/match/matchCardLabels';
import { MatchTypeHeading } from '../../components/match/MatchTypeHeading';
import { formatFeedVenueShort } from '../../lib/eventLocation';
import {
  DEFAULT_MINIMUM_PLAYTIME_MINUTES,
  formatMinimumPlaytimeProgress,
  formatMissingMinutesLabel,
  getMinimumPlaytimePlayerStatus,
  getMinimumPlaytimeUrgency,
  getPlannedMatchDurationSeconds,
  getRemainingEffectiveMatchSeconds,
  isBelowMinimumPlaytime,
  isMinimumPlaytimeUrgent,
  minimumPlaytimeSecondsFromMinutes,
  minimumPlaytimeUrgencyRank,
  DEFAULT_PLANNED_MATCH_MINUTES,
  normalizeMinimumPlaytimeMinutes,
  normalizePlannedMatchMinutes,
  type MinimumPlaytimeUrgency,
} from '../../lib/minimumPlaytime';
import { countOccupiedFieldSlots } from '../../lib/liveLineupNormalize';
import { LineupFormationPitch } from '../../components/match/LineupFormationPitch';
import { FinishedMatchScorers } from '../../components/match/FinishedMatchScorers';
import { MatchVideosPanel } from '../../components/match/MatchVideosPanel';
import { LeibchenJersey } from '../../components/match/LeibchenJersey';
import { PitchPlayerMarker } from '../../components/match/PitchPlayerMarker';
import {
  DS_JERSEY_COMPACT,
  DS_JERSEY_STARTER,
  DS_LIST_GAP,
  dsCardTitleClass,
  dsLineupViewTabClass,
  dsMetaTextClass,
  dsPageAtmosphereAbsoluteClass,
  dsPlayerNameClass,
  dsPrimaryCtaClass,
  dsSecondaryCtaClass,
  dsSegmentTabClass,
  dsSegmentTrackClass,
  dsWechselColumnAmbientClass,
  dsWechselPickRowClass,
  dsLiveHubNavBtnClass,
} from '../../lib/premiumDesignSystem';
import { matchdayBenchTileClass } from '../../lib/matchdayPlayerCard';
import {
  auditFormationSlotLayout,
  FAIRPLAY_FORMATION_CHOICES,
  isFairPlayFormationId,
  isU11FormationId,
  labelForSlotInFormation,
  resolveLivePitchFormationId,
  U11_FORMATION_CHOICES,
  U11_FORMATIONS,
  U11_FORMATION_DB_FALLBACK,
  type U11FormationId,
} from '../../lib/matchFormations';
import type { FieldSlotId } from '../../types/match';
import { compareRosterPlayers, playerItemToRoster, type RosterPlayer } from '../../lib/rosterPlayer';
import { getPositionFull, getPositionLabel } from '../../lib/positionLabels';
import { supabase } from '../../lib/supabaseClient';
import { getClubLogo, sameClubIdentity, getOurTeamDisplayName } from '../../lib/teamLogos';
import { isValidLogoUrl } from '../../utils/logoResolver';
import { ensureResultFeedPostForMatch } from '../../lib/ensureResultFeedPost';
import {
  fetchTournamentMatchNavigationContext,
  type TournamentMatchNavigationContext,
} from '../../lib/tournamentMatchNavigation';
import { TournamentNextMatchWorkflowCta } from '../../components/tournament/TournamentNextMatchWorkflowCta';
import { publicTeamTournamentPath } from '../../lib/publicTeamTournament';
import { syncOfficialPlanAfterTournamentMatchFinish } from '../../lib/tournamentPlanSync';
import { broadcastLiveMatchStateChanged, subscribeLiveMatchStateChanged } from '../../lib/liveMatchBroadcast';
import { useDemoMode } from '../../demo/DemoContext';
import { useInternalBasePath } from '../../demo/demoPaths';
import { getDemoMatchLite } from '../../demo/demoMatchState';
import { getDemoTournamentEventIdForMatch } from '../../demo/demoTournamentState';
import {
  isDemoLiveCalendarFinalized,
  markDemoLiveCalendarFinalized,
  getDemoLiveEventRows,
  getDemoLiveMatchRow,
} from '../../demo/demoLiveRuntime';
import {
  DEMO_TOUR_FINISH_MATCH_EVENT,
  DEMO_TOUR_FOCUS_PLAYTIME_EVENT,
} from '../../demo/demoTourActions';

const HOME_FALLBACK = 'Unser Team';

/** Gleiche Grafik wie WelcomeScreen (`public/intro/welcome-hero.png`). */
function matchboardWelcomeHeroSrc(): string {
  const base = import.meta.env.BASE_URL || '/';
  const path = 'intro/welcome-hero.png';
  return base.endsWith('/') ? `${base}${path}` : `${base}/${path}`;
}

/** Logo-Kachel: gleiche Größe/Stil wie Gegner; bei Fehler Initialen (wie Match-Karten-Fallback). */
function LiveMatchLogoTile({
  src,
  liveGlow,
  size = 'md',
}: {
  src: string;
  liveGlow: boolean;
  size?: 'md' | 'hero' | 'heroLg' | 'schedule' | 'board' | 'boardSm';
}) {
  const [imgSrc, setImgSrc] = useState(isValidLogoUrl(src) ? src : '/logos/placeholder-shield-a.png');
  useEffect(() => {
    setImgSrc(isValidLogoUrl(src) ? src : '/logos/placeholder-shield-a.png');
  }, [src]);
  const glow = liveGlow ? 'shadow-[0_0_12px_rgba(255,0,0,0.3)]' : '';
  const box =
    size === 'boardSm'
      ? 'aspect-square w-full max-w-[5.4rem] sm:max-w-[6.5rem]'
      : size === 'board'
        ? 'aspect-square w-full max-w-[6rem] sm:max-w-[7rem]'
        : size === 'schedule'
          ? 'h-12 w-12'
          : size === 'heroLg'
          ? 'h-[6.25rem] w-[6.25rem] sm:h-[6.75rem] sm:w-[6.75rem] md:h-[7.25rem] md:w-[7.25rem]'
            : size === 'hero'
              ? 'h-14 w-14'
              : 'h-14 w-14 sm:h-[3.75rem] sm:w-[3.75rem]';
  const imgClass =
    size === 'boardSm'
      ? 'h-full w-full object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.16)]'
      : size === 'board'
        ? 'h-full w-full object-contain drop-shadow-[0_0_16px_rgba(255,255,255,0.2)]'
        : size === 'schedule'
          ? 'h-12 w-12 object-contain drop-shadow'
          : size === 'heroLg'
          ? 'max-h-[5rem] max-w-[5rem] object-contain p-0.5 sm:max-h-[5.5rem] sm:max-w-[5.5rem] md:max-h-[6rem] md:max-w-[6rem]'
            : size === 'hero'
              ? 'max-h-11 max-w-11 object-contain p-0.5'
              : 'max-h-11 max-w-11 object-contain p-0.5 sm:max-h-[3rem] sm:max-w-[3rem]';
  return (
    <div className={`flex shrink-0 items-center justify-center ${box} ${glow}`}>
      <ClubLogo removeDarkBackground
        src={imgSrc}
        alt=""
        className={imgClass}
        onError={() => {
          if (imgSrc !== '/logos/placeholder-shield-a.png') setImgSrc('/logos/placeholder-shield-a.png');
        }}
      />
    </div>
  );
}

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatMinute(ts: number): string {
  const m = displayMatchMinuteFromEffectiveSeconds(ts);
  return m <= 0 ? "0'" : `${m}'`;
}

/** Coach-Vorschläge: Liniengruppe vom Slot (Live) — TW separat. */
type CoachLineGroup = 'DEF' | 'MID' | 'OFF';

function coachLineGroupFromSlot(slot: FieldSlotId): CoachLineGroup | 'GK' {
  if (slot === 'GK') return 'GK';
  if (slot === 'LB' || slot === 'RB') return 'DEF';
  if (slot === 'ST') return 'OFF';
  return 'MID';
}

function coachLineGroupFromRosterPosition(pos: string | null | undefined): CoachLineGroup | 'GK' {
  const c = String(pos ?? '').trim().toUpperCase();
  if (!c || c === 'GK') return 'GK';
  if (['LB', 'RB', 'LV', 'RV'].includes(c)) return 'DEF';
  if (['ST', 'LS', 'RS'].includes(c)) return 'OFF';
  return 'MID';
}

function slotForFieldPlayer(
  slots: Record<FieldSlotId, string | null>,
  playerId: string,
): FieldSlotId | null {
  const want = String(playerId ?? '').trim();
  if (!want) return null;
  for (const s of LIVE_FIELD_SLOT_ORDER) {
    if (String(slots[s] ?? '').trim() === want) return s;
  }
  return null;
}

const FORMATION_OPTION_LABELS: Record<U11FormationId, string> = {
  '1-2-2': 'Halle · 4+1',
  '1-2-1-2': 'Halle · 2-1-2',
  '1-3-2': 'Halle · 3-2',
  '1-2-3': 'Halle · 2-3',
  '1-2-2-2': 'Kompakt',
  '1-2-3-1': 'Ausgewogen',
  '1-3-2-1': 'Defensiver',
  '1-3-3': 'Offensiver',
  '1-3-3-1': 'FairPlay · 3-3 + FP',
  '1-4-3': 'FairPlay · 4er Kette',
  '1-3-4': 'FairPlay · 4 vorne',
};

/** Mini-Pitch mit Slot-Punkten für Formation-Karten im Coach-Sheet. */
function MiniFormationPitchPreview({
  formationId,
  active = false,
  className,
}: {
  formationId: U11FormationId;
  active?: boolean;
  className?: string;
}) {
  const slots = U11_FORMATIONS[formationId];
  return (
    <div
      className={[
        'relative h-[3.25rem] w-[2.85rem] shrink-0 overflow-hidden rounded-lg border bg-gradient-to-b from-emerald-950/55 via-zinc-950/90 to-black shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]',
        active ? 'border-emerald-400/40 shadow-[0_0_10px_rgba(16,185,129,0.18)]' : 'border-white/12',
        className ?? '',
      ].join(' ')}
      aria-hidden
    >
      <div className="absolute inset-[9%] rounded-lg border border-white/12 bg-emerald-950/35" />
      <div className="absolute left-1/2 top-[18%] h-[32%] w-[42%] -translate-x-1/2 rounded-full border border-white/10" />
      {slots.map((s) => (
        <span
          key={s.slot}
          className={[
            'absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full border',
            s.slot === 'GK'
              ? 'border-amber-200/80 bg-amber-400 shadow-[0_0_5px_rgba(251,191,36,0.45)]'
              : active
                ? 'border-emerald-100/90 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.55)]'
                : 'border-white/45 bg-white/90',
          ].join(' ')}
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
        />
      ))}
    </div>
  );
}

/** Anzeige ohne Jugend-Staffel (inkl. U11 / u11 / Klammern). */
function cleanTeamDisplayName(name: string): string {
  const raw = (name || '').trim();
  if (!raw) return '';
  let t = raw
    .replace(/\s*[\(\[]\s*U\d{1,2}\s*[\)\]]/gi, '')
    .replace(/\s*-\s*U\d{1,2}\b.*$/i, '')
    .replace(/\s+U\d{1,2}\b.*$/i, '')
    .replace(/\bU\d{1,2}\b/gi, '')
    .replace(/\bu\d{1,2}\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  t = t.replace(/[\s\-–]+$/g, '').trim();
  return t || raw;
}

/** Kurzes Kürzel (z. B. USG, SKN) – nicht mit Ortsnamen verwechseln. */
function tokenLooksLikeAbbrev(t: string): boolean {
  const s = (t || '').trim();
  if (s.length < 2 || s.length > 8) return false;
  const noDot = s.replace(/\./g, '');
  if (noDot.length < 2) return false;
  if (/^[A-Z0-9.]+$/i.test(s) && noDot.length <= 6) return true;
  return /^[A-ZÄÖÜ]{2,6}$/.test(s);
}

/**
 * Matchboard: oben Kürzel, unten Vereinsname.
 * Unterstützt „USG Alpenvorland“ und „Alpenvorland USG“; ein Wort nur unten.
 */
function matchboardAbbrevAndClub(full: string): { abbrev: string; club: string } {
  const trimmed = (full || '').trim();
  if (!trimmed) return { abbrev: '', club: '' };
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 1) return { abbrev: '', club: trimmed };

  const first = tokens[0];
  const last = tokens[tokens.length - 1];
  const firstAbbr = tokenLooksLikeAbbrev(first);
  const lastAbbr = tokenLooksLikeAbbrev(last);

  if (firstAbbr && !lastAbbr) {
    return { abbrev: first, club: tokens.slice(1).join(' ') };
  }
  if (lastAbbr && !firstAbbr) {
    return { abbrev: last, club: tokens.slice(0, -1).join(' ') };
  }
  return { abbrev: first, club: tokens.slice(1).join(' ') };
}

/** Kürzel + Verein unter Logo oder am Board; `tight` = weniger Abstand (Zielbild). */
function MatchboardTeamNameLines({
  parts,
  align,
  tight = false,
}: {
  parts: { abbrev: string; club: string };
  align: 'left' | 'right' | 'center';
  tight?: boolean;
}) {
  const textAlign = align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';
  const abbrevCls = tight
    ? `min-h-[1em] text-[11px] font-bold uppercase leading-tight tracking-[0.1em] text-white/72 sm:text-xs ${textAlign}`
    : `min-h-[1em] text-xs font-medium uppercase leading-tight tracking-widest text-white/75 ${textAlign}`;
  const clubCls = tight
    ? `mt-0.5 text-[clamp(13px,4.15vw,17px)] font-bold leading-tight text-white/95 sm:text-lg ${textAlign}`
    : `mt-1 text-[clamp(14px,4.2vw,18px)] font-bold leading-tight text-white/95 sm:text-xl ${textAlign}`;
  return (
    <div className="w-full min-w-0 hyphens-none">
      <div className={abbrevCls}>
        {parts.abbrev ? (
          <span className="block">{parts.abbrev}</span>
        ) : (
          <span className="invisible block" aria-hidden>
            .
          </span>
        )}
      </div>
      <div className={clubCls}>
        <span className="block [overflow-wrap:anywhere] [text-wrap:balance]">
          {parts.club || '\u00a0'}
        </span>
      </div>
    </div>
  );
}

/** Trainer-Tabs: unter dem Matchboard, Stadium/Premium-Anmutung. */
const tabNavWrap =
  'mt-2 flex w-full gap-1 overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/55 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const tabNavBtnBase =
  'shrink-0 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-200 sm:px-4 sm:text-sm md:flex-1 md:text-center';
const tabNavBtnActive =
  'bg-gradient-to-b from-red-600 to-red-800 text-white shadow-[0_4px_24px_rgba(220,38,38,0.35)]';
const tabNavBtnIdle =
  'text-gray-500 hover:bg-white/[0.04] hover:text-gray-200';

/** Zuschauer-Tabs: gleiche Familie wie Trainer. */
const spectatorTabWrap =
  'mt-3 flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/55 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-md [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const spectatorTabBtnBase =
  'flex h-10 min-h-10 shrink-0 flex-1 items-center justify-center rounded-xl border border-transparent px-2 text-center text-xs font-semibold transition-all duration-200 sm:text-sm';
const spectatorTabBtnActive =
  'border-red-500/25 bg-gradient-to-b from-red-600 to-red-800 text-white shadow-[0_4px_22px_rgba(220,38,38,0.32)]';
const spectatorTabBtnIdle =
  'text-gray-500 hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-gray-200';

/** Kompakte Tabs: weniger Höhe, keine große rote Aktiv-Kapsel. */
const tabNavWrapTrainer =
  'mt-1.5 flex w-full gap-0.5 overflow-x-auto rounded-xl border border-white/[0.08] bg-black/45 p-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const trainerTabBtn =
  'shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3 sm:text-[12px]';
const trainerTabBtnActive = 'bg-white/12 text-white ring-1 ring-white/12';
const trainerTabBtnIdle = 'text-white/45 hover:bg-white/[0.06] hover:text-white/85';

const spectatorTabWrapCompact =
  'mt-2 flex gap-0.5 overflow-x-auto rounded-xl border border-white/[0.08] bg-black/45 p-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const spectatorTabBtnCompact =
  'flex h-9 min-h-9 shrink-0 flex-1 items-center justify-center rounded-lg border border-transparent px-1.5 text-center text-[11px] font-semibold transition-colors sm:text-[12px]';
const spectatorTabBtnCompactActive = `${trainerTabBtnActive} border-white/10`;
const spectatorTabBtnCompactIdle = 'text-white/45 hover:bg-white/[0.05] hover:text-white/85';

/** Live Hub: große Touch-Ziele, kein Mini-Tab-Gefühl. */
const hubNavSpectator = 'mt-1.5 grid w-full grid-cols-2 gap-1.5 sm:gap-2';
const hubNavTrainer = 'mt-3 grid w-full grid-cols-2 gap-2.5 sm:gap-3';
const hubNavBtn = `${dsLiveHubNavBtnClass()} !border-red-400/15 !bg-[rgba(27,17,21,0.9)] hover:!border-red-400/40 hover:!bg-red-950/45`;
const liveModuleBackBar =
  'sticky top-0 z-40 mt-0 flex min-h-[48px] shrink-0 flex-wrap items-center gap-2 border-b border-white/10 bg-black/85 px-2 py-2 backdrop-blur-md sm:px-3';

const liveCardShell =
  'rounded-[22px] border border-[rgba(255,40,40,0.07)] bg-[rgba(10,10,14,0.97)] shadow-[0_8px_28px_rgba(0,0,0,0.42),0_0_20px_rgba(255,45,85,0.05)]';

const mbBtnH = 'h-10 min-h-10';
const mbRound = 'rounded-xl';
const mbRowBtn = `flex ${mbBtnH} touch-manipulation items-center justify-center gap-1.5 ${mbRound} px-3 text-xs font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40`;

/** BottomNav (~76px) + Safe Area — Live-Sheets/Confirm über Nav & Safari-Bar */
const LIVE_SHEET_BOTTOM_CLEARANCE = 'calc(4.75rem + env(safe-area-inset-bottom, 0px))';
const LIVE_SHEET_FOOTER_SAFE_PB = 'max(0.75rem, env(safe-area-inset-bottom, 0px))';
/** Sheet-CTA: BottomNav + Safari Home-Indicator */
const LIVE_SHEET_FOOTER_CONFIRM_SAFE_PB = 'calc(120px + env(safe-area-inset-bottom, 0px))';
/** Formation-Sheet: nur Home-Indicator, kein BottomNav-Offset */
const FORMATION_SHEET_FOOTER_PB = 'max(0.65rem, env(safe-area-inset-bottom, 0px))';
const LIVE_SHEET_MAX_HEIGHT = 'min(80dvh, 40rem)';
const LIVE_SCROLL_BOTTOM_PAD = 'calc(140px + env(safe-area-inset-bottom, 0px))';
/** FairPlay-Sheets über BottomNav (~96px + Safe Area) */
const FAIRPLAY_SHEET_BOTTOM_OFFSET = 'calc(96px + env(safe-area-inset-bottom, 0px))';
const FAIRPLAY_SHEET_MAX_HEIGHT = 'min(70dvh, 34rem)';
const FAIRPLAY_SHEET_LIST_BOTTOM_PAD = 'calc(120px + env(safe-area-inset-bottom, 0px))';
const LIVE_HUB_SCROLL_BOTTOM_PAD = 'calc(170px + env(safe-area-inset-bottom, 0px))';
const FAIRPLAY_SHEET_OVERLAY =
  'fixed inset-0 z-[10000] flex flex-col justify-end bg-black/80 backdrop-blur-sm';
/** Wechsel-Sheet: direkt unter App-Header + über BottomNav (~78px) */
const WECHSEL_SHEET_TOP_OFFSET = 'calc(80px + env(safe-area-inset-top, 0px))';
const WECHSEL_SHEET_BOTTOM_OFFSET = 'calc(78px + env(safe-area-inset-bottom, 0px))';
/** Wechsel: eigener Screen unter App-Header, über Hub (opaque, kein Hub-Scroll) */
const WECHSEL_SCREEN_SHELL =
  'fixed inset-x-0 z-[40] flex min-h-0 flex-col overflow-hidden border-t border-red-500/30 bg-black text-white';
/** Spielfeld-Tab: Scroll-Ende über Footer/BottomNav */
const WECHSEL_PITCH_TAB_SCROLL_BOTTOM_PAD = 'calc(150px + env(safe-area-inset-bottom, 0px))';
/** Aufstellung: Pitch + Bank — Abstand über BottomNav (Live + Startelf) */
const LINEUP_CONTENT_SCROLL_BOTTOM_PAD = 'calc(182px + env(safe-area-inset-bottom, 0px))';
/** Footer im Screen — BottomNav-Abstand kommt vom Screen-bottom (78px) */
const WECHSEL_SCREEN_FOOTER_PB = 'max(0.5rem, env(safe-area-inset-bottom, 0px))';
/** Wechsel-Content: Abstand am Scroll-Ende über dem sticky Footer */
const WECHSEL_CONTENT_SCROLL_BOTTOM_PAD = 'max(0.75rem, env(safe-area-inset-bottom, 0px))';
/** iOS: kein Kopieren/Lookup auf Ergebnis & Uhr */
const SCOREBOARD_NO_SELECT =
  'select-none touch-manipulation [-webkit-touch-callout:none] [-webkit-user-select:none] [user-select:none]';
export const LIVE_NAV_RESET_EVENT = 'spielzeit:live-nav-reset';

function eventIcon(t: MatchEventType): string {
  if (t === 'goal' || t === 'goal_away') return '⚽';
  if (t === 'sub_out' || t === 'sub_in' || t === 'substitution') return '⇄';
  if (t === 'time_penalty') return '⏱';
  if (t === 'position_swap') return '↔';
  if (t === 'extra_player_on') return '🟡';
  if (t === 'extra_player_off') return '🔴';
  if (t === 'start') return '▶';
  if (t === 'pause') return '⏸';
  if (t === 'resume') return '▶';
  if (t === 'end') return '⏹';
  return '•';
}

function newEventId(): string {
  return `e_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function recomputeScoresFromEvents(evts: MatchEngineEvent[]): { home: number; away: number } {
  const sorted = sortMatchEventsChronologically(evts);
  let home = 0;
  let away = 0;
  for (const e of sorted) {
    if (e.type === 'goal') home += 1;
    else if (e.type === 'goal_away') away += 1;
  }
  return { home, away };
}

function findLastGoalEventIdForSide(events: MatchEngineEvent[], side: 'home' | 'away'): string | null {
  const sorted = sortMatchEventsChronologically(events);
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const e = sorted[i];
    if (side === 'home' && e.type === 'goal') return e.id;
    if (side === 'away' && e.type === 'goal_away') return e.id;
  }
  return null;
}

type EventsFilter = 'all' | 'goals' | 'subs' | 'cards';

/**
 * Wechsel in chronologischer Reihenfolge: atomare `substitution`-Events einzeln;
 * Legacy sub_out/sub_in per FIFO paaren (auch wenn dazwischen Tore o. Ä. liegen).
 */
function pairSubstitutionEventsInOrder(asc: MatchEngineEvent[]): { key: string; items: MatchEngineEvent[] }[] {
  const rows: { key: string; items: MatchEngineEvent[] }[] = [];
  const pendingOut: MatchEngineEvent[] = [];

  for (const e of asc) {
    if (e.type === 'substitution') {
      rows.push({ key: e.id, items: [e] });
      continue;
    }
    if (e.type === 'sub_out') {
      pendingOut.push(e);
      continue;
    }
    if (e.type === 'sub_in') {
      const out = pendingOut.shift();
      if (out) rows.push({ key: `subpair_${out.id}_${e.id}`, items: [out, e] });
      else rows.push({ key: e.id, items: [e] });
      continue;
    }
    rows.push({ key: e.id, items: [e] });
  }
  for (const out of pendingOut) {
    rows.push({ key: out.id, items: [out] });
  }
  return rows;
}

function substitutionOutInIds(ev: MatchEngineEvent): { outId: string; inId: string } {
  if (ev.type === 'substitution') {
    return {
      outId: String(ev.playerId ?? '').trim(),
      inId: String(ev.swapWithPlayerId ?? '').trim(),
    };
  }
  return { outId: '', inId: '' };
}

function isSubstitutionTickerPair(row: { items: MatchEngineEvent[] }): boolean {
  if (row.items.length === 1 && row.items[0]?.type === 'substitution') return true;
  return (
    row.items.length === 2 &&
    row.items[0].type === 'sub_out' &&
    row.items[1]?.type === 'sub_in'
  );
}

function formatSubstitutionTickerLine(
  rosterById: Map<string, RosterPlayer>,
  outPlayerId: string,
  inPlayerId: string,
): string {
  const outName = mobileLineupName((rosterById.get(outPlayerId)?.name ?? '').trim() || '—');
  const inName = mobileLineupName((rosterById.get(inPlayerId)?.name ?? '').trim() || '—');
  return `Raus ${outName} → Rein ${inName}`;
}

function substitutionPlayersBeforeEvent(params: {
  kickoffPlayerIds: string[];
  squadPlayerIds: string[];
  savedBenchPlayerIds: string[];
  events: MatchEngineEvent[];
  eventId: string;
  eventTimestamp: number;
}): { fieldPlayerIds: string[]; benchPlayerIds: string[] } {
  const sorted = sortMatchEventsChronologically(params.events);
  const eventIndex = sorted.findIndex((event) => event.id === params.eventId);
  const eventsBefore = eventIndex >= 0 ? sorted.slice(0, eventIndex) : [];
  const replay = replaySubstitutionEventsOnSlots(
    params.kickoffPlayerIds,
    eventsBefore,
    params.eventTimestamp,
    { squadPlayerIds: params.squadPlayerIds },
  );
  const fieldPlayerIds = getOnFieldIdsInSlotOrder(replay.slots);
  return {
    fieldPlayerIds,
    benchPlayerIds: getBenchPlayers(
      params.squadPlayerIds,
      fieldPlayerIds,
      params.savedBenchPlayerIds,
    ),
  };
}

function firstInvalidAtomicSubstitution(params: {
  kickoffPlayerIds: string[];
  squadPlayerIds: string[];
  events: MatchEngineEvent[];
}): MatchEngineEvent | null {
  const sorted = sortMatchEventsChronologically(params.events);
  for (let index = 0; index < sorted.length; index += 1) {
    const event = sorted[index];
    if (event.type !== 'substitution') continue;
    const replayBefore = replaySubstitutionEventsOnSlots(
      params.kickoffPlayerIds,
      sorted.slice(0, index),
      event.timestamp,
      { squadPlayerIds: params.squadPlayerIds },
    );
    const fieldIds = new Set(getOnFieldIdsInSlotOrder(replayBefore.slots));
    const outId = String(event.playerId ?? '').trim();
    const inId = String(event.swapWithPlayerId ?? '').trim();
    if (!outId || !inId || outId === inId || !fieldIds.has(outId) || fieldIds.has(inId)) {
      return event;
    }
  }
  return null;
}

/**
 * Trainer-Liveticker: neueste zuerst, Wechsel-Paare nicht trennen.
 * Filter „Tore“: nur Tor-Events; „Wechsel“: nur Sub-Events mit Paar-Logik; „Alle“: alle Events mit Paar-Logik.
 */
function buildLiveTickerRows(events: MatchEngineEvent[], filter: EventsFilter): { key: string; items: MatchEngineEvent[] }[] {
  if (filter === 'cards') {
    return sortMatchEventsChronologically(events.filter(event => event.type === 'time_penalty'))
      .reverse().map(event => ({ key: event.id, items: [event] }));
  }
  if (filter === 'goals') {
    const goals = events.filter((e) => e.type === 'goal' || e.type === 'goal_away');
    const desc = [...goals].sort((a, b) => b.timestamp - a.timestamp || b.id.localeCompare(a.id));
    return desc.map((e) => ({ key: e.id, items: [e] }));
  }
  if (filter === 'subs') {
    const subs = events.filter(
      (e) => e.type === 'sub_out' || e.type === 'sub_in' || e.type === 'substitution',
    );
    const paired = pairSubstitutionEventsInOrder(sortMatchEventsChronologically(subs));
    return paired.slice().reverse();
  }
  const paired = pairSubstitutionEventsInOrder(sortMatchEventsChronologically(events));
  return paired.slice().reverse();
}

type TickerSegmentRow = { key: string; items: MatchEngineEvent[] };

/** Sortierung innerhalb gleicher Anzeige-Minute: Tore → Karten → Wechsel → Positionswechsel → übrig. */
function tickerSegmentSortRank(items: MatchEngineEvent[]): number {
  if (isSubstitutionTickerPair({ items })) return 3;
  const t = items[0]?.type;
  if (t === 'goal' || t === 'goal_away') return 0;
  if (t === 'yellow_card' || t === 'red_card' || t === 'second_yellow') return 1;
  if (t === 'sub_out' || t === 'sub_in' || t === 'substitution') return 3;
  if (t === 'position_swap') return 4;
  if (t === 'extra_player_on' || t === 'extra_player_off') return 4.5;
  return 10;
}

/** Nur Anzeige: benachbarte Zeilen gleicher `formatMinute`-Minute zu einem Block zusammenfassen. */
function groupTickerRowsByDisplayMinute(rows: TickerSegmentRow[]): {
  groupKey: string;
  minuteLabel: string;
  segments: TickerSegmentRow[];
}[] {
  const groups: { groupKey: string; minuteLabel: string; segments: TickerSegmentRow[] }[] = [];
  for (const row of rows) {
    const ts = row.items[0]?.timestamp ?? 0;
    const label = formatMinute(ts);
    const last = groups[groups.length - 1];
    if (last && last.minuteLabel === label) {
      last.segments.push(row);
      last.groupKey = `${last.groupKey}__${row.key}`;
    } else {
      groups.push({ groupKey: row.key, minuteLabel: label, segments: [row] });
    }
  }
  for (const g of groups) {
    const withIdx = g.segments.map((s, i) => ({ s, i }));
    withIdx.sort((a, b) => {
      const ra = tickerSegmentSortRank(a.s.items);
      const rb = tickerSegmentSortRank(b.s.items);
      if (ra !== rb) return ra - rb;
      return a.i - b.i;
    });
    g.segments = withIdx.map((x) => x.s);
  }
  return groups;
}

function sortRosterByNumber(list: RosterPlayer[]): RosterPlayer[] {
  return [...list].sort(compareRosterPlayers);
}

function rosterFamilyName(p: RosterPlayer): string {
  const parts = (p.name || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1]! : p.name || '—';
}

function mobileLineupName(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1]! : name || '—';
}

function slotMetaFromSlotMap(
  slots: Record<FieldSlotId, string | null>,
  playerId: string,
  formationId: U11FormationId,
): { label: string; isGk: boolean } {
  const slot = LIVE_FIELD_SLOT_ORDER.find((s) => slots[s] === playerId);
  if (!slot) return { label: '–', isGk: false };
  return { label: getPositionLabel(labelForSlotInFormation(formationId, slot)) || '–', isGk: slot === 'GK' };
}

type PeriodScorePair = { h: number; a: number };
type PeriodScoresState = { p1?: PeriodScorePair; p2?: PeriodScorePair; p3?: PeriodScorePair };

function parsePeriodScorePair(value: unknown): PeriodScorePair | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as { h?: unknown; a?: unknown };
  const h = Number(raw.h);
  const a = Number(raw.a);
  if (!Number.isFinite(h) || !Number.isFinite(a)) return undefined;
  return { h: Math.max(0, Math.trunc(h)), a: Math.max(0, Math.trunc(a)) };
}

function parsePeriodScores(value: unknown): PeriodScoresState {
  if (!value || typeof value !== 'object') return {};
  const raw = value as { p1?: unknown; p2?: unknown; p3?: unknown };
  return {
    p1: parsePeriodScorePair(raw.p1),
    p2: parsePeriodScorePair(raw.p2),
    p3: parsePeriodScorePair(raw.p3),
  };
}

function formatPeriodScoresLine(scores: PeriodScoresState): string {
  const f = (v?: PeriodScorePair) => (v ? `${v.h}:${v.a}` : '-:-');
  return `(${f(scores.p1)} | ${f(scores.p2)} | ${f(scores.p3)})`;
}

function computeUpdatedPeriodScores(
  current: PeriodScoresState,
  section: 1 | 2 | 3,
  total: { home: number; away: number },
): PeriodScoresState {
  const safeCurrent = parsePeriodScores(current);
  const p1 = safeCurrent.p1;
  const p2 = safeCurrent.p2;
  if (section === 1) {
    return { ...safeCurrent, p1: { h: total.home, a: total.away } };
  }
  if (section === 2) {
    const baseH = p1?.h ?? 0;
    const baseA = p1?.a ?? 0;
    return {
      ...safeCurrent,
      p2: { h: Math.max(0, total.home - baseH), a: Math.max(0, total.away - baseA) },
    };
  }
  const baseH = (p1?.h ?? 0) + (p2?.h ?? 0);
  const baseA = (p1?.a ?? 0) + (p2?.a ?? 0);
  return {
    ...safeCurrent,
    p3: { h: Math.max(0, total.home - baseH), a: Math.max(0, total.away - baseA) },
  };
}

function nextMissingPeriodKey(scores: PeriodScoresState): 1 | 2 | 3 | null {
  if (!scores.p1) return 1;
  if (!scores.p2) return 2;
  if (!scores.p3) return 3;
  return null;
}

function resolveSectionForPause(scores: PeriodScoresState): 1 | 2 | 3 {
  return nextMissingPeriodKey(scores) ?? 3;
}

function resolveSectionForEnd(scores: PeriodScoresState): 1 | 2 | 3 {
  if (scores.p1 && scores.p2 && !scores.p3) return 3;
  if (scores.p1 && !scores.p2) return 2;
  if (!scores.p1) return 1;
  return 3;
}

/** Kurzcode → volle Positionsbezeichnung (Matchday-Squad, lesbare Schreibweise). */
const KICKOFF_POSITION_FULL_DE: Record<string, string> = {
  TW: 'Torwart',
  GK: 'Torwart',
  LV: 'Linksverteidiger',
  LB: 'Linksverteidiger',
  RV: 'Rechtsverteidiger',
  RB: 'Rechtsverteidiger',
  ZM: 'Zentrales Mittelfeld',
  CM: 'Zentrales Mittelfeld',
  LF: 'Linker Flügel',
  RF: 'Rechter Flügel',
  LM: 'Linker Flügel',
  RM: 'Rechter Flügel',
  LW: 'Linker Flügel',
  RW: 'Rechter Flügel',
  ST: 'Stürmer',
  VT: 'Verteidiger',
  IV: 'Innenverteidiger',
  MF: 'Mittelfeld',
  FP: 'Fairplay',
};

function kickoffPositionParts(
  shortLabel: string,
  rosterPosition?: string | null,
): { short: string; full: string } {
  const rosterShort = rosterPosition
    ? (getPositionLabel(rosterPosition) || String(rosterPosition)).trim().toUpperCase()
    : '';
  let short = (shortLabel || rosterShort || '').trim().toUpperCase();
  if (!short || short === '–' || short === '-') short = rosterShort;
  if (!short || short === '–' || short === '-') short = '–';
  let full = KICKOFF_POSITION_FULL_DE[short];
  if (!full && rosterPosition) {
    const fromRoster = getPositionFull(rosterPosition).trim();
    if (fromRoster) full = fromRoster;
  }
  if (!full || full === '–') full = short === '–' ? 'Position' : short;
  return { short, full };
}

const LINEUP_HUB_TAB_BTN =
  'inline-flex h-[34px] shrink-0 items-center justify-center gap-0.5 whitespace-nowrap rounded-[22px] border border-white/[0.08] bg-[rgba(12,12,16,0.88)] px-3 text-[13px] font-semibold text-white/82 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-md transition-all duration-200 hover:border-[rgba(255,75,92,0.2)] hover:bg-[rgba(16,12,14,0.92)] hover:text-white active:scale-[0.985]';

const LINEUP_TRAINER_ACTION_BTN =
  'inline-flex h-[38px] shrink-0 items-center justify-center whitespace-nowrap rounded-2xl border px-3 text-[11px] font-semibold uppercase tracking-[0.03em] transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 sm:text-xs';

/** Startelf-Liste: Scroll-Puffer über BottomNav */
const KICKOFF_LINEUP_SCROLL_BOTTOM_PAD = LINEUP_CONTENT_SCROLL_BOTTOM_PAD;

/** Trikot-Badge für Startaufstellung — gleiche Komponente/Props wie Pitch & Live-Bank. */
function KickoffSquadJerseyBadge({
  name,
  positionLabel,
  jerseyNumber,
  compact = false,
  matchday = true,
}: {
  name: string;
  positionLabel: string;
  jerseyNumber: number | string | null | undefined;
  compact?: boolean;
  matchday?: boolean;
}) {
  const posUpper = positionLabel.trim().toUpperCase();
  const isGk = posUpper === 'TW' || posUpper === 'GK';
  const shortName = mobileLineupName(name);
  const lastName =
    shortName && shortName !== '—' ? shortName : (name.trim().split(/\s+/).filter(Boolean).pop() ?? name);
  const jerseyClass = matchday ? (compact ? DS_JERSEY_COMPACT : DS_JERSEY_STARTER) : compact ? '!h-[2.65rem] !w-[2.05rem]' : '!h-[2.85rem] !w-[2.2rem]';
  const jerseyPx = matchday
    ? compact
      ? { h: '2.92rem', w: '2.29rem' }
      : { h: '3.08rem', w: '2.42rem' }
    : compact
      ? { h: '2.65rem', w: '2.05rem' }
      : { h: '2.85rem', w: '2.2rem' };

  return (
    <div
      className={[
        'flex shrink-0 items-center justify-center overflow-visible',
        matchday ? 'opacity-90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.38),0_0_16px_rgba(255,40,40,0.1)]' : '',
      ].join(' ')}
      style={{ width: jerseyPx.w, height: jerseyPx.h, minWidth: jerseyPx.w, minHeight: jerseyPx.h }}
      aria-hidden
    >
      <LeibchenJersey
        lastName={lastName}
        number={jerseyNumber ?? '–'}
        position={positionLabel}
        variant={isGk ? 'goalkeeper' : 'field'}
        size="compact"
        pitchStyleBack
        showBackPrint={false}
        className={`shrink-0 ${jerseyClass}`}
      />
    </div>
  );
}

type KickoffRosterPlayerCardProps = {
  name: string;
  positionShort: string;
  rosterPosition?: string | null;
  jerseyNumber: number | string | null | undefined;
  avatarUrl: string | null | undefined;
  variant: 'starter' | 'bench';
  onClick?: () => void;
};

function KickoffRosterPlayerCard({
  name,
  positionShort,
  rosterPosition,
  jerseyNumber,
  variant,
  onClick,
}: KickoffRosterPlayerCardProps) {
  const isStarter = variant === 'starter';
  const { short: posShort, full: posFull } = kickoffPositionParts(positionShort, rosterPosition);
  return (
    <button type="button" disabled={!onClick} onClick={onClick}
      className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#101013] px-3 py-2 text-left shadow-[inset_3px_0_0_rgba(239,68,68,0.7)] transition hover:border-red-400/35 disabled:cursor-default">
      <KickoffSquadJerseyBadge name={name} positionLabel={posShort} jerseyNumber={jerseyNumber} compact={!isStarter} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-white">{name}</span>
        <span className="mt-0.5 block truncate text-xs text-white/55">{posShort} · {posFull}</span>
      </span>
    </button>
  );
}

export const LiveMatchScreen: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const matchIdParam = searchParams.get('matchId');
  const startWithoutLineup = searchParams.get('withoutLineup') === '1';
  const requestedCenterEventId = searchParams.get('centerEventId')?.trim();
  /** DEMO.2F: gleicher Screen unter /demo, aber gegen die lokale Runtime statt Supabase. */
  const demo = useDemoMode();
  const isDemo = Boolean(demo);
  const [demoFormationFormat, setDemoFormationFormat] = useState<'7' | '9' | '11'>('7');
  const basePath = useInternalBasePath();

  const [effectiveMatchId, setEffectiveMatchId] = useState<string | null>(null);
  const [matchRow, setMatchRow] = useState<LiveMatchRow | null>(null);
  const [lineupData, setLineupData] = useState<{
    startingPlayerIds: string[];
    squadPlayerIds: string[];
    savedBenchPlayerIds: string[];
  } | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [squadPlayerIds, setSquadPlayerIds] = useState<string[]>([]);
  const [savedBenchPlayerIds, setSavedBenchPlayerIds] = useState<string[]>([]);
  const [startingPlayerIds, setStartingPlayerIds] = useState<string[]>([]);
  /** Kickoff-Feld aus `match_lineup_snapshots` — einzige Basis für Live-Wechsel-Replay (nicht mutierendes DB-Lineup). */
  const [kickoffStartingPlayerIds, setKickoffStartingPlayerIds] = useState<string[]>([]);
  const [initialStartingPlayerIds, setInitialStartingPlayerIds] = useState<string[]>([]);
  const [events, setEvents] = useState<MatchEngineEvent[]>([]);
  const [opponentLabel, setOpponentLabel] = useState('Gegner');
  const [tournamentLogoUrl, setTournamentLogoUrl] = useState<string | null>(null);
  const [opponentLogoUrl, setOpponentLogoUrl] = useState<string | null>(null);
  const [eventIsHome, setEventIsHome] = useState<boolean | null>(null);
  const [calendarEventId, setCalendarEventId] = useState<string>();
  const [calendarMatchType, setCalendarMatchType] = useState<string | null>(null);
  const [calendarStartsAt, setCalendarStartsAt] = useState<string | null>(null);
  const [calendarLocation, setCalendarLocation] = useState<string | null>(null);
  const [scoreHome, setScoreHome] = useState(0);
  const [scoreAway, setScoreAway] = useState(0);

  const { selectedTeamSeason, teamSeasons, memberships, backendRole } = useSession();
  const matchTeamSeason = useMemo(
    () => teamSeasons.find((teamSeason) => teamSeason.id === matchRow?.team_season_id) ?? null,
    [teamSeasons, matchRow?.team_season_id],
  );
  const matchMembershipRole = normalizeRole(
    memberships.find((membership) => membership.team_season_id === matchRow?.team_season_id)?.role ?? null,
  );
  const canControlLiveMatch = demo ? demo.role === 'trainer' : (
    (!matchMembershipRole && String(backendRole ?? '').trim().toLowerCase() === 'admin') ||
    matchMembershipRole === 'trainer' ||
    matchMembershipRole === 'admin'
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPageLoading(true);
      setPageError(null);
      setCalendarEventId(undefined);
      let resolvedId = matchIdParam?.trim() || null;
      if (resolvedId === 'local-setup') resolvedId = null;
      if (!resolvedId) {
        const { data: live, error: liveErr } = await fetchFirstLiveMatch();
        if (cancelled) return;
        if (liveErr) {
          setPageError(liveErr);
          setEffectiveMatchId(null);
          setMatchRow(null);
          setLineupData(null);
          setEventIsHome(null);
          setOpponentLogoUrl(null);
          setPageLoading(false);
          return;
        }
        resolvedId = live?.id ?? null;
      }
      if (!resolvedId) {
        setEffectiveMatchId(null);
        setMatchRow(null);
        setLineupData(null);
        setEvents([]);
        setEventIsHome(null);
        setOpponentLogoUrl(null);
        setPageLoading(false);
        return;
      }

      const [mRes, lineRes, evRes, isHomeRes, kickoffIds] = await Promise.all([
        fetchMatchById(resolvedId),
        fetchLineupForLiveMatch(resolvedId),
        fetchMatchEvents(resolvedId),
        fetchEventIsHomeByMatchId(resolvedId),
        fetchKickoffLineupPlayerIds(resolvedId),
      ]);
      if (cancelled) return;
      if (mRes.error || !mRes.data) {
        setPageError(mRes.error ?? 'Spiel nicht gefunden.');
        setEffectiveMatchId(null);
        setMatchRow(null);
        setLineupData(null);
        setEvents([]);
        setEventIsHome(null);
        setOpponentLogoUrl(null);
        setPageLoading(false);
        return;
      }
      setEffectiveMatchId(resolvedId);
      setMatchRow(mRes.data);
      setEventIsHome(isHomeRes.isHome);
      setCalendarEventId(isHomeRes.eventId);
      setOpponentLogoUrl(isHomeRes.opponentLogoUrl);
      const lineData = lineRes.error
        ? { startingPlayerIds: [], squadPlayerIds: [], savedBenchPlayerIds: [] }
        : lineRes.data;
      setLineupData(lineData);
      const sorted = sortMatchEventsChronologically(evRes.data);
      setEvents([...sorted].reverse());
      const kickFromSnap =
        kickoffIds != null && kickoffIds.some((id) => String(id ?? '').trim().length > 0)
          ? kickoffIds.slice(0, 7)
          : null;
      const kickFinal = kickFromSnap ?? [...lineData.startingPlayerIds].slice(0, 7);
      setKickoffStartingPlayerIds(kickFinal);
      if (!kickFromSnap && mRes.data?.status === 'live' && import.meta.env.DEV) {
        const hasSubs = sorted.some(
          (e) => e.type === 'substitution' || e.type === 'sub_out' || e.type === 'sub_in',
        );
        if (hasSubs) {
          console.warn('LiveMatch missing kickoff snapshot - playtime replay may be wrong', {
            matchId: resolvedId,
          });
        } else {
          console.warn(
            '[LiveMatch] Kein Kickoff-Snapshot (match_lineup_snapshots); Replay-Basis = aktuelles match_lineup.',
          );
        }
      }
      if (lineRes.error) setSaveError(lineRes.error);
      if (evRes.error) setSaveError(evRes.error);
      setPageLoading(false);
    })().catch((error: unknown) => {
      if (cancelled) return;
      console.error('[LiveMatch] Laden fehlgeschlagen', error);
      setEffectiveMatchId(null);
      setPageError('Das Spiel konnte nicht geladen werden. Bitte versuche es erneut.');
      setPageLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // Demo: Session wird im DemoProvider synchron gebootet; Match-ID der Runtime
    // als Abhängigkeit, falls der erste Fetch vor dem Boot lief.
  }, [matchIdParam, isDemo ? demo?.liveRuntimeMatchId ?? null : null]);

  const teamSeasonForRoster = matchRow?.team_season_id ?? null;
  const {
    players: dbPlayers,
    loading: dbPlayersLoading,
    error: dbPlayersError,
  } = usePlayers(isDemo ? null : teamSeasonForRoster);
  const players = isDemo && demo ? demo.players : dbPlayers;
  const playersLoading = isDemo ? false : dbPlayersLoading;
  const playersError = isDemo ? null : dbPlayersError;
  const safePlayers = Array.isArray(players) ? players : [];

  const roster = useMemo(() => sortRosterByNumber(safePlayers.map(playerItemToRoster)), [safePlayers]);
  const rosterById = useMemo(() => {
    const m = new Map<string, RosterPlayer>();
    roster.forEach((p) => m.set(p.id, p));
    return m;
  }, [roster]);

  const playersById = useMemo(() => {
    const m = new Map<string, PlayerItem>();
    safePlayers.forEach((p) => m.set(p.id, p));
    return m;
  }, [safePlayers]);

  const canManagePlayers = canControlLiveMatch && canManageRoster(matchMembershipRole || normalizeRole(backendRole ?? null));

  const [kickoffProfilePlayer, setKickoffProfilePlayer] = useState<PlayerItem | null>(null);

  const openKickoffPlayerProfile = useCallback(
    (playerId: string) => {
      const pid = String(playerId ?? '').trim();
      if (!pid || pid.startsWith('kickoff-')) return;
      const p = playersById.get(pid);
      if (p) setKickoffProfilePlayer(p);
    },
    [playersById],
  );

  useEffect(() => {
    if (!kickoffProfilePlayer?.id) return;
    const next = playersById.get(kickoffProfilePlayer.id);
    if (next) setKickoffProfilePlayer(next);
  }, [playersById, kickoffProfilePlayer?.id]);

  /** Replay-Basis: immer Kickoff-Snapshot wenn vorhanden (auch nach Matchende — sonst Doppel-Replay). */
  const liveLineupBasePlayerIds = useMemo(() => {
    const hasKickoffPlayer = kickoffStartingPlayerIds.some((id) => String(id ?? '').trim().length > 0);
    if (hasKickoffPlayer) return kickoffStartingPlayerIds.slice(0, 7);
    return startingPlayerIds.slice(0, 7);
  }, [kickoffStartingPlayerIds, startingPlayerIds]);

  const { currentMatchSeconds, half } = useMatchTimer({
    elapsedSeconds: matchRow?.live_elapsed_seconds ?? 0,
    isRunning: matchRow?.live_is_running ?? false,
    hasEnded: matchRow?.status === 'finished',
    startedAtISO: matchRow?.live_is_running ? matchRow?.live_started_at ?? null : null,
    clockEvents: events,
  });

  const hasClockStarted = useMemo(
    () => Boolean(matchRow?.live_started_at) || events.some((e) => e.type === 'start'),
    [matchRow?.live_started_at, events],
  );

  const matchClub = useMatchClubBranding(isDemo ? null : matchRow?.team_season_id);
  const matchOpponentLogos = useClubOpponentLogos(matchRow?.opponent ? [matchRow.opponent] : [], isDemo ? null : matchRow?.team_season_id ?? null);
  const [tournamentNavContext, setTournamentNavContext] =
    useState<TournamentMatchNavigationContext | null>(null);
  const currentTournamentSlot = tournamentNavContext?.currentSlot;
  const tournamentCenterEventId = currentTournamentSlot?.match_id === effectiveMatchId
    ? tournamentNavContext?.tournamentEventId : undefined;
  const centerEventId = requestedCenterEventId || calendarEventId || tournamentCenterEventId;
  const backToCenterLabel = centerEventId === tournamentCenterEventId ? 'Zurück zum Turniercenter' : 'Zurück zum Matchcenter';
  const scorerTournamentId = currentTournamentSlot?.match_id === effectiveMatchId
    ? tournamentNavContext?.tournamentEventId : undefined;
  const [tournamentScorerSquad, setTournamentScorerSquad] = useState<{ eventId: string; ids: string[] } | null>(null);

  useEffect(() => {
    if (!canControlLiveMatch || !scorerTournamentId || squadPlayerIds.length > 0) return;
    let cancelled = false;
    void fetchTournamentSquadPlayerIds(scorerTournamentId).then(({ data, error }) => {
      if (!cancelled && !error) setTournamentScorerSquad({ eventId: scorerTournamentId, ids: data });
    });
    return () => { cancelled = true; };
  }, [canControlLiveMatch, scorerTournamentId, squadPlayerIds.length]);
  const importedTournamentEnd = matchRow?.status === 'upcoming' &&
    currentTournamentSlot?.match_id === effectiveMatchId &&
    currentTournamentSlot?.result_source === 'official' &&
    currentTournamentSlot.match_status === 'finished'
    ? tournamentOfficialOwnScore(currentTournamentSlot) : null;
  const matchIsFinished = matchRow?.status === 'finished' || importedTournamentEnd !== null;
  const oefbSource = useOefbLiveReport(effectiveMatchId, !isDemo && matchIsFinished && !importedTournamentEnd);
  const useSourceLineup = Boolean(oefbSource.report && !startingPlayerIds.filter(Boolean).length);
  const useSourceTicker = Boolean(oefbSource.report && !events.length);
  const matchClockStatus = useMemo(
    () => getMatchLiveClockStatus(matchRow, { hasClockStarted }),
    [matchRow, hasClockStarted],
  );
  const isRunning = matchClockStatus === 'live';
  const isPaused = matchClockStatus === 'paused';
  const tournamentDecision = readTournamentMatchDecision(matchRow?.period_scores);
  const isShootout = !matchIsFinished && tournamentDecision.shootout !== null;
  /** Tore nur bei laufender Uhr (DB: `live_is_running` + Status live). */
  const isClockRunning = isRunning;
  const goalBlockedMessage = useMemo(() => {
    if (matchIsFinished) return 'Spiel beendet – keine weiteren Tore möglich.';
    if (matchClockStatus === 'not_started') return 'Spiel noch nicht gestartet – Tore erst nach Anpfiff möglich.';
    return 'Spiel ist pausiert – Tore erst nach Weiter möglich.';
  }, [matchIsFinished, matchClockStatus]);

  useEffect(() => {
    if (!matchRow) return;
    const o = matchRow.opponent?.trim();
    setOpponentLabel(o || 'Gegner');
    setScoreHome(Number(matchRow.score_home ?? 0));
    setScoreAway(Number(matchRow.score_away ?? 0));
  }, [matchRow]);

  const prevEffectiveMatchIdRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevEffectiveMatchIdRef.current;
    prevEffectiveMatchIdRef.current = effectiveMatchId;
    if (!effectiveMatchId) {
      setInitialStartingPlayerIds([]);
      setKickoffStartingPlayerIds([]);
      return;
    }
    if (prev != null && prev !== effectiveMatchId) {
      setInitialStartingPlayerIds([]);
      setKickoffStartingPlayerIds([]);
    }
  }, [effectiveMatchId]);

  useEffect(() => {
    if (!matchRow) {
      setSquadPlayerIds([]);
      setStartingPlayerIds([]);
      return;
    }
    if (!lineupData) {
      setSquadPlayerIds([]);
      setStartingPlayerIds([]);
      return;
    }
    setSquadPlayerIds([...lineupData.squadPlayerIds]);
    setStartingPlayerIds([...lineupData.startingPlayerIds]);
    setSavedBenchPlayerIds([...(lineupData.savedBenchPlayerIds ?? [])]);
    setInitialStartingPlayerIds((prev) =>
      prev.length > 0 ? prev : [...lineupData.startingPlayerIds].slice(0, 7),
    );
  }, [matchRow, lineupData]);

  /** Trainer: beschädigte DB-Zeilen für Lineup/Bank einmal bereinigen (nur bei Abweichung). */
  useEffect(() => {
    if (!effectiveMatchId || !canControlLiveMatch || matchIsFinished) return;
    if (matchRow?.status !== 'live') return;
    let cancelled = false;
    (async () => {
      try {
        if (lineupPersistInProgress.current) return;
        const { repaired, error } = await repairLiveMatchLineupBenchIfNeeded(effectiveMatchId);
        if (error) setSaveError(error);
        if (!repaired || cancelled) return;
        const lineRes = await fetchLineupForLiveMatch(effectiveMatchId);
        if (cancelled || lineRes.error) return;
        setLineupData(lineRes.data);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveMatchId, canControlLiveMatch, matchIsFinished, matchRow?.status]);

  const reloadMatchSetupFromDb = useCallback(async () => {
    if (!effectiveMatchId) return;
    if (lineupReloadInFlightRef.current) {
      lineupReloadPendingRef.current = true;
      return;
    }
    lineupReloadInFlightRef.current = true;
    try {
      if (
        !lineupPersistInProgress.current &&
        canControlLiveMatch &&
        (matchRow?.status === 'live' || matchRow?.status === 'finished')
      ) {
        const { repaired, error } = await repairLiveMatchLineupBenchIfNeeded(effectiveMatchId);
        if (error) setSaveError(error);
        if (import.meta.env.DEV && repaired) {
          console.debug('[LiveMatch] lineup/bench repaired from DB');
        }
      }
      const lineRes = await fetchLineupForLiveMatch(effectiveMatchId);
      setLineupData(
        lineRes.error
          ? { startingPlayerIds: [], squadPlayerIds: [], savedBenchPlayerIds: [] }
          : lineRes.data,
      );
      if (lineRes.error) setSaveError(lineRes.error);
    } finally {
      lineupReloadInFlightRef.current = false;
    }
    if (lineupReloadPendingRef.current) {
      lineupReloadPendingRef.current = false;
      void reloadMatchSetupFromDb();
    }
  }, [effectiveMatchId, canControlLiveMatch, matchRow?.status]);

  const reloadLiveMatchState = useCallback(async () => {
    if (!effectiveMatchId || realtimeReloadInFlightRef.current) return;
    realtimeReloadInFlightRef.current = true;
    const [mRes, evRes] = await Promise.all([
      fetchMatchById(effectiveMatchId),
      fetchMatchEvents(effectiveMatchId),
    ]);
    realtimeReloadInFlightRef.current = false;
    if (mRes.error) setSaveError(mRes.error);
    if (mRes.data) setMatchRow(mRes.data);
    void reloadMatchSetupFromDb();
    if (evRes.error) setSaveError(evRes.error);
    const sorted = sortMatchEventsChronologically(evRes.data ?? []);
    setEvents((prev) => {
      const fetchedIds = new Set(sorted.map((e) => e.id));
      const pending = prev.filter((e) => !fetchedIds.has(e.id));
      const merged = sortMatchEventsChronologically([...sorted, ...pending]);
      return [...merged].reverse();
    });
  }, [effectiveMatchId, reloadMatchSetupFromDb]);

  const queueRealtimeReload = useCallback(() => {
    if (realtimeReloadTimerRef.current != null) {
      window.clearTimeout(realtimeReloadTimerRef.current);
    }
    realtimeReloadTimerRef.current = window.setTimeout(() => {
      realtimeReloadTimerRef.current = null;
      void reloadLiveMatchState();
    }, 220);
  }, [reloadLiveMatchState]);

  /** Gleiche Reload-Kette für alle Rollen: Match-Zeile, Events, Lineup + Bank aus der DB. */
  const queueLiveMatchRealtimeUpdate = useCallback(
    (payload: { eventType?: string }) => {
      if (lineupPersistInProgress.current) {
        if (import.meta.env.DEV) {
          console.debug('[LiveMatch] realtime update deferred — lineup persist in progress', payload.eventType);
        }
        return;
      }
      if (import.meta.env.DEV) {
        console.log('live lineup realtime update', payload.eventType);
      }
      queueRealtimeReload();
    },
    [queueRealtimeReload],
  );

  useEffect(() => {
    // Demo: lokale Runtime, kein Realtime-Kanal.
    if (!effectiveMatchId || isDemo) return;
    const channel = supabase
      .channel(`live-match-screen-${effectiveMatchId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `id=eq.${effectiveMatchId}`,
        },
        queueLiveMatchRealtimeUpdate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_events',
          filter: `match_id=eq.${effectiveMatchId}`,
        },
        queueLiveMatchRealtimeUpdate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_lineup',
          filter: `match_id=eq.${effectiveMatchId}`,
        },
        queueLiveMatchRealtimeUpdate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_bench',
          filter: `match_id=eq.${effectiveMatchId}`,
        },
        queueLiveMatchRealtimeUpdate,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_lineup_slots',
          filter: `match_id=eq.${effectiveMatchId}`,
        },
        queueLiveMatchRealtimeUpdate,
      )
      .subscribe();
    // Realtime + RLS (SELECT) für diese Tabellen; `match_lineup_slots` nur, falls die Tabelle in der DB existiert und publiziert ist.
    return () => {
      if (realtimeReloadTimerRef.current != null) {
        window.clearTimeout(realtimeReloadTimerRef.current);
        realtimeReloadTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [effectiveMatchId, isDemo, queueLiveMatchRealtimeUpdate]);

  /** Demo hat keine Session-Team-Saison — Teamname kommt aus den Demo-Fixtures. */
  const ownTeamName = isDemo
    ? demo?.data.teamName ?? HOME_FALLBACK
    : matchTeamSeason?.team?.name ?? selectedTeamSeason?.team?.name ?? HOME_FALLBACK;
  const homeNameRaw = ownTeamName;
  const headerOpponent = opponentLabel;
  const sides = useMemo(
    () =>
      getMatchSides({
        isHome: eventIsHome,
        ownTeamName: homeNameRaw,
        opponentName: headerOpponent,
      }),
    [eventIsHome, homeNameRaw, headerOpponent],
  );
  const stadiumHomeDisplay = cleanTeamDisplayName(sides.homeTeamName);
  const stadiumAwayDisplay = cleanTeamDisplayName(sides.awayTeamName);
  const homeNameParts = matchboardAbbrevAndClub(stadiumHomeDisplay);
  const awayNameParts = matchboardAbbrevAndClub(stadiumAwayDisplay);
  const opponentDisplayName = cleanTeamDisplayName(headerOpponent);
  const [mainTab, setMainTab] = useState<'hub' | 'overview' | 'lineup' | 'events' | 'time' | 'videos'>('hub');
  const [eventsFilter, setEventsFilter] = useState<EventsFilter>('all');
  const [goalBackfill, setGoalBackfill] = useState<{ matchId: string; recordedGoals: number } | null>(null);
  useEffect(() => {
    const tab = (searchParams.get('tab') ?? '').trim().toLowerCase();
    if (tab === 'time' || tab === 'statistik' || tab === 'spielzeiten') {
      setMainTab('time');
    } else if (tab === 'events' || tab === 'liveticker') {
      setMainTab('events');
    } else if (tab === 'lineup' || tab === 'aufstellung') {
      setMainTab('lineup');
    } else if (tab === 'overview' || tab === 'uebersicht') {
      setMainTab('overview');
    } else if (tab === 'videos') {
      setMainTab('videos');
    } else if (tab === 'hub') {
      setMainTab('hub');
    }
  }, [searchParams]);
  useEffect(() => {
    if (!canControlLiveMatch && mainTab === 'time') {
      setMainTab('hub');
    }
  }, [canControlLiveMatch, mainTab]);

  const [wechselSheetOpen, setWechselSheetOpen] = useState(false);
  const [subSheetView, setSubSheetView] = useState<'list' | 'pitch'>('pitch');
  const [subOutPlayerId, setSubOutPlayerId] = useState<string | null>(null);
  const [subInPlayerId, setSubInPlayerId] = useState<string | null>(null);
  const [subSaving, setSubSaving] = useState(false);
  const [subSuggestionsExpanded, setSubSuggestionsExpanded] = useState(false);
  const [subRecommendedOutId, setSubRecommendedOutId] = useState<string | null>(null);
  const [subRecommendedInId, setSubRecommendedInId] = useState<string | null>(null);
  const [substitutionToastText, setSubstitutionToastText] = useState<string | null>(null);
  /** Aufstellung-Tab: Positionswechsel direkt auf dem Spielfeld (nur Feldspieler). */
  const [lineupPositionMode, setLineupPositionMode] = useState(false);
  /** Aufstellung: Live-Feld vs. Startaufstellung-Snapshot (read-only). */
  const [lineupPanelView, setLineupPanelView] = useState<'live' | 'kickoff'>('live');
  const [kickoffDisplayMode, setKickoffDisplayMode] = useState<'pitch' | 'list'>('pitch');
  const lineupScrollRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (mainTab !== 'lineup') return;
    const scrollArea = lineupScrollRef.current;
    if (!scrollArea) return;
    scrollArea.scrollTop = 0;
    const frame = requestAnimationFrame(() => { scrollArea.scrollTop = 0; });
    return () => cancelAnimationFrame(frame);
  }, [mainTab, lineupPanelView, kickoffDisplayMode]);
  const [posSwapSlotA, setPosSwapSlotA] = useState<FieldSlotId | null>(null);
  const [posSwapSlotB, setPosSwapSlotB] = useState<FieldSlotId | null>(null);
  const [posSwapConfirmOpen, setPosSwapConfirmOpen] = useState(false);
  const [posSwapSaving, setPosSwapSaving] = useState(false);
  const [fairPlayExtraSheetOpen, setFairPlayExtraSheetOpen] = useState(false);
  const [fairPlayExtraPickId, setFairPlayExtraPickId] = useState<string | null>(null);
  const [fairPlayExtraSaving, setFairPlayExtraSaving] = useState(false);
  const [fairPlayRemoveSheetOpen, setFairPlayRemoveSheetOpen] = useState(false);
  const [fairPlayRemovePickId, setFairPlayRemovePickId] = useState<string | null>(null);
  const [fairPlayRemoveSaving, setFairPlayRemoveSaving] = useState(false);
  const closeWechselSheet = useCallback(() => {
    setWechselSheetOpen(false);
    setSubSheetView('pitch');
    setSubOutPlayerId(null);
    setSubInPlayerId(null);
    setSubSaving(false);
    setSubRecommendedOutId(null);
    setSubRecommendedInId(null);
    setLineupPositionMode(false);
    setPosSwapSlotA(null);
    setPosSwapSlotB(null);
    setPosSwapConfirmOpen(false);
    setPosSwapSaving(false);
  }, []);
  const openWechselSheet = useCallback(() => {
    setSubOutPlayerId(null);
    setSubInPlayerId(null);
    setSubSaving(false);
    setSubSheetView('pitch');
    setSubRecommendedOutId(null);
    setSubRecommendedInId(null);
    setLineupPositionMode(false);
    setPosSwapSlotA(null);
    setPosSwapSlotB(null);
    setPosSwapConfirmOpen(false);
    setPosSwapSaving(false);
    setWechselSheetOpen(true);
  }, []);
  /** Wechsel-Sheet mit Vorauswahl — Bestätigung bleibt „Wechsel bestätigen“. */
  const openWechselSheetWithPreset = useCallback((outgoingPlayerId: string, incomingPlayerId: string) => {
    const outId = String(outgoingPlayerId ?? '').trim();
    const inId = String(incomingPlayerId ?? '').trim();
    if (!outId || !inId || outId === inId) return;
    setMainTab('hub');
    setSubOutPlayerId(outId);
    setSubInPlayerId(inId);
    setSubSaving(false);
    setSubSheetView('pitch');
    setSubRecommendedOutId(outId);
    setSubRecommendedInId(inId);
    setLineupPositionMode(false);
    setWechselSheetOpen(true);
  }, []);
  useEffect(() => {
    if (wechselSheetOpen && mainTab !== 'overview' && mainTab !== 'hub') closeWechselSheet();
  }, [wechselSheetOpen, mainTab, closeWechselSheet]);

  const [formationSheetOpen, setFormationSheetOpen] = useState(false);
  const [formationSaving, setFormationSaving] = useState(false);
  const [formationPendingId, setFormationPendingId] = useState<U11FormationId | null>(null);
  const closeFormationSheet = useCallback(() => {
    setFormationSheetOpen(false);
    setFormationSaving(false);
    setFormationPendingId(null);
    setLineupPositionMode(false);
  }, []);
  useEffect(() => {
    if (formationSheetOpen && mainTab !== 'lineup' && !wechselSheetOpen) closeFormationSheet();
  }, [formationSheetOpen, mainTab, wechselSheetOpen, closeFormationSheet]);

  useEffect(() => {
    if (mainTab !== 'lineup' && lineupPanelView !== 'live') setLineupPanelView('live');
  }, [mainTab, lineupPanelView]);

  /** Beim Wechsel in den Aufstellung-Tab: bei laufendem Spiel immer zuerst Live-Mannschaft zeigen. */
  const prevMainTabForLineupDefaultRef = useRef(mainTab);
  useEffect(() => {
    const enteredLineup = mainTab === 'lineup' && prevMainTabForLineupDefaultRef.current !== 'lineup';
    prevMainTabForLineupDefaultRef.current = mainTab;
    if (enteredLineup && matchRow?.status === 'live') {
      setLineupPanelView('live');
      setLineupPositionMode(false);
      setFormationSheetOpen(false);
    }
  }, [mainTab, matchRow?.status]);

  const [formationChangeToast, setFormationChangeToast] = useState(false);
  useEffect(() => {
    if (!formationChangeToast) return;
    const t = window.setTimeout(() => setFormationChangeToast(false), 2000);
    return () => window.clearTimeout(t);
  }, [formationChangeToast]);

  const [timePenaltyOpen, setTimePenaltyOpen] = useState(false);
  const [timePenaltyPlayer, setTimePenaltyPlayer] = useState('');
  const [timePenaltyDuration, setTimePenaltyDuration] = useState(String(DEFAULT_TOURNAMENT_MATCH_RULES.penalty));
  const [timePenaltyDefault, setTimePenaltyDefault] = useState(DEFAULT_TOURNAMENT_MATCH_RULES.penalty);
  const [timePenaltySaving, setTimePenaltySaving] = useState(false);
  const [timePenaltyError, setTimePenaltyError] = useState<string | null>(null);
  const rulesEventId = tournamentNavContext?.tournamentEventId;
  useEffect(() => {
    let active = true;
    setTimePenaltyOpen(false);
    setTimePenaltyDefault(DEFAULT_TOURNAMENT_MATCH_RULES.penalty);
    if (rulesEventId && !isDemo) void fetchTournamentMatchRules(rulesEventId).then(({ rules }) => {
      if (active && rules) setTimePenaltyDefault(rules.penalty);
    });
    return () => { active = false; };
  }, [effectiveMatchId, rulesEventId, isDemo]);

  const [homeGoalModalOpen, setHomeGoalModalOpen] = useState(false);
  const [homeGoalPickId, setHomeGoalPickId] = useState<string>('');
  const [awayGoalModalOpen, setAwayGoalModalOpen] = useState(false);
  const [awayGoalPickId, setAwayGoalPickId] = useState<string>('');
  const [editingGoalEvent, setEditingGoalEvent] = useState<MatchEngineEvent | null>(null);
  const [editingGoalScorerId, setEditingGoalScorerId] = useState('');
  const [editingGoalSaving, setEditingGoalSaving] = useState(false);
  const [editingSubstitutionEvent, setEditingSubstitutionEvent] = useState<MatchEngineEvent | null>(null);
  const [editingSubstitutionOutId, setEditingSubstitutionOutId] = useState('');
  const [editingSubstitutionInId, setEditingSubstitutionInId] = useState('');
  const [editingSubstitutionMinute, setEditingSubstitutionMinute] = useState('');
  const [editingSubstitutionSaving, setEditingSubstitutionSaving] = useState(false);
  const [editingPositionSwapEvent, setEditingPositionSwapEvent] = useState<MatchEngineEvent | null>(null);
  const [editingPositionSwapFirstId, setEditingPositionSwapFirstId] = useState('');
  const [editingPositionSwapSecondId, setEditingPositionSwapSecondId] = useState('');
  const [editingPositionSwapMinute, setEditingPositionSwapMinute] = useState('');
  const [editingPositionSwapSaving, setEditingPositionSwapSaving] = useState(false);
  const liveEditDialogOpen = Boolean(editingGoalEvent || editingSubstitutionEvent || editingPositionSwapEvent);

  useEffect(() => {
    document.body.toggleAttribute('data-live-edit-dialog-open', liveEditDialogOpen);
    return () => document.body.removeAttribute('data-live-edit-dialog-open');
  }, [liveEditDialogOpen]);

  const liveWorkflowOpen = wechselSheetOpen || formationSheetOpen || posSwapConfirmOpen;
  useEffect(() => {
    document.body.toggleAttribute('data-live-workflow-open', liveWorkflowOpen);
    return () => document.body.removeAttribute('data-live-workflow-open');
  }, [liveWorkflowOpen]);

  const [pauseConfirmOpen, setPauseConfirmOpen] = useState(false);
  const [pauseConfirmSaving, setPauseConfirmSaving] = useState(false);
  const [endeConfirmOpen, setEndeConfirmOpen] = useState(false);
  const [extraTimeMinutes, setExtraTimeMinutes] = useState('5');
  const [decisionSaving, setDecisionSaving] = useState(false);
  const decisionSavingRef = useRef(false);
  const [minPlaytimeEndWarnOpen, setMinPlaytimeEndWarnOpen] = useState(false);
  const [spielAbschlussOpen, setSpielAbschlussOpen] = useState(false);
  const [calendarFinalized, setCalendarFinalized] = useState(false);
  const matchTypeDisplay = tournamentNavContext ? 'Turnier' : getMatchTypeLabel(calendarMatchType) ?? 'Meisterschaftsspiel';
  const [tournamentPlanSyncBusy, setTournamentPlanSyncBusy] = useState(false);
  const [tournamentPlanSyncStatus, setTournamentPlanSyncStatus] = useState<string | null>(null);
  const [goalUndoOffer, setGoalUndoOffer] = useState<{
    eventId: string;
    side: 'home' | 'away';
    prevHome: number;
    prevAway: number;
  } | null>(null);
  const [goalUndoToastClosing, setGoalUndoToastClosing] = useState(false);
  const goalUndoTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const goalUndoFadeTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const resultFeedRefreshAttemptRef = useRef<string | null>(null);
  const liveScrollRef = useRef<HTMLDivElement>(null);
  const liveHubScrollRef = useRef<HTMLElement>(null);

  // Scroll-Reset: bei Route-Eintritt (location.key) und jedem Tab-Wechsel
  // (Hub ↔ Übersicht/Aufstellung/Liveticker/Statistik) zuverlässig oben starten.
  // Hub und Unterseiten teilen sich per CSS umgeschaltete Scrollcontainer,
  // deren scrollTop sonst erhalten bleibt (plus iOS/bfcache window-Restore).
  const routeLocation = useLocation();
  useResetScrollOnLiveEntry(`${routeLocation.key}:${mainTab}`, [liveHubScrollRef, liveScrollRef]);

  const releaseLiveBodyScrollLock = useCallback(() => {
    // Defensiv: alle hängenden Locks lösen (body + html), z. B. nach Sheet-Races.
    forceReleaseBodyScrollLocks();
  }, []);

  /** Repariert auch bereits bestehende Ergebnis-Posts, wenn ein Trainer das beendete Spiel erneut öffnet. */
  useEffect(() => {
    const mid = effectiveMatchId?.trim() ?? '';
    if (!mid || isDemo || !canControlLiveMatch || matchRow?.status !== 'finished') return;
    if (resultFeedRefreshAttemptRef.current === mid) return;
    resultFeedRefreshAttemptRef.current = mid;
    void ensureResultFeedPostForMatch(mid).then((result) => {
      if (!result.ok) {
        console.warn('[resultFeed][LiveMatch] refresh existing post failed', result.error);
        resultFeedRefreshAttemptRef.current = null;
      }
    });
  }, [effectiveMatchId, isDemo, canControlLiveMatch, matchRow?.status]);

  const stabilizeLiveHubAfterFairPlay = useCallback(() => {
    releaseLiveBodyScrollLock();
    window.setTimeout(() => {
      liveHubScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      liveScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 50);
  }, [releaseLiveBodyScrollLock]);
  const substitutionToastTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);

  const clearSubstitutionToast = useCallback(() => {
    if (substitutionToastTimerRef.current != null) {
      window.clearTimeout(substitutionToastTimerRef.current);
      substitutionToastTimerRef.current = null;
    }
    setSubstitutionToastText(null);
  }, []);

  const showSubstitutionToast = useCallback((message: string, ms = 2200) => {
    clearSubstitutionToast();
    setSubstitutionToastText(message);
    substitutionToastTimerRef.current = window.setTimeout(() => {
      setSubstitutionToastText(null);
      substitutionToastTimerRef.current = null;
    }, ms);
  }, [clearSubstitutionToast]);
  const subSaveInFlightRef = useRef(false);
  const goalSaveInProgress = useRef(false);
  const substitutionAnimTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const substitutionHighlightTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const realtimeReloadTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const realtimeReloadInFlightRef = useRef(false);
  const lineupReloadInFlightRef = useRef(false);
  const lineupReloadPendingRef = useRef(false);
  const prevLineupSlotsRef = useRef<Partial<Record<FieldSlotId, string | null>> | null>(null);
  const scoresRef = useRef({ home: 0, away: 0 });
  const homeGoalLpTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const homeGoalSuppressClickRef = useRef(false);
  const awayGoalLpTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const awayGoalSuppressClickRef = useRef(false);

  const clearGoalUndoTimer = useCallback(() => {
    if (goalUndoTimerRef.current != null) {
      window.clearTimeout(goalUndoTimerRef.current);
      goalUndoTimerRef.current = null;
    }
    if (goalUndoFadeTimerRef.current != null) {
      window.clearTimeout(goalUndoFadeTimerRef.current);
      goalUndoFadeTimerRef.current = null;
    }
    setGoalUndoToastClosing(false);
  }, []);

  const totalsFromEvents = useMemo(() => recomputeScoresFromEvents(events), [events]);
  /**
   * Gesamtstand nur aus Events + Matchzeile (DB), nie aus separat hochgezähltem Local-State —
   * sonst +1 im Handler und max(totals, state) = Doppelzählung beim Tor.
   */
  const useSavedTournamentResult = matchIsFinished && tournamentNavContext !== null;
  const displayScoreHome = importedTournamentEnd?.home ?? (useSavedTournamentResult && matchRow?.score_home != null ? matchRow.score_home : Math.max(
    totalsFromEvents.home,
    Number(matchRow?.score_home ?? 0),
  ));
  const displayScoreAway = importedTournamentEnd?.away ?? (useSavedTournamentResult && matchRow?.score_away != null ? matchRow.score_away : Math.max(
    totalsFromEvents.away,
    Number(matchRow?.score_away ?? 0),
  ));
  const finishedScoreHasTwoDigits = displayScoreHome >= 10 || displayScoreAway >= 10;

  useEffect(() => {
    scoresRef.current = { home: displayScoreHome, away: displayScoreAway };
  }, [displayScoreHome, displayScoreAway]);

  useEffect(() => {
    if (!effectiveMatchId) {
      setCalendarFinalized(false);
      setCalendarMatchType(null);
      setCalendarStartsAt(null);
      setCalendarLocation(null);
      return;
    }
    if (isDemo) {
      setCalendarFinalized(
        matchRow?.status === 'finished' && isDemoLiveCalendarFinalized(effectiveMatchId),
      );
      setCalendarMatchType('championship');
      setCalendarStartsAt(null);
      setCalendarLocation(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('events')
        .select('status, match_type, starts_at, location')
        .eq('match_id', effectiveMatchId)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setCalendarFinalized(false);
        return;
      }
      setCalendarMatchType(data?.match_type ?? null);
      setCalendarStartsAt(data?.starts_at ?? null);
      setCalendarLocation(data?.location ?? null);
      if (matchRow?.status !== 'finished') setCalendarFinalized(false);
      else if (!data) setCalendarFinalized(true);
      else setCalendarFinalized(data.status === 'finished');
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveMatchId, isDemo, matchRow?.status]);

  useEffect(() => {
    // Demo: keine Turnier-Navigation (kein Turnier-Match im Demo-Katalog).
    if (!effectiveMatchId || isDemo) {
      setTournamentNavContext(null);
      return;
    }
    let cancelled = false;
    setTournamentLogoUrl(null);
    void fetchTournamentMatchNavigationContext(effectiveMatchId, { afterCurrentMatch: true }).then(
      (ctx) => {
        if (!cancelled) {
          setTournamentNavContext(ctx);
          if(ctx) void fetchTournamentParticipants(ctx.tournamentEventId).then(result=>{
            if(!cancelled) setTournamentLogoUrl(result.data.find(p=>p.team_name.trim().toLowerCase()===headerOpponent.trim().toLowerCase())?.logo_url ?? null);
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [effectiveMatchId, matchIsFinished, matchRow?.status, isDemo, headerOpponent]);

  /**
   * Eltern/Fans: sticky ?matchId= darf nicht auf finished Match 1 bleiben,
   * wenn bereits Match 2 (eigenes Team) live ist. 8s Poll + Broadcast.
   */
  useEffect(() => {
    if (canControlLiveMatch || isDemo) return;
    const teamSeasonId =
      String(matchRow?.team_season_id ?? '').trim() ||
      String(selectedTeamSeason?.id ?? '').trim();
    if (!teamSeasonId || !effectiveMatchId) return;

    let cancelled = false;
    const trySwitchToLive = async () => {
      const { data, error } = await supabase
        .from('matches')
        .select('id')
        .eq('team_season_id', teamSeasonId)
        .eq('status', 'live')
        .order('match_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cancelled || error) return;
      const liveId = data?.id ? String(data.id).trim() : '';
      if (!liveId || liveId === effectiveMatchId) return;
      navigate(`${basePath}/live?matchId=${encodeURIComponent(liveId)}`, { replace: true });
    };

    void trySwitchToLive();
    const unsub = subscribeLiveMatchStateChanged((detail) => {
      if (detail.status === 'live' || detail.status === 'finished') {
        void trySwitchToLive();
      }
    });
    const interval = window.setInterval(() => void trySwitchToLive(), 8_000);
    return () => {
      cancelled = true;
      unsub();
      window.clearInterval(interval);
    };
  }, [
    canControlLiveMatch,
    isDemo,
    selectedTeamSeason?.id,
    matchRow?.team_season_id,
    effectiveMatchId,
    navigate,
    basePath,
  ]);

  useEffect(() => () => clearGoalUndoTimer(), [clearGoalUndoTimer]);

  useEffect(
    () => () => {
      if (homeGoalLpTimerRef.current != null) window.clearTimeout(homeGoalLpTimerRef.current);
      if (awayGoalLpTimerRef.current != null) window.clearTimeout(awayGoalLpTimerRef.current);
      if (substitutionToastTimerRef.current != null) window.clearTimeout(substitutionToastTimerRef.current);
      if (substitutionAnimTimerRef.current != null) window.clearTimeout(substitutionAnimTimerRef.current);
      if (substitutionHighlightTimerRef.current != null) window.clearTimeout(substitutionHighlightTimerRef.current);
    },
    [],
  );

  const offerGoalUndo = useCallback(
    (payload: { eventId: string; side: 'home' | 'away'; prevHome: number; prevAway: number }) => {
      clearGoalUndoTimer();
      setGoalUndoOffer(payload);
      setGoalUndoToastClosing(false);
      goalUndoFadeTimerRef.current = window.setTimeout(() => {
        setGoalUndoToastClosing(true);
        goalUndoFadeTimerRef.current = null;
      }, 2400);
      goalUndoTimerRef.current = window.setTimeout(() => {
        setGoalUndoOffer(null);
        setGoalUndoToastClosing(false);
        goalUndoTimerRef.current = null;
      }, 3000);
    },
    [clearGoalUndoTimer],
  );

  const goalUndoRef = useRef(goalUndoOffer);
  useEffect(() => {
    goalUndoRef.current = goalUndoOffer;
  }, [goalUndoOffer]);

  const undoLastGoal = useCallback(async () => {
    const offer = goalUndoRef.current;
    if (!offer?.eventId?.trim() || !effectiveMatchId) return;
    clearGoalUndoTimer();
    setGoalUndoOffer(null);
    const { eventId, prevHome, prevAway } = offer;
    const { error } = await deleteMatchEventById(eventId.trim());
    if (error) {
      setSaveError(error);
      return;
    }
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setScoreHome(prevHome);
    setScoreAway(prevAway);
    setMatchRow((prev) =>
      prev
        ? {
            ...prev,
            score_home: prevHome,
            score_away: prevAway,
          }
        : prev,
    );
    const { error: rowErr } = await updateMatchRow(effectiveMatchId, {
      score_home: prevHome,
      score_away: prevAway,
    });
    if (rowErr) setSaveError(rowErr);
    queueRealtimeReload();
  }, [effectiveMatchId, clearGoalUndoTimer, queueRealtimeReload]);

  const safeSlotOrder = Array.isArray(LIVE_FIELD_SLOT_ORDER) ? LIVE_FIELD_SLOT_ORDER : [];
  const eventsSortedAsc = useMemo(() => sortMatchEventsChronologically(events), [events]);
  const localFinishedOwnScorers = useMemo(
    () =>
      eventsSortedAsc
        .filter((ev) => ev.type === (sides.isOwnTeamHome ? 'goal' : 'goal_away'))
        .map((ev) => ({
          name: ev.ownGoal ? 'Eigentor des Gegners' : ev.playerId ? rosterById.get(ev.playerId)?.name?.trim() || 'Ohne Torschütze' : 'Ohne Torschütze',
          minute: `${displayMatchMinuteFromEffectiveSeconds(ev.timestamp)}′`,
        })),
    [eventsSortedAsc, rosterById, sides.isOwnTeamHome],
  );

  const sourceOwnScorers = (oefbSource.report?.events??[]).filter(e=>e.type==='goal'&&!e.ownGoal&&e.side===(sides.isOwnTeamHome?'home':'away')).map(e=>({name:e.player,minute:e.minute==null?null:`${e.minute}′`}));
  const finishedOwnScorers = events.length ? localFinishedOwnScorers : sourceOwnScorers;

  const kickoffSnapshotWarnedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV || !effectiveMatchId || matchRow?.status !== 'live') return;
    const hasSubs = eventsSortedAsc.some(
      (e) => e.type === 'substitution' || e.type === 'sub_out' || e.type === 'sub_in',
    );
    if (!hasSubs) return;
    if (kickoffSnapshotWarnedRef.current === effectiveMatchId) return;

    let cancelled = false;
    void fetchKickoffLineupPlayerIds(effectiveMatchId).then((ids) => {
      if (cancelled) return;
      const hasSnap = ids != null && ids.some((id) => String(id ?? '').trim().length > 0);
      if (!hasSnap) {
        kickoffSnapshotWarnedRef.current = effectiveMatchId;
        console.warn('LiveMatch missing kickoff snapshot - playtime replay may be wrong', {
          matchId: effectiveMatchId,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveMatchId, matchRow?.status, eventsSortedAsc]);

  const playtimeFinalSecond = useMemo(
    () =>
      resolvePlaytimeFinalMatchSecond({
        events: eventsSortedAsc,
        currentMatchSeconds,
        liveElapsedSeconds: matchRow?.live_elapsed_seconds,
        isFinished: matchIsFinished,
      }),
    [eventsSortedAsc, matchRow?.live_elapsed_seconds, currentMatchSeconds, matchIsFinished],
  );

  const prevPlaytimesRef = useRef<PlayerPlaytimeMap>({});

  const liveReplayState = useMemo(() => {
    const state = deriveLiveMatchReplayState({
      kickoffLineup: liveLineupBasePlayerIds,
      kickoffLineupForPlaytime: kickoffStartingPlayerIds.slice(0, 7),
      squadPlayerIds,
      events: eventsSortedAsc,
      finalSecond: playtimeFinalSecond,
      fallbackStartingPlayerIds: startingPlayerIds,
      savedBenchPlayerIds,
      // Der Schutz gegen kurzzeitiges Zurückspringen ist nur bei laufender Uhr sinnvoll.
      // Nach Spielende bzw. bei Korrekturen müssen niedrigere, neu berechnete Zeiten
      // (z. B. Wechsel von 52' auf 30') sofort übernommen werden.
      previousPlaytimesByPlayerId:
        matchRow?.status === 'live' && isRunning && !matchIsFinished
          ? prevPlaytimesRef.current
          : undefined,
      isLiveMatchRunning: matchRow?.status === 'live' && isRunning && !matchIsFinished,
    });
    prevPlaytimesRef.current = state.playtimeSecondsByPlayerId;
    if (import.meta.env.DEV && matchRow?.status === 'live') {
      const n = countOccupiedFieldSlots(state.slotsBySlot);
      const minExpected = state.fairPlayExtraPlayerId ? 8 : 7;
      if (n < minExpected) {
        console.warn('[LiveMatch] Replay: weniger als 7 Feldspieler in Slots', {
          slotCount: n,
          warnings: state.diagnostics.warnings,
        });
      }
    }
    return state;
  }, [
    liveLineupBasePlayerIds,
    kickoffStartingPlayerIds,
    squadPlayerIds,
    eventsSortedAsc,
    playtimeFinalSecond,
    startingPlayerIds,
    savedBenchPlayerIds,
    matchRow?.status,
    isRunning,
    matchIsFinished,
  ]);

  const lineupSlotsForDisplay = liveReplayState.slotsBySlot;
  const onFieldIds = liveReplayState.onFieldPlayerIds;
  const currentFieldPlayerCount = countOccupiedFieldSlots(lineupSlotsForDisplay);
  const activePlayerIds = liveReplayState.activePlayerIds;
  const fairPlayExtraPlayerId = liveReplayState.fairPlayExtraPlayerId;
  const playtimes = liveReplayState.playtimeSecondsByPlayerId;

  const plannedMatchMinutes = normalizePlannedMatchMinutes(
    matchRow?.planned_match_minutes ?? DEFAULT_PLANNED_MATCH_MINUTES,
  );
  const minimumPlaytimeEnabled = Boolean(matchRow?.minimum_playtime_enabled);
  const minimumPlaytimeMinutes = normalizeMinimumPlaytimeMinutes(
    matchRow?.minimum_playtime_minutes ?? DEFAULT_MINIMUM_PLAYTIME_MINUTES,
    plannedMatchMinutes,
  );
  const minimumPlaytimeRequiredSec = minimumPlaytimeSecondsFromMinutes(minimumPlaytimeMinutes);

  const plannedMatchDurationSec = useMemo(
    () => getPlannedMatchDurationSeconds({ plannedMinutes: plannedMatchMinutes }),
    [plannedMatchMinutes],
  );

  const remainingEffectiveMatchSec = useMemo(
    () => getRemainingEffectiveMatchSeconds(plannedMatchDurationSec, currentMatchSeconds),
    [plannedMatchDurationSec, currentMatchSeconds],
  );

  const belowMinimumPlaytimePlayers = useMemo(() => {
    if (!minimumPlaytimeEnabled) return [];
    const squadSet = new Set(squadPlayerIds.map((id) => String(id ?? '').trim()).filter(Boolean));
    const rows: {
      id: string;
      name: string;
      missingSeconds: number;
      playedMinutes: number;
      urgency: MinimumPlaytimeUrgency;
      onBench: boolean;
    }[] = [];
    for (const id of squadSet) {
      const sec = playtimes[id] ?? 0;
      if (!isBelowMinimumPlaytime(sec, minimumPlaytimeMinutes)) continue;
      const st = getMinimumPlaytimePlayerStatus(sec, minimumPlaytimeMinutes);
      const urgency = getMinimumPlaytimeUrgency(sec, minimumPlaytimeMinutes, remainingEffectiveMatchSec);
      rows.push({
        id,
        name: (rosterById.get(id)?.name ?? '?').trim() || '?',
        missingSeconds: st.missingSeconds,
        playedMinutes: st.playedMinutes,
        urgency,
        onBench: !activePlayerIds.includes(id),
      });
    }
    rows.sort(
      (a, b) =>
        minimumPlaytimeUrgencyRank(a.urgency) - minimumPlaytimeUrgencyRank(b.urgency) ||
        b.missingSeconds - a.missingSeconds ||
        a.name.localeCompare(b.name, 'de'),
    );
    return rows;
  }, [
    minimumPlaytimeEnabled,
    squadPlayerIds,
    playtimes,
    minimumPlaytimeMinutes,
    rosterById,
    remainingEffectiveMatchSec,
    plannedMatchDurationSec,
    activePlayerIds,
  ]);

  const belowMinimumPlaytimeCount = belowMinimumPlaytimePlayers.length;

  const urgentMinimumPlaytimeAlerts = useMemo(
    () =>
      belowMinimumPlaytimePlayers.filter((p) => p.onBench && isMinimumPlaytimeUrgent(p.urgency)),
    [belowMinimumPlaytimePlayers],
  );
  const fairPlayGoalDiffOwnMinusOpp = useMemo(() => {
    const own = sides.isOwnTeamHome ? displayScoreHome : displayScoreAway;
    const opp = sides.isOwnTeamHome ? displayScoreAway : displayScoreHome;
    return own - opp;
  }, [sides.isOwnTeamHome, displayScoreHome, displayScoreAway]);
  const fairPlayRuleActivatable = fairPlayGoalDiffOwnMinusOpp <= -4;
  const fairPlayMustRemoveExtra = Boolean(fairPlayExtraPlayerId) && fairPlayGoalDiffOwnMinusOpp > -4;
  const fairPlayExtraDisplayName = useMemo(() => {
    const id = fairPlayExtraPlayerId?.trim();
    if (!id) return '';
    const raw = rosterById.get(id)?.name?.trim();
    return raw && raw.length > 0 ? raw : 'Spieler';
  }, [fairPlayExtraPlayerId, rosterById]);

  const fieldPlayers = useMemo(() => {
    const set = new Set(onFieldIds);
    return sortRosterByNumber(roster.filter((p) => set.has(p.id)));
  }, [onFieldIds, roster]);

  const benchPlayers = useMemo(() => {
    const list = liveReplayState.benchPlayerIds.map(
      (id) => rosterById.get(id) ?? { id, name: '—', number: 0 },
    );
    return sortRosterByNumber(list);
  }, [liveReplayState.benchPlayerIds, rosterById]);

  const fairPlayRemoveFieldRows = useMemo(() => {
    const ids = [...new Set(activePlayerIds.map((id) => String(id ?? '').trim()).filter(Boolean))];
    const list = ids.map((id) => rosterById.get(id)).filter((p): p is RosterPlayer => Boolean(p));
    return sortRosterByNumber(list);
  }, [activePlayerIds, rosterById]);
  const pickScorerFromSquad = fieldPlayers.length === 0;
  const ownScorerCandidates = useMemo(() => {
    if (!pickScorerFromSquad) return fieldPlayers;
    const tournamentIds = tournamentScorerSquad?.eventId === scorerTournamentId ? tournamentScorerSquad?.ids ?? [] : [];
    const ids = new Set(squadPlayerIds.length > 0 ? squadPlayerIds : tournamentIds);
    return sortRosterByNumber(roster.filter((player) => ids.has(player.id)));
  }, [fieldPlayers, pickScorerFromSquad, roster, scorerTournamentId, squadPlayerIds, tournamentScorerSquad]);

  /** Single Source of Truth: `matches.u11_formation_id` (Realtime), kein localStorage. */
  const safeFormationId = useMemo((): U11FormationId => {
    const raw = matchRow?.u11_formation_id;
    return isU11FormationId(raw) ? raw : U11_FORMATION_DB_FALLBACK;
  }, [matchRow]);

  const pitchFormationId = useMemo(
    (): U11FormationId => resolveLivePitchFormationId(safeFormationId, Boolean(fairPlayExtraPlayerId)),
    [safeFormationId, fairPlayExtraPlayerId],
  );

  const formationSheetChoices = useMemo(
    (): U11FormationId[] =>
      fairPlayExtraPlayerId ? [...FAIRPLAY_FORMATION_CHOICES] : [...U11_FORMATION_CHOICES],
    [fairPlayExtraPlayerId],
  );

  const requestFormationChange = useCallback(
    (id: U11FormationId) => {
      if (!effectiveMatchId || !canControlLiveMatch || formationSaving) return;
      if (fairPlayExtraPlayerId && !isFairPlayFormationId(id)) return;
      if (!fairPlayExtraPlayerId && isFairPlayFormationId(id)) return;
      if (id === pitchFormationId) {
        closeFormationSheet();
        return;
      }
      setFormationPendingId(id);
    },
    [
      effectiveMatchId,
      canControlLiveMatch,
      formationSaving,
      pitchFormationId,
      fairPlayExtraPlayerId,
      closeFormationSheet,
    ],
  );

  const confirmFormationChange = useCallback(async () => {
    const id = formationPendingId;
    if (!id || !effectiveMatchId || !canControlLiveMatch || formationSaving) return;
    setFormationSaving(true);
    setSaveError(null);
    try {
      const layoutAudit = auditFormationSlotLayout(id);
      const beforeFieldIds = [...liveReplayState.onFieldPlayerIds];
      const beforeBenchIds = [...liveReplayState.benchPlayerIds];
      const minFieldExpected = fairPlayExtraPlayerId ? 8 : 7;

      if (fairPlayExtraPlayerId && layoutAudit.formationSlotsLength !== 8) {
        console.warn('[formation-change] FairPlay-Formation hat nicht 8 Slots — Speichern abgebrochen', layoutAudit);
        setSaveError('Formation ungültig: FairPlay erfordert genau 8 Feldslots.');
        return;
      }
      if (!layoutAudit.valid) {
        console.warn('[formation-change] Formation-Layout ungültig — Speichern abgebrochen', layoutAudit);
        setSaveError('Formation ungültig: doppelte oder fehlende Slots.');
        return;
      }
      if (import.meta.env.DEV && beforeFieldIds.length < minFieldExpected) {
        console.warn('[LiveMatch] Live formation remap lost active player', {
          activeCount: beforeFieldIds.length,
          minFieldExpected,
        });
      }

      const lineRes = await persistLiveLineupAndBenchSafe({
        matchId: effectiveMatchId,
        reason: 'formation_change',
        slots: liveReplayState.slotsBySlot,
        beforeFieldIds,
        beforeBenchIds,
        squadPlayerIds,
        savedBenchPlayerIds,
        kickoffStartingPlayerIds,
        events: eventsSortedAsc,
      });
      if (lineRes.error || !lineRes.payload) {
        setSaveError(lineRes.error ?? 'Formation konnte nicht gespeichert werden.');
        return;
      }

      const { error: rowErr } = await updateMatchRow(effectiveMatchId, { u11_formation_id: id });
      if (rowErr) {
        setSaveError(rowErr);
        return;
      }

      const { startingPlayerIds: ordered, squadPlayerIds: fullSquadIds, benchPlayerIds: afterBenchIds } =
        lineRes.payload;
      setStartingPlayerIds(ordered);
      setSquadPlayerIds(fullSquadIds);
      setSavedBenchPlayerIds(afterBenchIds);
      setLineupData({
        startingPlayerIds: ordered,
        squadPlayerIds: fullSquadIds,
        savedBenchPlayerIds: afterBenchIds,
      });
      setFormationPendingId(null);
      closeFormationSheet();
      setFormationChangeToast(true);
      void queueRealtimeReload();
    } finally {
      setFormationSaving(false);
    }
  }, [
    formationPendingId,
    effectiveMatchId,
    canControlLiveMatch,
    formationSaving,
    fairPlayExtraPlayerId,
    liveReplayState.slotsBySlot,
    liveReplayState.onFieldPlayerIds,
    liveReplayState.benchPlayerIds,
    squadPlayerIds,
    savedBenchPlayerIds,
    kickoffStartingPlayerIds,
    eventsSortedAsc,
    closeFormationSheet,
    queueRealtimeReload,
  ]);

  const safeLineupRows = useMemo(
    () =>
      safeSlotOrder.map((slot) => {
        const playerId = lineupSlotsForDisplay?.[slot] ?? null;
        const player = playerId ? rosterById.get(playerId) ?? null : null;
        return {
          id: player?.id ?? slot,
          slot,
          rightLabel: getPositionLabel(labelForSlotInFormation(pitchFormationId, slot)) || '–',
          display_name: player?.name ?? 'Spieler',
          position: player?.position ?? null,
          jersey_number: player?.number ?? null,
          avatar_url: player?.avatarUrl ?? null,
        };
      }),
    [safeSlotOrder, lineupSlotsForDisplay, rosterById, safeFormationId],
  );

  /** Readonly: Startaufstellung zum Anpfiff (Snapshot), unabhängig von Live-Wechseln. */
  const kickoffSafeLineupRows = useMemo(
    () =>
      safeSlotOrder.map((slot, i) => {
        const raw = kickoffStartingPlayerIds[i];
        const playerId = raw && String(raw).trim().length > 0 ? String(raw).trim() : null;
        const player = playerId ? rosterById.get(playerId) ?? null : null;
        return {
          id: player?.id ?? `kickoff-${slot}`,
          slot,
          rightLabel: getPositionLabel(labelForSlotInFormation(pitchFormationId, slot)) || '–',
          display_name: player?.name ?? '—',
          position: player?.position ?? null,
          jersey_number: player?.number ?? null,
          avatar_url: player?.avatarUrl ?? null,
        };
      }),
    [safeSlotOrder, kickoffStartingPlayerIds, rosterById, safeFormationId],
  );
  const kickoffSafeLineupRowsCount = Array.isArray(kickoffSafeLineupRows)
    ? kickoffSafeLineupRows.filter((row) => {
        const n = String(row.display_name ?? '').trim();
        return n.length > 0 && n !== '—';
      }).length
    : 0;
  const kickoffPitchSlots = useMemo(() => {
    const result = {} as Record<FieldSlotId, string | null>;
    for (const row of kickoffSafeLineupRows) {
      result[row.slot] = row.display_name === '—' ? null : row.id;
    }
    return result;
  }, [kickoffSafeLineupRows]);

  /** Bank beim Anpfiff (Kader minus Startaufstellung-Snapshot) — nur Ansicht in der Startaufstellungs-Ansicht. */
  // TODO: future: best lineup / successful lineup analytics
  const kickoffBenchRows = useMemo(() => {
    const onField = new Set(
      kickoffStartingPlayerIds.map((id) => String(id ?? '').trim()).filter((id) => id.length > 0),
    );
    return (Array.isArray(squadPlayerIds) ? squadPlayerIds : [])
      .map((id) => String(id ?? '').trim())
      .filter((id) => id.length > 0 && !onField.has(id))
      .map((id) => {
        const player = rosterById.get(id) ?? null;
        return {
          id,
          display_name: player?.name ?? 'Spieler',
          position: player?.position ?? null,
          jersey_number: player?.number ?? null,
          avatar_url: player?.avatarUrl ?? null,
        };
      });
  }, [squadPlayerIds, kickoffStartingPlayerIds, rosterById]);

  const safeBenchRows = useMemo(
    () =>
      (Array.isArray(benchPlayers) ? benchPlayers : []).map((player) => ({
        id: player?.id ?? '',
        display_name: player?.name ?? 'Spieler',
        position: player?.position ?? null,
        jersey_number: player?.number ?? null,
        avatar_url: player?.avatarUrl ?? null,
      })),
    [benchPlayers],
  );

  type SubstitutionFieldRow = (typeof safeLineupRows)[number];

  const substitutionFieldRows = useMemo((): SubstitutionFieldRow[] => {
    if (!Array.isArray(safeLineupRows)) return [];
    return safeLineupRows.filter((row) => {
      const slot = row?.slot;
      if (!slot) return false;
      const pid = lineupSlotsForDisplay?.[slot];
      return typeof pid === 'string' && pid.length > 0;
    });
  }, [safeLineupRows, lineupSlotsForDisplay]);

  const substitutionBenchRows = useMemo(() => {
    if (!Array.isArray(safeBenchRows)) return [];
    return safeBenchRows.filter((r) => String(r?.id ?? '').trim().length > 0);
  }, [safeBenchRows]);

  const fairPlaySubOutOnly =
    Boolean(fairPlayExtraPlayerId) &&
    String(subOutPlayerId ?? '').trim() === String(fairPlayExtraPlayerId ?? '').trim() &&
    !String(subInPlayerId ?? '').trim();

  const wechselSheetPickLabels = useMemo(() => {
    const outPid = String(subOutPlayerId ?? '').trim();
    const inPid = String(subInPlayerId ?? '').trim();
    const outP = outPid ? rosterById.get(outPid) ?? null : null;
    const inP = inPid ? rosterById.get(inPid) ?? null : null;
    const outLabel = outPid
      ? mobileLineupName(
          String(
            outP?.name ??
              (substitutionFieldRows.find((r) => {
                const sl = r?.slot;
                const id =
                  sl && lineupSlotsForDisplay && typeof lineupSlotsForDisplay === 'object'
                    ? String(lineupSlotsForDisplay[sl] ?? '').trim()
                    : '';
                return id === outPid;
              })?.display_name ?? 'Spieler'),
          ),
        )
      : '';
    const inLabel = inPid
      ? mobileLineupName(
          String(
            inP?.name ??
              (Array.isArray(substitutionBenchRows)
                ? substitutionBenchRows.find((r) => String(r?.id ?? '').trim() === inPid)?.display_name
                : null) ??
              'Spieler',
          ),
        )
      : '';
    return { outLabel, inLabel };
  }, [
    subOutPlayerId,
    subInPlayerId,
    rosterById,
    substitutionFieldRows,
    substitutionBenchRows,
    lineupSlotsForDisplay,
    fairPlayExtraPlayerId,
  ]);

  const safeLineupSlots = useMemo(
    () => (lineupSlotsForDisplay && typeof lineupSlotsForDisplay === 'object' ? lineupSlotsForDisplay : {}),
    [lineupSlotsForDisplay],
  );

  /** Roter Slot-Ring im Wechsel-Spielfeld-Modus für den als „raus“ gewählten Spieler. */
  const subPitchSlotHighlight = useMemo((): Partial<Record<FieldSlotId, 'in' | 'out'>> => {
    const out = String(subOutPlayerId ?? '').trim();
    if (!out) return {};
    const slots =
      safeLineupSlots && typeof safeLineupSlots === 'object'
        ? (safeLineupSlots as Record<FieldSlotId, string | null>)
        : ({} as Record<FieldSlotId, string | null>);
    for (const slot of safeSlotOrder) {
      const pid = String(slots[slot] ?? '').trim();
      if (pid === out) return { [slot]: 'out' };
    }
    return {};
  }, [subOutPlayerId, safeLineupSlots, safeSlotOrder]);

  const lineupPosSwapRingHighlight = useMemo((): Partial<Record<FieldSlotId, 'in' | 'out'>> => {
    if (!lineupPositionMode || !posSwapSlotA) return {};
    const h: Partial<Record<FieldSlotId, 'in' | 'out'>> = { [posSwapSlotA]: 'out' };
    if (posSwapSlotB) h[posSwapSlotB] = 'out';
    return h;
  }, [lineupPositionMode, posSwapSlotA, posSwapSlotB]);

  const wechselPitchSlotHighlight = subPitchSlotHighlight;

  const posSwapConfirmLabels = useMemo(() => {
    if (!posSwapSlotA || !posSwapSlotB) return { a: '', b: '' };
    const slots = lineupSlotsForDisplay as Record<FieldSlotId, string | null>;
    const ida = String(slots[posSwapSlotA] ?? '').trim();
    const idb = String(slots[posSwapSlotB] ?? '').trim();
    const na = mobileLineupName((rosterById.get(ida)?.name ?? '—').trim() || '—');
    const nb = mobileLineupName((rosterById.get(idb)?.name ?? '—').trim() || '—');
    return { a: na, b: nb };
  }, [posSwapSlotA, posSwapSlotB, lineupSlotsForDisplay, rosterById]);

  const [substitutionTransitionBySlot, setSubstitutionTransitionBySlot] = useState<
    Partial<Record<FieldSlotId, { outgoingPlayerId: string | null; incomingPlayerId: string | null }>>
  >({});
  const [slotHighlightBySlot, setSlotHighlightBySlot] = useState<Partial<Record<FieldSlotId, 'in' | 'out'>>>({});
  const mainLineupPitchSlotHighlight = useMemo(() => {
    const merged: Partial<Record<FieldSlotId, 'in' | 'out'>> = { ...slotHighlightBySlot };
    for (const k of Object.keys(lineupPosSwapRingHighlight) as FieldSlotId[]) {
      const v = lineupPosSwapRingHighlight[k];
      if (v) merged[k] = v;
    }
    return merged;
  }, [slotHighlightBySlot, lineupPosSwapRingHighlight]);
  const canRenderLivePitch = safeSlotOrder.length > 0 && pitchFormationId != null;
  const safeBenchRowsCount = Array.isArray(safeBenchRows) ? safeBenchRows.length : 0;

  useEffect(() => {
    const prev = prevLineupSlotsRef.current;
    const current = safeLineupSlots as Partial<Record<FieldSlotId, string | null>>;
    if (!prev) {
      prevLineupSlotsRef.current = { ...current };
      return;
    }
    const changedSlots = safeSlotOrder.filter((slot) => {
      const before = String(prev[slot] ?? '').trim() || null;
      const after = String(current[slot] ?? '').trim() || null;
      return before !== after;
    });
    if (changedSlots.length === 0) {
      prevLineupSlotsRef.current = { ...current };
      return;
    }

    const nextTransition: Partial<Record<FieldSlotId, { outgoingPlayerId: string | null; incomingPlayerId: string | null }>> = {};
    const nextHighlight: Partial<Record<FieldSlotId, 'in' | 'out'>> = {};
    for (const slot of changedSlots) {
      const outgoing = String(prev[slot] ?? '').trim() || null;
      const incoming = String(current[slot] ?? '').trim() || null;
      nextTransition[slot] = { outgoingPlayerId: outgoing, incomingPlayerId: incoming };
      nextHighlight[slot] = incoming ? 'in' : 'out';
    }
    setSubstitutionTransitionBySlot(nextTransition);
    setSlotHighlightBySlot(nextHighlight);

    if (substitutionAnimTimerRef.current != null) window.clearTimeout(substitutionAnimTimerRef.current);
    substitutionAnimTimerRef.current = window.setTimeout(() => {
      setSubstitutionTransitionBySlot({});
      substitutionAnimTimerRef.current = null;
    }, 360);

    if (substitutionHighlightTimerRef.current != null) window.clearTimeout(substitutionHighlightTimerRef.current);
    substitutionHighlightTimerRef.current = window.setTimeout(() => {
      setSlotHighlightBySlot({});
      substitutionHighlightTimerRef.current = null;
    }, 1500);

    prevLineupSlotsRef.current = { ...current };
  }, [safeLineupSlots, safeSlotOrder, rosterById]);

  useEffect(() => {
    clearSubstitutionToast();
    prevLineupSlotsRef.current = { ...(safeLineupSlots as Partial<Record<FieldSlotId, string | null>>) };
  }, [mainTab, clearSubstitutionToast]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const slotKeys = safeSlotOrder.filter((s) => Boolean(lineupSlotsForDisplay[s]));
    const lineupCount = slotKeys.length;
    console.log('live lineup props', {
      role: canControlLiveMatch ? 'trainer_staff' : String(backendRole ?? 'spectator'),
      safeFormationId,
      slotKeys,
      lineupCount,
      benchCount: safeBenchRowsCount,
    });
  }, [
    backendRole,
    canControlLiveMatch,
    lineupSlotsForDisplay,
    safeBenchRowsCount,
    safeFormationId,
    safeSlotOrder,
  ]);

  /**
   * Wechsel-Vorschläge: kein TW; bevorzugt gleiche Liniengruppe (DEF/MID/OFF), sonst Fallback.
   * Max. 3 Paare, kein Spieler doppelt.
   */
  const substitutionSuggestions = useMemo(() => {
    if (matchIsFinished || matchRow?.status !== 'live') return [];
    const squadSet = new Set(squadPlayerIds.map((id) => String(id ?? '').trim()).filter(Boolean));
    const slots = lineupSlotsForDisplay as Record<FieldSlotId, string | null>;
    const gkId = String(slots?.GK ?? '').trim();

    const fieldIdsAll = onFieldIds.map((id) => String(id ?? '').trim()).filter((id) => squadSet.has(id));
    const fieldIds = fieldIdsAll.filter((id) => id && id !== gkId);
    const benchIdsRaw = liveReplayState.benchPlayerIds
      .map((id) => String(id ?? '').trim())
      .filter((id) => squadSet.has(id));
    const benchIds = benchIdsRaw.filter((id) => coachLineGroupFromRosterPosition(rosterById.get(id)?.position) !== 'GK');
    if (fieldIds.length === 0 || benchIds.length === 0) return [];

    const pt = (id: string) => Math.max(0, playtimes[id] ?? 0);
    const fieldSorted = [...new Set(fieldIds)].sort((a, b) => pt(b) - pt(a));
    const benchUnique = [...new Set(benchIds)];
    const benchBelowMin = benchUnique.filter((id) => pt(id) < minimumPlaytimeRequiredSec);
    const benchAboveMin = benchUnique.filter((id) => pt(id) >= minimumPlaytimeRequiredSec);
    const benchPriority = minimumPlaytimeEnabled
      ? [
          ...benchBelowMin.sort((a, b) => {
            const ua = getMinimumPlaytimeUrgency(pt(a), minimumPlaytimeMinutes, remainingEffectiveMatchSec);
            const ub = getMinimumPlaytimeUrgency(pt(b), minimumPlaytimeMinutes, remainingEffectiveMatchSec);
            return (
              minimumPlaytimeUrgencyRank(ua) - minimumPlaytimeUrgencyRank(ub) || pt(a) - pt(b)
            );
          }),
          ...benchAboveMin.sort((a, b) => pt(a) - pt(b)),
        ]
      : [...benchUnique].sort((a, b) => pt(a) - pt(b));

    const used = new Set<string>();
    const pairs: {
      outId: string;
      inId: string;
      outName: string;
      inName: string;
      outSec: number;
      inSec: number;
      reason: 'minimum_playtime' | 'balance';
      inUrgency: MinimumPlaytimeUrgency;
    }[] = [];

    const tryPair = (oid: string, matcher: (bid: string) => boolean): boolean => {
      if (used.has(oid)) return false;
      const inId = benchPriority.find((bid) => !used.has(bid) && matcher(bid));
      if (!inId) return false;
      used.add(oid);
      used.add(inId);
      const inBelowMin = minimumPlaytimeEnabled && pt(inId) < minimumPlaytimeRequiredSec;
      pairs.push({
        outId: oid,
        inId,
        outName: (rosterById.get(oid)?.name ?? '?').trim() || '?',
        inName: (rosterById.get(inId)?.name ?? '?').trim() || '?',
        outSec: pt(oid),
        inSec: pt(inId),
        reason: inBelowMin ? 'minimum_playtime' : 'balance',
        inUrgency: getMinimumPlaytimeUrgency(pt(inId), minimumPlaytimeMinutes, remainingEffectiveMatchSec),
      });
      return true;
    };

    for (const oid of fieldSorted) {
      if (pairs.length >= 3) break;
      const slot = slotForFieldPlayer(slots, oid);
      if (!slot || slot === 'GK') continue;
      const gOut = coachLineGroupFromSlot(slot);
      if (gOut === 'GK') continue;
      tryPair(oid, (bid) => coachLineGroupFromRosterPosition(rosterById.get(bid)?.position) === gOut);
    }
    for (const oid of fieldSorted) {
      if (pairs.length >= 3) break;
      const slot = slotForFieldPlayer(slots, oid);
      if (!slot || slot === 'GK') continue;
      tryPair(oid, () => true);
    }
    pairs.sort((a, b) => {
      const rank = (r: typeof a.reason) => (r === 'minimum_playtime' ? 0 : 1);
      const byReason = rank(a.reason) - rank(b.reason);
      if (byReason !== 0) return byReason;
      return minimumPlaytimeUrgencyRank(a.inUrgency) - minimumPlaytimeUrgencyRank(b.inUrgency);
    });
    return pairs;
  }, [
    matchIsFinished,
    matchRow?.status,
    squadPlayerIds,
    onFieldIds,
    lineupSlotsForDisplay,
    playtimes,
    rosterById,
    liveReplayState.benchPlayerIds,
    minimumPlaytimeEnabled,
    minimumPlaytimeRequiredSec,
    minimumPlaytimeMinutes,
    remainingEffectiveMatchSec,
    plannedMatchDurationSec,
  ]);

  const subSuggestionSig = substitutionSuggestions.map((s) => `${s.outId}:${s.inId}`).join('|');
  useEffect(() => {
    setSubSuggestionsExpanded(false);
  }, [subSuggestionSig]);

  const squadRosterForPlaytimeList = useMemo(() => {
    const ids = collectLiveStatPlayerIds(liveReplayState, squadPlayerIds);
    const list = ids.map((id) => rosterById.get(id) ?? { id, name: '—', number: 0 });
    return [...list].sort((a, b) => {
      const ra = liveStatPlayerSortRank(a.id, liveReplayState);
      const rb = liveStatPlayerSortRank(b.id, liveReplayState);
      if (ra !== rb) return ra - rb;
      const sa = playtimes[a.id] ?? 0;
      const sb = playtimes[b.id] ?? 0;
      if (sa !== sb) return sb - sa;
      return compareRosterPlayers(a, b);
    });
  }, [liveReplayState, squadPlayerIds, playtimes, rosterById]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const ex = fairPlayExtraPlayerId?.trim();
    if (!ex) return;
    const inStats = squadRosterForPlaytimeList.some((p) => p.id === ex);
    if (!inStats) {
      console.warn('[liveReplay] FairPlay-Extra aktiv, fehlt in Statistikrows', { extra: ex });
    }
    if (playtimes[ex] == null) {
      console.warn('[liveReplay] FairPlay-Extra aktiv, playtimeSeconds fehlt', { extra: ex });
    }
    if (liveReplayState.benchPlayerIds.includes(ex)) {
      console.warn('[liveReplay] FairPlay-Extra aktiv, aber in benchPlayerIds', { extra: ex });
    }
  }, [
    fairPlayExtraPlayerId,
    squadRosterForPlaytimeList,
    playtimes,
    liveReplayState.benchPlayerIds,
  ]);

  const liveSubEventsDebugKey = useMemo(() => {
    const sig = sortMatchEventsChronologically(events)
      .filter((e) => e.type === 'sub_out' || e.type === 'sub_in' || e.type === 'substitution')
      .map((e) => `${e.id}:${e.type}:${e.timestamp}:${e.createdAt ?? ''}`)
      .join('|');
    return `${sig}::${liveLineupBasePlayerIds.join(',')}`;
  }, [events, liveLineupBasePlayerIds]);

  const liveDbgMatchSecRef = useRef(currentMatchSeconds);
  liveDbgMatchSecRef.current = currentMatchSeconds;

  useEffect(() => {
    if (!import.meta.env.DEV || matchRow?.status !== 'live') return;
    if (!liveLineupBasePlayerIds.some((id) => String(id ?? '').trim())) return;
    const tDbg = liveDbgMatchSecRef.current;
    const subs = sortMatchEventsChronologically(events).filter(
      (e) => e.timestamp <= tDbg && (e.type === 'sub_out' || e.type === 'sub_in'),
    );
    if (subs.length === 0) return;
    console.table(
      subs.map((e) => ({
        minute: e.timestamp,
        type: e.type,
        player_id: e.playerId ?? '',
        playerName: (e.playerId && rosterById.get(e.playerId)?.name) || '',
        created_at: e.createdAt ?? '',
      })),
    );
    const replay = replaySubstitutionEventsOnSlots(liveLineupBasePlayerIds, events, tDbg, {
      squadPlayerIds,
      collectSteps: true,
    });
    if (replay.steps?.length) {
      console.table(
        replay.steps.map((s) => ({
          step: s.step,
          kind: s.kind,
          out: s.outPlayerId ?? '',
          in: s.inPlayerId ?? '',
          duplicatesField: s.duplicatesField.join(','),
          duplicatesBench: s.duplicatesBench.join(','),
          playersInBoth: s.playersInBoth.join(','),
        })),
      );
    }
  }, [liveSubEventsDebugKey, events, liveLineupBasePlayerIds, matchRow?.status, rosterById, squadPlayerIds]);
  const periodScores = useMemo(() => parsePeriodScores(matchRow?.period_scores), [matchRow?.period_scores]);
  const withTournamentDecision = (scores: Record<string, unknown>, decision = tournamentDecision) =>
    decision.extraTime || decision.shootout ? { ...scores, tournamentDecision: decision } : scores;
  const livePeriodSnapshot = matchRow && {
    periodScores: matchRow.period_scores,
    elapsed: matchRow.live_elapsed_seconds ?? 0,
    running: matchRow.live_is_running ?? false,
    startedAt: matchRow.live_started_at ?? null,
  };

  const saveTournamentDecision = async (decision: TournamentMatchDecision, startExtraTime = false) => {
    if (!canControlLiveMatch || !tournamentNavContext || !livePeriodSnapshot ||
      !effectiveMatchId || matchRow?.status !== 'live' || decisionSavingRef.current) return;
    decisionSavingRef.current = true;
    setDecisionSaving(true);
    setSaveError(null);
    try {
      const patch = {
        period_scores: withTournamentDecision(periodScores ?? {}, decision),
        live_is_running: startExtraTime,
        live_elapsed_seconds: currentMatchSeconds,
        live_started_at: startExtraTime ? new Date().toISOString() : matchRow.live_started_at,
      };
      const { error } = await updateMatchRow(effectiveMatchId, patch, undefined, livePeriodSnapshot);
      if (error) { setSaveError(error); queueRealtimeReload(); return; }
      setMatchRow(previous => previous?.id === effectiveMatchId ? { ...previous, ...patch } : previous);
      setEndeConfirmOpen(false);
      broadcastLiveMatchStateChanged({
        matchId: effectiveMatchId, status: 'updated', reason: 'tournament_decision',
        teamSeasonId: matchRow.team_season_id, tournamentEventId: tournamentNavContext.tournamentEventId,
      });
    } finally {
      decisionSavingRef.current = false;
      setDecisionSaving(false);
    }
  };

  const persistSingle = useCallback(
    async (partial: Omit<MatchEngineEvent, 'id'>): Promise<{ ok: boolean; savedId?: string }> => {
      if (!effectiveMatchId) return { ok: false };
      if ((partial.type === 'goal' || partial.type === 'goal_away') && (!isClockRunning || matchIsFinished)) {
        setSaveError(goalBlockedMessage);
        return { ok: false };
      }
      setSaveError(null);
      const tempId = newEventId();
      const evForSave: Omit<MatchEngineEvent, 'id'> =
        partial.type === 'goal' || partial.type === 'goal_away'
          ? { ...partial, timestamp: clampEffectiveMatchSeconds(partial.timestamp) }
          : partial;
      const optimistic: MatchEngineEvent = { ...evForSave, id: tempId };
      setEvents((prev) => [optimistic, ...prev]);
      if (partial.type === 'start' || partial.type === 'pause' || partial.type === 'resume' || partial.type === 'end') {
        return { ok: true };
      }
      const payload = engineEventToInsertPayload(effectiveMatchId, evForSave, half);
      const { id, error } = await saveMatchEvent(payload);
      if (error || !id) {
        console.error('[LiveMatch] saveMatchEvent', error);
        setSaveError(error ?? 'Ereignis konnte nicht gespeichert werden.');
        setEvents((prev) => prev.filter((e) => e.id !== tempId));
        return { ok: false };
      }
      const mid = effectiveMatchId;
      setEvents((prev) => {
        const mapped = prev.map((e) => (e.id === tempId ? { ...evForSave, id } : e));
        if (partial.type === 'goal' || partial.type === 'goal_away') {
          const { home: nh, away: na } = recomputeScoresFromEvents(mapped);
          queueMicrotask(() => {
            setScoreHome(nh);
            setScoreAway(na);
            void updateMatchRow(mid, { score_home: nh, score_away: na }).then(({ error: rowErr }) => {
              if (rowErr) setSaveError(rowErr);
              else {
                broadcastLiveMatchStateChanged({
                  matchId: mid,
                  status: 'updated',
                  reason: 'score',
                  teamSeasonId: matchRow?.team_season_id ?? null,
                });
              }
            });
          });
        }
        return mapped;
      });
      return { ok: true, savedId: id };
    },
    [effectiveMatchId, half, isClockRunning, matchIsFinished, goalBlockedMessage, matchRow?.team_season_id],
  );

  const closeFairPlayExtraSheet = useCallback(() => {
    setFairPlayExtraSheetOpen(false);
    setFairPlayExtraPickId(null);
    setFairPlayExtraSaving(false);
    releaseLiveBodyScrollLock();
  }, [releaseLiveBodyScrollLock]);

  const openFairPlayExtraSheet = useCallback(() => {
    setFairPlayExtraPickId(null);
    setFairPlayExtraSaving(false);
    setFairPlayExtraSheetOpen(true);
  }, []);

  const closeFairPlayRemoveSheet = useCallback(() => {
    setFairPlayRemoveSheetOpen(false);
    setFairPlayRemovePickId(null);
    setFairPlayRemoveSaving(false);
    releaseLiveBodyScrollLock();
  }, [releaseLiveBodyScrollLock]);

  const openFairPlayRemoveSheet = useCallback(() => {
    setFairPlayRemovePickId(null);
    setFairPlayRemoveSaving(false);
    setFairPlayRemoveSheetOpen(true);
  }, []);

  const runPersistFairPlayExtraOn = useCallback(async () => {
    const pid = String(fairPlayExtraPickId ?? '').trim();
    const mid = effectiveMatchId?.trim();
    if (!mid || !pid || fairPlayExtraSaving) return;
    if (fairPlayExtraPlayerId) {
      setSaveError('Es ist bereits ein FairPlay-Zusatzspieler aktiv.');
      return;
    }
    setFairPlayExtraSaving(true);
    setSaveError(null);
    const tempId = newEventId();
    const ts = clampEffectiveMatchSeconds(currentMatchSeconds);
    const optimistic: MatchEngineEvent = { id: tempId, type: 'extra_player_on', timestamp: ts, playerId: pid };
    setEvents((prev) => [optimistic, ...prev]);
    const { eventId, error, startingPlayerIds: nextStarting } = await persistExtraPlayerOn({
      matchId: mid,
      playerId: pid,
      currentMatchSeconds: ts,
      period: half,
      currentSlots: lineupSlotsForDisplay,
      squadPlayerIds,
      beforeFieldIds: liveReplayState.onFieldPlayerIds,
      beforeBenchIds: liveReplayState.benchPlayerIds,
      savedBenchPlayerIds,
      kickoffStartingPlayerIds,
      events: eventsSortedAsc,
    });
    if (error || !eventId) {
      setEvents((prev) => prev.filter((e) => e.id !== tempId));
      setSaveError(error ?? 'FairPlay konnte nicht gespeichert werden.');
      setFairPlayExtraSaving(false);
      return;
    }
    setEvents((prev) => prev.map((e) => (e.id === tempId ? { ...optimistic, id: eventId } : e)));
    if (nextStarting?.length) setStartingPlayerIds(nextStarting);
    closeFairPlayExtraSheet();
    setFairPlayExtraSaving(false);
    setMainTab('hub');
    stabilizeLiveHubAfterFairPlay();
    void queueRealtimeReload();
  }, [
    fairPlayExtraPickId,
    fairPlayExtraPlayerId,
    effectiveMatchId,
    fairPlayExtraSaving,
    currentMatchSeconds,
    half,
    lineupSlotsForDisplay,
    liveReplayState.onFieldPlayerIds,
    liveReplayState.benchPlayerIds,
    squadPlayerIds,
    savedBenchPlayerIds,
    kickoffStartingPlayerIds,
    eventsSortedAsc,
    closeFairPlayExtraSheet,
    stabilizeLiveHubAfterFairPlay,
    queueRealtimeReload,
  ]);

  const runPersistFairPlayExtraOff = useCallback(async (removedIdOverride?: string | null) => {
    const extraId = String(fairPlayExtraPlayerId ?? '').trim();
    const removedId = String(removedIdOverride ?? fairPlayRemovePickId ?? '').trim();
    const mid = effectiveMatchId?.trim();
    if (!mid || !extraId || !removedId || fairPlayRemoveSaving) return;
    setFairPlayRemoveSaving(true);
    setSaveError(null);
    const tempId = newEventId();
    const ts = clampEffectiveMatchSeconds(currentMatchSeconds);
    const optimistic: MatchEngineEvent = {
      id: tempId,
      type: 'extra_player_off',
      timestamp: ts,
      playerId: extraId,
      fairPlayRemovedPlayerId: removedId,
    };
    setEvents((prev) => [optimistic, ...prev]);
    const { eventId, error, startingPlayerIds: nextStarting } = await persistExtraPlayerOff({
      matchId: mid,
      extraPlayerId: extraId,
      removedPlayerId: removedId,
      currentMatchSeconds: ts,
      period: half,
      currentStartingPlayerIds: fieldSlotMapToStartingIds(lineupSlotsForDisplay),
      squadPlayerIds,
      beforeFieldIds: liveReplayState.onFieldPlayerIds,
      beforeBenchIds: liveReplayState.benchPlayerIds,
      savedBenchPlayerIds,
      kickoffStartingPlayerIds,
      events: eventsSortedAsc,
    });
    if (error || !eventId) {
      setEvents((prev) => prev.filter((e) => e.id !== tempId));
      setSaveError(error ?? 'FairPlay konnte nicht gespeichert werden.');
      setFairPlayRemoveSaving(false);
      return;
    }
    setEvents((prev) => prev.map((e) => (e.id === tempId ? { ...optimistic, id: eventId } : e)));
    if (nextStarting?.length) setStartingPlayerIds(nextStarting);
    closeFairPlayRemoveSheet();
    setFairPlayRemoveSaving(false);
    setMainTab('hub');
    stabilizeLiveHubAfterFairPlay();
    void queueRealtimeReload();
  }, [
    fairPlayExtraPlayerId,
    fairPlayRemovePickId,
    effectiveMatchId,
    fairPlayRemoveSaving,
    currentMatchSeconds,
    half,
    lineupSlotsForDisplay,
    liveReplayState.onFieldPlayerIds,
    liveReplayState.benchPlayerIds,
    squadPlayerIds,
    savedBenchPlayerIds,
    kickoffStartingPlayerIds,
    eventsSortedAsc,
    closeFairPlayRemoveSheet,
    stabilizeLiveHubAfterFairPlay,
    queueRealtimeReload,
  ]);

  const fairPlaySheetOpen = fairPlayExtraSheetOpen || fairPlayRemoveSheetOpen;
  useEffect(() => {
    if (fairPlaySheetOpen) return;
    releaseLiveBodyScrollLock();
  }, [fairPlaySheetOpen, releaseLiveBodyScrollLock]);

  useEffect(() => {
    if (!wechselSheetOpen) {
      releaseLiveBodyScrollLock();
      const t = window.setTimeout(() => {
        liveHubScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        liveScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 50);
      return () => window.clearTimeout(t);
    }
    return lockBodyScroll();
  }, [wechselSheetOpen, releaseLiveBodyScrollLock]);

  useEffect(() => {
    const onLiveNavReset = () => {
      setMainTab('hub');
      closeWechselSheet();
      closeFormationSheet();
      closeFairPlayExtraSheet();
      closeFairPlayRemoveSheet();
      setFormationPendingId(null);
      setLineupPositionMode(false);
      releaseLiveBodyScrollLock();
      liveHubScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      liveScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener(LIVE_NAV_RESET_EVENT, onLiveNavReset);
    return () => window.removeEventListener(LIVE_NAV_RESET_EVENT, onLiveNavReset);
  }, [
    closeWechselSheet,
    closeFormationSheet,
    closeFairPlayExtraSheet,
    closeFairPlayRemoveSheet,
    releaseLiveBodyScrollLock,
  ]);

  // Runs immediately on kickoff/status change and when reopening a live game.
  // Retry network errors without requiring the trainer to visit the Home feed.
  useEffect(() => {
    if (isDemo || !effectiveMatchId || !canControlLiveMatch || matchRow?.status !== 'live') return;
    return startLineupFeedRecovery(() => ensureLineupFeedPostForMatch(effectiveMatchId));
  }, [isDemo, effectiveMatchId, canControlLiveMatch, matchRow?.status]);

  const onStartClick = async () => {
    if (!canControlLiveMatch || matchIsFinished || isRunning || isShootout || !effectiveMatchId) return;
    if (!hasClockStarted) {
      if (!isDemo && (!startWithoutLineup || lineupData?.startingPlayerIds.some(Boolean))) {
        try {
          const template = await prepareTournamentMatchFromTemplate(effectiveMatchId);
          const planned = template?.blocks.variants[template.blocks.startVariant];
          if (planned && U11_FORMATIONS[planned.formationId].length !== U11_FORMATIONS[safeFormationId].length) {
            navigate(withMatchCenterEvent(matchLineupPath(effectiveMatchId, basePath), centerEventId));
            return;
          }
        } catch (e) { setSaveError(e instanceof Error ? e.message : String(e)); return; }
      }
      const { error: snapErr } = await ensureKickoffLineupSnapshot(effectiveMatchId);
      if (snapErr) {
        setSaveError(snapErr);
        return;
      }
      const kickoffIds = await fetchKickoffLineupPlayerIds(effectiveMatchId);
      if (kickoffIds?.some((id) => String(id ?? '').trim().length > 0)) {
        setKickoffStartingPlayerIds(kickoffIds.slice(0, 7));
      } else if (startingPlayerIds.some((id) => String(id ?? '').trim().length > 0)) {
        setKickoffStartingPlayerIds(startingPlayerIds.slice(0, 7));
      }

      const { startedAt: ts, error } = await startMatchClock(effectiveMatchId);
      if (error || !ts) setSaveError(error ?? 'Spielstart konnte nicht gespeichert werden.');
      else {
        setEvents(prev => prev.some(event => event.type === 'start')
          ? prev : [{ type: 'start', timestamp: 0, id: newEventId() }, ...prev]);
        setMatchRow((prev) =>
          prev ? { ...prev, status: 'live', live_started_at: ts, live_is_running: true, live_elapsed_seconds: 0 } : null,
        );
        void ensureLiveFeedPostForMatch(effectiveMatchId);
        // Kalender-Event auf live setzen, damit Eltern/Fans & Schedule sofort „LIVE“ sehen.
        void supabase
          .from('events')
          .update({ status: 'live', updated_at: ts })
          .eq('match_id', effectiveMatchId)
          .then(({ error: evErr }) => {
            if (evErr) {
              console.warn('[LiveMatch] events.status=live failed', {
                matchId: effectiveMatchId,
                error: evErr.message,
              });
            }
          });
        broadcastLiveMatchStateChanged({
          matchId: effectiveMatchId,
          status: 'live',
          reason: 'kickoff',
          tournamentEventId: tournamentNavContext?.tournamentEventId ?? null,
          teamSeasonId: matchRow?.team_season_id ?? null,
        });
      }
    } else {
      const { ok } = await persistSingle({ type: 'resume', timestamp: currentMatchSeconds });
      if (!ok) return;
      const ts = new Date().toISOString();
      const frozen = currentMatchSeconds;
      const { error } = await updateMatchRow(effectiveMatchId, {
        status: 'live',
        live_started_at: ts,
        live_is_running: true,
        live_elapsed_seconds: frozen,
      });
      if (error) setSaveError(error);
      else {
        setMatchRow((prev) =>
          prev
            ? { ...prev, status: 'live', live_started_at: ts, live_is_running: true, live_elapsed_seconds: frozen }
            : null,
        );
        broadcastLiveMatchStateChanged({
          matchId: effectiveMatchId,
          status: 'live',
          reason: 'resume',
          teamSeasonId: matchRow?.team_season_id ?? null,
        });
      }
    }
  };

  const openPauseConfirm = useCallback(() => {
    if (!canControlLiveMatch || !isRunning || matchIsFinished || !effectiveMatchId) return;
    setPauseConfirmOpen(true);
  }, [canControlLiveMatch, isRunning, matchIsFinished, effectiveMatchId]);

  const executeConfirmedPause = useCallback(async () => {
    if (!canControlLiveMatch || !isRunning || matchIsFinished || !effectiveMatchId) return;
    setPauseConfirmSaving(true);
    setSaveError(null);
    try {
      const { ok } = await persistSingle({ type: 'pause', timestamp: currentMatchSeconds });
      if (!ok) return;
      const frozen = currentMatchSeconds;
      const section = resolveSectionForPause(periodScores);
      const totals = recomputeScoresFromEvents(events);
      const nextPeriodScores = withTournamentDecision(computeUpdatedPeriodScores(periodScores, section, totals));
      const { error } = await updateMatchRow(effectiveMatchId, {
        live_elapsed_seconds: frozen,
        live_is_running: false,
        period_scores: nextPeriodScores,
      });
      if (error) {
        setSaveError(error);
        return;
      }
      setMatchRow((prev) =>
        prev ? { ...prev, live_elapsed_seconds: frozen, live_is_running: false, period_scores: nextPeriodScores } : null,
      );
      setPauseConfirmOpen(false);
    } finally {
      setPauseConfirmSaving(false);
    }
  }, [
    canControlLiveMatch,
    isRunning,
    matchIsFinished,
    effectiveMatchId,
    currentMatchSeconds,
    periodScores,
    events,
    persistSingle,
    tournamentDecision.extraTime?.startSecond,
    tournamentDecision.extraTime?.minutes,
  ]);

  useEffect(() => {
    if (matchIsFinished) setPauseConfirmOpen(false);
  }, [matchIsFinished]);

  /** Ende: Uhr stoppen, Match in DB beenden, Endstand aus Toren — Kalender kommt bei „Spiel abschließen“. */
  const persistMatchEndWithoutCalendar = async () => {
    if (!canControlLiveMatch || matchIsFinished || !effectiveMatchId) return;
    if (tournamentDecision.shootout && tournamentDecision.shootout.home === tournamentDecision.shootout.away) {
      setSaveError('Bitte den entscheidenden Treffer im Schießen erfassen.');
      return;
    }
    const frozen = currentMatchSeconds;
    const { home: fh, away: fa } = recomputeScoresFromEvents(events);
    const sectionForEnd = resolveSectionForEnd(periodScores);
    const nextPeriodScores = withTournamentDecision(computeUpdatedPeriodScores(periodScores, sectionForEnd, { home: fh, away: fa }));
    const { error } = await updateMatchRow(effectiveMatchId, {
      status: 'finished',
      live_is_running: false,
      live_elapsed_seconds: frozen,
      live_period: half,
      score_home: fh,
      score_away: fa,
      period_scores: nextPeriodScores,
    }, undefined, (tournamentDecision.extraTime || tournamentDecision.shootout) ? livePeriodSnapshot ?? undefined : undefined);
    if (error) { setSaveError(error); queueRealtimeReload(); }
    else {
      await persistSingle({ type: 'end', timestamp: frozen });
      setScoreHome(fh);
      setScoreAway(fa);
      setMatchRow((prev) =>
        prev
          ? {
              ...prev,
              status: 'finished',
              live_is_running: false,
              live_elapsed_seconds: frozen,
              live_period: half,
              score_home: fh,
              score_away: fa,
              period_scores: nextPeriodScores,
            }
          : null,
      );
      const atReplay = resolveReplayAtMatchSecond(events, frozen);
      const syncRes = await syncFinalLineupBenchFromEventReplay({
        matchId: effectiveMatchId,
        kickoffStartingPlayerIds: kickoffStartingPlayerIds.slice(0, 7),
        squadPlayerIds,
        events: sortMatchEventsChronologically(events),
        atMatchSecond: atReplay,
        fallbackStartingPlayerIds: startingPlayerIds,
        beforeFieldIds: startingPlayerIds.filter((id) => String(id ?? '').trim().length > 0),
        beforeBenchIds: savedBenchPlayerIds,
      });
      if (syncRes.error) {
        setSaveError(syncRes.error);
      } else {
        setStartingPlayerIds(syncRes.startingPlayerIds);
        setSquadPlayerIds(syncRes.squadPlayerIds);
        if (lineupData) {
          const fieldAfter = syncRes.startingPlayerIds.filter((id) => String(id ?? '').trim().length > 0);
          setLineupData({
            startingPlayerIds: syncRes.startingPlayerIds,
            squadPlayerIds: syncRes.squadPlayerIds,
            savedBenchPlayerIds: getBenchPlayers(
              syncRes.squadPlayerIds,
              fieldAfter,
              savedBenchPlayerIds,
            ),
          });
        }
      }
      console.info('[resultFeed][LiveMatch] persistMatchEndWithoutCalendar OK', {
        matchId: effectiveMatchId,
        status: 'finished',
        score_home: fh,
        score_away: fa,
      });
      broadcastLiveMatchStateChanged({
        matchId: effectiveMatchId,
        status: 'finished',
        reason: 'match_end',
        teamSeasonId: matchRow?.team_season_id ?? null,
        tournamentEventId: tournamentNavContext?.tournamentEventId ?? null,
      });
      void ensureResultFeedPostForMatch(effectiveMatchId).then((res) => {
        console.info('[resultFeed][LiveMatch] ensureResultFeedPostForMatch', {
          matchId: effectiveMatchId,
          ...res,
        });
        if (!res.ok) console.warn('[resultFeed][LiveMatch] ensure failed', res.error);
      });
      if (!isDemo) {
        setTournamentPlanSyncBusy(true);
        setTournamentPlanSyncStatus('Turnierplan wird aktualisiert …');
        void (async () => {
          try {
            const syncRes = await syncOfficialPlanAfterTournamentMatchFinish(effectiveMatchId);
            if (syncRes.skipped && !syncRes.tournamentEventId) {
              setTournamentPlanSyncBusy(false);
              setTournamentPlanSyncStatus(null);
              return;
            }
            if (syncRes.ok) {
              setTournamentPlanSyncStatus('Turnierplan aktualisiert');
            } else {
              setTournamentPlanSyncStatus('Aktualisierung fehlgeschlagen — lokal behalten');
            }
            const refreshed = await fetchTournamentMatchNavigationContext(effectiveMatchId, {
              afterCurrentMatch: true,
            });
            if (refreshed) setTournamentNavContext(refreshed);
          } catch {
            setTournamentPlanSyncStatus('Aktualisierung fehlgeschlagen — lokal behalten');
          } finally {
            setTournamentPlanSyncBusy(false);
            window.setTimeout(() => setTournamentPlanSyncStatus(null), 3500);
          }
        })();
      }
    }
  };

  /** DEMO.2J: Tour beendet das Spiel lokal — UI mit Runtime synchronisieren. */
  useEffect(() => {
    if (!isDemo || !effectiveMatchId) return;
    const onTourFinish = () => {
      const row = getDemoLiveMatchRow(effectiveMatchId);
      if (!row) return;
      setMatchRow((prev) =>
        prev
          ? {
              ...prev,
              status: row.status,
              live_is_running: row.live_is_running,
              live_elapsed_seconds: row.live_elapsed_seconds,
              score_home: row.score_home,
              score_away: row.score_away,
            }
          : (row as LiveMatchRow),
      );
      setScoreHome(Number(row.score_home ?? 0));
      setScoreAway(Number(row.score_away ?? 0));
      const rows = getDemoLiveEventRows(effectiveMatchId);
      const mapped = rows
        .map((r) => matchEventDbRowToEngine(r))
        .filter((e): e is NonNullable<typeof e> => e != null);
      setEvents(mapped);
      setMainTab('time');
    };
    const onFocusPlaytime = () => {
      setMainTab('time');
    };
    window.addEventListener(DEMO_TOUR_FINISH_MATCH_EVENT, onTourFinish);
    window.addEventListener(DEMO_TOUR_FOCUS_PLAYTIME_EVENT, onFocusPlaytime);
    return () => {
      window.removeEventListener(DEMO_TOUR_FINISH_MATCH_EVENT, onTourFinish);
      window.removeEventListener(DEMO_TOUR_FOCUS_PLAYTIME_EVENT, onFocusPlaytime);
    };
  }, [isDemo, effectiveMatchId]);

  /** Nachgelagert: verknüpften Kalender-Termin abschließen (events.status). */
  const finalizeCalendarForMatch = async () => {
    if (!effectiveMatchId || calendarFinalized) return;
    if (isDemo) {
      markDemoLiveCalendarFinalized(effectiveMatchId);
      setCalendarFinalized(true);
      setSpielAbschlussOpen(false);
      const eventId =
        getDemoMatchLite(effectiveMatchId)?.event_id ??
        getDemoTournamentEventIdForMatch(effectiveMatchId) ??
        null;
      navigate(eventId ? `${basePath}/events/${encodeURIComponent(eventId)}` : `${basePath}/termine`);
      return;
    }
    const { error } = await supabase
      .from('events')
      .update({ status: 'finished', updated_at: new Date().toISOString() })
      .eq('match_id', effectiveMatchId);
    if (error) {
      console.warn('[LiveMatch] events.status finalize failed', {
        matchId: effectiveMatchId,
        error: error.message,
      });
      setSaveError(error.message);
    } else {
      console.info('[LiveMatch] events.status finalized', { matchId: effectiveMatchId });
      setCalendarFinalized(true);
      setSpielAbschlussOpen(false);
      navigate('/app');
    }
  };

  const persistSubstitution = useCallback(
    async (outgoingPlayerId: string, incomingPlayerId: string): Promise<boolean> => {
      const outId = String(outgoingPlayerId ?? '').trim();
      const inId = String(incomingPlayerId ?? '').trim();
      if (!outId) {
        if (import.meta.env.DEV) console.warn('[LiveMatch] persistSubstitution: missing playerOutId');
        setSaveError('Bitte zuerst den auswechselnden Spieler wählen.');
        return false;
      }
      if (!inId) {
        if (import.meta.env.DEV) console.warn('[LiveMatch] persistSubstitution: missing playerInId');
        setSaveError('Bitte zuerst den einwechselnden Spieler wählen.');
        return false;
      }
      if (outId === inId) {
        setSaveError('Raus und Rein müssen unterschiedliche Spieler sein.');
        return false;
      }
      if (!canControlLiveMatch || matchIsFinished || !effectiveMatchId) return false;

      const check = handleSubstitution({
        outgoingPlayerId: outId,
        incomingPlayerId: inId,
        currentTimestamp: currentMatchSeconds,
        events,
        currentOnFieldPlayerIds: onFieldIds,
        generateId: newEventId,
      });
      if (!check.ok) {
        setSaveError(check.reason ?? 'Wechsel nicht möglich.');
        return false;
      }

      setSaveError(null);
      const tsSub = currentMatchSeconds;
      const replayBefore = deriveLiveMatchReplayState({
        kickoffLineup: liveLineupBasePlayerIds,
        kickoffLineupForPlaytime: kickoffStartingPlayerIds.slice(0, 7),
        squadPlayerIds,
        events,
        finalSecond: tsSub,
        fallbackStartingPlayerIds: startingPlayerIds,
      });
      const slotBefore = replayBefore.slotsBySlot;
      const fieldIdsBefore = replayBefore.onFieldPlayerIds;
      const benchIdsBefore = replayBefore.benchPlayerIds;
      const dupIds = (ids: string[]) => {
        const m = new Map<string, number>();
        for (const id of ids) m.set(id, (m.get(id) ?? 0) + 1);
        return [...m.entries()].filter(([, n]) => n > 1).map(([id]) => id);
      };

      let applied = applySubstitutionToSlots(slotBefore, outId, inId);
      const { slots: nextSlots, outSlot } = applied;
      if (!outSlot) {
        setSaveError('Spielerposition für Wechsel nicht gefunden.');
        return false;
      }

      const nextStarting = fieldSlotMapToStartingIds(nextSlots);
      const nextSquad = [...new Set([...squadPlayerIds, outId, inId])];
      const fieldIdsAfter = getOnFieldIdsInSlotOrder(nextSlots);
      const benchIdsAfter = getBenchPlayers(nextSquad, fieldIdsAfter);

      if (import.meta.env.DEV) {
        const onFieldSetBefore = new Set(fieldIdsBefore);
        console.debug('[LiveMatch][sub:before]', {
          outPlayerId: outId,
          inPlayerId: inId,
          outSlot,
          fieldIdsBefore,
          benchIdsBefore,
          duplicatesField: dupIds(fieldIdsBefore),
          duplicatesBench: dupIds(benchIdsBefore),
          playersInBoth: benchIdsBefore.filter((id) => onFieldSetBefore.has(id)),
        });
        const onFieldSetAfter = new Set(fieldIdsAfter);
        console.debug('[LiveMatch][sub:after]', {
          outPlayerId: outId,
          inPlayerId: inId,
          outSlot,
          fieldIdsAfter,
          benchIdsAfter,
          duplicatesField: dupIds(fieldIdsAfter),
          duplicatesBench: dupIds(benchIdsAfter),
          playersInBoth: benchIdsAfter.filter((id) => onFieldSetAfter.has(id)),
        });
      }

      const ts = currentMatchSeconds;
      const subPartial: Omit<MatchEngineEvent, 'id'> = {
        type: 'substitution',
        timestamp: ts,
        playerId: outId,
        swapWithPlayerId: inId,
      };
      const tempId = newEventId();
      const payload = engineEventToInsertPayload(effectiveMatchId, subPartial, half);
      const { id, error } = await saveMatchEvent(payload);
      if (error || !id) {
        console.error('[LiveMatch] saveMatchEvent substitution', error);
        setSaveError(error ?? 'Wechsel konnte nicht gespeichert werden.');
        return false;
      }

      const lineupRes = await persistLiveLineupAndBenchSafe({
        matchId: effectiveMatchId,
        reason: 'substitution',
        slots: nextSlots,
        beforeFieldIds: fieldIdsBefore,
        beforeBenchIds: benchIdsBefore,
        squadPlayerIds: nextSquad,
        savedBenchPlayerIds,
        kickoffStartingPlayerIds,
        events: [...events, { ...subPartial, id }],
      });
      if (lineupRes.error || !lineupRes.payload) {
        console.error('[LiveMatch] persistLiveLineupAndBenchSafe after substitution', lineupRes.error);
        setSaveError(lineupRes.error ?? 'Wechsel konnte nicht gespeichert werden.');
        await deleteMatchEventById(id);
        return false;
      }

      const wasFairPlayOut = String(replayBefore.fairPlayExtraPlayerId ?? '').trim() === outId;
      if (wasFairPlayOut) {
        const { error: fpTransferErr } = await persistFairPlayExtraSessionTransfer({
          matchId: effectiveMatchId,
          oldExtraPlayerId: outId,
          newExtraPlayerId: inId,
          currentMatchSeconds: ts,
          period: half,
        });
        if (fpTransferErr) {
          setSaveError(fpTransferErr);
          await deleteMatchEventById(id);
          await persistLiveLineupAndBenchSafe({
            matchId: effectiveMatchId,
            reason: 'substitution',
            slots: slotBefore,
            beforeFieldIds: fieldIdsBefore,
            beforeBenchIds: benchIdsBefore,
            squadPlayerIds,
            savedBenchPlayerIds,
            kickoffStartingPlayerIds,
            events,
          });
          return false;
        }
      }

      const persisted = lineupRes.payload;
      setStartingPlayerIds(persisted.startingPlayerIds);
      setSquadPlayerIds(persisted.squadPlayerIds);
      setSavedBenchPlayerIds(persisted.benchPlayerIds);
      setLineupData({
        startingPlayerIds: persisted.startingPlayerIds,
        squadPlayerIds: persisted.squadPlayerIds,
        savedBenchPlayerIds: persisted.benchPlayerIds,
      });
      setEvents((prev) => [{ ...subPartial, id }, ...prev.filter((e) => e.id !== tempId)]);
      return true;
    },
    [
      canControlLiveMatch,
      matchIsFinished,
      effectiveMatchId,
      currentMatchSeconds,
      events,
      onFieldIds,
      half,
      liveLineupBasePlayerIds,
      kickoffStartingPlayerIds,
      startingPlayerIds,
      squadPlayerIds,
      savedBenchPlayerIds,
    ],
  );

  const blockSavingRef = useRef(false);
  const applyTournamentBlock = async (changes: BlockChange[], targetSlots: Record<FieldSlotId, string | null>): Promise<boolean> => {
    if (!canControlLiveMatch || matchIsFinished || !effectiveMatchId || blockSavingRef.current || subSaving || matchRow?.status !== 'live' || fairPlayExtraPlayerId) return false;
    // Revalidate against current replay, never the originally planned start lineup.
    const before = liveReplayState.slotsBySlot;
    const check = planBlockChange(before, targetSlots, squadPlayerIds, false);
    if (JSON.stringify(check.changes) !== JSON.stringify(changes)) { setSaveError('Aufstellung hat sich geändert. Blockwechsel erneut prüfen.'); return false; }
    blockSavingRef.current = true;
    setSubSaving(true); setSaveError(null);
    let inserted: string[] = [];
    try {
      const partials: Omit<MatchEngineEvent, 'id'>[] = changes.map(c => ({type:'substitution',timestamp:currentMatchSeconds,playerId:c.outId,swapWithPlayerId:c.inId}));
      const saved = await saveMatchEvents(partials.map(e => engineEventToInsertPayload(effectiveMatchId,e,half)));
      inserted = saved.ids;
      if (saved.error || inserted.length !== changes.length) throw new Error(saved.error ?? 'Blockwechsel unvollständig gespeichert.');
      const nextEvents = partials.map((e,i)=>({...e,id:inserted[i]}));
      const result = await persistLiveLineupAndBenchSafe({matchId:effectiveMatchId,reason:'substitution',slots:targetSlots,beforeFieldIds:liveReplayState.onFieldPlayerIds,beforeBenchIds:liveReplayState.benchPlayerIds,squadPlayerIds,savedBenchPlayerIds,kickoffStartingPlayerIds,events:[...events,...nextEvents]});
      if (result.error || !result.payload) throw new Error(result.error ?? 'Aufstellung konnte nicht gespeichert werden.');
      setStartingPlayerIds(result.payload.startingPlayerIds);
      setSavedBenchPlayerIds(result.payload.benchPlayerIds);
      setLineupData({startingPlayerIds:result.payload.startingPlayerIds,squadPlayerIds:result.payload.squadPlayerIds,savedBenchPlayerIds:result.payload.benchPlayerIds});
      setEvents(prev=>[...nextEvents,...prev]);
      showSubstitutionToast(`${changes.length} Wechsel bestätigt`);
      return true;
    } catch(e) {
      const cleanup = await Promise.all(inserted.map(id=>deleteMatchEventById(id)));
      setSaveError((e as Error).message + (cleanup.some(r=>r.error) ? ' Bitte Spielereignisse prüfen: Rücknahme nicht vollständig.' : ''));
      void queueRealtimeReload();
      return false;
    } finally {blockSavingRef.current=false;setSubSaving(false);}
  };

  const confirmSubstitution = useCallback(async () => {
    const outId = String(subOutPlayerId ?? '').trim();
    const inId = String(subInPlayerId ?? '').trim();
    const extraId = String(fairPlayExtraPlayerId ?? '').trim();
    if (!outId) {
      if (import.meta.env.DEV) console.warn('[LiveMatch] confirmSubstitution: missing playerOutId');
      setSaveError('Bitte zuerst den auswechselnden Spieler wählen.');
      return;
    }
    // Nur ohne „Rein“-Auswahl ist es ein FairPlay-Ende. Mit Einwechselspieler läuft ein
    // normaler Wechsel inkl. Session-Transfer (neuer Spieler wird Zusatzspieler).
    const fairPlayOutOnly = Boolean(extraId) && outId === extraId && !inId;
    if (!fairPlayOutOnly && !inId) {
      if (import.meta.env.DEV) console.warn('[LiveMatch] confirmSubstitution: missing playerInId');
      setSaveError('Bitte zuerst den einwechselnden Spieler wählen.');
      return;
    }
    if (!fairPlayOutOnly && outId === inId) return;
    if (subSaveInFlightRef.current) {
      if (import.meta.env.DEV) console.warn('[LiveMatch] confirmSubstitution: duplicate save while saving');
      return;
    }
    subSaveInFlightRef.current = true;
    setSubSaving(true);
    try {
      if (fairPlayOutOnly) {
        await runPersistFairPlayExtraOff(outId);
        const outName = mobileLineupName((rosterById.get(outId)?.name ?? 'Spieler').trim() || 'Spieler');
        closeWechselSheet();
        showSubstitutionToast(`FairPlay beendet · ${outName} auf die Bank`);
        return;
      }
      const ok = await persistSubstitution(outId, inId);
      if (ok) {
        const outName = mobileLineupName((rosterById.get(outId)?.name ?? 'Spieler').trim() || 'Spieler');
        const inName = mobileLineupName((rosterById.get(inId)?.name ?? 'Spieler').trim() || 'Spieler');
        void queueRealtimeReload();
        setSubOutPlayerId(null);
        setSubInPlayerId(null);
        setSubRecommendedOutId(null);
        setSubRecommendedInId(null);
        showSubstitutionToast(`🔁 ${outName} raus – ${inName} rein`);
      }
    } catch (e) {
      console.error('[LiveMatch] confirmSubstitution', e);
      setSaveError('Wechsel konnte nicht abgeschlossen werden.');
    } finally {
      subSaveInFlightRef.current = false;
      setSubSaving(false);
    }
  }, [
    subOutPlayerId,
    subInPlayerId,
    fairPlayExtraPlayerId,
    persistSubstitution,
    runPersistFairPlayExtraOff,
    closeWechselSheet,
    queueRealtimeReload,
    rosterById,
    showSubstitutionToast,
  ]);

  useEffect(() => {
    if (subSheetView === 'list') {
      setPosSwapSlotA(null);
      setPosSwapSlotB(null);
      setPosSwapConfirmOpen(false);
    }
  }, [subSheetView]);

  useEffect(() => {
    if (lineupPositionMode) {
      setSubOutPlayerId(null);
      setSubInPlayerId(null);
    } else {
      setPosSwapSlotA(null);
      setPosSwapSlotB(null);
      setPosSwapConfirmOpen(false);
    }
  }, [lineupPositionMode]);

  useEffect(() => {
    if (mainTab !== 'lineup') {
      setLineupPositionMode(false);
    }
  }, [mainTab]);

  const confirmPositionSwap = useCallback(async () => {
    if (!effectiveMatchId || !posSwapSlotA || !posSwapSlotB || posSwapSlotA === posSwapSlotB || matchIsFinished) {
      return;
    }

    setPosSwapSaving(true);
    setSaveError(null);
    try {
      const map = lineupSlotsForDisplay as Record<FieldSlotId, string | null>;
      const { error } = await persistPositionSwap({
        matchId: effectiveMatchId,
        slotA: posSwapSlotA,
        slotB: posSwapSlotB,
        currentSlots: map,
        squadPlayerIds,
        beforeFieldIds: liveReplayState.onFieldPlayerIds,
        beforeBenchIds: liveReplayState.benchPlayerIds,
        savedBenchPlayerIds,
        kickoffStartingPlayerIds,
        events: eventsSortedAsc,
        timestamp: currentMatchSeconds,
        period: half,
      });
      if (error) {
        setSaveError(error);
        return;
      }
      const swapped = swapTwoOccupiedFieldSlots(map, posSwapSlotA, posSwapSlotB);
      if (swapped) {
        const ordered = fieldSlotMapToStartingIds(swapped);
        setStartingPlayerIds(ordered);
        setLineupData((prev) =>
          prev
            ? {
                ...prev,
                startingPlayerIds: ordered,
              }
            : prev,
        );
      }
      setPosSwapConfirmOpen(false);
      setPosSwapSlotA(null);
      setPosSwapSlotB(null);
      setLineupPositionMode(false);
      void queueRealtimeReload();
    } catch (e) {
      console.error('[LiveMatch] confirmPositionSwap', e);
      setSaveError('Positionswechsel fehlgeschlagen.');
    } finally {
      setPosSwapSaving(false);
    }
  }, [
    effectiveMatchId,
    posSwapSlotA,
    posSwapSlotB,
    matchIsFinished,
    lineupSlotsForDisplay,
    liveReplayState.onFieldPlayerIds,
    liveReplayState.benchPlayerIds,
    squadPlayerIds,
    savedBenchPlayerIds,
    kickoffStartingPlayerIds,
    eventsSortedAsc,
    currentMatchSeconds,
    half,
    queueRealtimeReload,
  ]);

  const handleLineupPositionSlotTap = useCallback(
    (slot: FieldSlotId) => {
      if (!lineupPositionMode || !canControlLiveMatch || matchIsFinished || posSwapSaving) return;
      if (posSwapConfirmOpen) return;
      const slots = safeLineupSlots as Record<FieldSlotId, string | null>;
      const pid = String(slots[slot] ?? '').trim();
      if (!pid) return;
      if (posSwapSlotA === slot) {
        setPosSwapSlotA(null);
        setPosSwapSlotB(null);
        setPosSwapConfirmOpen(false);
        return;
      }
      if (!posSwapSlotA) {
        setPosSwapSlotA(slot);
        return;
      }
      if (posSwapSlotB === slot) {
        setPosSwapSlotB(null);
        setPosSwapConfirmOpen(false);
        return;
      }
      setPosSwapSlotB(slot);
      setPosSwapConfirmOpen(true);
    },
    [
      lineupPositionMode,
      canControlLiveMatch,
      matchIsFinished,
      posSwapSaving,
      posSwapConfirmOpen,
      safeLineupSlots,
      posSwapSlotA,
      posSwapSlotB,
    ],
  );

  const allTickerGroups = useMemo(
    () => groupTickerRowsByDisplayMinute(buildLiveTickerRows(events, 'all')),
    [events],
  );
  const trainerTickerGroups = useMemo(
    () => eventsFilter === 'all' ? allTickerGroups : groupTickerRowsByDisplayMinute(buildLiveTickerRows(events, eventsFilter)),
    [events, eventsFilter, allTickerGroups],
  );

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    for (const e of events) {
      if (e.type !== 'position_swap') continue;
      const a = String(e.playerId ?? '').trim();
      const b = String(e.swapWithPlayerId ?? '').trim();
      if (!a || !b) {
        console.warn('[LiveTicker] position_swap ohne vollständigen Spielerbezug (payload)', {
          id: e.id,
          playerId: e.playerId,
          swapWithPlayerId: e.swapWithPlayerId,
        });
      }
    }
  }, [events]);

  useEffect(() => {
    if (!import.meta.env.DEV || matchRow?.status !== 'live') return;
    const asc = sortMatchEventsChronologically(events);
    let depth = 0;
    let maxDepth = 0;
    for (const e of asc) {
      if (e.type === 'extra_player_on') depth += 1;
      if (e.type === 'extra_player_off') depth = Math.max(0, depth - 1);
      maxDepth = Math.max(maxDepth, depth);
    }
    if (maxDepth > 1) {
      console.warn('[FairPlay] Mehr als ein Zusatzspieler (überlappende extra_player_on)', { maxDepth });
    }
    const ex = fairPlayExtraPlayerId?.trim();
    if (!ex) return;
    if (onFieldIds.includes(ex)) {
      console.warn('[FairPlay] Zusatzspieler steht in einem normalen Feld-Slot', { playerId: ex });
    }
    if (!rosterById.has(ex)) {
      console.warn('[FairPlay] Zusatzspieler nicht im Kader / kein Feldbezug', { playerId: ex });
    }
    if (fairPlayGoalDiffOwnMinusOpp > -4) {
      console.warn('[FairPlay] Zusatzspieler aktiv obwohl keine FairPlay-Situation (weniger als 4 Tore Rückstand)', {
        playerId: ex,
        eigenMinusGegner: fairPlayGoalDiffOwnMinusOpp,
      });
    }
  }, [matchRow?.status, events, fairPlayExtraPlayerId, onFieldIds, rosterById, fairPlayGoalDiffOwnMinusOpp]);

  const spectatorLastActionEvent = useMemo(() => {
    const ranked = events.filter((e) => e.type !== 'pause');
    if (ranked.length === 0) return null;
    return [...ranked].sort((a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id))[0] ?? null;
  }, [events]);

  /** Nur für UI: Stand nach jedem Tor (chronologisch), kein Einfluss auf Persistenz. */
  const goalScoreBadgeByEventId = useMemo(() => {
    const sorted = sortMatchEventsChronologically(events);
    let h = 0;
    let a = 0;
    const map = new Map<string, string>();
    for (const ev of sorted) {
      if (ev.type === 'goal') {
        h += 1;
        map.set(ev.id, `${h}:${a}`);
      } else if (ev.type === 'goal_away') {
        a += 1;
        map.set(ev.id, `${h}:${a}`);
      }
    }
    return map;
  }, [events]);

  const periodScoreLine = useMemo(() => formatPeriodScoresLine(periodScores), [periodScores]);
  /** Turnierspiele: keine leeren Drittel-/Periodenklammern unter dem Hauptscore. */
  const showPeriodScoreLine = !tournamentNavContext && (!matchIsFinished || /[0-9]/.test(periodScoreLine));

  const lastHomeGoalEventId = useMemo(() => findLastGoalEventIdForSide(events, 'home'), [events]);
  const lastAwayGoalEventId = useMemo(() => findLastGoalEventIdForSide(events, 'away'), [events]);

  const substitutionEditChoices = useMemo(() => {
    if (!editingSubstitutionEvent || editingSubstitutionEvent.type !== 'substitution') {
      return { outgoing: [] as RosterPlayer[], incoming: [] as RosterPlayer[] };
    }
    const editedMinute = Number(editingSubstitutionMinute);
    const editedTimestamp = Number.isInteger(editedMinute) && editedMinute >= 0
      ? editedMinute * 60
      : editingSubstitutionEvent.timestamp;
    const before = substitutionPlayersBeforeEvent({
      kickoffPlayerIds: liveLineupBasePlayerIds,
      squadPlayerIds,
      savedBenchPlayerIds,
      events,
      eventId: editingSubstitutionEvent.id,
      eventTimestamp: editedTimestamp,
    });
    const outgoingIds = new Set(before.fieldPlayerIds);
    const incomingIds = new Set(before.benchPlayerIds);
    return {
      outgoing: roster.filter((player) => outgoingIds.has(player.id)),
      incoming: roster.filter((player) => incomingIds.has(player.id)),
    };
  }, [
    editingSubstitutionEvent,
    editingSubstitutionMinute,
    liveLineupBasePlayerIds,
    squadPlayerIds,
    savedBenchPlayerIds,
    events,
    roster,
  ]);

  const positionSwapEditPlayers = useMemo(() => {
    if (!editingPositionSwapEvent) return [] as RosterPlayer[];
    const minute = Number(editingPositionSwapMinute);
    const timestamp = Number.isInteger(minute) && minute >= 0
      ? minute * 60 : editingPositionSwapEvent.timestamp;
    const previous = sortMatchEventsChronologically(events).filter((item) =>
      item.id !== editingPositionSwapEvent.id && item.timestamp <= timestamp,
    );
    const replay = replaySubstitutionEventsOnSlots(liveLineupBasePlayerIds, previous, timestamp, {
      squadPlayerIds,
    });
    const ids = new Set(getOnFieldIdsInSlotOrder(replay.slots));
    return roster.filter((player) => ids.has(player.id));
  }, [editingPositionSwapEvent, editingPositionSwapMinute, events, liveLineupBasePlayerIds, squadPlayerIds, roster]);

  const applyPositionSwapReplay = useCallback(async (nextEvents: MatchEngineEvent[]) => {
    if (!effectiveMatchId) return 'Kein Match.';
    const result = await syncFinalLineupBenchFromEventReplay({
      matchId: effectiveMatchId,
      kickoffStartingPlayerIds: liveLineupBasePlayerIds,
      squadPlayerIds,
      events: sortMatchEventsChronologically(nextEvents),
      atMatchSecond: resolveReplayAtMatchSecond(nextEvents, currentMatchSeconds),
      fallbackStartingPlayerIds: startingPlayerIds,
      beforeFieldIds: startingPlayerIds.filter(Boolean),
      beforeBenchIds: savedBenchPlayerIds,
    });
    if (result.error) return result.error;
    const fieldAfter = result.startingPlayerIds.filter(Boolean);
    const benchAfter = getBenchPlayers(result.squadPlayerIds, fieldAfter, savedBenchPlayerIds);
    setEvents(nextEvents);
    setStartingPlayerIds(result.startingPlayerIds);
    setSquadPlayerIds(result.squadPlayerIds);
    setSavedBenchPlayerIds(benchAfter);
    setLineupData({ startingPlayerIds: result.startingPlayerIds, squadPlayerIds: result.squadPlayerIds, savedBenchPlayerIds: benchAfter });
    queueRealtimeReload();
    return null;
  }, [effectiveMatchId, liveLineupBasePlayerIds, squadPlayerIds, currentMatchSeconds, startingPlayerIds, savedBenchPlayerIds, queueRealtimeReload]);

  const saveEditedPositionSwap = useCallback(async () => {
    const event = editingPositionSwapEvent;
    const first = editingPositionSwapFirstId.trim();
    const second = editingPositionSwapSecondId.trim();
    const minute = Number(editingPositionSwapMinute);
    if (!event || !canControlLiveMatch || editingPositionSwapSaving) return;
    if (!first || !second || first === second || !positionSwapEditPlayers.some((p) => p.id === first) ||
        !positionSwapEditPlayers.some((p) => p.id === second)) {
      setSaveError('Bitte zwei unterschiedliche Spieler auswählen, die zu dieser Minute am Feld stehen.');
      return;
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > plannedMatchMinutes) {
      setSaveError(`Bitte eine ganze Spielminute zwischen 0 und ${plannedMatchMinutes} eingeben.`);
      return;
    }
    setEditingPositionSwapSaving(true);
    setSaveError(null);
    const nextEvents = events.map((item) => item.id === event.id
      ? { ...item, timestamp: minute * 60, playerId: first, swapWithPlayerId: second }
      : item);
    const { error } = await updatePositionSwap(event.id, first, second, minute * 60, event.fairPlayAnchorSlot);
    if (error) { setSaveError(error); setEditingPositionSwapSaving(false); return; }
    const replayError = await applyPositionSwapReplay(nextEvents);
    if (replayError) {
      const rollback = await updatePositionSwap(event.id, event.playerId ?? '', event.swapWithPlayerId ?? '', event.timestamp, event.fairPlayAnchorSlot);
      setSaveError(rollback.error ? `${replayError} Rücksetzen fehlgeschlagen: ${rollback.error}` : `${replayError} Änderung zurückgesetzt.`);
      queueRealtimeReload();
    } else setEditingPositionSwapEvent(null);
    setEditingPositionSwapSaving(false);
  }, [editingPositionSwapEvent, editingPositionSwapFirstId, editingPositionSwapSecondId, editingPositionSwapMinute,
    editingPositionSwapSaving, canControlLiveMatch, positionSwapEditPlayers, plannedMatchMinutes, events, applyPositionSwapReplay, queueRealtimeReload]);

  const deleteEditedPositionSwap = useCallback(async () => {
    const event = editingPositionSwapEvent;
    if (!event || !canControlLiveMatch || editingPositionSwapSaving) return;
    setEditingPositionSwapSaving(true);
    setSaveError(null);
    const { error } = await deleteMatchEventById(event.id);
    if (error) { setSaveError(error); setEditingPositionSwapSaving(false); return; }
    const replayError = await applyPositionSwapReplay(events.filter((item) => item.id !== event.id));
    if (replayError) setSaveError(`${replayError} Bitte Aufstellung prüfen.`);
    else setEditingPositionSwapEvent(null);
    queueRealtimeReload();
    setEditingPositionSwapSaving(false);
  }, [editingPositionSwapEvent, editingPositionSwapSaving, canControlLiveMatch, events, applyPositionSwapReplay, queueRealtimeReload]);

  const saveEditedSubstitution = useCallback(async () => {
    const event = editingSubstitutionEvent;
    const outId = editingSubstitutionOutId.trim();
    const inId = editingSubstitutionInId.trim();
    const minute = Number(editingSubstitutionMinute);
    if (!event || event.type !== 'substitution' || editingSubstitutionSaving) return;
    if (!canControlLiveMatch || !effectiveMatchId) return;
    if (!outId || !inId || outId === inId) {
      setSaveError('Bitte unterschiedliche Spieler für Raus und Rein auswählen.');
      return;
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > plannedMatchMinutes) {
      setSaveError(`Bitte eine ganze Spielminute zwischen 0 und ${plannedMatchMinutes} eingeben.`);
      return;
    }
    const timestamp = minute * 60;

    const nextEvents = events.map((item) =>
      item.id === event.id
        ? { ...item, timestamp, playerId: outId, swapWithPlayerId: inId }
        : item,
    );
    const currentInvalid = firstInvalidAtomicSubstitution({
      kickoffPlayerIds: liveLineupBasePlayerIds,
      squadPlayerIds,
      events,
    });
    const nextInvalid = firstInvalidAtomicSubstitution({
      kickoffPlayerIds: liveLineupBasePlayerIds,
      squadPlayerIds,
      events: nextEvents,
    });
    if (nextInvalid && nextInvalid.id !== currentInvalid?.id) {
      setSaveError(
        `Diese Korrektur passt nicht zum späteren Wechsel in ${formatMinute(nextInvalid.timestamp)}. Bitte diesen Wechsel zuerst prüfen.`,
      );
      return;
    }

    setEditingSubstitutionSaving(true);
    setSaveError(null);
    const originalOutId = String(event.playerId ?? '').trim();
    const originalInId = String(event.swapWithPlayerId ?? '').trim();
    const { error } = await updateSubstitutionPlayers(event.id, outId, inId, timestamp);
    if (error) {
      setSaveError(error);
      setEditingSubstitutionSaving(false);
      return;
    }

    const atReplay = resolveReplayAtMatchSecond(nextEvents, currentMatchSeconds);
    const syncResult = await syncFinalLineupBenchFromEventReplay({
      matchId: effectiveMatchId,
      kickoffStartingPlayerIds: liveLineupBasePlayerIds,
      squadPlayerIds,
      events: sortMatchEventsChronologically(nextEvents),
      atMatchSecond: atReplay,
      fallbackStartingPlayerIds: startingPlayerIds,
      beforeFieldIds: startingPlayerIds.filter((id) => String(id ?? '').trim().length > 0),
      beforeBenchIds: savedBenchPlayerIds,
    });
    if (syncResult.error) {
      const rollback = await updateSubstitutionPlayers(event.id, originalOutId, originalInId, event.timestamp);
      setSaveError(
        rollback.error
          ? `${syncResult.error} Rücksetzen fehlgeschlagen: ${rollback.error}`
          : `${syncResult.error} Die Änderung wurde zurückgesetzt.`,
      );
      setEditingSubstitutionSaving(false);
      queueRealtimeReload();
      return;
    }

    const fieldAfter = syncResult.startingPlayerIds.filter((id) => String(id ?? '').trim().length > 0);
    const benchAfter = getBenchPlayers(syncResult.squadPlayerIds, fieldAfter, savedBenchPlayerIds);
    // Eine Korrektur darf Einsatzzeiten auch verkürzen. Den bisherigen Live-Zwischenstand
    // deshalb vor dem Replay verwerfen, damit die Anzeige unmittelbar neu berechnet wird.
    prevPlaytimesRef.current = {};
    setEvents(nextEvents);
    setStartingPlayerIds(syncResult.startingPlayerIds);
    setSquadPlayerIds(syncResult.squadPlayerIds);
    setSavedBenchPlayerIds(benchAfter);
    setLineupData({
      startingPlayerIds: syncResult.startingPlayerIds,
      squadPlayerIds: syncResult.squadPlayerIds,
      savedBenchPlayerIds: benchAfter,
    });
    setEditingSubstitutionEvent(null);
    setEditingSubstitutionSaving(false);
    queueRealtimeReload();
  }, [
    editingSubstitutionEvent,
    editingSubstitutionOutId,
    editingSubstitutionInId,
    editingSubstitutionMinute,
    editingSubstitutionSaving,
    canControlLiveMatch,
    effectiveMatchId,
    events,
    liveLineupBasePlayerIds,
    squadPlayerIds,
    currentMatchSeconds,
    startingPlayerIds,
    savedBenchPlayerIds,
    plannedMatchMinutes,
    queueRealtimeReload,
  ]);

  const matchReviewOpen = matchIsFinished && !calendarFinalized && !importedTournamentEnd;

  const periodDisplayLine = useMemo(() => {
    if (matchReviewOpen) return 'NACHARBEIT OFFEN';
    if (matchIsFinished) return 'SPIEL BEENDET';
    const lp = matchRow?.live_period;
    if (typeof lp === 'number' && lp >= 1 && lp <= 3) return `${lp}. Drittel`;
    return `${half}. Drittel`;
  }, [matchIsFinished, matchReviewOpen, matchRow?.live_period, half]);

  const positionSwapPrimaryLine = useCallback(
    (ev: MatchEngineEvent): string | null => {
      const a = String(ev.playerId ?? '').trim();
      const b = String(ev.swapWithPlayerId ?? '').trim();
      if (!a || !b) return null;
      const na = mobileLineupName((rosterById.get(a)?.name ?? '').trim() || '—');
      const nb = mobileLineupName((rosterById.get(b)?.name ?? '').trim() || '—');
      if ((!na || na === '—') && (!nb || nb === '—')) return null;
      return `↔ ${na} ⇄ ${nb}`;
    },
    [rosterById],
  );

  const eventLabel = (ev: MatchEngineEvent): string => {
    const name = ev.ownGoal ? 'Eigentor' : ev.playerId ? rosterById.get(ev.playerId)?.name : undefined;
    switch (ev.type) {
      case 'start':
        return 'Anpfiff';
      case 'time_penalty':
        return `Zeitstrafe · ${(ev.penaltySeconds ?? 0) / 60} Min.${name ? ` · ${name}` : ''}`;
      case 'goal':
        return name ? `⚽ TOR ${stadiumHomeDisplay}: ${name}` : `⚽ TOR ${stadiumHomeDisplay}`;
      case 'goal_away':
        return name ? `⚽ TOR ${stadiumAwayDisplay}: ${name}` : `⚽ TOR ${stadiumAwayDisplay}`;
      case 'sub_out':
        return `Raus${name ? `: ${name}` : ''}`;
      case 'sub_in':
        return `Rein${name ? `: ${name}` : ''}`;
      case 'substitution': {
        const { outId, inId } = substitutionOutInIds(ev);
        return formatSubstitutionTickerLine(rosterById, outId, inId);
      }
      case 'pause':
        return 'Pause';
      case 'resume':
        return 'Weiter';
      case 'end':
        return 'Spielende';
      case 'position_swap':
        return positionSwapPrimaryLine(ev) ?? 'Positionswechsel';
      case 'extra_player_on': {
        const n = name ? `${name} als Zusatzspieler eingesetzt` : 'Zusatzspieler eingesetzt';
        return `🟡 FairPlay: ${n}`;
      }
      case 'extra_player_off': {
        const removedId = fairPlayRemovedPlayerIdFromEvent(ev);
        const removedName = removedId
          ? mobileLineupName(rosterById.get(removedId)?.name ?? 'Spieler')
          : name
            ? mobileLineupName(name)
            : 'Spieler';
        return `🔴 FairPlay: ${removedName} vom Feld genommen`;
      }
      default:
        return ev.type;
    }
  };

  const parentLiveEventDescription = (ev: MatchEngineEvent): string => {
    const name = ev.ownGoal ? 'Eigentor' : ev.playerId ? rosterById.get(ev.playerId)?.name : undefined;
    switch (ev.type) {
      case 'start':
        return ev.timestamp === 0 ? 'Anpfiff' : 'Weiter im Spiel';
      case 'resume':
        return 'Weiter nach Pause';
      case 'end':
        return 'Schlusspfiff';
      case 'time_penalty':
        return `Zeitstrafe · ${(ev.penaltySeconds ?? 0) / 60} Min.${name ? ` · ${name}` : ''}`;
      case 'goal':
        return name ? `${name} trifft für ${stadiumHomeDisplay}` : `Tor für ${stadiumHomeDisplay}`;
      case 'goal_away':
        return name ? `${name} trifft für ${stadiumAwayDisplay}` : `Tor für ${stadiumAwayDisplay}`;
      case 'sub_out':
        return name ? `${name} wechselt aus` : 'Auswechslung';
      case 'sub_in':
        return name ? `${name} wechselt ein` : 'Einwechslung';
      case 'substitution': {
        const { outId, inId } = substitutionOutInIds(ev);
        return formatSubstitutionTickerLine(rosterById, outId, inId);
      }
      case 'position_swap':
        return positionSwapPrimaryLine(ev) ?? 'Positionswechsel';
      case 'extra_player_on':
        return name
          ? `🟡 FairPlay: ${name} als Zusatzspieler eingesetzt`
          : '🟡 FairPlay: Zusatzspieler eingesetzt';
      case 'extra_player_off': {
        const removedId = fairPlayRemovedPlayerIdFromEvent(ev);
        const removedName = removedId
          ? mobileLineupName(rosterById.get(removedId)?.name ?? 'Spieler')
          : name
            ? mobileLineupName(name)
            : 'Spieler';
        return `🔴 FairPlay: ${removedName} vom Feld genommen`;
      }
      case 'pause':
        return 'Kurze Unterbrechung';
      default:
        return ev.type;
    }
  };

  const renderTimelineRow = (
    ev: MatchEngineEvent,
    index: number,
    listLength: number,
    showGoalScoreBadge: boolean,
    friendlyFeed = false,
    spectatorCompact = false,
    embedOnly = false,
  ) => {
    const isHomeGoal = ev.type === 'goal';
    const isAwayGoal = ev.type === 'goal_away';
    const isGoal = isHomeGoal || isAwayGoal;
    const isSub = ev.type === 'sub_out' || ev.type === 'sub_in' || ev.type === 'substitution';
    const isPosSwap = ev.type === 'position_swap';
    const isFairPlayOn = ev.type === 'extra_player_on';
    const isFairPlayOff = ev.type === 'extra_player_off';
    const isFairPlay = isFairPlayOn || isFairPlayOff;
    const pl = ev.playerId ? rosterById.get(ev.playerId) : undefined;
    const posSwapLine = isPosSwap ? positionSwapPrimaryLine(ev) : null;
    const scoreStr =
      showGoalScoreBadge && isGoal ? (goalScoreBadgeByEventId.get(ev.id) ?? null) : null;
    const iconTile = isHomeGoal
      ? 'bg-green-700 text-white'
      : isAwayGoal
        ? 'bg-red-700 text-white'
        : isPosSwap
          ? 'border border-zinc-600/45 bg-zinc-900/85 text-zinc-200'
          : isFairPlayOn
            ? 'border border-amber-500/55 bg-amber-950/90 text-amber-100'
            : isFairPlayOff
              ? 'border border-red-500/55 bg-red-950/90 text-red-100'
              : isSub
                ? 'bg-zinc-800 text-zinc-200'
                : 'bg-zinc-800 text-zinc-400';

    const cardBorder = isPosSwap
      ? 'border-zinc-600/40 bg-zinc-950/75 shadow-none'
      : isFairPlay
        ? isFairPlayOn
          ? 'border-amber-500/40 bg-amber-950/35 shadow-[0_0_18px_rgba(245,158,11,0.12)]'
          : 'border-red-500/40 bg-red-950/30 shadow-[0_0_18px_rgba(239,68,68,0.12)]'
        : isHomeGoal
          ? friendlyFeed
            ? 'border-red-500/45 shadow-[0_0_20px_rgba(220,38,38,0.22)]'
            : 'border-green-600/50'
          : isAwayGoal
            ? friendlyFeed
              ? 'border-red-500/45 shadow-[0_0_20px_rgba(220,38,38,0.22)]'
              : 'border-red-600/50'
            : isSub
              ? friendlyFeed
                ? 'border-zinc-500/35 bg-zinc-950/90'
                : 'border-zinc-600'
              : 'border-zinc-700';

    const scorePillClass = isHomeGoal
      ? 'rounded-full border border-green-600 bg-green-950/90 px-2 py-0.5 font-mono text-[10px] font-black tabular-nums text-green-100 md:px-2.5 md:py-1 md:text-[11px]'
      : 'rounded-full border border-red-600 bg-red-950/90 px-2 py-0.5 font-mono text-[10px] font-black tabular-nums text-red-100 md:px-2.5 md:py-1 md:text-[11px]';

    const tickerCardShell = friendlyFeed
      ? isPosSwap
        ? 'gap-1.5 rounded-xl px-2 py-1.5'
        : 'gap-2 rounded-xl px-2.5 py-2 md:gap-2 md:px-3 md:py-2.5'
      : 'gap-2 rounded-lg px-2 py-1.5 md:gap-2 md:px-2.5 md:py-2';
    const tickerIconBox =
      friendlyFeed && isPosSwap
        ? 'h-7 w-7 shrink-0 rounded-lg text-sm'
        : friendlyFeed
          ? 'h-9 w-9 shrink-0 rounded-lg text-base md:h-10 md:w-10 md:text-lg'
          : 'h-8 w-8 rounded-md text-sm md:h-9 md:w-9 md:text-base';

    const card = (
      <div className={`flex min-h-0 items-stretch border bg-zinc-950 ${tickerCardShell} ${cardBorder}`}>
        <div className={`flex shrink-0 items-center justify-center ${tickerIconBox} ${iconTile}`} aria-hidden>
          {eventIcon(ev.type)}
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          {isHomeGoal ? (
            <>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                  friendlyFeed
                    ? 'border-red-500/50 bg-red-950/80 text-red-50 shadow-[0_0_14px_rgba(220,38,38,0.28)]'
                    : 'border-green-600 bg-green-950/80 text-green-100'
                }`}
              >
                ⚽ TOR {stadiumHomeDisplay}
              </span>
              {pl ? (
                <p className="mt-0.5 truncate text-sm font-semibold leading-snug text-white">
                  {pl.name}
                  {pl.number != null && String(pl.number).trim() !== '' ? (
                    <span className="text-gray-300"> ({pl.number})</span>
                  ) : null}
                </p>
              ) : (
                <p className="mt-0.5 text-xs font-medium text-gray-400">{ev.ownGoal ? 'Eigentor' : 'Ohne Torschütze'}</p>
              )}
            </>
          ) : isAwayGoal ? (
            <>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                  friendlyFeed
                    ? 'border-red-500/50 bg-red-950/80 text-red-50 shadow-[0_0_14px_rgba(220,38,38,0.28)]'
                    : 'border-red-600 bg-red-950/80 text-red-100'
                }`}
              >
                ⚽ TOR {stadiumAwayDisplay}
              </span>
              {pl ? (
                <p className="mt-0.5 truncate text-sm font-semibold leading-snug text-white">
                  {pl.name}
                  {pl.number != null && String(pl.number).trim() !== '' ? (
                    <span className="text-gray-300"> ({pl.number})</span>
                  ) : null}
                </p>
              ) : (
                <p className="mt-0.5 text-xs font-medium text-gray-400">{ev.ownGoal ? 'Eigentor' : 'Ohne Torschütze'}</p>
              )}
            </>
          ) : isPosSwap ? (
            <>
              <p className="text-[12px] font-semibold leading-snug text-zinc-100">
                {posSwapLine ?? 'Positionswechsel'}
              </p>
              {posSwapLine && !spectatorCompact ? (
                <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                  Positionswechsel
                </p>
              ) : null}
            </>
          ) : isFairPlay ? (
            <>
              <p className="text-[12px] font-semibold leading-snug text-white/95">
                {parentLiveEventDescription(ev)}
              </p>
              {!spectatorCompact ? (
                <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-amber-200/70">
                  FairPlay
                </p>
              ) : null}
            </>
          ) : isSub ? (
            <>
              {!friendlyFeed ? (
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-zinc-400">Wechsel</p>
              ) : null}
              <p
                className={`${friendlyFeed ? '' : 'mt-1 '}text-sm font-semibold leading-snug ${
                  friendlyFeed ? 'text-zinc-200' : ev.type === 'sub_out' ? 'text-red-300' : 'text-emerald-300'
                }`}
              >
                {friendlyFeed ? parentLiveEventDescription(ev) : eventLabel(ev)}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold text-white/90">
              {friendlyFeed ? parentLiveEventDescription(ev) : eventLabel(ev)}
            </p>
          )}
        </div>
        {scoreStr ? (
          <div className="flex shrink-0 items-start pt-0.5">
            <span className={scorePillClass}>{scoreStr}</span>
          </div>
        ) : null}
      </div>
    );

    if (embedOnly) {
      return <div className="w-full min-w-0">{card}</div>;
    }

    return (
      <li
        key={ev.id}
        className={`relative flex gap-0 ${friendlyFeed ? 'pb-1.5 last:pb-0 md:pb-2' : 'pb-2.5 last:pb-0 md:pb-3'}`}
      >
        <div className="flex w-10 shrink-0 flex-col items-end pr-0.5 pt-0.5 md:w-12 md:pr-1">
          <span className="text-xs font-bold tabular-nums leading-none text-white md:text-sm">
            {formatMinute(ev.timestamp)}
          </span>
        </div>
        <div className="relative flex w-2.5 shrink-0 flex-col items-center pt-0.5 md:w-3">
          {index < listLength - 1 ? (
            <div
              className={`absolute bottom-0 left-1/2 -translate-x-1/2 ${
                friendlyFeed ? 'top-1.5 w-px bg-zinc-600/45' : 'top-2.5 w-1 rounded-full bg-zinc-700'
              }`}
              aria-hidden
            />
          ) : null}
          <div
            className={`relative z-10 h-1.5 w-1.5 shrink-0 rounded-full ${
              friendlyFeed ? 'bg-zinc-500' : 'bg-red-600'
            }`}
            aria-hidden
          />
        </div>
        <div className="min-w-0 flex-1">{card}</div>
      </li>
    );
  };

  const renderTrainerTickerSegment = (row: TickerSegmentRow) => {
    if (isSubstitutionTickerPair(row)) {
      const atomic = row.items[0]?.type === 'substitution' ? row.items[0] : null;
      const outId = atomic
        ? substitutionOutInIds(atomic).outId
        : String(row.items[0]?.playerId ?? '').trim();
      const inId = atomic
        ? substitutionOutInIds(atomic).inId
        : String(row.items[1]?.playerId ?? '').trim();
      const line = formatSubstitutionTickerLine(rosterById, outId, inId);
      const canEditSubstitution = Boolean(canControlLiveMatch && atomic);
      const openSubstitutionEdit = () => {
        if (!atomic) return;
        setEditingSubstitutionEvent(atomic);
        setEditingSubstitutionOutId(outId);
        setEditingSubstitutionInId(inId);
        setEditingSubstitutionMinute(String(displayMatchMinuteFromEffectiveSeconds(atomic.timestamp)));
        setEditingSubstitutionSaving(false);
        setSaveError(null);
      };
      return (
        <div
          key={row.key}
          className={`flex min-h-[54px] items-center gap-2 border-b border-white/10 px-2 py-1.5 last:border-b-0 md:px-2.5 ${
            canEditSubstitution
              ? 'cursor-pointer touch-manipulation focus:outline-none focus:ring-2 focus:ring-red-500/70'
              : ''
          }`}
          onClick={canEditSubstitution ? openSubstitutionEdit : undefined}
          onKeyDown={
            canEditSubstitution
              ? (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openSubstitutionEdit();
                  }
                }
              : undefined
          }
          role={canEditSubstitution ? 'button' : undefined}
          tabIndex={canEditSubstitution ? 0 : undefined}
          aria-label={canEditSubstitution ? `${line} bearbeiten` : undefined}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center text-lg text-zinc-300" aria-hidden>
            ⇄
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">Wechsel</p>
              {canEditSubstitution ? (
                <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-red-300/75">
                  Ändern
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[13px] font-semibold leading-snug text-zinc-200">{line}</p>
          </div>
        </div>
      );
    }

    const ev = row.items[0];
    const canEditGoal = canControlLiveMatch && (ev.type === 'goal' || ev.type === 'goal_away');
    const canEditPositionSwap = canControlLiveMatch && ev.type === 'position_swap';
    const openPositionSwapEdit = () => {
      setEditingPositionSwapEvent(ev);
      setEditingPositionSwapFirstId(ev.playerId ?? '');
      setEditingPositionSwapSecondId(ev.swapWithPlayerId ?? '');
      setEditingPositionSwapMinute(String(displayMatchMinuteFromEffectiveSeconds(ev.timestamp)));
      setSaveError(null);
    };
    const openGoalEdit = () => {
      setEditingGoalEvent(ev);
      setEditingGoalScorerId(ev.ownGoal ? '__own_goal__' : ev.playerId ?? '');
      setEditingGoalSaving(false);
      setSaveError(null);
    };
    const openTickerEdit = canEditPositionSwap ? openPositionSwapEdit : openGoalEdit;
    const isTickerGoal = ev.type === 'goal' || ev.type === 'goal_away';
    const scorer = ev.ownGoal ? 'Eigentor' : ev.playerId ? rosterById.get(ev.playerId)?.name : null;
    const score = isTickerGoal ? goalScoreBadgeByEventId.get(ev.id) : null;
    return (
      <div
        key={row.key}
        className={`flex min-h-[54px] w-full min-w-0 items-center gap-2 border-b border-white/10 px-2 py-1.5 last:border-b-0 ${canEditGoal || canEditPositionSwap ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-red-500/70' : ''}`}
        onClick={canEditGoal || canEditPositionSwap ? openTickerEdit : undefined}
        onKeyDown={
          canEditGoal || canEditPositionSwap
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openTickerEdit();
                }
              }
            : undefined
        }
        role={canEditGoal || canEditPositionSwap ? 'button' : undefined}
        tabIndex={canEditGoal || canEditPositionSwap ? 0 : undefined}
        aria-label={canEditGoal || canEditPositionSwap ? `${eventLabel(ev)} bearbeiten` : undefined}
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center text-lg text-zinc-200" aria-hidden>
          {eventIcon(ev.type)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold leading-snug text-white">
            {isTickerGoal
              ? `Tor ${ev.type === 'goal' ? stadiumHomeDisplay : stadiumAwayDisplay}`
              : ev.type === 'position_swap'
                ? positionSwapPrimaryLine(ev) ?? 'Positionswechsel'
                : parentLiveEventDescription(ev)}
          </span>
          <span className="mt-0.5 block text-[11px] leading-snug text-zinc-400">
            {isTickerGoal ? scorer ?? 'Ohne Torschütze' : ev.type === 'position_swap' ? 'Positionswechsel' : eventLabel(ev)}
          </span>
        </span>
        {score ? (
          <span className="shrink-0 rounded-lg bg-red-950/80 px-2 py-1 text-[11px] font-bold tabular-nums text-white">{score}</span>
        ) : canEditGoal || canEditPositionSwap ? (
          <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide text-red-300/80">Ändern</span>
        ) : null}
      </div>
    );
  };

  const renderTrainerTickerMinuteGroup = (
    group: { groupKey: string; minuteLabel: string; segments: TickerSegmentRow[] },
    groupIndex: number,
    groupCount: number,
  ) => {
    const lineConnector =
      groupIndex < groupCount - 1 ? (
        <div className="absolute top-1.5 bottom-0 left-1/2 w-px -translate-x-1/2 bg-zinc-600/45" aria-hidden />
      ) : null;
    return (
      <li key={group.groupKey} className="relative flex gap-0 border-b border-white/10 py-0.5 last:border-b-0">
        <div className="flex w-10 shrink-0 flex-col items-end pr-0.5 pt-0.5 md:w-12 md:pr-1">
          <span className="text-xs font-bold tabular-nums leading-none text-white md:text-sm">{group.minuteLabel}</span>
        </div>
        <div className="relative flex w-2.5 shrink-0 flex-col items-center pt-0.5 md:w-3">
          {lineConnector}
          <div className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-500" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          {group.segments.map((seg) => renderTrainerTickerSegment(seg))}
        </div>
      </li>
    );
  };

  const selectClass =
    'mt-1 w-full min-h-[52px] rounded-2xl border border-white/15 bg-black/50 px-3 text-base text-white focus:border-red-500/60 focus:outline-none focus:ring-1 focus:ring-red-500/40';

  const ampelDot = (s: ReturnType<typeof getPlaytimeStatus>) =>
    s === 'red' ? 'bg-red-500' : s === 'yellow' ? 'bg-amber-400' : 'bg-emerald-500';

  if (pageLoading) {
    return (
      <LivePremiumShell centerContent>
        <p className="text-sm text-white/60">Lade Live-Daten…</p>
      </LivePremiumShell>
    );
  }

  if (!effectiveMatchId) {
    return (
      <LivePremiumShell>
        <LivePageHeader />
        <PremiumEmptyState
          variant="subtle"
          title={pageError ?? 'Kein Live-Spiel aktiv'}
          className="py-6"
        >
          <LiveScheduleCtaLink />
        </PremiumEmptyState>
      </LivePremiumShell>
    );
  }

  if (playersLoading && roster.length === 0) {
    return (
      <LivePremiumShell centerContent>
        <p className="text-sm text-white/60">Kader wird geladen…</p>
      </LivePremiumShell>
    );
  }

  if (playersError) {
    return (
      <LivePremiumShell centerContent>
        <PremiumEmptyState
          variant="subtle"
          title={playersError}
          description='Spieler kommen aus der Tabelle „players“ (aktuelle Mannschaftssaison).'
          className="max-w-md py-6"
        />
      </LivePremiumShell>
    );
  }

  if (!teamSeasonForRoster) {
    return (
      <LivePremiumShell centerContent>
        <PremiumEmptyState
          variant="subtle"
          title="Spiel hat keine Mannschaftssaison."
          className="max-w-md py-6"
        >
          <LiveScheduleCtaLink />
        </PremiumEmptyState>
      </LivePremiumShell>
    );
  }

  if (roster.length === 0) {
    return (
      <LivePremiumShell centerContent>
        <PremiumEmptyState
          variant="subtle"
          title="Kein Team / keine Spieler für dieses Spiel."
          description="Wähle die passende Mannschaftssaison oder lege Spieler im Team an."
          className="max-w-md py-6"
        >
          <LiveScheduleCtaLink />
        </PremiumEmptyState>
      </LivePremiumShell>
    );
  }

  const ownLogoName =
    ownTeamName.trim() && ownTeamName.trim() !== HOME_FALLBACK
      ? ownTeamName.trim()
      : getOurTeamDisplayName();
  const ownLogoSrc = getClubLogo(ownLogoName, { logoUrl: isDemo ? null : matchClub.brand?.logo_url });
  const opponentLogoSrc = sameClubIdentity(ownLogoName, headerOpponent) ? ownLogoSrc : getClubLogo(headerOpponent, { logoUrl: preferredClubLogo(headerOpponent, matchOpponentLogos, tournamentLogoUrl || opponentLogoUrl) });
  const homeLogoSrc = sides.isOwnTeamHome ? ownLogoSrc : opponentLogoSrc;
  const awayLogoSrc = sides.isOwnTeamHome ? opponentLogoSrc : ownLogoSrc;
  const kickoffRaw = matchRow?.match_date ? new Date(matchRow.match_date) : null;
  const kickoffDateTime =
    kickoffRaw && !Number.isNaN(kickoffRaw.getTime())
      ? {
          date: kickoffRaw.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }),
          time: kickoffRaw.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }),
        }
      : { date: 'Noch offen', time: 'Noch offen' };
  const meetingAtRaw =
    typeof (matchRow as (LiveMatchRow & { meeting_at?: string | null }) | null)?.meeting_at === 'string'
      ? ((matchRow as LiveMatchRow & { meeting_at?: string | null }).meeting_at ?? '')
      : '';
  const meetingAtDate = meetingAtRaw ? new Date(meetingAtRaw) : null;
  const meetingAtDisplay = !meetingAtRaw
    ? ''
    : meetingAtDate && !Number.isNaN(meetingAtDate.getTime())
      ? meetingAtDate.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })
      : meetingAtRaw;

  const layoutShell = 'mx-auto w-full max-w-none';
  const spectatorView = !canControlLiveMatch;
  const matchboardVisible = mainTab === 'hub';
  const compactLiveHub = matchboardVisible && matchRow?.status === 'live';
  const spectatorLiveHub = spectatorView && compactLiveHub;
  const spectatorTickerGroups = spectatorLiveHub ? allTickerGroups.slice(0, 2) : [];
  const finishedMatchDate = calendarStartsAt ? new Date(calendarStartsAt) : null;
  const finishedMatchDateValid = Boolean(finishedMatchDate && !Number.isNaN(finishedMatchDate.getTime()));
  const finishedMatchWeekday = finishedMatchDateValid
    ? new Intl.DateTimeFormat('de-AT', { weekday: 'short', timeZone: 'Europe/Vienna' })
        .format(finishedMatchDate as Date)
        .replace('.', '')
        .toUpperCase()
    : null;
  const finishedMatchDay = finishedMatchDateValid
    ? new Intl.DateTimeFormat('de-AT', { day: '2-digit', timeZone: 'Europe/Vienna' }).format(
        finishedMatchDate as Date,
      )
    : null;
  const finishedMatchMonth = finishedMatchDateValid
    ? new Intl.DateTimeFormat('de-AT', { month: 'short', timeZone: 'Europe/Vienna' })
        .format(finishedMatchDate as Date)
        .replace('.', '')
        .toUpperCase()
    : null;
  const finishedMatchYear = finishedMatchDateValid
    ? new Intl.DateTimeFormat('de-AT', { year: 'numeric', timeZone: 'Europe/Vienna' }).format(
        finishedMatchDate as Date,
      )
    : null;
  const finishedMatchVenue = formatFeedVenueShort(calendarLocation);
  const liveBadgeAnimating = hasClockStarted && isRunning && !matchIsFinished;
  const liveBadgeShell =
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] sm:px-3 sm:text-[11px] uppercase';
  const liveBadgeClassName = `${liveBadgeShell} ${
    matchIsFinished
      ? 'border-red-500/45 bg-gradient-to-b from-red-900 to-red-950 text-red-100 shadow-[0_0_22px_rgba(220,38,38,0.45)]'
      : hasClockStarted
        ? `border-red-400/60 bg-gradient-to-b from-red-600 via-red-900 to-red-950 text-red-50 shadow-[0_0_28px_rgba(255,40,40,0.55),0_0_48px_rgba(220,38,38,0.25)]${liveBadgeAnimating ? ' animate-live-badge-strong' : ''}`
        : 'border-white/20 bg-zinc-900/95 text-white/55 shadow-[0_0_10px_rgba(0,0,0,0.35)]'
  }`;
  /** Nur Ziffer: Tap = Tor, Long-press = Undo (kein Ball-Icon). */
  const scoreTapHome = `${mbRowBtn} ${SCOREBOARD_NO_SELECT} gap-0 min-h-[48px] min-w-[2.85rem] shrink-0 rounded-xl border border-emerald-400/40 bg-gradient-to-b from-emerald-950/92 to-black/75 px-3 text-emerald-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_0_26px_rgba(16,185,129,0.35)] hover:border-emerald-300/50 hover:shadow-[0_0_32px_rgba(16,185,129,0.42)] active:scale-[0.97] sm:min-w-[3.1rem] sm:px-3.5 disabled:pointer-events-none disabled:opacity-38`;
  const scoreTapAway = `${mbRowBtn} ${SCOREBOARD_NO_SELECT} gap-0 min-h-[48px] min-w-[2.85rem] shrink-0 rounded-xl border border-red-400/45 bg-gradient-to-b from-red-950/92 to-black/75 px-3 text-red-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_26px_rgba(239,68,68,0.38),0_0_12px_rgba(255,255,255,0.06)] hover:border-red-300/50 hover:shadow-[0_0_32px_rgba(239,68,68,0.45)] active:scale-[0.97] sm:min-w-[3.1rem] sm:px-3.5 disabled:pointer-events-none disabled:opacity-38`;
  const liveAction = 'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors active:scale-[0.98] sm:min-h-14 sm:text-base';
  const liveSecondaryAction = `${liveAction} border-red-400/20 bg-[rgba(32,17,21,0.86)] text-white/90 hover:border-red-400/40 hover:bg-red-950/55`;
  const mbStart = `${liveAction} border-emerald-400/40 bg-emerald-900/85 text-emerald-50 shadow-[0_0_22px_rgba(16,185,129,0.12)] hover:bg-emerald-800/90`;
  const mbPausePrimary = `${liveAction} border-amber-400/30 bg-amber-950/35 text-amber-100 hover:bg-amber-950/65`;
  const mbEnd = `${liveAction} border-red-400/35 bg-red-950/65 text-red-100 hover:bg-red-900/80`;
  const mbSpielEndeReady = `${mbRowBtn} w-full rounded-xl border-2 border-amber-400/80 bg-gradient-to-b from-amber-950/50 to-black/92 text-amber-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_28px_rgba(234,179,8,0.35),0_0_48px_rgba(245,158,11,0.18)] hover:border-amber-300/90 enabled:hover:shadow-[0_0_36px_rgba(250,204,21,0.38)]`;

  const saveGoalFromPicker = async (side: 'home' | 'away', choice: string) => {
    if (!canControlLiveMatch || !choice || goalSaveInProgress.current) return;
    goalSaveInProgress.current = true;
    try {
      const before = recomputeScoresFromEvents(events);
      const result = await persistSingle({
        type: side === 'home' ? 'goal' : 'goal_away',
        timestamp: currentMatchSeconds,
        playerId: choice.startsWith('__') ? undefined : choice,
        ownGoal: choice === '__own_goal__',
      });
      if (!result.ok || !result.savedId) return;
      offerGoalUndo({ eventId: result.savedId, side, prevHome: before.home, prevAway: before.away });
      if (side === 'home') {
        setHomeGoalModalOpen(false);
        setHomeGoalPickId('');
      } else {
        setAwayGoalModalOpen(false);
        setAwayGoalPickId('');
      }
    } finally {
      goalSaveInProgress.current = false;
    }
  };

  const clearHomeGoalLongPress = () => {
    if (homeGoalLpTimerRef.current != null) {
      window.clearTimeout(homeGoalLpTimerRef.current);
      homeGoalLpTimerRef.current = null;
    }
  };
  const clearAwayGoalLongPress = () => {
    if (awayGoalLpTimerRef.current != null) {
      window.clearTimeout(awayGoalLpTimerRef.current);
      awayGoalLpTimerRef.current = null;
    }
  };
  const onHomeGoalScorePointerDown = () => {
    if (spectatorView || !canControlLiveMatch || matchIsFinished || !isClockRunning) return;
    homeGoalSuppressClickRef.current = false;
    clearHomeGoalLongPress();
    homeGoalLpTimerRef.current = window.setTimeout(() => {
      homeGoalLpTimerRef.current = null;
      if (lastHomeGoalEventId) {
        homeGoalSuppressClickRef.current = true;
        const next = events.filter((ev) => ev.id !== lastHomeGoalEventId);
        const prev = recomputeScoresFromEvents(next);
        offerGoalUndo({
          eventId: lastHomeGoalEventId,
          side: 'home',
          prevHome: prev.home,
          prevAway: prev.away,
        });
      }
    }, 550);
  };
  const onAwayGoalScorePointerDown = () => {
    if (spectatorView || !canControlLiveMatch || matchIsFinished || !isClockRunning) return;
    awayGoalSuppressClickRef.current = false;
    clearAwayGoalLongPress();
    awayGoalLpTimerRef.current = window.setTimeout(() => {
      awayGoalLpTimerRef.current = null;
      if (lastAwayGoalEventId) {
        awayGoalSuppressClickRef.current = true;
        const next = events.filter((ev) => ev.id !== lastAwayGoalEventId);
        const prev = recomputeScoresFromEvents(next);
        offerGoalUndo({
          eventId: lastAwayGoalEventId,
          side: 'away',
          prevHome: prev.home,
          prevAway: prev.away,
        });
      }
    }, 550);
  };

  const renderLastActionOverview = (headingClass: string) => {
    const ev = spectatorLastActionEvent;
    return (
      <section>
        <h2 className={headingClass}>Letzte Aktion</h2>
        {ev ? (
          <div className={`px-3 py-2.5 ${liveCardShell} border-red-500/20`}>
            <div className="flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-black/50 text-base"
                aria-hidden
              >
                {eventIcon(ev.type)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] font-bold tabular-nums text-gray-400">{formatMinute(ev.timestamp)}</p>
                {ev.type === 'goal' ? (
                  <>
                    <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-emerald-400">
                      ⚽ TOR {stadiumHomeDisplay}
                    </p>
                    {ev.playerId ? (
                      <p className="truncate text-sm font-bold text-white">
                        {rosterById.get(ev.playerId)?.name ?? '?'}
                      </p>
                    ) : (
                      <p className="text-[11px] text-gray-500">{ev.ownGoal ? 'Eigentor' : 'Ohne Torschütze'}</p>
                    )}
                  </>
                ) : ev.type === 'goal_away' ? (
                  <>
                    <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-red-400">
                      ⚽ TOR {stadiumAwayDisplay}
                    </p>
                    {ev.playerId ? (
                      <p className="truncate text-sm font-bold text-white">
                        {rosterById.get(ev.playerId)?.name ?? '?'}
                      </p>
                    ) : (
                      <p className="text-[11px] text-gray-500">{ev.ownGoal ? 'Eigentor' : 'Ohne Torschütze'}</p>
                    )}
                  </>
                ) : ev.type === 'position_swap' ? (
                  <>
                    <p className="mt-0.5 text-sm font-semibold leading-snug text-white">
                      {positionSwapPrimaryLine(ev) ?? 'Positionswechsel'}
                    </p>
                    {positionSwapPrimaryLine(ev) ? (
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                        Positionswechsel
                      </p>
                    ) : null}
                  </>
                ) : ev.type === 'extra_player_on' || ev.type === 'extra_player_off' ? (
                  <>
                    <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-amber-300/95">
                      FairPlay
                    </p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug text-white">{parentLiveEventDescription(ev)}</p>
                  </>
                ) : ev.type === 'sub_out' || ev.type === 'sub_in' ? (
                  <>
                    <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-sky-400">Wechsel</p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug text-white">{parentLiveEventDescription(ev)}</p>
                  </>
                ) : (
                  <>
                    <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-gray-400">
                      {ev.type === 'start' ? 'Spiel' : ev.type === 'end' ? 'Ende' : ev.type === 'resume' ? 'Weiter' : 'Ereignis'}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug text-white">{parentLiveEventDescription(ev)}</p>
                  </>
                )}
              </div>
              {(ev.type === 'goal' || ev.type === 'goal_away') && goalScoreBadgeByEventId.get(ev.id) ? (
                <span className="shrink-0 self-start rounded-full border border-green-600/80 bg-green-950/90 px-2 py-0.5 font-mono text-[11px] font-black tabular-nums text-green-100">
                  {goalScoreBadgeByEventId.get(ev.id)}
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          <p className={`px-3 py-2.5 text-center text-xs text-gray-500 ${liveCardShell} border-red-500/15`}>
            Sobald etwas passiert, erscheint hier die letzte wichtige Spielaktion.
          </p>
        )}
      </section>
    );
  };

  const renderTrainerClockActionRow = () => {
    if (matchIsFinished) return null;
    if (isShootout && tournamentDecision.shootout) {
      const shootout = tournamentDecision.shootout;
      return (
        <TournamentShootout
          shootout={shootout}
          home={stadiumHomeDisplay}
          away={stadiumAwayDisplay}
          controls={{
            busy: decisionSaving,
            record: attempt => void saveTournamentDecision({ ...tournamentDecision, shootout: recordShootoutAttempt(shootout, attempt) }),
            undo: () => void saveTournamentDecision({ ...tournamentDecision, shootout: undoShootoutAttempt(shootout) }),
            finish: () => setEndeConfirmOpen(true),
          }}
        />
      );
    }
    return (
      <div className="grid grid-cols-2 gap-2.5">
        <div className="col-span-2 flex justify-center pb-0.5">
          <span
            className="liveTimer inline-flex min-h-12 min-w-32 items-center justify-center rounded-full border border-red-400/35 bg-red-950/60 px-6 font-mono text-2xl font-bold tabular-nums leading-none text-white"
            aria-label="Spielzeit"
          >
            {formatClock(currentMatchSeconds)}
          </span>
        </div>
        {matchClockStatus === 'live' ? (
          <button
            type="button"
            onClick={openPauseConfirm}
            disabled={matchClockStatus === 'finished'}
            aria-label="Spiel anhalten"
            className={mbPausePrimary}
          >
            <Pause className="h-4 w-4" aria-hidden />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSaveError(null);
              void onStartClick().catch((error: unknown) => {
                console.error('[LiveMatch] Start fehlgeschlagen', error);
                setSaveError('Der Spielstart konnte nicht abgeschlossen werden. Bitte prüfe den Spielstatus.');
                queueRealtimeReload();
              });
            }}
            disabled={matchClockStatus === 'finished' || matchClockStatus === 'live'}
            aria-label={matchClockStatus === 'paused' ? 'Spiel fortsetzen' : 'Spiel beginnen'}
            className={`${mbStart} ${matchClockStatus === 'not_started' ? 'col-span-2' : ''}`}
          >
            <Play className="h-4 w-4" aria-hidden />
            {matchClockStatus === 'paused' ? 'Weiter' : 'Beginn'}
          </button>
        )}

        {matchClockStatus !== 'not_started' ? (
          <button
            type="button"
            onClick={() => setEndeConfirmOpen(true)}
            aria-label="Spiel beenden"
            className={mbEnd}
          >
            <Square className="h-4 w-4" aria-hidden />
            Ende
          </button>
        ) : null}
      </div>
    );
  };

  /** Der laufende Live-Hub scrollt im App-Layout; die Unteransichten haben eigene Scrollflächen. */
  const videoScreenActive = mainTab === 'videos';
  const liveShellOuter = `relative flex flex-col overflow-hidden text-white ${compactLiveHub ? '' : 'live-shell-viewport'}`;
  const wechselScreenActive = Boolean(canControlLiveMatch && wechselSheetOpen && !matchIsFinished);
  const tournamentPlanLink = tournamentNavContext ? (
    <Link
      to={`${publicTeamTournamentPath(tournamentNavContext.tournamentEventId)}?bereich=spielplan`}
      state={{ returnTo: `${basePath}/live?matchId=${encodeURIComponent(effectiveMatchId)}${mainTab === 'events' ? '&tab=events' : ''}` }}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10 ${mainTab === 'events' ? 'ml-auto' : 'col-span-2'}`}
    >
      <CalendarDays className="h-4 w-4 shrink-0 text-red-400" aria-hidden />
      Zum Turnierplan
    </Link>
  ) : null;
  const canRecordTimePenalty = Boolean(rulesEventId && canControlLiveMatch && matchRow?.status === 'live' && !matchIsFinished);
  const activeTimePenalties = matchIsFinished ? [] : events.filter(event => event.type === 'time_penalty'
    && event.timestamp <= currentMatchSeconds && event.timestamp + (event.penaltySeconds ?? 0) > currentMatchSeconds);
  const penaltyEligibleIds = new Set(onFieldIds.length ? onFieldIds : squadPlayerIds);
  const penaltyPlayers = roster.filter(player => penaltyEligibleIds.has(player.id)
    && !activeTimePenalties.some(event => event.playerId === player.id));
  const saveTimePenalty = async (event: React.FormEvent) => {
    event.preventDefault();
    const minutes = Number(timePenaltyDuration);
    if (!canRecordTimePenalty || timePenaltySaving || !Number.isInteger(minutes) || minutes < 1 || minutes > 15
      || !penaltyPlayers.some(player => player.id === timePenaltyPlayer)) return;
    setTimePenaltySaving(true);
    setTimePenaltyError(null);
    try {
      const { ok } = await persistSingle({
        type: 'time_penalty', timestamp: clampEffectiveMatchSeconds(currentMatchSeconds),
        playerId: timePenaltyPlayer, penaltySeconds: minutes * 60,
      });
      if (ok) setTimePenaltyOpen(false);
      else setTimePenaltyError('Zeitstrafe konnte nicht gespeichert werden.');
    } finally {
      setTimePenaltySaving(false);
    }
  };
  const missingOwnGoals = Math.max(0, (importedTournamentEnd?.home ?? matchRow?.score_home ?? 0) - totalsFromEvents.home);
  const canBackfillOwnGoals = canControlLiveMatch && !isDemo && matchIsFinished &&
    Boolean(tournamentNavContext) && sides.isOwnTeamHome;
  const openGoalBackfill = canBackfillOwnGoals && missingOwnGoals > 0 ? (
    <button
      type="button"
      className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
      onClick={() => setGoalBackfill({ matchId: effectiveMatchId, recordedGoals: totalsFromEvents.home })}
    >
      Tor und Torschützen nachtragen
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums">{missingOwnGoals}</span>
    </button>
  ) : null;

  const kickoffProfilePhotoUrl = kickoffProfilePlayer
    ? (kickoffProfilePlayer.avatar_url ?? '').trim() || null
    : null;
  const kickoffTeamSeasonLabel =
    ownTeamName.trim() && ownTeamName.trim() !== HOME_FALLBACK
      ? ownTeamName.trim()
      : getOurTeamDisplayName();

  return (
    <>
      {canBackfillOwnGoals && goalBackfill?.matchId === effectiveMatchId ? (
        <TournamentGoalBackfillDialog
          key={effectiveMatchId}
          matchId={effectiveMatchId}
          recordedGoals={goalBackfill.recordedGoals}
          maxMinute={importedTournamentEnd ? 90 : tournamentGoalBackfillMaxMinute(matchRow ?? { live_elapsed_seconds: null, planned_match_minutes: null })}
          players={roster}
          onClose={() => setGoalBackfill(null)}
          onSaved={() => {
            setGoalBackfill(null);
            setMainTab('events');
            setEventsFilter('all');
            queueRealtimeReload();
            broadcastLiveMatchStateChanged({
              matchId: effectiveMatchId,
              status: 'updated',
              reason: 'tournament_goal_backfill',
              teamSeasonId: matchRow?.team_season_id,
              tournamentEventId: tournamentNavContext?.tournamentEventId,
            });
            if (!importedTournamentEnd) void ensureResultFeedPostForMatch(effectiveMatchId).then((result) => {
              if (!result.ok) setSaveError(`Tor gespeichert. Feed konnte nicht aktualisiert werden: ${result.error}`);
            });
          }}
        />
      ) : null}
      {kickoffProfilePlayer ? (
        <PlayerProfileModal
          player={kickoffProfilePlayer}
          role={backendRole ?? null}
          teamSeasonLabel={kickoffTeamSeasonLabel}
          photoUrl={kickoffProfilePhotoUrl}
          canManage={canManagePlayers}
          squadPlayers={safePlayers}
          profilePlayers={safePlayers}
          onPlayerChange={setKickoffProfilePlayer}
          onClose={() => setKickoffProfilePlayer(null)}
          onEdit={() => {
            setKickoffProfilePlayer(null);
            navigate(`${basePath}/team`);
          }}
        />
      ) : null}
    <div style={matchIsFinished&&!isDemo?matchClub.style:undefined} className={`${matchIsFinished&&!isDemo?'sz-finished-club':''} ${liveShellOuter} ${videoScreenActive ? '-mx-6 w-[calc(100%+3rem)] sm:mx-0 sm:w-full' : ''} ${mainTab === 'lineup' ? 'live-lineup-fullscreen' : ''}`}>
      <style>{`@keyframes liveSubIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes liveSubOut{from{opacity:.92;transform:translateY(0)}to{opacity:0;transform:translateY(10px)}}`}</style>
      {mainTab === 'lineup' ? (
        <style>{`@media (max-width: 639px){
          nav[aria-label="Hauptnavigation"], .app-header { display:none !important; }
          main.appMain { padding-top: env(safe-area-inset-top, 0px) !important; }
          .live-lineup-fullscreen.live-shell-viewport {
            height: calc(var(--app-visual-vh, var(--app-vh, 1dvh)) * 100 - env(safe-area-inset-top, 0px)) !important;
            max-height: calc(var(--app-visual-vh, var(--app-vh, 1dvh)) * 100 - env(safe-area-inset-top, 0px)) !important;
          }
          .live-lineup-fullscreen .live-lineup-scroll {
            padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px)) !important;
          }
        }`}</style>
      ) : null}
      {!wechselScreenActive ? (
      <>
      <div aria-hidden className={`pointer-events-none absolute inset-0 z-0 ${videoScreenActive ? 'bg-[linear-gradient(180deg,#070708_0%,#170507_45%,#070708_100%)]' : ''}`}>
        {!videoScreenActive && <>
        <div
          className="absolute inset-0 bg-cover opacity-[0.22] brightness-[0.42] saturate-[0.72]"
          style={{
            backgroundImage: `url(${matchboardWelcomeHeroSrc()})`,
            backgroundPosition: 'center 43%',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-red-950/65 to-black/85" />
        <div
          className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='256' height='256'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E")`,
          }}
        />
        </>}
      </div>
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
      <header
        ref={mainTab === 'hub' ? liveHubScrollRef : undefined}
        className={`border-b bg-black/78 shadow-[0_4px_32px_rgba(0,0,0,0.5)] backdrop-blur-md ${
          mainTab === 'lineup' ? 'border-white/10' : 'border-red-500/35'
        } ${
          mainTab === 'hub' && !compactLiveHub
            ? 'flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]'
            : 'shrink-0'
        }`}
      >
        <div
          className={`${layoutShell} ${
            matchIsFinished
              ? 'px-2 pb-1 pt-1.5 md:px-4 md:pb-1 md:pt-1.5'
              : spectatorView
                ? 'px-2 pb-1 pt-0 md:px-4 md:pb-1 md:pt-0'
                : 'px-2 pb-1 pt-0 md:px-4 md:pb-1 md:pt-0.5'
          }`}
        >
          {matchboardVisible && (matchIsFinished || (centerEventId && canControlLiveMatch)) ? (
            <div className="mb-2 flex items-center px-1">
              <Link
                to={centerEventId ? matchCenterPath(centerEventId, basePath) : `${basePath}/termine`}
                className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-red-400/20 bg-[rgba(32,17,21,0.86)] px-3.5 text-sm font-bold text-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white hover:border-red-400/40 hover:bg-red-950/55 active:scale-[0.98]"
              >
                <ArrowLeft className="h-5 w-5 text-red-400" aria-hidden />
                {centerEventId ? backToCenterLabel : 'Zu Termine'}
              </Link>
            </div>
          ) : null}
          {matchboardVisible && (
            <div
              className={`relative mx-auto mb-0 w-full max-w-none overflow-hidden rounded-2xl border border-red-500/30 bg-black/82 shadow-[0_0_40px_rgba(239,68,68,0.18),0_8px_40px_rgba(0,0,0,0.45)] backdrop-blur-md ${
                spectatorView ? 'md:max-w-xl' : 'md:max-w-2xl'
              }`}
            >
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl bg-cover opacity-[0.12] brightness-[0.4] saturate-[0.68]"
                style={{
                  backgroundImage: `url(${matchboardWelcomeHeroSrc()})`,
                  backgroundPosition: 'center 43%',
                }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-black/80 via-red-950/65 to-black/85" />
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(0,0,0,0.58) 0%, rgba(0,0,0,0.12) 28%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0.62) 100%)',
                }}
              />
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl"
                style={{
                  background:
                    'radial-gradient(ellipse 118% 88% at 50% 48%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.08) 52%, rgba(0,0,0,0.45) 100%)',
                }}
              />
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.55]"
                style={{
                  background:
                    'radial-gradient(ellipse 92% 52% at 50% -8%, rgba(220,38,38,0.12), transparent 58%)',
                }}
              />
              <div className={`relative z-[1] w-full px-3 ${matchIsFinished ? 'pb-3 pt-3' : 'pb-1 pt-1.5'} sm:px-[13px] ${SCOREBOARD_NO_SELECT}`}>
                <div className={`grid gap-2 ${matchIsFinished ? 'grid-cols-[58px_minmax(0,1fr)_58px] items-start' : 'grid-cols-[1fr_auto_1fr] items-center'}`}>
                  <div className="min-w-0">
                    {matchIsFinished && finishedMatchDay ? (
                      <div className="flex w-[58px] flex-col items-center justify-center border-r border-white/10 pr-2 text-center leading-none">
                        <span className="text-[11px] font-black uppercase tracking-[0.18em] text-red-300">
                          {finishedMatchWeekday}
                        </span>
                        <span className="mt-0.5 text-[30px] font-black tabular-nums text-white">
                          {finishedMatchDay}
                        </span>
                        <span className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white/65">
                          {finishedMatchMonth}
                        </span>
                        <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-white/42">
                          {finishedMatchYear}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  <div className={`flex justify-center ${matchIsFinished ? 'pt-0.5' : ''}`}>
                    {tournamentNavContext ? <p className="text-sm font-bold text-white/75">{matchTeamSeason?.age_group} · Turnierspiel</p> : <MatchTypeHeading label={matchTypeDisplay} ageGroup={matchTeamSeason?.age_group} />}
                  </div>
                  <div aria-hidden="true" />
                </div>

                <div className={`flex justify-center ${matchIsFinished ? 'mt-3' : 'mt-1.5'}`}>
                  <div className={matchIsFinished ? 'text-[14px] font-black uppercase tracking-[0.2em] text-white' : liveBadgeClassName}>
                    {hasClockStarted && !matchIsFinished ? (
                      <span className="text-[10px] leading-none text-red-100 sm:text-[11px]" aria-hidden>
                        ●
                      </span>
                    ) : null}
                    {matchIsFinished ? 'Endstand' : isShootout ? 'Entscheidungsschießen' : tournamentDecision.extraTime ? 'Verlängerung' : hasClockStarted ? 'Live' : 'Bereit'}
                  </div>
                </div>
                {tournamentDecision.shootout ? (
                  matchIsFinished && tournamentDecision.shootout.home !== tournamentDecision.shootout.away ? (
                    <p className="mt-1 text-center text-sm font-bold text-amber-200">
                      Sieger: {tournamentDecision.shootout.home > tournamentDecision.shootout.away ? stadiumHomeDisplay : stadiumAwayDisplay}
                    </p>
                  ) : null
                ) : tournamentDecision.extraTime && !matchIsFinished ? (
                  <p className="mt-1 text-center text-xs font-semibold tabular-nums text-white/70">
                    Restzeit laut Plan {formatClock(Math.max(0, tournamentDecision.extraTime.minutes * 60 - (currentMatchSeconds - tournamentDecision.extraTime.startSecond)))}
                  </p>
                ) : tournamentDecision.extraTime && matchIsFinished ? (
                  <p className="mt-1 text-center text-xs font-semibold text-white/70">Nach Verlängerung</p>
                ) : null}

                {matchReviewOpen && !spectatorView && canControlLiveMatch ? (
                  <div className="mt-1.5 flex justify-center px-2" role="status">
                    <p className="max-w-[18rem] text-center text-[10px] font-semibold leading-snug text-amber-200/95 sm:text-[11px]">
                      Spiel beendet – bitte Ergebnis prüfen und Spiel abschließen
                    </p>
                  </div>
                ) : null}

                {isPaused && !matchIsFinished && !isShootout ? (
                  <div className="mt-1 flex justify-center px-2">
                    <div
                      role="status"
                      aria-label="Pause. Tore nach Weiter möglich."
                      className="inline-flex max-h-8 min-h-7 max-w-[10.5rem] flex-col items-center justify-center rounded-full border border-amber-400/30 bg-black/50 px-2.5 py-0.5 shadow-sm backdrop-blur-md min-[380px]:max-h-none min-[380px]:min-h-0 min-[380px]:max-w-[14rem] min-[380px]:py-1"
                    >
                      <span className="text-[9px] font-black uppercase leading-none tracking-[0.12em] text-amber-100/90 sm:text-[10px]">
                        <span aria-hidden>⏸</span> Pause
                      </span>
                      <span className="mt-0.5 hidden min-[380px]:block text-center text-[8px] font-medium leading-tight text-white/70 sm:text-[9px]">
                        Tore nach Weiter möglich
                      </span>
                    </div>
                  </div>
                ) : null}

                {/* Logo + Namen unter Logo | Score + Labels + Perioden | Logo + Namen */}
                <div
                  className={`grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5 sm:gap-3 ${
                    isPaused && !matchIsFinished ? 'mt-1.5' : matchIsFinished ? 'mt-2' : matchTypeDisplay ? 'mt-2' : 'mt-1.5'
                  }`}
                >
                  <div className={`flex w-full min-w-0 max-w-[10rem] flex-col items-center justify-self-center ${SCOREBOARD_NO_SELECT}`}>
                    <LiveMatchLogoTile src={homeLogoSrc} liveGlow={false} size={matchIsFinished ? 'board' : 'boardSm'} />
                    <div className={`${matchIsFinished ? 'mt-2' : 'mt-1'} w-full px-0.5`}>
                      <MatchboardTeamNameLines parts={homeNameParts} align="center" tight={!matchIsFinished} />
                    </div>
                  </div>

                  <div className={`flex min-w-0 flex-col items-center gap-1 self-start pt-2 sm:pt-4 ${SCOREBOARD_NO_SELECT}`}>
                    {!spectatorView && canControlLiveMatch && !matchIsFinished ? (
                      <div className="flex items-start justify-center gap-1 sm:gap-2 motion-safe:transition-transform motion-safe:duration-300">
                        <div className="flex min-w-0 flex-col items-center">
                          <button
                            type="button"
                            disabled={!isClockRunning}
                            aria-label={`Tor ${stadiumHomeDisplay} erfassen. Lange drücken für Rückgängig.`}
                            className={scoreTapHome}
                            onContextMenu={(e) => e.preventDefault()}
                            onPointerDown={onHomeGoalScorePointerDown}
                            onPointerUp={clearHomeGoalLongPress}
                            onPointerLeave={clearHomeGoalLongPress}
                            onPointerCancel={clearHomeGoalLongPress}
                            onClick={() => {
                              if (homeGoalSuppressClickRef.current) {
                                homeGoalSuppressClickRef.current = false;
                                return;
                              }
                              if (!isClockRunning) {
                                setSaveError(goalBlockedMessage);
                                return;
                              }
                              setHomeGoalPickId('');
                              setHomeGoalModalOpen(true);
                            }}
                          >
                            <span className="text-[clamp(1.9rem,9vw,3rem)] font-black tabular-nums leading-none sm:text-6xl">
                              {displayScoreHome}
                            </span>
                          </button>
                        </div>
                        <span
                          className="shrink-0 select-none pt-0.5 text-3xl font-bold leading-none text-white/70 tabular-nums sm:pt-1 sm:text-4xl"
                          aria-hidden
                        >
                          :
                        </span>
                        <div className="flex min-w-0 flex-col items-center">
                          <button
                            type="button"
                            disabled={!isClockRunning}
                            aria-label={`Tor ${stadiumAwayDisplay} erfassen. Lange drücken für Rückgängig.`}
                            className={scoreTapAway}
                            onContextMenu={(e) => e.preventDefault()}
                            onPointerDown={onAwayGoalScorePointerDown}
                            onPointerUp={clearAwayGoalLongPress}
                            onPointerLeave={clearAwayGoalLongPress}
                            onPointerCancel={clearAwayGoalLongPress}
                            onClick={() => {
                              if (awayGoalSuppressClickRef.current) {
                                awayGoalSuppressClickRef.current = false;
                                return;
                              }
                              if (!isClockRunning) {
                                setSaveError(goalBlockedMessage);
                                return;
                              }
                              setAwayGoalPickId('');
                              setAwayGoalModalOpen(true);
                            }}
                          >
                            <span className="text-[clamp(1.9rem,9vw,3rem)] font-black tabular-nums leading-none sm:text-6xl">
                              {displayScoreAway}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={`flex flex-col items-center gap-1 ${SCOREBOARD_NO_SELECT}`}>
                        <div className="flex items-center justify-center motion-safe:transition-transform motion-safe:duration-300">
                          <span className={`text-center font-black leading-none text-white tabular-nums whitespace-nowrap drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)] ${matchIsFinished ? (finishedScoreHasTwoDigits ? 'text-[clamp(2.3rem,10vw,3.65rem)] sm:text-[4.25rem]' : 'text-[clamp(2.8rem,13vw,4.35rem)] sm:text-[5rem]') : 'text-[clamp(2.3rem,11vw,3.75rem)] sm:text-7xl'}`}>
                            {displayScoreHome}
                            <span className="mx-1.5 text-white/75 sm:mx-2">:</span>
                            {displayScoreAway}
                          </span>
                        </div>
                        {!matchIsFinished ? (
                          <span
                            className={`liveTimer inline-flex items-center justify-center rounded-full bg-red-600 px-4 py-1 font-mono text-base font-bold tabular-nums leading-none text-white shadow-[0_0_26px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] sm:text-lg ${SCOREBOARD_NO_SELECT}`}
                            aria-live="polite"
                          >
                            {formatClock(currentMatchSeconds)}
                          </span>
                        ) : null}
                      </div>
                    )}
                    {showPeriodScoreLine ? (
                      <p className={`mt-0.5 w-full text-center font-mono text-[9px] font-medium tabular-nums leading-none text-white/80 sm:text-[10px] ${SCOREBOARD_NO_SELECT}`}>
                        <span className="inline-block whitespace-nowrap tracking-[-0.01em]">{periodScoreLine}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className={`flex w-full min-w-0 max-w-[10rem] flex-col items-center justify-self-center ${SCOREBOARD_NO_SELECT}`}>
                    <LiveMatchLogoTile src={awayLogoSrc} liveGlow={false} size={matchIsFinished ? 'board' : 'boardSm'} />
                    <div className={`${matchIsFinished ? 'mt-2' : 'mt-1'} w-full px-0.5`}>
                      <MatchboardTeamNameLines parts={awayNameParts} align="center" tight={!matchIsFinished} />
                    </div>
                  </div>
                </div>
                {matchIsFinished ? (
                  <FinishedMatchScorers
                    scorers={finishedOwnScorers}
                    ownGoals={sides.isOwnTeamHome ? displayScoreHome : displayScoreAway}
                  />
                ) : null}
                {matchIsFinished && finishedMatchVenue ? (
                  <div className="mt-3 flex min-h-11 items-center gap-2 border-t border-white/10 px-1 pt-2.5 text-[14px] font-semibold text-white/68">
                    <MapPin className="h-5 w-5 shrink-0 text-red-400" strokeWidth={2} aria-hidden />
                    <span className="min-w-0 truncate">{finishedMatchVenue}</span>
                  </div>
                ) : null}
              </div>

              {matchRow?.status === 'live' && !matchIsFinished && (fairPlayRuleActivatable || fairPlayExtraPlayerId) ? (
                <div className="relative z-[1] border-t border-white/10 px-2 py-1 sm:px-2.5">
                  <div
                    className={[
                      'rounded-xl border px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md sm:px-2.5',
                      fairPlayMustRemoveExtra
                        ? 'border-red-500/45 bg-gradient-to-br from-red-950/55 to-black/70'
                        : fairPlayExtraPlayerId
                          ? 'border-amber-500/40 bg-gradient-to-br from-amber-950/40 to-black/65'
                          : 'border-amber-400/35 bg-gradient-to-br from-yellow-950/35 to-black/60',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-1.5">
                      <span className="shrink-0 text-base leading-none" aria-hidden>
                        {fairPlayMustRemoveExtra ? '🔴' : fairPlayExtraPlayerId ? '🟠' : '🟡'}
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-white/85">
                          {fairPlayMustRemoveExtra
                            ? 'Ein Spieler muss vom Feld'
                            : fairPlayExtraPlayerId
                              ? 'FairPlay-Zusatzspieler aktiv'
                              : 'FairPlay-Regel aktiv'}
                        </p>
                        <p className="text-[11px] font-semibold leading-snug text-white/95">
                          {fairPlayMustRemoveExtra
                            ? 'Nur noch 3 Tore Unterschied — Feldspieler wählen'
                            : fairPlayExtraPlayerId
                              ? `${mobileLineupName(fairPlayExtraDisplayName)} als Zusatzspieler am Feld`
                              : '4 Tore Rückstand — Zusatzspieler möglich'}
                        </p>
                      </div>
                    </div>
                    {canControlLiveMatch ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {fairPlayExtraPlayerId ? (
                          <button
                            type="button"
                            onClick={openFairPlayRemoveSheet}
                            className={`min-h-9 w-full rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-bold active:scale-[0.98] sm:text-xs ${
                              fairPlayMustRemoveExtra
                                ? 'border-red-400/55 bg-red-950/55 text-red-50'
                                : 'border-white/20 bg-black/40 text-white'
                            }`}
                          >
                            {fairPlayMustRemoveExtra ? 'Spieler entfernen' : 'Zusatzspieler entfernen'}
                          </button>
                        ) : null}
                        {!fairPlayExtraPlayerId && fairPlayRuleActivatable ? (
                          <button
                            type="button"
                            onClick={openFairPlayExtraSheet}
                            className="min-h-9 w-full rounded-lg border border-amber-400/50 bg-amber-950/60 px-2.5 py-1.5 text-center text-[11px] font-bold text-amber-50 active:scale-[0.98] sm:text-xs"
                          >
                            + Zusatzspieler
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {tournamentDecision.shootout && (!canControlLiveMatch || spectatorView || matchIsFinished) ? (
                <div className="relative z-[1] px-3 pb-2">
                  <TournamentShootout shootout={tournamentDecision.shootout} home={stadiumHomeDisplay}
                    away={stadiumAwayDisplay} finished={matchIsFinished} />
                </div>
              ) : null}

              {!spectatorView && canControlLiveMatch ? (
                <div
                  className={[
                    'relative z-[1] mt-0 space-y-2.5 border-t bg-black/55 px-3 py-3 backdrop-blur-md sm:space-y-3 sm:px-4',
                    mainTab === 'lineup'
                      ? 'border-white/10 shadow-none'
                      : 'border-red-500/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_-12px_32px_rgba(220,38,38,0.12)]',
                  ].join(' ')}
                >
                  {renderTrainerClockActionRow()}

                  {goalUndoOffer ? (
                    <div
                      className={`flex items-center justify-between gap-2 rounded-xl border border-red-400/45 bg-gradient-to-r from-red-950/95 to-black/90 px-3 py-2 shadow-[0_0_18px_rgba(220,38,38,0.22)] transition-all duration-300 ${
                        goalUndoToastClosing ? 'scale-[0.98] opacity-0' : 'scale-100 opacity-100'
                      }`}
                      role="status"
                    >
                      <p className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-tight text-white">
                        <span className="font-black text-red-200">Rückgängig</span>
                        <span className="text-white/85">
                          {' '}
                          · Tor für{' '}
                          {goalUndoOffer.side === 'home'
                            ? stadiumHomeDisplay || 'Heim'
                            : stadiumAwayDisplay || 'Gast'}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => void undoLastGoal()}
                        className="shrink-0 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white active:scale-[0.98]"
                      >
                        ↶ Rückgängig
                      </button>
                    </div>
                  ) : null}

                  {!matchIsFinished && !isShootout ? (
                    <button
                      type="button"
                      onClick={openWechselSheet}
                      className={liveSecondaryAction}
                    >
                      <ArrowLeftRight className="h-4 w-4 text-red-300" aria-hidden />
                      Wechsel
                    </button>
                  ) : null}

                  {!matchIsFinished && !hasClockStarted && effectiveMatchId ? (
                    <Link
                      to={withMatchCenterEvent(`${basePath}/match-preparation?matchId=${encodeURIComponent(effectiveMatchId)}`, centerEventId)}
                      className={liveSecondaryAction}
                    >
                      <ClipboardList className="h-4 w-4 text-red-300" aria-hidden />
                      Vorbereitung bearbeiten
                    </Link>
                  ) : null}

                  {matchIsFinished && !calendarFinalized && !importedTournamentEnd ? (
                    <button
                      type="button"
                      onClick={() => setSpielAbschlussOpen(true)}
                      className={`${mbSpielEndeReady} !min-h-12 !h-auto`}
                    >
                      <span aria-hidden>🏆</span>
                      Spiel abschließen
                    </button>
                  ) : null}

                  {matchIsFinished && tournamentNavContext && mainTab !== 'overview' ? (
                    <TournamentNextMatchWorkflowCta
                      context={tournamentNavContext}
                      audience="trainer"
                      phase="after_finish"
                      className="pt-1"
                      planSyncBusy={tournamentPlanSyncBusy}
                      planSyncStatus={tournamentPlanSyncStatus}
                      onRefreshPlan={() => {
                        setTournamentPlanSyncBusy(true);
                        setTournamentPlanSyncStatus('Nächste Runde wird aktualisiert …');
                        void (async () => {
                          try {
                            const syncRes = await syncOfficialPlanAfterTournamentMatchFinish(
                              effectiveMatchId,
                            );
                            if (syncRes.ok) {
                              setTournamentPlanSyncStatus('Turnierplan aktualisiert');
                            } else {
                              setTournamentPlanSyncStatus(
                                'Aktualisierung fehlgeschlagen — lokal behalten',
                              );
                            }
                            const refreshed = await fetchTournamentMatchNavigationContext(
                              effectiveMatchId,
                              { afterCurrentMatch: true },
                            );
                            if (refreshed) setTournamentNavContext(refreshed);
                          } catch {
                            setTournamentPlanSyncStatus(
                              'Aktualisierung fehlgeschlagen — lokal behalten',
                            );
                          } finally {
                            setTournamentPlanSyncBusy(false);
                            window.setTimeout(() => setTournamentPlanSyncStatus(null), 3500);
                          }
                        })();
                      }}
                    />
                  ) : null}
                </div>
              ) : null}

              {saveError ? (
                <p
                  className="border-t border-white/10 bg-black/80 px-[15px] py-2 text-center text-xs font-medium text-amber-400"
                  role="alert"
                >
                  {saveError}
                </p>
              ) : null}
            </div>
          )}

          {canControlLiveMatch && tournamentNavContext && matchRow?.status === 'live' && !isShootout && !fairPlayExtraPlayerId && effectiveMatchId ? (
            <TournamentBlockControl key={effectiveMatchId} matchId={effectiveMatchId} seconds={currentMatchSeconds} running={isRunning} current={liveReplayState.slotsBySlot} squad={squadPlayerIds} name={id=>rosterById.get(id)?.name ?? 'Spieler'} busy={subSaving} onApply={applyTournamentBlock} basePath={basePath}/>
          ) : null}

          {spectatorLiveHub ? (
            <section aria-label="Spielverlauf live" className="mx-auto mt-2 max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-black/55">
              <div className="flex items-center justify-between gap-2 px-3 py-1">
                <h2 className="flex min-w-0 items-center gap-2 text-sm font-bold text-white">
                  <Radio className="h-4 w-4 shrink-0 text-red-400" aria-hidden />
                  Spielverlauf
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEventsFilter('all');
                    setMainTab('events');
                  }}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-xs font-semibold text-red-200 hover:bg-white/10"
                >
                  Zum Liveticker <span className="ml-1" aria-hidden>›</span>
                </button>
              </div>
              {spectatorTickerGroups.length ? (
                <ul className="border-t border-white/10 px-1.5 py-1">
                  {spectatorTickerGroups.map((group, index) =>
                    renderTrainerTickerMinuteGroup(group, index, spectatorTickerGroups.length),
                  )}
                </ul>
              ) : (
                <p className="border-t border-white/10 px-3 py-3 text-sm text-white/65">
                  Noch keine Spielereignisse erfasst.
                </p>
              )}
            </section>
          ) : null}

          {mainTab === 'hub' ? (
            <nav
              className={`${spectatorView ? hubNavSpectator : hubNavTrainer} ${compactLiveHub ? `mx-auto pb-2 ${spectatorView ? 'max-w-xl' : 'max-w-2xl'}` : matchIsFinished ? 'mt-3 pb-[var(--app-bottomnav-pad)] lg:pb-4' : 'pb-[calc(170px+env(safe-area-inset-bottom,0px))]'}`}
              aria-label="Live Hub"
            >
              <button type="button" className={`${hubNavBtn} !justify-start gap-3 !rounded-[18px] !px-4 text-left ${matchIsFinished ? '!min-h-[98px]' : spectatorView ? '' : '!min-h-[68px] sm:!min-h-[76px]'}`} onClick={() => setMainTab('overview')}>
                <FileText className={`${matchIsFinished ? 'h-8 w-8' : 'h-6 w-6'} shrink-0 text-red-400`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={`block font-bold text-white ${matchIsFinished ? 'text-base' : 'text-sm'}`}>Übersicht</span>
                  <span className={`block font-medium text-white/48 ${matchIsFinished ? 'mt-1 text-xs' : 'text-[10px]'}`}>Spielbericht</span>
                </span>
              </button>
              <button type="button" className={`${hubNavBtn} !justify-start gap-3 !rounded-[18px] !px-4 text-left ${matchIsFinished ? '!min-h-[98px]' : spectatorView ? '' : '!min-h-[68px] sm:!min-h-[76px]'}`} onClick={() => setMainTab('lineup')}>
                <Shirt className={`${matchIsFinished ? 'h-8 w-8' : 'h-6 w-6'} shrink-0 text-red-400`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={`block font-bold text-white ${matchIsFinished ? 'text-base' : 'text-sm'}`}>Aufstellung</span>
                  <span className={`block font-medium text-white/48 ${matchIsFinished ? 'mt-1 text-xs' : 'text-[10px]'}`}>Formation</span>
                </span>
              </button>
              {!spectatorLiveHub ? <button type="button" className={`${hubNavBtn} !justify-start gap-3 !rounded-[18px] !px-4 text-left ${matchIsFinished ? '!min-h-[98px]' : spectatorView ? '' : '!min-h-[68px] sm:!min-h-[76px]'}`} onClick={() => setMainTab('events')}>
                <Radio className={`${matchIsFinished ? 'h-8 w-8' : 'h-6 w-6'} shrink-0 text-red-400`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={`block font-bold text-white ${matchIsFinished ? 'text-base' : 'text-sm'}`}>Liveticker</span>
                  <span className={`block font-medium text-white/48 ${matchIsFinished ? 'mt-1 text-xs' : 'text-[10px]'}`}>Spielverlauf</span>
                </span>
              </button> : null}
              {!spectatorView ? (
                <button type="button" className={`${hubNavBtn} !justify-start gap-3 !rounded-[18px] !px-4 text-left ${matchIsFinished ? '!min-h-[98px]' : spectatorView ? '' : '!min-h-[68px] sm:!min-h-[76px]'}`} onClick={() => setMainTab('time')}>
                  <BarChart3 className={`${matchIsFinished ? 'h-8 w-8' : 'h-6 w-6'} shrink-0 text-red-400`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold text-white ${matchIsFinished ? 'text-base' : 'text-sm'}`}>Statistik</span>
                    <span className={`block font-medium text-white/48 ${matchIsFinished ? 'mt-1 text-xs' : 'text-[10px]'}`}>Einsatzzeiten</span>
                  </span>
                </button>
              ) : null}
              {matchIsFinished && effectiveMatchId && matchRow?.team_season_id ? (
                <button type="button" className={`${hubNavBtn} col-span-2 !justify-start gap-3 !rounded-[18px] !px-4 text-left !min-h-[98px]`} onClick={() => setMainTab('videos')}>
                  <Clapperboard className="h-8 w-8 shrink-0 text-red-400" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-white">Videos</span>
                    <span className="mt-1 block text-xs font-medium text-white/48">Highlights · Spielszenen · Analyse</span>
                  </span>
                </button>
              ) : null}

              {openGoalBackfill}
              {tournamentPlanLink}
            </nav>
          ) : mainTab !== 'lineup' && mainTab !== 'videos' ? (
            <div className={liveModuleBackBar} aria-label="Zurück zum Live Hub">
              <button
                type="button"
                onClick={() => setMainTab('hub')}
                className="inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-[22px] border border-white/[0.08] bg-[rgba(12,12,16,0.88)] px-3 py-2 text-sm font-semibold text-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-md transition hover:border-[rgba(255,75,92,0.2)] hover:text-white active:scale-[0.98]"
              >
                <span aria-hidden>←</span>
                <span>Livespiel</span>
              </button>
              {mainTab === 'events' ? tournamentPlanLink : null}
            </div>
          ) : null}
        </div>
      </header>

      <div
        ref={liveScrollRef}
        className={`relative min-h-0 overscroll-y-contain [-webkit-overflow-scrolling:touch] ${layoutShell} ${
          mainTab === 'hub'
            ? 'hidden'
            : mainTab === 'lineup'
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden !px-0 !py-0 md:px-0 md:py-0 lg:px-0'
              : mainTab === 'events'
                ? 'flex min-h-0 flex-1 flex-col overflow-hidden px-2 pt-2 pb-[calc(92px+env(safe-area-inset-bottom,0px))] md:px-4 md:pt-4 lg:px-5'
                : 'flex-1 overflow-y-auto px-2 py-3 pt-2 pb-[calc(140px+env(safe-area-inset-bottom,0px))] md:px-4 md:py-4 lg:px-5'
        }`}
      >
        {mainTab === 'videos' && effectiveMatchId && matchRow?.team_season_id && (
          <MatchVideosPanel
            onBack={() => setMainTab('hub')}
            matchId={effectiveMatchId}
            teamSeasonId={matchRow.team_season_id}
            canManage={canControlLiveMatch}
            demoMode={isDemo}
            matchInfo={{
              homeTeam: stadiumHomeDisplay,
              awayTeam: stadiumAwayDisplay,
              homeLogoUrl: homeLogoSrc,
              awayLogoUrl: awayLogoSrc,
              ageGroup: matchTeamSeason?.age_group,
              matchType: matchTypeDisplay,
              date: kickoffDateTime.date === 'Noch offen' ? undefined : kickoffDateTime.date,
              periodScore: showPeriodScoreLine ? periodScoreLine : undefined,
              score: matchIsFinished && eventIsHome != null ? `${displayScoreHome}:${displayScoreAway}` : undefined,
              location: matchRow.location,
            }}
          />
        )}
        {mainTab === 'overview' && (
          <div className={canControlLiveMatch ? 'space-y-2' : 'space-y-4'}>
            {!isDemo && effectiveMatchId && matchRow?.team_season_id && (
              <MatchHeadToHead matchId={effectiveMatchId} teamSeasonId={matchRow.team_season_id} ownTeamName={cleanTeamDisplayName(ownLogoName)} opponentName={opponentDisplayName} ownLogoSrc={ownLogoSrc} opponentLogoSrc={opponentLogoSrc} canManage={canControlLiveMatch} />
            )}
            {tournamentNavContext?.nextSlot ? (
              <TournamentNextMatchWorkflowCta
                context={tournamentNavContext}
                audience={canControlLiveMatch ? 'trainer' : 'audience'}
                phase={matchIsFinished ? 'after_finish' : hasClockStarted ? 'during_live' : 'before_first'}
                planSyncBusy={tournamentPlanSyncBusy}
                planSyncStatus={tournamentPlanSyncStatus}
              />
            ) : matchIsFinished && tournamentNavContext ? (
              <TournamentNextMatchWorkflowCta
                context={tournamentNavContext}
                audience={canControlLiveMatch ? 'trainer' : 'audience'}
                phase="after_finish"
                planSyncBusy={tournamentPlanSyncBusy}
                planSyncStatus={tournamentPlanSyncStatus}
                onRefreshPlan={
                  canControlLiveMatch
                    ? () => {
                        setTournamentPlanSyncBusy(true);
                        setTournamentPlanSyncStatus('Nächste Runde wird aktualisiert …');
                        void (async () => {
                          try {
                            const syncRes = await syncOfficialPlanAfterTournamentMatchFinish(
                              effectiveMatchId,
                            );
                            if (syncRes.ok) {
                              setTournamentPlanSyncStatus('Turnierplan aktualisiert');
                            } else {
                              setTournamentPlanSyncStatus(
                                'Aktualisierung fehlgeschlagen — lokal behalten',
                              );
                            }
                            const refreshed = await fetchTournamentMatchNavigationContext(
                              effectiveMatchId,
                              { afterCurrentMatch: true },
                            );
                            if (refreshed) setTournamentNavContext(refreshed);
                          } catch {
                            setTournamentPlanSyncStatus(
                              'Aktualisierung fehlgeschlagen — lokal behalten',
                            );
                          } finally {
                            setTournamentPlanSyncBusy(false);
                            window.setTimeout(() => setTournamentPlanSyncStatus(null), 3500);
                          }
                        })();
                      }
                    : undefined
                }
              />
            ) : null}
            {canControlLiveMatch ? (
              <>
                <section>
                  <h2 className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-gray-300">Spielinfo</h2>
                  <div className={`grid grid-cols-2 gap-2 px-3 py-2 ${liveCardShell} border-red-500/15 sm:grid-cols-4`}>
                    <div className="rounded-lg border border-white/10 bg-black/35 px-2 py-1.5">
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">Abschnitt</p>
                      <p className="mt-0.5 truncate text-xs font-medium text-gray-200">{periodDisplayLine}</p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/35 px-2 py-1.5">
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">Laufzeit</p>
                      <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-[#ef4444]">
                        {formatClock(currentMatchSeconds)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/35 px-2 py-1.5">
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">Am Feld</p>
                      <p className="mt-0.5 text-xs font-medium text-white">
                        {`${activePlayerIds.length}/7 aktiv`}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/35 px-2 py-1.5">
                      <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">Bank</p>
                      <p className="mt-0.5 text-xs font-medium text-white">{benchPlayers.length}</p>
                    </div>
                  </div>
                  {isPaused ? (
                    <p className="mt-1.5 rounded-lg border border-amber-400/25 bg-gradient-to-br from-amber-950/40 via-yellow-950/20 to-black/70 px-2.5 py-1.5 text-center text-[11px] font-semibold leading-snug text-amber-50/95 shadow-[0_0_20px_rgba(251,191,36,0.12),inset_0_1px_0_rgba(255,255,255,0.06)]">
                      <span aria-hidden className="mr-1">
                        ☕
                      </span>
                      Pause läuft – Zeit für Wechsel & Anpassungen.
                    </p>
                  ) : null}
                </section>
              </>
            ) : (
              <div className="space-y-1.5">
                <section>
                  <h2 className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">
                    Spielinfo
                  </h2>
                  <div className={`space-y-1.5 px-3 py-2 ${liveCardShell} border-red-500/15`}>
                    <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                        Datum
                      </span>
                      <span className="max-w-[65%] text-right text-xs font-medium text-white">{kickoffDateTime.date}</span>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                        Spielbeginn
                      </span>
                      <span className="max-w-[65%] text-right text-xs font-medium text-gray-200">{kickoffDateTime.time}</span>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Spielort</span>
                      <span className="max-w-[65%] text-right text-xs font-medium text-gray-200">
                        {matchRow?.location?.trim() || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Gegner</span>
                      <span className="max-w-[65%] text-right text-xs font-medium text-white">
                        {opponentDisplayName || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Wettbewerb</span>
                      <span className="max-w-[65%] text-right text-xs font-medium text-white">{matchTypeDisplay}</span>
                    </div>
                    {meetingAtDisplay ? (
                      <div className="flex justify-between gap-3">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Treffpunkt</span>
                        <span className="max-w-[65%] text-right text-xs font-medium text-white">{meetingAtDisplay}</span>
                      </div>
                    ) : (
                      <div className="flex justify-between gap-3">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Laufzeit</span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#ef4444]">
                          {formatClock(currentMatchSeconds)}
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {mainTab === 'lineup' && useSourceLineup && oefbSource.report ? <OefbLiveReport report={oefbSource.report} view="lineup" onBack={()=>setMainTab('hub')} /> : mainTab === 'lineup' && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-black">
            <div className="z-20 shrink-0 border-b border-white/[0.05] bg-black/95 backdrop-blur-md">
              <div className="overflow-x-auto px-2 pt-0 pb-0 pr-3 [-webkit-overflow-scrolling:touch] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex w-max min-w-full items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={lineupPanelView === 'live'}
                    onClick={() => {
                      clearSubstitutionToast();
                      setLineupPanelView('live');
                      setLineupPositionMode(false);
                      if (lineupScrollRef.current) lineupScrollRef.current.scrollTop = 0;
                    }}
                    className={dsLineupViewTabClass('live', lineupPanelView === 'live')}
                  >
                    {matchIsFinished ? 'ENDE' : 'LIVE'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={lineupPanelView === 'kickoff'}
                    onClick={() => {
                      clearSubstitutionToast();
                      setLineupPanelView('kickoff');
                      setLineupPositionMode(false);
                      setFormationSheetOpen(false);
                      if (lineupScrollRef.current) lineupScrollRef.current.scrollTop = 0;
                    }}
                    className={dsLineupViewTabClass('kickoff', lineupPanelView === 'kickoff')}
                  >
                    START
                  </button>
                  {canControlLiveMatch && lineupPanelView === 'live' && !matchIsFinished ? (
                    <>
                      <button
                        type="button"
                        disabled={matchIsFinished}
                        onClick={() => {
                          setLineupPositionMode(false);
                          setFormationSheetOpen(true);
                        }}
                        className={`${LINEUP_TRAINER_ACTION_BTN} min-w-[5.25rem] border-red-500/15 bg-red-950/25 text-white/72 shadow-none hover:border-red-500/25 hover:bg-red-950/35 hover:text-white/85`}
                      >
                        Formation
                      </button>
                      <button
                        type="button"
                        disabled={matchIsFinished}
                        title="Positionen auf dem Feld tauschen"
                        aria-pressed={lineupPositionMode}
                        onClick={() => setLineupPositionMode((v) => !v)}
                        className={[
                          LINEUP_TRAINER_ACTION_BTN,
                          'min-w-[4.4rem] shrink-0 px-3 text-[13px]',
                          lineupPositionMode
                            ? 'border-red-500/14 bg-black/38 text-white/76 shadow-[0_0_10px_rgba(220,38,38,0.10)]'
                            : 'border-white/[0.08] bg-black/28 text-white/58 hover:border-white/12 hover:bg-black/34 hover:text-white/72',
                        ].join(' ')}
                      >
                        POS
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
              <div className="border-t border-white/[0.05] px-2 py-1">
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    {lineupPanelView === 'kickoff' ? (
                      <div className="flex flex-col gap-1.5">
                        <p className={dsCardTitleClass()}>Startaufstellung</p>
                        <p className={dsMetaTextClass()}>
                          Aufstellung beim Anpfiff
                        </p>
                        <div className="flex gap-2 pt-1" role="group" aria-label="Darstellung der Startaufstellung">
                          {(['pitch', 'list'] as const).map((mode) => (
                            <button key={mode} type="button" aria-pressed={kickoffDisplayMode === mode}
                              onClick={() => {
                                setKickoffDisplayMode(mode);
                                if (lineupScrollRef.current) lineupScrollRef.current.scrollTop = 0;
                              }}
                              className={`rounded-full border px-4 py-1.5 text-xs font-bold ${kickoffDisplayMode === mode ? 'border-red-500 bg-red-900/50 text-white' : 'border-white/15 bg-white/5 text-white/65'}`}>
                              {mode === 'pitch' ? 'Spielfeld' : 'Liste'}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-0.5">
                        <p className="text-[15px] font-semibold leading-tight text-white/90">{matchIsFinished ? 'Endaufstellung' : 'Mannschaft am Feld'}</p>
                        <p className="text-[12px] leading-snug text-white/52">
                          {matchIsFinished ? 'Stand beim Abpfiff' : 'Stand jetzt im Spiel'} · {currentFieldPlayerCount} Spieler am Feld
                        </p>
                        {canControlLiveMatch && lineupPositionMode && !matchIsFinished ? (
                          <p className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-[12px] font-medium leading-snug text-amber-300/90">
                            <span aria-hidden className="mr-0.5">
                              ↔
                            </span>
                            2 Spieler antippen & tauschen
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearSubstitutionToast();
                      setMainTab('hub');
                    }}
                    className={LINEUP_HUB_TAB_BTN}
                    aria-label="Zurück zum Live Hub"
                  >
                    <span aria-hidden>←</span>
                    <span>Livespiel</span>
                  </button>
                </div>
              </div>
            </div>
            <div
              ref={lineupScrollRef}
              className="live-lineup-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-1.5 pt-0 [overflow-anchor:none] [-webkit-overflow-scrolling:touch] sm:px-2"
              style={{
                paddingBottom:
                  lineupPanelView === 'kickoff'
                    ? KICKOFF_LINEUP_SCROLL_BOTTOM_PAD
                    : LINEUP_CONTENT_SCROLL_BOTTOM_PAD,
              }}
            >
              {demo?.role === 'trainer' && <DemoFormationPreview sevenFormation={pitchFormationId}
                showActions={canControlLiveMatch && lineupPanelView === 'live' && !matchIsFinished}
                sevenPositionMode={lineupPositionMode}
                onSevenFormation={() => { setLineupPositionMode(false); setFormationSheetOpen(true); }}
                onSevenPositions={() => setLineupPositionMode(previous => !previous)} players={players} format={demoFormationFormat} onFormatChange={format => { setDemoFormationFormat(format); setLineupPositionMode(false); setFormationSheetOpen(false); }} />}
              {(!isDemo || demoFormationFormat === '7') && <>
              {lineupPanelView === 'kickoff' ? (
                kickoffSafeLineupRowsCount === 0 ? (
                  <p className="rounded-[20px] border border-transparent bg-gradient-to-br from-[#101012]/90 to-black px-3 py-4 text-[13px] text-white/55 shadow-[0_6px_24px_rgba(0,0,0,0.5),0_0_24px_rgba(224,33,41,0.06)] backdrop-blur-[2px]">
                    Zur Startaufstellung liegen noch keine Daten vor.
                  </p>
                ) : (
                  kickoffDisplayMode === 'pitch' && canRenderLivePitch ? (
                    <div className="mx-auto w-full max-w-xl pb-2">
                      <LineupFormationPitch
                        formationId={pitchFormationId}
                        displayMode="lineup-fullscreen"
                        slots={kickoffPitchSlots}
                        interactive={false}
                        className="w-full"
                        renderSlotContent={({ slot, label, playerId, isGk }) => {
                          if (!playerId) return null;
                          const player = rosterById.get(playerId) ?? null;
                          return <PitchPlayerMarker
                            lastName={mobileLineupName(player?.displayName ?? player?.name ?? 'Spieler')}
                            number={player?.number ?? '–'}
                            positionBadge={getPositionLabel(label) || '–'}
                            variant={isGk ? 'goalkeeper' : 'field'}
                            mode="pitch"
                            fullscreenLineup
                          />;
                        }}
                      />
                    </div>
                  ) : <ul className={`flex flex-col ${DS_LIST_GAP} pb-1`}>
                    <li className="sr-only">Startaufstellung, Snapshot vom Spielbeginn — Spielerliste</li>
                    {kickoffSafeLineupRows
                      .filter((row) => {
                        const n = String(row.display_name ?? '').trim();
                        return n.length > 0 && n !== '—';
                      })
                      .map((row) => {
                        const pos = String(row.rightLabel ?? '–').trim() || '–';
                        const name = String(row.display_name ?? '').trim() || '—';
                        const canOpenProfile = !String(row.id ?? '').startsWith('kickoff-');
                        return (
                          <li key={`kickoff-line-${row.slot}`} className="w-full">
                            <KickoffRosterPlayerCard
                              name={name}
                              positionShort={pos}
                              rosterPosition={row.position}
                              jerseyNumber={row.jersey_number}
                              avatarUrl={row.avatar_url}
                              variant="starter"
                              onClick={
                                canOpenProfile ? () => openKickoffPlayerProfile(String(row.id)) : undefined
                              }
                            />
                          </li>
                        );
                      })}
                  </ul>
                )
              ) : canRenderLivePitch ? (
                <>
                  <div className="mx-auto mb-0 w-full max-w-xl overflow-visible pb-1 sm:max-w-md sm:px-0.5">
                  <div className="relative">
                  <LineupFormationPitch
                  formationId={pitchFormationId}
                  displayMode="lineup-fullscreen"
                  slots={safeLineupSlots as Record<FieldSlotId, string | null>}
                  interactive={Boolean(canControlLiveMatch && lineupPositionMode && !matchIsFinished)}
                  onSlotTap={handleLineupPositionSlotTap}
                  emphasizedPlayerId={null}
                  slotHighlightBySlot={mainLineupPitchSlotHighlight}
                  className="w-full"
                  renderSlotContent={({ slot, label, playerId, isGk }) => {
                    if (!playerId) return null;
                    const player = rosterById.get(playerId) ?? null;
                    // Badge folgt der Session-player_id, nicht dem FP-Slot (position_swap-sicher).
                    const isFairPlayExtra =
                      Boolean(fairPlayExtraPlayerId) &&
                      String(fairPlayExtraPlayerId ?? '').trim() === String(playerId).trim();
                    const posLabel = slot === 'FP' ? 'FP' : getPositionLabel(label) || '–';
                    const rawName = (player?.displayName ?? player?.name ?? '').trim() || 'Spieler';
                    const shortName = (() => {
                      const s = mobileLineupName(rawName);
                      return s === '—' || !s ? 'Spieler' : s;
                    })();
                    const isPosSwapPick =
                      lineupPositionMode &&
                      (posSwapSlotA === slot || posSwapSlotB === slot) &&
                      Boolean(playerId) &&
                      !posSwapConfirmOpen;
                    return (
                      <div
                        className={[
                          'pointer-events-none relative flex w-full flex-col items-center justify-start gap-0 overflow-visible rounded-xl',
                          isPosSwapPick ? 'scale-[1.04]' : '',
                        ].join(' ')}
                      >
                        {isFairPlayExtra ? (
                          <span className="absolute -top-3 left-1/2 z-[3] -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300/70 bg-amber-950/90 px-1.5 py-px text-[7px] font-black uppercase tracking-[0.06em] text-amber-100">
                            Fairplay +1
                          </span>
                        ) : null}
                        {(() => {
                          const t = substitutionTransitionBySlot[slot];
                          const outgoingId = t?.outgoingPlayerId ?? null;
                          const incomingId = t?.incomingPlayerId ?? null;
                          const isIncoming = Boolean(incomingId && incomingId === playerId);
                          if (!outgoingId || !isIncoming || outgoingId === playerId) return null;
                          const outgoing = rosterById.get(outgoingId) ?? null;
                          const outName = mobileLineupName((outgoing?.name ?? 'Spieler').trim() || 'Spieler');
                          return (
                            <div className="absolute left-1/2 top-0 z-[2] -translate-x-1/2 animate-[liveSubOut_300ms_ease-out]">
                              <LeibchenJersey
                                lastName={outName}
                                number={outgoing?.number ?? '–'}
                                position={posLabel}
                                variant={isGk ? 'goalkeeper' : 'field'}
                                size="large"
                                pitchStyleBack
                                className="!h-[72px] !w-[58px] !opacity-70"
                              />
                            </div>
                          );
                        })()}
                        <div
                          className={[
                            'rounded-xl transition-all duration-300 ease-out',
                            substitutionTransitionBySlot[slot]?.incomingPlayerId === playerId
                              ? 'animate-[liveSubIn_300ms_ease-out]'
                              : 'translate-y-0 opacity-100',
                            isPosSwapPick ? 'ring-2 ring-amber-400/75' : '',
                            isFairPlayExtra ? 'ring-2 ring-amber-400/55' : '',
                          ].join(' ')}
                        >
                          <PitchPlayerMarker
                            lastName={shortName}
                            number={player?.number ?? '–'}
                            positionBadge={posLabel}
                            variant={isGk ? 'goalkeeper' : 'field'}
                            mode="pitch"
                            fullscreenLineup
                            emphasize={isPosSwapPick}
                          />
                        </div>
                      </div>
                    );
                  }}
                />
                  </div>
                  </div>
                </>
              ) : (
                <p className="rounded-xl border border-white/10 bg-black/25 px-3 py-4 text-sm text-white/55">
                  Mannschaft wird geladen …
                </p>
              )}

              <section
                className={[
                  'border-t border-white/[0.05] pb-2',
                  lineupPanelView === 'kickoff' ? 'mt-2 pt-2' : 'mt-0.5 pt-1',
                ].join(' ')}
              >
                <p
                  className={[
                    'font-bold uppercase',
                    lineupPanelView === 'kickoff'
                      ? 'mb-1 text-[11px] tracking-[0.12em] text-red-400/85'
                      : 'mb-1 text-[12px] tracking-[0.24em] text-white/60',
                  ].join(' ')}
                >
                  {lineupPanelView === 'kickoff' ? 'ERSATZ BEIM ANPFIFF' : 'ERSATZBANK'}
                </p>
                {lineupPanelView === 'kickoff' ? (
                  kickoffBenchRows.length === 0 ? (
                    <p className="text-[12px] text-white/45">Keine weiteren Spieler im Kader</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-2 pb-2 sm:grid-cols-3">
                      {kickoffBenchRows.map((row, idx) => {
                        const posLabel = getPositionLabel(row.position) || '–';
                        const fullBenchName = String(row.display_name || 'Spieler').trim() || 'Spieler';
                        const pid = String(row.id ?? '').trim();
                        return (
                          <li key={`kickoff-bench-row-${row.id || idx}`}>
                            <button type="button" disabled={!pid} onClick={pid ? () => openKickoffPlayerProfile(pid) : undefined}
                              className={`flex w-full flex-col items-center justify-start text-center disabled:cursor-default ${matchdayBenchTileClass()}`}>
                              <LeibchenJersey
                                lastName={mobileLineupName(fullBenchName)}
                                number={row.jersey_number ?? '–'}
                                position={posLabel}
                                variant={posLabel === 'TW' ? 'goalkeeper' : 'field'}
                                size="compact"
                                pitchStyleBack
                                className="!h-[3.28rem] !w-[2.55rem]"
                              />
                              <span className="mt-1.5 line-clamp-2 text-[11px] font-medium leading-snug text-white/85">{fullBenchName}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )
                ) : safeBenchRowsCount === 0 ? (
                  <p className="text-[12px] text-white/45">Keine Bankspieler</p>
                ) : (
                  <div className="overflow-x-auto pb-2 [-webkit-overflow-scrolling:touch] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="flex min-w-min flex-nowrap items-start gap-1.5 sm:gap-2">
                      {(Array.isArray(safeBenchRows) ? safeBenchRows : []).map((row, idx) => {
                        const posLabel = getPositionLabel(row.position) || '–';
                        const fullBenchName = String(row.display_name || row.name || 'Spieler').trim() || 'Spieler';
                        return (
                          <div
                            key={`live-bench-tile-${row.id || idx}`}
                            className={`w-[6.15rem] min-w-0 sm:w-[6.65rem] ${matchdayBenchTileClass()}`}
                          >
                            <LeibchenJersey
                              lastName={mobileLineupName(fullBenchName)}
                              number={row.jersey_number ?? row.number ?? '–'}
                              position={posLabel}
                              variant={posLabel === 'TW' ? 'goalkeeper' : 'field'}
                              size="compact"
                              pitchStyleBack
                              className="!h-[3.28rem] !w-[2.55rem] sm:!h-[3.62rem] sm:!w-[2.82rem]"
                            />
                            <span
                              className="mt-1.5 line-clamp-2 block w-full min-w-0 overflow-hidden px-0.5 text-center text-[11px] font-medium leading-snug text-white/85 [overflow-wrap:anywhere]"
                              title={fullBenchName}
                            >
                              {fullBenchName}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
              </>}
        {matchIsFinished && !isDemo && effectiveMatchId ? (
          <FinishedMatchAttendance key={effectiveMatchId} matchId={effectiveMatchId}
            players={roster.map(p => ({ id: p.id, name: p.name || 'Spieler' }))}
            benchIds={safeBenchRows.map(p => p.id).filter((id): id is string => Boolean(id))}
            canManage={canControlLiveMatch} onChanged={() => { void reloadLiveMatchState(); }} />
        ) : null}

            </div>
          </div>
        )}

        {mainTab === 'events' && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-1 pb-1 sm:px-2">
            {openGoalBackfill}
            {canRecordTimePenalty && (
              <button type="button" className="sz-club-event-action min-h-11 rounded-xl border font-bold" onClick={() => {
                setTimePenaltyPlayer('');
                setTimePenaltyDuration(String(timePenaltyDefault));
                setTimePenaltyError(null);
                setTimePenaltyOpen(true);
              }}>Zeitstrafe erfassen</button>
            )}
            {activeTimePenalties.map(event => {
              const remaining = event.timestamp + (event.penaltySeconds ?? 0) - currentMatchSeconds;
              return <div key={event.id} className="rounded-xl border border-amber-500/30 px-3 py-2 text-sm font-semibold text-amber-200">
                {rosterById.get(event.playerId ?? '')?.name ?? 'Spieler'} · Zeitstrafe noch {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
              </div>;
            })}
            <Modal open={timePenaltyOpen} onClose={() => { if (!timePenaltySaving) setTimePenaltyOpen(false); }} title="Zeitstrafe erfassen">
              <form className="space-y-3" onSubmit={saveTimePenalty}>
                <label className="block text-sm">Spieler
                  <select required value={timePenaltyPlayer} disabled={timePenaltySaving} onChange={event => setTimePenaltyPlayer(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-white/20 bg-zinc-950 px-3">
                    <option value="">Spieler wählen</option>
                    {penaltyPlayers.map(player => <option key={player.id} value={player.id}>{player.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm">Dauer (Min.)
                  <input required type="number" min="1" max="15" value={timePenaltyDuration} disabled={timePenaltySaving} onChange={event => setTimePenaltyDuration(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-white/20 bg-zinc-950 px-3" />
                </label>
                {!penaltyPlayers.length && <p className="text-sm text-white/65">Aktuell sind keine Spieler zur Auswahl verfügbar.</p>}
                {timePenaltyError && <p role="alert" className="text-sm text-red-300">{timePenaltyError}</p>}
                <button type="submit" disabled={timePenaltySaving || !timePenaltyPlayer} className="min-h-11 w-full rounded-xl bg-red-700 font-bold disabled:opacity-50">Zeitstrafe speichern</button>
              </form>
            </Modal>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/40 p-1" role="group" aria-label="Liveticker filtern">
              {(
                [
                  ['all', 'Alle'],
                  ['goals', 'Tore'],
                  ['subs', 'Wechsel'],
                  ['cards', 'Karten'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEventsFilter(key)}
                  aria-pressed={eventsFilter === key}
                  className={`min-h-[42px] rounded-lg px-1 py-1.5 text-[11px] font-bold tracking-tight transition-colors min-[380px]:text-xs ${
                    eventsFilter === key
                      ? 'bg-red-700 text-white'
                      : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {useSourceTicker && oefbSource.report ? <OefbLiveReport report={oefbSource.report} view="events" filter={eventsFilter} /> : oefbSource.loading && !events.length ? <p role="status" className="p-6 text-center text-white/60">ÖFB-Spielbericht wird geladen…</p> : oefbSource.error && !events.length ? <p role="status" className="p-6 text-center text-amber-200">{oefbSource.error}</p> : eventsFilter === 'cards' && trainerTickerGroups.length === 0 ? (
              <p className="rounded-2xl border border-amber-400/25 bg-amber-950/20 px-4 py-10 text-center text-sm font-medium leading-relaxed text-amber-100/90">
                Keine Karten erfasst.
              </p>
            ) : trainerTickerGroups.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-black/40 px-4 py-10 text-center text-sm text-zinc-400">
                Keine Einträge für diesen Filter.
              </p>
            ) : (
              <ul className="min-h-0 touch-pan-y overflow-y-auto overscroll-y-contain rounded-xl border border-zinc-600/25 bg-black/45 px-1.5 py-1 [-webkit-overflow-scrolling:touch] [scrollbar-gutter:stable] sm:px-2">
                {trainerTickerGroups.map((g, i, arr) => renderTrainerTickerMinuteGroup(g, i, arr.length))}
              </ul>
            )}
          </div>
        )}

        {mainTab === 'time' && (
          <div className="space-y-1.5">
            {isPaused ? (
              <p className="rounded-lg border border-amber-400/25 bg-gradient-to-br from-amber-950/45 via-yellow-950/22 to-black/75 px-2.5 py-2 text-center text-[12px] font-semibold leading-snug text-amber-50/95 shadow-[0_0_22px_rgba(251,191,36,0.14),inset_0_1px_0_rgba(255,255,255,0.06)]">
                <span aria-hidden className="mr-1">
                  ☕
                </span>
                Pause läuft – Zeit für Wechsel & Anpassungen.
              </p>
            ) : null}
            <section
              className={[
                'rounded-lg p-0.5',
                isPaused ? 'ring-2 ring-amber-300/35 ring-offset-1 ring-offset-black shadow-[0_0_24px_rgba(251,191,36,0.12)]' : '',
              ].join(' ')}
            >
              <div className="mb-0.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 px-0.5">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-gray-400">
                  Wechsel-Vorschläge
                </h2>
                {minimumPlaytimeEnabled ? (
                  <p className="text-[10px] font-medium text-white/45">
                    Spielzeit: {plannedMatchMinutes} min · Mindestspielzeit: {minimumPlaytimeMinutes} min
                  </p>
                ) : (
                  <p className="text-[10px] font-medium text-white/40">Spielzeit: {plannedMatchMinutes} min</p>
                )}
              </div>
              {minimumPlaytimeEnabled && urgentMinimumPlaytimeAlerts.length > 0
                ? urgentMinimumPlaytimeAlerts.slice(0, 2).map((alert) => (
                    <div
                      key={`min-urgent-${alert.id}`}
                      className={[
                        'mb-1 rounded-md border px-2.5 py-2',
                        alert.urgency === 'critical'
                          ? 'border-red-500/45 bg-red-950/35 shadow-[0_0_18px_rgba(220,38,38,0.15)]'
                          : 'border-amber-500/40 bg-amber-950/30 shadow-[0_0_14px_rgba(251,191,36,0.12)]',
                      ].join(' ')}
                    >
                      <p className="text-[11px] font-black uppercase tracking-wide text-red-200/95">
                        <span aria-hidden className="mr-0.5">
                          ⚠
                        </span>
                        Mindestspielzeit dringend
                      </p>
                      <p className="mt-1 text-[12px] font-bold leading-snug text-white">
                        {alert.name} jetzt einwechseln
                      </p>
                      <p className="mt-0.5 text-[10px] leading-snug text-white/70">
                        {formatMinimumPlaytimeProgress(alert.playedMinutes, minimumPlaytimeMinutes)}
                        {' · '}
                        {formatMissingMinutesLabel(alert.missingSeconds)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setMainTab('time')}
                        className="mt-1.5 text-[10px] font-bold text-amber-200/95 underline decoration-amber-500/40 underline-offset-2"
                      >
                        Statistik ansehen
                      </button>
                    </div>
                  ))
                : minimumPlaytimeEnabled && belowMinimumPlaytimeCount > 0 ? (
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-1 rounded-md border border-amber-500/30 bg-amber-950/25 px-2 py-1">
                      <p className="text-[10px] font-semibold leading-snug text-amber-100/95">
                        <span aria-hidden className="mr-0.5">
                          ⚠
                        </span>
                        {belowMinimumPlaytimeCount}{' '}
                        {belowMinimumPlaytimeCount === 1 ? 'Spieler' : 'Spieler'} unter Mindestspielzeit
                      </p>
                      <button
                        type="button"
                        onClick={() => setMainTab('time')}
                        className="shrink-0 text-[10px] font-bold text-amber-200/95 underline decoration-amber-500/40 underline-offset-2"
                      >
                        Statistik ansehen
                      </button>
                    </div>
                  ) : minimumPlaytimeEnabled && (matchRow?.status === 'live' || matchIsFinished) ? (
                    <div className="mb-1 rounded-md border border-emerald-500/25 bg-emerald-950/20 px-2 py-1">
                      <p className="text-[10px] font-semibold leading-snug text-emerald-100/90">
                        <span aria-hidden className="mr-0.5">
                          ✅
                        </span>
                        Alle Mindestspielzeiten erreicht
                      </p>
                    </div>
                  ) : null}
              <div className="space-y-1">
                {matchRow?.status !== 'live' && !matchIsFinished ? (
                  <p className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center text-[12px] text-white/55">
                    Wechselvorschläge sind ab Anpfiff verfügbar.
                  </p>
                ) : substitutionSuggestions.length > 0 ? (
                  <>
                    {(subSuggestionsExpanded ? substitutionSuggestions : substitutionSuggestions.slice(0, 2)).map(
                      (sug) => (
                        <div
                          key={`sub-sug-${sug.outId}-${sug.inId}`}
                          className="rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                        >
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
                            <p className="min-w-0 text-[12px] font-bold leading-tight text-white">
                              <span className="font-normal text-white/50">Raus</span> {sug.outName}
                              <span className="ml-1 font-mono text-[11px] font-semibold tabular-nums text-red-400/90">
                                {formatClock(sug.outSec)}
                              </span>
                            </p>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0">
                            <p className="min-w-0 text-[12px] font-bold leading-tight text-white">
                              <span className="font-normal text-white/50">Rein</span> {sug.inName}
                              <span className="ml-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-400/90">
                                {formatClock(sug.inSec)}
                              </span>
                            </p>
                          </div>
                          {sug.reason === 'minimum_playtime' ? (
                            <>
                              {isMinimumPlaytimeUrgent(sug.inUrgency) ? (
                                <p
                                  className={`mt-1 text-[10px] font-black uppercase tracking-wide ${
                                    sug.inUrgency === 'critical' ? 'text-red-300/95' : 'text-amber-200/95'
                                  }`}
                                >
                                  {sug.inUrgency === 'critical' ? 'Kritisch' : 'Dringend'}
                                </p>
                              ) : null}
                              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-amber-200/90">
                                Grund: Mindestspielzeit
                              </p>
                              <p className="text-[10px] leading-snug text-white/55">
                                {sug.inName}:{' '}
                                {formatMinimumPlaytimeProgress(
                                  getMinimumPlaytimePlayerStatus(sug.inSec, minimumPlaytimeMinutes).playedMinutes,
                                  minimumPlaytimeMinutes,
                                )}
                                {(() => {
                                  const miss = getMinimumPlaytimePlayerStatus(sug.inSec, minimumPlaytimeMinutes)
                                    .missingSeconds;
                                  const lbl = formatMissingMinutesLabel(miss);
                                  return lbl ? (
                                    <>
                                      <br />
                                      <span className="text-amber-200/85">{lbl}</span>
                                      <span className="text-white/45">
                                        {' '}
                                        · Priorität{' '}
                                        {isMinimumPlaytimeUrgent(sug.inUrgency) ? 'dringend' : 'hoch'}
                                      </span>
                                    </>
                                  ) : null;
                                })()}
                              </p>
                              {isMinimumPlaytimeUrgent(sug.inUrgency) ? (
                                <p className="mt-0.5 text-[10px] font-semibold text-red-200/90">
                                  Jetzt einwechseln, sonst Mindestspielzeit gefährdet.
                                </p>
                              ) : null}
                            </>
                          ) : (
                            <p className="mt-0.5 text-[10px] leading-snug text-white/40">Mehr Spielzeit für Bankspieler</p>
                          )}
                          <button
                            type="button"
                            disabled={matchIsFinished}
                            onClick={() => openWechselSheetWithPreset(sug.outId, sug.inId)}
                            className="mt-1 flex h-10 w-full items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-950/35 text-[11px] font-bold text-emerald-100/95 transition-colors hover:border-emerald-400/50 hover:bg-emerald-900/30 disabled:opacity-35"
                          >
                            Vorschlag übernehmen
                          </button>
                        </div>
                      ),
                    )}
                    {substitutionSuggestions.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => setSubSuggestionsExpanded((v) => !v)}
                        className="flex h-9 w-full items-center justify-center rounded-md border border-white/10 bg-transparent text-[11px] font-semibold text-white/50 transition-colors hover:border-amber-400/25 hover:bg-white/[0.04] hover:text-amber-100/80"
                      >
                        {subSuggestionsExpanded ? 'Weniger anzeigen' : 'Weitere Vorschläge anzeigen'}
                      </button>
                    ) : null}
                  </>
                ) : (
                  <p className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center text-[12px] text-white/55">
                    Alle Spieler sind aktuell ausgeglichen.
                  </p>
                )}
              </div>
            </section>
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="text-[12px] font-black uppercase tracking-[0.16em] text-white">Spielerliste</h3>
              <span className="text-[11px] text-white/50">Effektive Spielzeit · ohne Pausen</span>
            </div>
            <ul className="space-y-2">
              {squadRosterForPlaytimeList.map((p) => {
                const sec = playtimes[p.id] ?? 0;
                const st = getPlaytimeStatus(sec, currentMatchSeconds, squadPlayerIds.length);
                const isFairPlayExtra =
                  Boolean(fairPlayExtraPlayerId) && String(fairPlayExtraPlayerId).trim() === p.id;
                const isActive = activePlayerIds.includes(p.id);
                const lowOnField = isActive && st === 'red';
                return (
                  <li
                    key={p.id}
                    className={[
                      'relative overflow-hidden rounded-2xl border px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
                      isActive
                        ? isFairPlayExtra
                          ? 'border-amber-400/45 bg-[linear-gradient(110deg,rgba(16,9,12,0.98),rgba(77,34,20,0.55))]'
                          : 'border-red-500/40 bg-[linear-gradient(110deg,rgba(12,10,14,0.98),rgba(83,15,27,0.48))]'
                        : 'border-white/12 bg-[linear-gradient(110deg,rgba(12,12,16,0.98),rgba(36,17,24,0.72))]',
                    ].join(' ')}
                  >
                    <div className="relative flex min-w-0 items-center gap-2.5">
                      <div className="h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-black/45 ring-1 ring-white/10">
                        <img
                          src={rosterById.get(p.id)?.cutoutUrl || rosterById.get(p.id)?.avatarUrl || (p.number === 1 || p.number === 21
                            ? '/avatars/player-placeholder-goalkeeper.png'
                            : '/avatars/player-placeholder.png')}
                          alt=""
                          className="h-full w-full object-cover object-top"
                          loading="lazy"
                        />
                      </div>
                      <span className="w-8 shrink-0 border-r border-red-400/35 pr-2 text-center text-xl font-black tabular-nums text-white">
                        {p.number || '–'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-extrabold leading-tight text-white">{p.name}</p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-white/35'}`} aria-hidden />
                          <span className={`h-2 w-2 shrink-0 rounded-full ${ampelDot(st)}`} aria-hidden />
                          <span className={`truncate text-[10px] font-extrabold uppercase tracking-[0.1em] ${isActive ? 'text-emerald-300' : 'text-white/55'}`}>
                            {isFairPlayExtra && isActive ? 'Am Feld · Zusatz' : isActive ? 'Am Feld' : 'Auf der Bank'}
                          </span>
                          {isFairPlayExtra ? <span className="rounded border border-amber-400/45 bg-amber-500/15 px-1 text-[9px] font-black text-amber-100">+1</span> : null}
                          {lowOnField ? <span className="text-[10px] font-bold text-amber-300">!</span> : null}
                        </div>
                      </div>
                      <span className={`shrink-0 font-mono text-[15px] font-bold tabular-nums ${isActive ? 'text-white' : 'text-white/60'}`}>
                        {formatClock(sec)}
                      </span>
                    </div>
                    <div className="ml-[5.625rem] min-w-0">
                      {minimumPlaytimeEnabled ? (
                        (() => {
                          const minSt = getMinimumPlaytimePlayerStatus(sec, minimumPlaytimeMinutes);
                          const urgency = getMinimumPlaytimeUrgency(
                            sec,
                            minimumPlaytimeMinutes,
                            remainingEffectiveMatchSec,
                          );
                          const missLbl = formatMissingMinutesLabel(minSt.missingSeconds);
                          const icon =
                            urgency === 'ok'
                              ? '✅'
                              : urgency === 'warning'
                                ? '⚠'
                                : urgency === 'urgent'
                                  ? '⚠'
                                  : '🔴';
                          const pct = Math.min(
                            100,
                            Math.round((minSt.playedSeconds / minimumPlaytimeRequiredSec) * 100),
                          );
                          const showSubstituteNow =
                            !isActive && isMinimumPlaytimeUrgent(urgency);
                          return (
                            <div className="mt-1 space-y-0.5">
                              <p
                                className={`text-[10px] font-semibold leading-snug ${
                                  urgency === 'ok'
                                    ? 'text-emerald-300/95'
                                    : urgency === 'warning'
                                      ? 'text-amber-200/90'
                                      : urgency === 'urgent'
                                        ? 'text-amber-300/95'
                                        : 'text-red-300/90'
                                }`}
                              >
                                {formatMinimumPlaytimeProgress(
                                  minSt.playedMinutes,
                                  minimumPlaytimeMinutes,
                                )}{' '}
                                {icon}
                              </p>
                              {missLbl ? (
                                <p className="text-[10px] text-white/50">{missLbl}</p>
                              ) : null}
                              {showSubstituteNow ? (
                                <p className="text-[10px] font-bold text-red-300/90">Jetzt einwechseln</p>
                              ) : null}
                              <div
                                className="h-1 w-full max-w-[120px] overflow-hidden rounded-full bg-white/10"
                                aria-hidden
                              >
                                <div
                                  className={`h-full rounded-full ${
                                    minSt.status === 'ok'
                                      ? 'bg-emerald-500/80'
                                      : minSt.status === 'warning'
                                        ? 'bg-amber-500/75'
                                        : 'bg-red-500/70'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      </div>
      </>
      ) : null}

      {canControlLiveMatch && formationSheetOpen ? (
        <div className="fixed inset-0 z-[9998] flex items-end justify-center">
          <button
            type="button"
            className="absolute inset-0 border-0 bg-black/78 backdrop-blur-md transition-opacity duration-200"
            onClick={closeFormationSheet}
            aria-label="Schließen"
          />
          <div
            className={[
              'relative flex w-full max-w-lg flex-col overflow-hidden rounded-t-[1.35rem] border border-white/10 border-b-0 bg-gradient-to-b from-zinc-950/98 via-black to-black text-white shadow-[0_-20px_60px_rgba(0,0,0,0.75),0_0_40px_rgba(220,38,38,0.08)] transition-all duration-200 sm:max-w-none',
              formationSheetChoices.length <= 4
                ? 'h-auto max-h-[min(92dvh,820px)]'
                : 'max-h-[min(90dvh,820px)] min-h-0',
            ].join(' ')}
            role="dialog"
            aria-modal="true"
            aria-labelledby="formation-sheet-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 pt-1.5 pb-0.5">
              <div className="mx-auto h-1 w-8 rounded-full bg-white/25" />
            </div>
            <div className="shrink-0 px-4 pb-1.5 pt-1 text-center">
              <h3 id="formation-sheet-title" className="text-[15px] font-black tracking-tight text-white">
                Formation ändern
              </h3>
              <p className="mt-0.5 truncate text-[10px] leading-tight text-white/45">
                {formationPendingId
                  ? 'Spieler bleiben erhalten — nur Positionen ändern sich.'
                  : fairPlayExtraPlayerId
                    ? '8 aktive Spieler bleiben auf den Slots erhalten.'
                    : '7 aktive Spieler bleiben auf den Slots erhalten.'}
              </p>
            </div>
            {formationPendingId ? (
              <div className="mx-4 mb-3 shrink-0 rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-950/40 to-black/80 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <p className="text-center text-[14px] font-black text-amber-100">Formation wechseln?</p>
                <p className="mt-1.5 text-center text-[12px] font-medium leading-snug text-white/75">
                  Alle {currentFieldPlayerCount} aktiven Spieler bleiben erhalten und werden bei
                  Bedarf auf die neuen Slot-Positionen abgebildet.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={formationSaving}
                    onClick={() => setFormationPendingId(null)}
                    className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-white/12 bg-zinc-900/90 text-sm font-semibold text-white/85 transition-all duration-200 hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-45"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="button"
                    disabled={formationSaving}
                    onClick={() => void confirmFormationChange()}
                    className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-amber-950 shadow-[0_0_18px_rgba(245,158,11,0.32)] transition-all duration-200 hover:bg-amber-400 active:scale-[0.99] disabled:opacity-45"
                  >
                    {formationSaving ? '…' : 'Übernehmen'}
                  </button>
                </div>
              </div>
            ) : null}
            <div
              className={[
                'flex shrink-0 flex-col px-4',
                formationSheetChoices.length > 4
                  ? 'min-h-0 flex-1 gap-2 overflow-y-auto overscroll-y-contain py-1 [-webkit-overflow-scrolling:touch]'
                  : 'gap-1.5 py-0.5',
              ].join(' ')}
            >
              {formationSheetChoices.map((id) => {
                const active = id === pitchFormationId;
                return (
                  <button
                    key={`formation-pick-${id}`}
                    type="button"
                    disabled={formationSaving}
                    onClick={() => requestFormationChange(id)}
                    className={[
                      'grid w-full min-h-[70px] shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl border px-2.5 py-[7px] text-left transition-all duration-200 active:scale-[0.99] disabled:opacity-45 sm:min-h-[72px]',
                      active
                        ? 'border-emerald-400/35 bg-gradient-to-r from-emerald-950/45 via-zinc-950/95 to-black shadow-[0_0_10px_rgba(16,185,129,0.12),inset_0_1px_0_rgba(255,255,255,0.05)] ring-1 ring-emerald-500/25'
                        : 'border-white/10 bg-gradient-to-r from-red-950/20 via-zinc-950/90 to-black hover:border-white/16 hover:bg-zinc-900/75',
                    ].join(' ')}
                  >
                    <MiniFormationPitchPreview formationId={id} active={active} />
                    <div className="min-w-0">
                      <p className="text-xl font-black tabular-nums leading-none tracking-tight text-white">
                        {id}
                      </p>
                      <p className="mt-1 text-[12px] font-medium leading-tight text-white/55">
                        {FORMATION_OPTION_LABELS[id]}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-center justify-center pl-0.5">
                      {active ? (
                        <>
                          <span
                            className="mb-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/12 shadow-[0_0_8px_rgba(16,185,129,0.22)]"
                            aria-hidden
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          </span>
                          <span className="text-[8px] font-extrabold uppercase tracking-[0.1em] text-emerald-300/90">
                            Aktiv
                          </span>
                        </>
                      ) : (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-base text-white/40"
                          aria-hidden
                        >
                          ›
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <footer
              className="mt-auto shrink-0 border-t border-white/10 bg-black/95 px-4 pt-1.5 backdrop-blur-md"
              style={{ paddingBottom: FORMATION_SHEET_FOOTER_PB }}
            >
              <button
                type="button"
                disabled={formationSaving}
                onClick={closeFormationSheet}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/12 bg-zinc-900/95 text-sm font-bold text-white/90 transition-all duration-200 hover:border-white/18 hover:bg-zinc-800 active:scale-[0.99] disabled:opacity-45"
              >
                Schließen
              </button>
            </footer>
          </div>
        </div>
      ) : null}

      {wechselScreenActive ? (
        <div
          className={WECHSEL_SCREEN_SHELL}
          style={{ top: WECHSEL_SHEET_TOP_OFFSET, bottom: WECHSEL_SHEET_BOTTOM_OFFSET }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wechsel-sheet-title"
        >
          <div aria-hidden className={dsPageAtmosphereAbsoluteClass()} />
          <div className="relative z-[1] flex min-h-0 flex-1 flex-col bg-[#080808]">
            <div className="sticky top-0 z-20 shrink-0 bg-[rgba(8,8,8,0.92)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-1 border-b border-transparent px-2 py-1 shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
              <h3 id="wechsel-sheet-title" className={`shrink-0 ${dsCardTitleClass()} text-base`}>
                Wechsel
              </h3>
              <div
                className={`${dsSegmentTrackClass()} h-8 min-h-8 max-w-[16rem] flex-1 sm:max-w-[16rem]`}
                role="tablist"
                aria-label="Aktion"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!lineupPositionMode}
                  onClick={() => {
                    setLineupPositionMode(false);
                    setSubSheetView('pitch');
                  }}
                  className={`${dsSegmentTabClass(!lineupPositionMode)} min-h-7 text-[10px] font-bold sm:text-[11px]`}
                >
                  Wechsel
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => {
                    setLineupPositionMode(false);
                    setFormationSheetOpen(true);
                  }}
                  className={`${dsSegmentTabClass(false)} min-h-7 text-[10px] font-bold sm:text-[11px]`}
                >
                  Formation
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lineupPositionMode}
                  onClick={() => {
                    setSubSheetView('pitch');
                    setLineupPositionMode(true);
                  }}
                  className={`${dsSegmentTabClass(lineupPositionMode)} min-h-7 text-[10px] font-bold sm:text-[11px]`}
                >
                  POS
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 border-b border-white/[0.07] px-2 py-0.5">
              <p className={`min-w-0 flex-1 truncate text-[10px] font-semibold leading-snug ${lineupPositionMode ? 'text-amber-200/95' : 'text-emerald-200/95'}`}>
                {lineupPositionMode
                  ? '2 Spieler am Feld antippen und Position tauschen'
                  : wechselSheetPickLabels.outLabel || wechselSheetPickLabels.inLabel
                    ? `Raus ${wechselSheetPickLabels.outLabel || '…'} → Rein ${wechselSheetPickLabels.inLabel || '…'}`
                    : 'Schritt 1: Raus wählen · Schritt 2: Rein wählen'}
              </p>
              {!lineupPositionMode ? (
                <button
                  type="button"
                  onClick={() => setSubSheetView((view) => (view === 'pitch' ? 'list' : 'pitch'))}
                  className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] font-bold text-white/65"
                >
                  {subSheetView === 'pitch' ? 'Liste' : 'Spielfeld'}
                </button>
              ) : null}
            </div>
            </div>

            <div
              className={[
                'flex min-h-0 min-w-0 flex-1 flex-col px-2 pb-0 pt-0.5',
                subSheetView === 'pitch'
                  ? 'overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]'
                  : 'overflow-hidden',
              ].join(' ')}
            >
              {subSheetView === 'list' && !lineupPositionMode ? (
                <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-hidden sm:gap-2">
                  <div className={`flex min-h-0 flex-1 flex-col gap-1 ${dsWechselColumnAmbientClass('out')}`}>
                    <p className="shrink-0 px-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-red-300/90">Raus · Feld · inkl. TW</p>
                    {substitutionFieldRows.length === 0 ? (
                      <p className="shrink-0 rounded-md border border-red-500/15 bg-black/50 px-1.5 py-1 text-[10px] text-white/45">
                        Keine Feldspieler.
                      </p>
                    ) : (
                      <div
                        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch] pr-0.5"
                        style={{ paddingBottom: WECHSEL_CONTENT_SCROLL_BOTTOM_PAD }}
                      >
                        <div className="flex flex-col gap-1">
                          {substitutionFieldRows.map((row) => {
                            const slot = row?.slot;
                            const pid =
                              slot && lineupSlotsForDisplay && typeof lineupSlotsForDisplay === 'object'
                                ? String(lineupSlotsForDisplay[slot] ?? '').trim()
                                : '';
                            if (!pid) return null;
                            // Badge folgt der Session-player_id, nicht dem FP-Slot.
                            const isFairPlayExtra =
                              Boolean(fairPlayExtraPlayerId) &&
                              String(fairPlayExtraPlayerId ?? '').trim() === pid;
                            const rosterP = rosterById.get(pid) ?? null;
                            const name = String(row?.display_name ?? rosterP?.name ?? 'Spieler').trim() || 'Spieler';
                            const jerseyName = mobileLineupName(name);
                            const slotBadge = isFairPlayExtra
                              ? 'FairPlay +1'
                              : String(row?.rightLabel ?? '–').trim() || '—';
                            const posLabel =
                              slot === 'FP' ? 'FP' : getPositionLabel(row.position) || slotBadge;
                            const num = rosterP?.number ?? row?.jersey_number ?? null;
                            const selected = subOutPlayerId === pid;
                            const recOut = Boolean(subRecommendedOutId && subRecommendedOutId === pid && !selected);
                            const isGk = slot !== 'FP' && (posLabel === 'TW' || slotBadge === 'TW');
                            return (
                              <button
                                key={isFairPlayExtra ? `sub-out-fairplay-${pid}` : `sub-out-${slot}-${pid}`}
                                type="button"
                                onClick={() => setSubOutPlayerId(pid)}
                                className={dsWechselPickRowClass({
                                  selected,
                                  recommended: recOut,
                                  side: 'out',
                                })}
                              >
                                <div className="pointer-events-none shrink-0">
                                  <LeibchenJersey
                                    lastName={jerseyName}
                                    number={num ?? '–'}
                                    position={posLabel}
                                    variant={isGk ? 'goalkeeper' : 'field'}
                                    size="compact"
                                    pitchStyleBack
                                    className={[
                                      '!h-[2.9rem] !w-[2.28rem] sm:!h-[3.1rem] sm:!w-[2.55rem]',
                                      isFairPlayExtra ? 'ring-1 ring-amber-400/55' : '',
                                    ].join(' ')}
                                  />
                                </div>
                                <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 pr-1">
                                  <p className={dsPlayerNameClass()}>{name}</p>
                                  <span
                                    className={[
                                      'inline-flex w-fit rounded-md border border-transparent px-1.5 py-px text-[8px] font-bold uppercase tracking-wide',
                                      isFairPlayExtra
                                        ? 'bg-amber-500/20 text-amber-100'
                                        : 'bg-[rgba(120,18,28,0.26)] text-[#FF8D98]',
                                    ].join(' ')}
                                  >
                                    {slotBadge}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={`flex min-h-0 flex-1 flex-col gap-1 ${dsWechselColumnAmbientClass('in')}`}>
                    <p className="shrink-0 px-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-emerald-300/90">Rein · Bank</p>
                    {substitutionBenchRows.length === 0 ? (
                      <p className="shrink-0 rounded-md border border-emerald-500/15 bg-black/50 px-1.5 py-1 text-[10px] text-white/45">
                        Keine Bankspieler.
                      </p>
                    ) : (
                      <div
                        className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch] pr-0.5"
                        style={{ paddingBottom: WECHSEL_CONTENT_SCROLL_BOTTOM_PAD }}
                      >
                        <div className="flex flex-col gap-1">
                          {substitutionBenchRows.map((row) => {
                            const pid = String(row?.id ?? '').trim();
                            if (!pid) return null;
                            const rosterP = rosterById.get(pid) ?? null;
                            const name = String(row?.display_name ?? rosterP?.name ?? 'Spieler').trim() || 'Spieler';
                            const jerseyName = mobileLineupName(name);
                            const posLabel = getPositionLabel(row.position) || '–';
                            const num = rosterP?.number ?? row?.jersey_number ?? null;
                            const selected = subInPlayerId === pid;
                            const recIn = Boolean(subRecommendedInId && subRecommendedInId === pid && !selected);
                            const isGk = posLabel === 'TW';
                            return (
                              <button
                                key={`sub-in-${pid}`}
                                type="button"
                                onClick={() => setSubInPlayerId(pid)}
                                className={dsWechselPickRowClass({
                                  selected,
                                  recommended: recIn,
                                  side: 'in',
                                })}
                              >
                                <div className="pointer-events-none shrink-0">
                                  <LeibchenJersey
                                    lastName={jerseyName}
                                    number={num ?? '–'}
                                    position={posLabel}
                                    variant={isGk ? 'goalkeeper' : 'field'}
                                    size="compact"
                                    pitchStyleBack
                                    className="!h-[2.9rem] !w-[2.28rem] sm:!h-[3.1rem] sm:!w-[2.55rem]"
                                  />
                                </div>
                                <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 pr-1">
                                  <p className={dsPlayerNameClass()}>{name}</p>
                                  <span className="inline-flex w-fit rounded-md border border-transparent bg-[rgba(16,16,20,0.88)] px-1.5 py-px text-[8px] font-bold uppercase tracking-wide text-[#9A9AA0]">
                                    Bank
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : !canRenderLivePitch ? (
                <p className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-center text-[10px] text-white/50">
                  Aufstellung wird geladen …
                </p>
              ) : (
                <>
                  <div className="mx-auto w-full max-w-md px-0.5">
                    <LineupFormationPitch
                          formationId={pitchFormationId}
                          slots={(safeLineupSlots ?? {}) as Record<FieldSlotId, string | null>}
                          interactive
                          onSlotTap={(slot) => {
                            if (lineupPositionMode) {
                              handleLineupPositionSlotTap(slot);
                              return;
                            }
                            const raw =
                              safeLineupSlots && typeof safeLineupSlots === 'object'
                                ? (safeLineupSlots as Record<FieldSlotId, string | null>)[slot]
                                : null;
                            const pid = String(raw ?? '').trim();
                            if (pid) setSubOutPlayerId(pid);
                          }}
                          slotHighlightBySlot={lineupPositionMode ? mainLineupPitchSlotHighlight : wechselPitchSlotHighlight}
                          emphasizedPlayerId={null}
                          renderSlotContent={({ slot: _slot, label, playerId, isGk }) => {
                            if (!playerId) return null;
                            const player = rosterById.get(playerId) ?? null;
                            const posLabel = getPositionLabel(label) || '–';
                            const rawName = (player?.displayName ?? player?.name ?? '').trim() || 'Spieler';
                            const shortName = (() => {
                              const s = mobileLineupName(rawName);
                              return s === '—' || !s ? 'Spieler' : s;
                            })();
                            const isOutPick = String(subOutPlayerId ?? '').trim() === String(playerId).trim();
                            const recOutPitch =
                              Boolean(subRecommendedOutId) &&
                              String(subRecommendedOutId ?? '').trim() === String(playerId).trim() &&
                              !isOutPick;
                            return (
                              <div
                                className={[
                                  'pointer-events-none relative flex w-full max-w-[min(22vw,5.25rem)] flex-col items-center rounded-lg transition-[transform,box-shadow] duration-200',
                                  isOutPick
                                    ? 'shadow-[0_0_22px_rgba(239,68,68,0.55),0_0_8px_rgba(239,68,68,0.35)]'
                                    : recOutPitch
                                      ? 'shadow-[0_0_14px_rgba(16,185,129,0.35)] ring-1 ring-emerald-400/45 rounded-lg'
                                      : '',
                                ].join(' ')}
                              >
                                <LeibchenJersey
                                  lastName={shortName}
                                  number={player?.number ?? '–'}
                                  position={posLabel}
                                  variant={isGk ? 'goalkeeper' : 'field'}
                                  size="compact"
                                  pitchStyleBack
                                  className={['sm:!h-[4.1rem] sm:!w-[3.25rem]', isOutPick ? 'ring-2 ring-red-500/70' : ''].join(
                                    ' ',
                                  )}
                                />
                                <span
                                  className="mt-0.5 w-full min-w-0 truncate rounded-md bg-black/85 px-1 py-0.5 text-center text-[10px] font-semibold leading-tight text-white shadow-sm ring-1 ring-white/15 sm:text-[11px]"
                                  title={rawName}
                                >
                                  {shortName}
                                </span>
                              </div>
                            );
                          }}
                          className="min-h-[11rem] max-h-[min(46dvh,28rem)] w-full sm:max-h-[min(48dvh,30rem)]"
                        />
                  </div>
                  {fairPlayExtraPlayerId &&
                  !Object.values(lineupSlotsForDisplay ?? {}).some(
                    (v) => String(v ?? '').trim() === String(fairPlayExtraPlayerId ?? '').trim(),
                  ) ? (
                    <div className="mx-auto mt-1 flex w-full max-w-md justify-center px-0.5">
                      {(() => {
                        const pid = fairPlayExtraPlayerId.trim();
                        const player = rosterById.get(pid) ?? null;
                        const rawName = (player?.displayName ?? player?.name ?? '').trim() || 'Spieler';
                        const shortName = mobileLineupName(rawName);
                        const selected = String(subOutPlayerId ?? '').trim() === pid;
                        const recOut =
                          Boolean(subRecommendedOutId) &&
                          String(subRecommendedOutId ?? '').trim() === pid &&
                          !selected;
                        return (
                          <button
                            type="button"
                            onClick={() => setSubOutPlayerId(pid)}
                            className={[
                              'flex min-w-[9.5rem] flex-col items-center rounded-xl border bg-black/45 px-2 py-1.5 transition-all active:scale-[0.98]',
                              selected
                                ? 'border-red-500 shadow-[0_0_18px_rgba(239,68,68,0.45)] ring-2 ring-red-500/65'
                                : recOut
                                  ? 'border-amber-400/55 shadow-[0_0_12px_rgba(251,191,36,0.28)] ring-1 ring-amber-400/45'
                                  : 'border-amber-400/35 hover:border-amber-300/55',
                            ].join(' ')}
                          >
                            <span className="mb-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-amber-200/90">
                              FairPlay +1 · Raus
                            </span>
                            <LeibchenJersey
                              lastName={shortName}
                              number={player?.number ?? '–'}
                              position="FP"
                              variant="field"
                              size="compact"
                              pitchStyleBack
                              className="!h-[3rem] !w-[2.35rem] ring-1 ring-amber-400/55"
                            />
                            <span className="mt-0.5 truncate text-[10px] font-semibold text-white">{shortName}</span>
                          </button>
                        );
                      })()}
                    </div>
                  ) : null}
                  {!lineupPositionMode ? <section
                    className="border-t border-white/[0.08] pt-1 transition-opacity duration-200"
                    style={{ paddingBottom: WECHSEL_PITCH_TAB_SCROLL_BOTTOM_PAD }}
                  >
                    <p className="mb-1 px-0.5 text-[9px] font-black uppercase tracking-[0.12em] text-emerald-300/90">
                      Bank
                    </p>
                    {substitutionBenchRows.length === 0 ? (
                      <p className="rounded-md border border-emerald-500/15 bg-black/50 px-1.5 py-1 text-[10px] text-white/45">
                        Keine Bankspieler.
                      </p>
                    ) : (
                      <div className="-mx-0.5 overflow-x-auto pb-0.5 [-webkit-overflow-scrolling:touch]">
                        <div className="flex min-w-min flex-nowrap items-start gap-2 px-0.5">
                          {substitutionBenchRows.map((row, idx) => {
                                const pid = String(row?.id ?? '').trim();
                                if (!pid) return null;
                                const name = String(row?.display_name ?? 'Spieler').trim() || 'Spieler';
                                const shortName = mobileLineupName(name);
                                const posLabel = getPositionLabel(row.position) || '–';
                                const num = row.jersey_number ?? row.number ?? '–';
                                const selected = subInPlayerId === pid;
                                const recInPitch =
                                  Boolean(subRecommendedInId) &&
                                  String(subRecommendedInId ?? '').trim() === pid &&
                                  !selected;
                                return (
                                  <button
                                    key={`sub-pitch-bench-${row.id || idx}`}
                                    type="button"
                                    onClick={() => setSubInPlayerId(pid)}
                                    title={name}
                                    className={[
                                      'flex w-[4.65rem] shrink-0 flex-col items-center rounded-xl border bg-black/35 px-1 py-1 transition-all active:scale-[0.98] sm:w-[5.1rem]',
                                      selected
                                        ? 'border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.48)] ring-2 ring-emerald-400/65'
                                        : recInPitch
                                          ? 'border-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.28)] ring-1 ring-emerald-400/45'
                                          : 'border-white/14 hover:border-emerald-500/38',
                                    ].join(' ')}
                                  >
                                    <LeibchenJersey
                                      lastName={shortName}
                                      number={num}
                                      position={posLabel}
                                      variant={posLabel === 'TW' ? 'goalkeeper' : 'field'}
                                      size="compact"
                                      pitchStyleBack
                                      className="!h-[3.25rem] !w-[2.55rem] sm:!h-[3.55rem] sm:!w-[2.8rem]"
                                    />
                                    <span className="mt-0.5 w-full min-w-0 truncate text-center text-[10px] font-bold leading-tight text-white sm:text-[11px]">
                                      {shortName}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                  </section> : null}
                </>
              )}
            </div>

            <footer
              className="sticky bottom-0 z-30 shrink-0 border-t border-transparent bg-[rgba(8,8,8,0.92)] px-2 pt-1 backdrop-blur-xl shadow-[0_-10px_36px_rgba(0,0,0,0.42)]"
              style={{ paddingBottom: WECHSEL_SCREEN_FOOTER_PB }}
            >
              <div className="flex flex-row gap-2">
                <button
                  type="button"
                  disabled={subSaving || posSwapSaving}
                  onClick={closeWechselSheet}
                  className={`flex min-h-[48px] flex-1 items-center justify-center px-2 text-[11px] font-bold ${dsSecondaryCtaClass()}`}
                >
                  Zurück zum Livespiel
                </button>
                {!lineupPositionMode ? <button
                  type="button"
                  disabled={
                    subSaving ||
                    posSwapSaving ||
                    !String(subOutPlayerId ?? '').trim() ||
                    (!fairPlaySubOutOnly &&
                      (!String(subInPlayerId ?? '').trim() ||
                        String(subOutPlayerId ?? '').trim() === String(subInPlayerId ?? '').trim()))
                  }
                  onClick={() => void confirmSubstitution()}
                  className={`flex min-h-[48px] flex-1 items-center justify-center px-1 text-[11px] font-bold ${dsPrimaryCtaClass()}`}
                >
                  {subSaving
                    ? '…'
                    : fairPlaySubOutOnly
                      ? 'FairPlay beenden'
                      : wechselSheetPickLabels.outLabel && wechselSheetPickLabels.inLabel
                      ? (() => {
                          const s = `${wechselSheetPickLabels.outLabel} → ${wechselSheetPickLabels.inLabel}`;
                          return s.length <= 30 ? s : 'Wechsel bestätigen';
                        })()
                      : 'Wechsel bestätigen'}
                </button> : null}
              </div>
            </footer>
          </div>
        </div>
      ) : null}

      {posSwapConfirmOpen && posSwapSlotA && posSwapSlotB && canControlLiveMatch && !matchIsFinished ? (
        <div
          className="pointer-events-auto fixed inset-0 z-[10060] flex flex-col justify-end"
          style={{ paddingBottom: 'calc(120px + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            aria-label="Abbrechen"
            disabled={posSwapSaving}
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity disabled:opacity-60"
            onClick={() => {
              if (posSwapSaving) return;
              setPosSwapConfirmOpen(false);
              setPosSwapSlotA(null);
              setPosSwapSlotB(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-swap-confirm-title"
            className="relative z-[1] mx-auto mb-0 w-[min(100%,24rem)] rounded-2xl border border-red-500/40 bg-gradient-to-b from-zinc-950/98 via-zinc-950/95 to-black px-3 pb-4 pt-3 shadow-[0_0_32px_rgba(239,68,68,0.35),0_-12px_40px_rgba(0,0,0,0.75)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-white/18" />
            <h3
              id="pos-swap-confirm-title"
              className="text-center text-[13px] font-black uppercase tracking-[0.12em] text-white sm:text-sm"
            >
              Positionen tauschen?
            </h3>
            <p className="mt-2 text-center text-[13px] font-semibold leading-snug text-white/85 sm:text-[14px]">
              {posSwapConfirmLabels.a} ↔ {posSwapConfirmLabels.b}
            </p>
            <div className="mt-4 flex min-h-[48px] flex-row gap-2">
              <button
                type="button"
                disabled={posSwapSaving}
                onClick={() => {
                  setPosSwapConfirmOpen(false);
                  setPosSwapSlotA(null);
                  setPosSwapSlotB(null);
                }}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-white/14 bg-zinc-900/90 text-[12px] font-bold text-white/88 backdrop-blur-sm hover:bg-zinc-800 disabled:opacity-45"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={posSwapSaving || matchIsFinished}
                onClick={() => void confirmPositionSwap()}
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-red-600 px-2 text-[12px] font-black text-white shadow-[0_0_18px_rgba(220,38,38,0.5)] disabled:opacity-40"
              >
                {posSwapSaving ? '…' : 'Tauschen'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {canControlLiveMatch && fairPlayExtraSheetOpen && !matchIsFinished ? (
        <div
          className={FAIRPLAY_SHEET_OVERLAY}
          role="presentation"
          onClick={() => {
            if (fairPlayExtraSaving) return;
            closeFairPlayExtraSheet();
          }}
        >
          <div
            className="mx-auto flex w-full max-w-lg max-h-[min(70dvh,34rem)] flex-col overflow-y-auto rounded-t-2xl border border-amber-500/25 bg-gradient-to-b from-amber-950/45 via-black to-black text-white shadow-[0_-8px_40px_rgba(0,0,0,0.72)]"
            style={{ marginBottom: FAIRPLAY_SHEET_BOTTOM_OFFSET }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="fairplay-extra-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-1.5 h-1 w-8 shrink-0 rounded-full bg-amber-400/40" aria-hidden />
            <div className="shrink-0 border-b border-white/[0.07] px-3 py-1.5">
              <h3
                id="fairplay-extra-title"
                className="text-[11px] font-black uppercase tracking-[0.14em] text-amber-200/95"
              >
                {fairPlayExtraPickId ? 'FairPlay bestätigen' : 'Zusatzspieler'}
              </h3>
              {!fairPlayExtraPickId ? (
                <p className="mt-0.5 text-[12px] font-medium text-white/55">Spieler von der Bank wählen</p>
              ) : null}
            </div>
            {fairPlayExtraPickId ? (
              <>
                <div className="shrink-0 px-3 py-2.5">
                  <p className="text-center text-[15px] font-bold leading-snug text-white">
                    {mobileLineupName(rosterById.get(fairPlayExtraPickId)?.name ?? 'Spieler')}
                  </p>
                  <p className="mt-1 text-center text-[12px] font-medium leading-snug text-white/65">
                    als Zusatzspieler am Feld einsetzen?
                  </p>
                </div>
                <footer
                  className="sticky bottom-0 z-10 shrink-0 border-t border-amber-500/20 bg-black/95 px-3 pt-2 backdrop-blur-md"
                  style={{ paddingBottom: LIVE_SHEET_FOOTER_SAFE_PB }}
                >
                  <button
                    type="button"
                    disabled={fairPlayExtraSaving}
                    onClick={() => void runPersistFairPlayExtraOn()}
                    className="flex min-h-[52px] w-full touch-manipulation items-center justify-center rounded-xl border border-amber-300/55 bg-amber-500 text-[15px] font-black text-black shadow-[0_0_20px_rgba(245,158,11,0.35)] active:scale-[0.99] disabled:opacity-45"
                  >
                    {fairPlayExtraSaving ? '…' : 'Zusatzspieler einsetzen'}
                  </button>
                  <button
                    type="button"
                    disabled={fairPlayExtraSaving}
                    onClick={() => setFairPlayExtraPickId(null)}
                    className="mt-2 flex min-h-[44px] w-full touch-manipulation items-center justify-center rounded-xl border border-white/14 bg-zinc-900/90 text-sm font-bold text-white/88 active:scale-[0.99] disabled:opacity-45"
                  >
                    Zurück zur Auswahl
                  </button>
                </footer>
              </>
            ) : (
              <div
                className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 py-1.5 [-webkit-overflow-scrolling:touch]"
                style={{ paddingBottom: FAIRPLAY_SHEET_LIST_BOTTOM_PAD }}
              >
                {benchPlayers.length === 0 ? (
                  <p className="py-4 text-center text-sm text-white/50">Keine Bankspieler.</p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {benchPlayers.map((p) => {
                      const shortName = mobileLineupName(p.name);
                      const posLabel = getPositionLabel(p.position ?? '') || '–';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setFairPlayExtraPickId(p.id)}
                          className="flex min-h-[64px] items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-2 py-2 text-left transition-transform active:scale-[0.99]"
                        >
                          <div className="pointer-events-none shrink-0">
                            <LeibchenJersey
                              lastName={shortName === '—' || !shortName ? 'Spieler' : shortName}
                              number={p.number ?? '–'}
                              position={posLabel}
                              variant="field"
                              size="compact"
                              pitchStyleBack
                              className="!h-[3.2rem] !w-[2.55rem]"
                            />
                          </div>
                          <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {canControlLiveMatch && fairPlayRemoveSheetOpen && fairPlayExtraPlayerId && !matchIsFinished ? (
        <div
          className={FAIRPLAY_SHEET_OVERLAY}
          role="presentation"
          onClick={() => {
            if (fairPlayRemoveSaving) return;
            closeFairPlayRemoveSheet();
          }}
        >
          <div
            className="relative z-[1] mx-auto flex w-full max-w-lg max-h-[min(70dvh,34rem)] flex-col overflow-y-auto rounded-t-2xl border border-red-500/35 bg-gradient-to-b from-red-950/40 via-black to-black text-white shadow-[0_-8px_40px_rgba(0,0,0,0.72)]"
            style={{ marginBottom: FAIRPLAY_SHEET_BOTTOM_OFFSET }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="fairplay-remove-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-1.5 h-1 w-8 shrink-0 rounded-full bg-red-400/40" aria-hidden />
            <div className="shrink-0 border-b border-white/[0.07] px-3 py-1.5">
              <h3
                id="fairplay-remove-title"
                className="text-[11px] font-black uppercase tracking-[0.14em] text-red-300/95"
              >
                {fairPlayRemovePickId ? 'Entfernen bestätigen' : 'Spieler vom Feld'}
              </h3>
              {!fairPlayRemovePickId ? (
                <p className="mt-0.5 text-[12px] font-medium text-white/55">
                  {fairPlayMustRemoveExtra
                    ? 'Ein Spieler muss vom Feld — Zusatzspieler darf bleiben'
                    : 'Feldspieler wählen, der auf die Bank geht'}
                </p>
              ) : null}
            </div>
            {fairPlayRemovePickId ? (
              <>
                <div className="shrink-0 px-3 py-2.5">
                  <p className="text-center text-[15px] font-bold leading-snug text-white">
                    {mobileLineupName(rosterById.get(fairPlayRemovePickId)?.name ?? 'Spieler')}
                  </p>
                  <p className="mt-1 text-center text-[12px] font-medium leading-snug text-white/65">
                    {String(fairPlayRemovePickId).trim() === String(fairPlayExtraPlayerId ?? '').trim()
                      ? 'Zusatzspieler verlässt das Feld (7/7)'
                      : 'verlässt das Feld — Zusatzspieler bleibt am Feld'}
                  </p>
                </div>
                <footer
                  className="sticky bottom-0 z-10 shrink-0 border-t border-red-500/20 bg-black/95 px-3 pt-2 backdrop-blur-md"
                  style={{ paddingBottom: LIVE_SHEET_FOOTER_SAFE_PB }}
                >
                  <button
                    type="button"
                    disabled={fairPlayRemoveSaving}
                    onClick={() => void runPersistFairPlayExtraOff()}
                    className="flex min-h-[52px] w-full touch-manipulation items-center justify-center rounded-xl bg-red-600 text-[15px] font-black text-white shadow-[0_0_20px_rgba(220,38,38,0.4)] active:scale-[0.99] disabled:opacity-40"
                  >
                    {fairPlayRemoveSaving ? '…' : 'Vom Feld nehmen'}
                  </button>
                  <button
                    type="button"
                    disabled={fairPlayRemoveSaving}
                    onClick={() => setFairPlayRemovePickId(null)}
                    className="mt-2 flex min-h-[44px] w-full touch-manipulation items-center justify-center rounded-xl border border-white/14 bg-zinc-900/90 text-sm font-bold text-white/88 active:scale-[0.99] disabled:opacity-45"
                  >
                    Zurück zur Auswahl
                  </button>
                </footer>
              </>
            ) : (
              <div
                className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 py-1.5 [-webkit-overflow-scrolling:touch]"
                style={{ paddingBottom: FAIRPLAY_SHEET_LIST_BOTTOM_PAD }}
              >
                {fairPlayRemoveFieldRows.length === 0 ? (
                  <p className="py-4 text-center text-sm text-white/50">Keine Feldspieler.</p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {fairPlayRemoveFieldRows.map((p) => {
                      const shortName = mobileLineupName(p.name);
                      const posLabel = getPositionLabel(p.position ?? '') || '–';
                      const isExtra = String(p.id).trim() === String(fairPlayExtraPlayerId ?? '').trim();
                      return (
                        <button
                          key={`fairplay-remove-pick-${p.id}`}
                          type="button"
                          onClick={() => setFairPlayRemovePickId(p.id)}
                          className="flex min-h-[64px] items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-2 py-2 text-left transition-transform active:scale-[0.99]"
                        >
                          <div className="pointer-events-none shrink-0">
                            <LeibchenJersey
                              lastName={shortName === '—' || !shortName ? 'Spieler' : shortName}
                              number={p.number ?? '–'}
                              position={posLabel}
                              variant="field"
                              size="compact"
                              pitchStyleBack
                              className="!h-[3.2rem] !w-[2.55rem]"
                            />
                          </div>
                          <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">
                            {p.name}
                            {isExtra ? (
                              <span className="ml-1 text-[10px] font-semibold text-amber-300/90">FairPlay +1</span>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {homeGoalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm"
          role="presentation"
          onClick={() => setHomeGoalModalOpen(false)}
        >
          <div
            className="max-h-[85vh] overflow-y-auto rounded-t-3xl border border-white/10 bg-[#141414] px-4 pb-8 pt-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <h3 className="text-center text-lg font-bold">Tor {stadiumHomeDisplay}</h3>
            <p className="mt-1 text-center text-sm text-white/50">{pickScorerFromSquad && sides.isOwnTeamHome ? 'Wer hat das Tor geschossen?' : 'Tor auswählen und bestätigen'}</p>

            <div className="mt-5">
              <p className="mb-2 text-xs font-bold uppercase text-emerald-400/90">{pickScorerFromSquad ? 'Kader' : 'Am Feld'}</p>
              <div className="flex flex-wrap gap-2">
                {(sides.isOwnTeamHome ? ownScorerCandidates : []).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pickScorerFromSquad ? void saveGoalFromPicker('home', p.id) : setHomeGoalPickId(p.id)}
                    className={`min-h-[48px] min-w-[100px] flex-1 rounded-xl px-3 py-2 text-sm font-bold ${
                      homeGoalPickId === p.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/10 text-white active:bg-white/20'
                    }`}
                  >
                    {p.number || '–'} {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button type="button" aria-pressed={homeGoalPickId === '__own_goal__'} onClick={() => setHomeGoalPickId('__own_goal__')} className="min-h-12 rounded-xl border border-amber-400/30 px-3 py-2 font-bold text-amber-200">Eigentor</button>
              {(!sides.isOwnTeamHome || pickScorerFromSquad) ? <button type="button" aria-pressed={homeGoalPickId === '__unknown__'} onClick={() => pickScorerFromSquad ? void saveGoalFromPicker('home', '__unknown__') : setHomeGoalPickId('__unknown__')} className="min-h-12 rounded-xl border border-white/20 px-3 py-2 font-bold">Tor ohne Torschützen</button> : null}
              {homeGoalPickId === '__own_goal__' ? <p className="text-sm text-white/65">Zählt für {stadiumHomeDisplay} · kein persönlicher Torerfolg.</p> : null}
            </div>

            <button
              type="button"
              disabled={!homeGoalPickId || !isClockRunning}
              onClick={() => void saveGoalFromPicker('home', homeGoalPickId)}
              className="mt-6 flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-emerald-600 text-lg font-bold text-white disabled:opacity-35 active:scale-[0.99]"
            >
              Tor bestätigen
            </button>
            <button
              type="button"
              onClick={() => setHomeGoalModalOpen(false)}
              className="mt-3 w-full min-h-[48px] rounded-2xl border border-white/15 text-base font-semibold text-white/80"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {awayGoalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm"
          role="presentation"
          onClick={() => setAwayGoalModalOpen(false)}
        >
          <div
            className="max-h-[85vh] overflow-y-auto rounded-t-3xl border border-white/10 bg-[#141414] px-4 pb-8 pt-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
            <h3 className="text-center text-lg font-bold">Tor {stadiumAwayDisplay}</h3>
            <p className="mt-1 text-center text-sm text-white/50">{pickScorerFromSquad && !sides.isOwnTeamHome ? 'Wer hat das Tor geschossen?' : 'Tor auswählen und bestätigen'}</p>

            <div className="mt-5">
              <p className="mb-2 text-xs font-bold uppercase text-red-400/90">{pickScorerFromSquad ? 'Kader' : 'Am Feld'}</p>
              <div className="flex flex-wrap gap-2">
                {(!sides.isOwnTeamHome ? ownScorerCandidates : []).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pickScorerFromSquad ? void saveGoalFromPicker('away', p.id) : setAwayGoalPickId(p.id)}
                    className={`min-h-[48px] min-w-[100px] flex-1 rounded-xl px-3 py-2 text-sm font-bold ${
                      awayGoalPickId === p.id
                        ? 'bg-red-600 text-white'
                        : 'bg-white/10 text-white active:bg-white/20'
                    }`}
                  >
                    {p.number || '–'} {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button type="button" aria-pressed={awayGoalPickId === '__own_goal__'} onClick={() => setAwayGoalPickId('__own_goal__')} className="min-h-12 rounded-xl border border-amber-400/30 px-3 py-2 font-bold text-amber-200">Eigentor</button>
              {(!!sides.isOwnTeamHome || pickScorerFromSquad) ? <button type="button" aria-pressed={awayGoalPickId === '__unknown__'} onClick={() => pickScorerFromSquad ? void saveGoalFromPicker('away', '__unknown__') : setAwayGoalPickId('__unknown__')} className="min-h-12 rounded-xl border border-white/20 px-3 py-2 font-bold">Tor ohne Torschützen</button> : null}
              {awayGoalPickId === '__own_goal__' ? <p className="text-sm text-white/65">Zählt für {stadiumAwayDisplay} · kein persönlicher Torerfolg.</p> : null}
            </div>

            <button
              type="button"
              disabled={!awayGoalPickId || !isClockRunning}
              onClick={() => void saveGoalFromPicker('away', awayGoalPickId)}
              className="mt-6 flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-red-600 text-lg font-bold text-white disabled:opacity-35 active:scale-[0.99]"
            >
              Tor bestätigen
            </button>
            <button
              type="button"
              onClick={() => setAwayGoalModalOpen(false)}
              className="mt-3 w-full min-h-[48px] rounded-2xl border border-white/15 text-base font-semibold text-white/80"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {editingGoalEvent && (editingGoalEvent.type === 'goal' || editingGoalEvent.type === 'goal_away') ? (
        <div
          className="fixed inset-0 z-[10020] flex min-h-dvh flex-col justify-end bg-black/75 pt-[var(--app-header-offset)] backdrop-blur-sm"
          role="presentation"
          onClick={() => {
            if (!editingGoalSaving) setEditingGoalEvent(null);
          }}
        >
          <div
            className="flex h-full min-h-0 flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#141414] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-edit-title"
          >
            <div className="shrink-0 px-4 pb-3 pt-4">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
              <button
                type="button"
                disabled={editingGoalSaving}
                onClick={() => setEditingGoalEvent(null)}
                className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-black/35 px-3 text-sm font-bold text-white/85 disabled:opacity-40"
              >
                <span aria-hidden>←</span>
                Zurück zum Livespiel
              </button>
              <h3 id="goal-edit-title" className="text-center text-lg font-bold">Torschütze ändern</h3>
              <p className="mt-1 text-center text-sm text-white/50">
                {formatMinute(editingGoalEvent.timestamp)} · Tor{' '}
                {editingGoalEvent.type === 'goal' ? stadiumHomeDisplay : stadiumAwayDisplay}
              </p>
            </div>

            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain px-4 pb-4 [-webkit-overflow-scrolling:touch]">
              <button type="button" disabled={editingGoalSaving} aria-pressed={editingGoalScorerId === '__own_goal__'} onClick={() => setEditingGoalScorerId('__own_goal__')} className="mb-4 min-h-12 w-full rounded-xl border border-amber-400/30 px-3 py-2 font-bold text-amber-200">Eigentor</button>
              <p className="mb-2 text-xs font-bold uppercase text-red-400/90">Kader</p>
              <div className="flex flex-wrap gap-2">
                {roster.map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    disabled={editingGoalSaving}
                    onClick={() => setEditingGoalScorerId(player.id)}
                    className={`min-h-[48px] min-w-[100px] flex-1 rounded-xl px-3 py-2 text-sm font-bold ${
                      editingGoalScorerId === player.id
                        ? 'bg-red-600 text-white'
                        : 'bg-white/10 text-white active:bg-white/20'
                    }`}
                  >
                    {player.number || '–'} {player.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="shrink-0 border-t border-white/10 bg-black/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-3">
              {saveError ? (
                <p className="mb-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-center text-[11px] font-medium leading-snug text-amber-100">
                  {saveError}
                </p>
              ) : null}
              <button
                type="button"
                disabled={!editingGoalScorerId || editingGoalSaving}
                onClick={async () => {
                  if (!editingGoalScorerId || editingGoalSaving) return;
                  setEditingGoalSaving(true);
                  setSaveError(null);
                  const { error } = await updateGoalScorer(editingGoalEvent.id, editingGoalScorerId === '__own_goal__' ? '' : editingGoalScorerId, editingGoalScorerId === '__own_goal__');
                  if (error) {
                    setSaveError(error);
                    setEditingGoalSaving(false);
                    return;
                  }
                  setEvents((previous) =>
                    previous.map((event) =>
                      event.id === editingGoalEvent.id
                        ? { ...event, playerId: editingGoalScorerId === '__own_goal__' ? undefined : editingGoalScorerId, ownGoal: editingGoalScorerId === '__own_goal__' }
                        : event,
                    ),
                  );
                  if (effectiveMatchId) {
                    const feedResult = await ensureResultFeedPostForMatch(effectiveMatchId);
                    if (!feedResult.ok) {
                      setSaveError(`Torschütze geändert, Feed konnte nicht aktualisiert werden: ${feedResult.error}`);
                      setEditingGoalEvent(null);
                      setEditingGoalSaving(false);
                      return;
                    }
                  }
                  setEditingGoalEvent(null);
                  setEditingGoalSaving(false);
                }}
                className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-red-600 text-lg font-bold text-white disabled:opacity-35 active:scale-[0.99]"
              >
                {editingGoalSaving ? 'Wird gespeichert…' : 'Änderung speichern'}
              </button>
              <button
                type="button"
                disabled={editingGoalSaving}
                onClick={() => setEditingGoalEvent(null)}
                className="mt-2 min-h-[46px] w-full rounded-2xl border border-white/15 text-sm font-semibold text-white/80 disabled:opacity-40"
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingPositionSwapEvent?.type === 'position_swap' ? (
        <div className="fixed inset-0 z-[10020] flex min-h-dvh flex-col justify-end bg-black/80 pt-[var(--app-header-offset)] backdrop-blur-sm" role="presentation"
          onClick={() => { if (!editingPositionSwapSaving) setEditingPositionSwapEvent(null); }}>
          <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#141414] shadow-2xl"
            onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="position-swap-edit-title">
            <div className="shrink-0 px-4 pb-3 pt-4">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
              <button type="button" disabled={editingPositionSwapSaving} onClick={() => setEditingPositionSwapEvent(null)}
                className="mb-3 min-h-[44px] rounded-2xl border border-white/10 bg-black/35 px-3 text-sm font-bold text-white/85">← Zurück zum Livespiel</button>
              <h3 id="position-swap-edit-title" className="text-center text-lg font-bold">Positionswechsel korrigieren</h3>
            </div>
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain px-4 pb-4">
              <label htmlFor="position-swap-edit-minute" className="mb-2 block text-xs font-bold uppercase text-white/70">Spielminute</label>
              <input id="position-swap-edit-minute" type="number" inputMode="numeric" min={0} max={plannedMatchMinutes} step={1}
                value={editingPositionSwapMinute} disabled={editingPositionSwapSaving}
                onChange={(event) => setEditingPositionSwapMinute(event.target.value)}
                className="mb-4 min-h-[52px] w-full rounded-xl border border-white/15 bg-black/35 px-4 text-xl font-bold text-white" />
              {([['Spieler 1', editingPositionSwapFirstId, setEditingPositionSwapFirstId],
                 ['Spieler 2', editingPositionSwapSecondId, setEditingPositionSwapSecondId]] as const).map(([label, selected, select]) => (
                <section key={label} className="mb-4">
                  <p className="mb-2 text-xs font-bold uppercase text-white/70">{label} · am Feld</p>
                  <div className="grid grid-cols-2 gap-2">
                    {positionSwapEditPlayers.map((player) => (
                      <button key={`${label}-${player.id}`} type="button" disabled={editingPositionSwapSaving}
                        onClick={() => select(player.id)}
                        className={`min-h-[46px] rounded-xl border px-2 py-2 text-left text-xs font-bold ${selected === player.id
                          ? 'border-red-400 bg-red-700 text-white' : 'border-white/10 bg-white/[0.06] text-white/85'}`}>
                        {player.number || '–'} · {player.name}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <div className="shrink-0 border-t border-white/10 bg-black/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-3">
              {saveError ? <p className="mb-2 text-sm text-amber-200" role="alert">{saveError}</p> : null}
              <button type="button" disabled={editingPositionSwapSaving || !editingPositionSwapFirstId || !editingPositionSwapSecondId || editingPositionSwapFirstId === editingPositionSwapSecondId}
                onClick={() => void saveEditedPositionSwap()}
                className="min-h-[52px] w-full rounded-2xl bg-red-600 font-bold text-white disabled:opacity-35">
                {editingPositionSwapSaving ? 'Wird gespeichert…' : 'Änderung speichern'}
              </button>
              <button type="button" disabled={editingPositionSwapSaving} onClick={() => {
                if (window.confirm('Diesen Positionswechsel wirklich löschen?')) void deleteEditedPositionSwap();
              }} className="mt-2 min-h-[46px] w-full rounded-2xl border border-red-500/40 text-sm font-bold text-red-300 disabled:opacity-40">
                Positionswechsel löschen
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingSubstitutionEvent?.type === 'substitution' ? (
        <div
          className="fixed inset-0 z-[10020] flex min-h-dvh flex-col justify-end bg-black/80 pt-[var(--app-header-offset)] backdrop-blur-sm"
          role="presentation"
          onClick={() => {
            if (!editingSubstitutionSaving) setEditingSubstitutionEvent(null);
          }}
        >
          <div
            className="flex h-full min-h-0 flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#141414] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="substitution-edit-title"
          >
            <div className="shrink-0 px-4 pb-3 pt-4">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
              <button
                type="button"
                disabled={editingSubstitutionSaving}
                onClick={() => setEditingSubstitutionEvent(null)}
                className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-black/35 px-3 text-sm font-bold text-white/85 disabled:opacity-40"
              >
                <span aria-hidden>←</span>
                Zurück zum Livespiel
              </button>
              <h3 id="substitution-edit-title" className="text-center text-lg font-bold">
                Wechsel korrigieren
              </h3>
              <p className="mt-1 text-center text-sm text-white/50">
                Minute und Spieler korrigieren
              </p>
            </div>

            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-y-contain px-4 pb-4 [-webkit-overflow-scrolling:touch]">
              <section className="mb-4">
                <label
                  htmlFor="substitution-edit-minute"
                  className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-white/70"
                >
                  Spielminute
                </label>
                <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-black/35 px-4 py-3">
                  <input
                    id="substitution-edit-minute"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={plannedMatchMinutes}
                    step={1}
                    value={editingSubstitutionMinute}
                    disabled={editingSubstitutionSaving}
                    onChange={(event) => setEditingSubstitutionMinute(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-2xl font-black tabular-nums text-white outline-none disabled:opacity-50"
                    aria-describedby="substitution-edit-minute-hint"
                  />
                  <span className="shrink-0 text-sm font-bold text-white/55">Minute</span>
                </div>
                <p id="substitution-edit-minute-hint" className="mt-1.5 text-xs text-white/45">
                  Erlaubt: 0 bis {plannedMatchMinutes} Minuten
                </p>
              </section>

              <section>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-red-300/90">
                  Raus · Spieler am Feld
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {substitutionEditChoices.outgoing.map((player) => (
                    <button
                      key={`edit-sub-out-${player.id}`}
                      type="button"
                      disabled={editingSubstitutionSaving}
                      onClick={() => setEditingSubstitutionOutId(player.id)}
                      className={`min-h-[46px] rounded-xl border px-2.5 py-2 text-left text-[12px] font-bold leading-snug transition-colors ${
                        editingSubstitutionOutId === player.id
                          ? 'border-red-400/65 bg-red-700/80 text-white'
                          : 'border-white/10 bg-white/[0.06] text-white/85 active:bg-white/15'
                      }`}
                    >
                      <span className="mr-1 text-white/45">{player.number || '–'}</span>
                      {player.name}
                    </button>
                  ))}
                </div>
              </section>

              <section className="mt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-300/90">
                  Rein · Spieler auf der Bank
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {substitutionEditChoices.incoming.map((player) => (
                    <button
                      key={`edit-sub-in-${player.id}`}
                      type="button"
                      disabled={editingSubstitutionSaving}
                      onClick={() => setEditingSubstitutionInId(player.id)}
                      className={`min-h-[46px] rounded-xl border px-2.5 py-2 text-left text-[12px] font-bold leading-snug transition-colors ${
                        editingSubstitutionInId === player.id
                          ? 'border-emerald-400/65 bg-emerald-800/80 text-white'
                          : 'border-white/10 bg-white/[0.06] text-white/85 active:bg-white/15'
                      }`}
                    >
                      <span className="mr-1 text-white/45">{player.number || '–'}</span>
                      {player.name}
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className="shrink-0 border-t border-white/10 bg-black/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-3">
              {saveError ? (
                <p className="mb-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-center text-[11px] font-medium leading-snug text-amber-100">
                  {saveError}
                </p>
              ) : null}
              <p className="mb-3 truncate text-center text-[12px] font-semibold text-white/70">
                {editingSubstitutionMinute || '…'}' · Raus {rosterById.get(editingSubstitutionOutId)?.name ?? '…'} → Rein{' '}
                {rosterById.get(editingSubstitutionInId)?.name ?? '…'}
              </p>
              <button
                type="button"
                disabled={
                  !editingSubstitutionOutId ||
                  !editingSubstitutionInId ||
                  editingSubstitutionMinute === '' ||
                  editingSubstitutionOutId === editingSubstitutionInId ||
                  editingSubstitutionSaving
                }
                onClick={() => void saveEditedSubstitution()}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-red-600 text-base font-bold text-white disabled:opacity-35 active:scale-[0.99]"
              >
                {editingSubstitutionSaving ? 'Wird gespeichert…' : 'Änderung speichern'}
              </button>
              <button
                type="button"
                disabled={editingSubstitutionSaving}
                onClick={() => setEditingSubstitutionEvent(null)}
                className="mt-2 min-h-[46px] w-full rounded-2xl border border-white/15 text-sm font-semibold text-white/80 disabled:opacity-40"
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {pauseConfirmOpen && (
        <div
          className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto overscroll-y-contain bg-black/85 px-4 pt-[max(3rem,env(safe-area-inset-top,0px))] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm sm:py-6"
          role="presentation"
          onClick={() => {
            if (!pauseConfirmSaving) setPauseConfirmOpen(false);
          }}
        >
          <div
            className="my-auto flex w-full max-w-md max-h-[82dvh] flex-col overflow-hidden rounded-2xl border-2 border-emerald-700/55 bg-zinc-950 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-confirm-title"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <h3 id="pause-confirm-title" className="text-2xl font-black leading-tight tracking-tight text-white">
                Pause aktivieren?
              </h3>
              <p className="mt-2 text-[15px] font-medium leading-snug text-zinc-300 sm:text-base">
                Das aktuelle Drittel wird abgeschlossen und der Zwischenstand wird übernommen.
              </p>
            </div>
            <div
              className="sticky bottom-0 z-10 shrink-0 border-t border-white/[0.06] bg-zinc-950 px-4 pt-2.5 sm:px-5"
              style={{
                paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom, 0px) + 5.25rem))',
              }}
            >
              <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-stretch">
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl border border-white/12 bg-zinc-950 px-3 text-sm font-semibold text-zinc-300 shadow-none active:scale-[0.99] disabled:opacity-45"
                  disabled={pauseConfirmSaving}
                  onClick={() => setPauseConfirmOpen(false)}
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-emerald-700 to-emerald-950 px-3 text-sm font-black uppercase tracking-wide text-white shadow-[0_0_22px_rgba(16,185,129,0.28)] active:scale-[0.99] disabled:opacity-45"
                  disabled={pauseConfirmSaving}
                  onClick={() => void executeConfirmedPause()}
                >
                  {pauseConfirmSaving ? '…' : 'Pause aktivieren'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {endeConfirmOpen && (
        <div
          className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto overscroll-y-contain bg-black/85 px-4 pt-[max(3rem,env(safe-area-inset-top,0px))] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm sm:py-6"
          role="presentation"
          onClick={() => setEndeConfirmOpen(false)}
        >
          <div
            className="my-auto flex w-full max-w-md max-h-[82dvh] flex-col overflow-hidden rounded-2xl border-2 border-red-500/55 bg-zinc-950 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ende-match-title"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <h3 id="ende-match-title" className="text-2xl font-black leading-tight tracking-tight text-white">
                {isShootout ? 'Entscheidungsschießen beenden?' : 'Spiel beenden?'}
              </h3>
              <p className="mt-2 text-[15px] font-medium leading-snug text-zinc-300 sm:text-base">
                {isDemo
                  ? 'Das Demo-Spiel wird lokal abgeschlossen. Es werden keine echten Daten veröffentlicht. Anschließend kannst du Spielzeiten auswerten.'
                  : (
                    <>
                      Die Uhr stoppt, der Live-Modus endet und der Endstand wird gespeichert. Anschließend kannst du den Kalender-Termin mit{' '}
                      <span className="font-semibold text-white">Spiel abschließen</span> abschließen.
                    </>
                  )}
              </p>
              {tournamentNavContext && !isShootout && matchRow?.status === 'live' && displayScoreHome === displayScoreAway ? (
                <div className="mt-4 space-y-2">
                  {!tournamentDecision.extraTime ? (
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="text-xs font-semibold text-white/75">
                        Verlängerung (Min.)
                        <input type="number" min={1} max={30} step={1} value={extraTimeMinutes}
                          onChange={event => setExtraTimeMinutes(event.target.value)}
                          className="mt-1 block min-h-11 w-24 rounded-lg border border-white/15 bg-black px-2 text-base text-white" />
                      </label>
                      <button type="button" className="min-h-11 rounded-lg border border-white/15 px-3 text-sm font-bold"
                        disabled={decisionSaving || !Number.isInteger(Number(extraTimeMinutes)) || Number(extraTimeMinutes) < 1 || Number(extraTimeMinutes) > 30}
                        onClick={() => void saveTournamentDecision({
                          extraTime: { startSecond: currentMatchSeconds, minutes: Number(extraTimeMinutes) }, shootout: null,
                        }, true)}>
                        Verlängerung starten
                      </button>
                    </div>
                  ) : null}
                  <button type="button" className="min-h-11 w-full rounded-lg border border-white/15 px-3 text-sm font-bold"
                    disabled={decisionSaving}
                    onClick={() => void saveTournamentDecision({ ...tournamentDecision, shootout: { home: 0, away: 0, attempts: [] } })}>
                    Entscheidungsschießen starten
                  </button>
                  {saveError ? <p role="alert" className="text-sm text-amber-400">{saveError}</p> : null}
                </div>
              ) : null}
            </div>
            <div
              className="sticky bottom-0 z-10 shrink-0 border-t border-white/[0.06] bg-zinc-950 px-4 pt-2.5 sm:px-5"
              style={{
                paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom, 0px) + 5.25rem))',
              }}
            >
              <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-stretch">
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl border border-white/12 bg-zinc-950 px-3 text-sm font-semibold text-zinc-300 shadow-none active:scale-[0.99]"
                  onClick={() => setEndeConfirmOpen(false)}
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-red-600 to-red-950 px-3 text-sm font-black uppercase tracking-wide text-white shadow-[0_0_22px_rgba(220,38,38,0.38)] active:scale-[0.99]"
                  disabled={decisionSaving || (isShootout && tournamentDecision.shootout?.home === tournamentDecision.shootout?.away)}
                  onClick={() => {
                    if (minimumPlaytimeEnabled && belowMinimumPlaytimeCount > 0) {
                      setEndeConfirmOpen(false);
                      setMinPlaytimeEndWarnOpen(true);
                      return;
                    }
                    setEndeConfirmOpen(false);
                    void persistMatchEndWithoutCalendar();
                  }}
                >
                  Ende
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {minPlaytimeEndWarnOpen && (
        <div
          className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto overscroll-y-contain bg-black/85 px-4 pt-[max(3rem,env(safe-area-inset-top,0px))] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm sm:py-6"
          role="presentation"
          onClick={() => setMinPlaytimeEndWarnOpen(false)}
        >
          <div
            className="my-auto flex w-full max-w-md max-h-[82dvh] flex-col overflow-hidden rounded-2xl border-2 border-amber-500/50 bg-zinc-950 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="min-playtime-end-title"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <h3 id="min-playtime-end-title" className="text-xl font-black leading-tight tracking-tight text-white">
                <span aria-hidden className="mr-1">
                  ⚠
                </span>
                Mindestspielzeit nicht erreicht
              </h3>
              <p className="mt-2 text-[15px] font-medium leading-snug text-zinc-300">
                {belowMinimumPlaytimeCount}{' '}
                {belowMinimumPlaytimeCount === 1
                  ? 'Spieler hat die Mindestspielzeit noch nicht erreicht.'
                  : 'Spieler haben die Mindestspielzeit noch nicht erreicht.'}
              </p>
              <ul className="mt-3 space-y-1.5">
                {belowMinimumPlaytimePlayers.map((p) => (
                  <li key={p.id} className="text-[14px] leading-snug text-white/88">
                    <span className="font-semibold text-white">{p.name}</span>
                    <span className="text-white/55">: {formatMissingMinutesLabel(p.missingSeconds)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div
              className="sticky bottom-0 z-10 shrink-0 border-t border-white/[0.06] bg-zinc-950 px-4 pt-2.5 sm:px-5"
              style={{
                paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom, 0px) + 5.25rem))',
              }}
            >
              <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-stretch">
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl border border-white/12 bg-zinc-950 px-3 text-sm font-semibold text-zinc-300 shadow-none active:scale-[0.99]"
                  onClick={() => setMinPlaytimeEndWarnOpen(false)}
                >
                  Zurück
                </button>
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-red-600 to-red-950 px-3 text-sm font-black uppercase tracking-wide text-white shadow-[0_0_22px_rgba(220,38,38,0.38)] active:scale-[0.99]"
                  onClick={() => {
                    setMinPlaytimeEndWarnOpen(false);
                    void persistMatchEndWithoutCalendar();
                  }}
                >
                  Spiel trotzdem beenden
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {spielAbschlussOpen && (
        <div
          className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto overscroll-y-contain bg-black/85 px-4 pt-[max(3rem,env(safe-area-inset-top,0px))] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-sm sm:py-6"
          role="presentation"
          onClick={() => setSpielAbschlussOpen(false)}
        >
          <div
            className="my-auto flex w-full max-w-md max-h-[82dvh] flex-col overflow-hidden rounded-2xl border-2 border-amber-500/45 bg-zinc-950 shadow-[0_0_40px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="spiel-abschluss-title"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <h3 id="spiel-abschluss-title" className="text-2xl font-black leading-tight tracking-tight text-white">
                Kalender abschließen?
              </h3>
              <p className="mt-2 text-[15px] font-medium leading-snug text-zinc-300 sm:text-base">
                Der verknüpfte Termin wird im Spielplan als beendet markiert. Danach wechselt die Ansicht zur App-Übersicht.
              </p>
            </div>
            <div
              className="sticky bottom-0 z-10 shrink-0 border-t border-white/[0.06] bg-zinc-950 px-4 pt-2.5 sm:px-5"
              style={{
                paddingBottom: 'max(12px, calc(env(safe-area-inset-bottom, 0px) + 5.25rem))',
              }}
            >
              <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-stretch">
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl border border-white/12 bg-zinc-950 px-3 text-sm font-semibold text-zinc-300 shadow-none active:scale-[0.99]"
                  onClick={() => setSpielAbschlussOpen(false)}
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  className="flex h-14 min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl bg-gradient-to-b from-amber-600 to-amber-950 px-3 text-sm font-black uppercase tracking-wide text-white shadow-[0_0_22px_rgba(245,158,11,0.32)] active:scale-[0.99]"
                  onClick={() => void finalizeCalendarForMatch()}
                >
                  Abschließen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {substitutionToastText ? (
        <div className="pointer-events-none fixed top-[calc(env(safe-area-inset-top,0px)+4.2rem)] left-1/2 z-[80] w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2">
          <div className="rounded-xl border border-emerald-400/35 bg-black/85 px-3 py-2 text-center text-xs font-semibold text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.2)] backdrop-blur-md">
            {substitutionToastText}
          </div>
        </div>
      ) : null}
      {formationChangeToast ? (
        <div className="pointer-events-none fixed bottom-[calc(96px+env(safe-area-inset-bottom,0px))] left-1/2 z-[10001] w-[calc(100%-2rem)] max-w-[17rem] -translate-x-1/2">
          <div className="rounded-lg border border-emerald-400/25 bg-black/78 px-3 py-2 text-center text-[14px] font-medium text-emerald-50/95 shadow-[0_4px_16px_rgba(0,0,0,0.45)] backdrop-blur-sm">
            ✓ Formation geändert
          </div>
        </div>
      ) : null}
    </div>
    </>
  );
};

export default LiveMatchScreen;
