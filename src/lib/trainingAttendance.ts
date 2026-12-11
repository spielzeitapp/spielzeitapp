import type { PlayerAvailabilityFlags } from './playerAvailability';
import { isPlayerAutoInjuredForEvent } from './playerAvailability';

/** Training-Teilnahme (UI); Match/Event nutzt weiterhin yes/no. */

export type TrainingAttendanceStatus =
  | 'open'
  | 'present'
  | 'absent'
  | 'sick'
  | 'injured'
  | 'other_team'
  | 'external'
  | 'legacy_unknown';

export type TrainingAttendanceDbStatus =
  | 'yes'
  | 'no'
  | 'sick'
  | 'injured'
  | 'other_team_training'
  | 'external_training';

export type TrainingAttendanceStats = {
  /** Individuelle Vereinstrainingsquote: yes / (yes + no + external) */
  teamRatePct: number;
  /** Individuelle Trainingsaktivität: (yes + external) / (yes + external + no) */
  activityRatePct: number;
  present: number;
  absent: number;
  sick: number;
  injured: number;
  external: number;
  otherTeam?: number;
  open: number;
  legacyUnknown: number;
  sessionsCounted: number;
};

const TRAINING_STATUS_LABEL: Record<TrainingAttendanceStatus, string> = {
  open: 'Offen',
  present: 'Dabei',
  absent: 'Abwesend',
  sick: 'Krank',
  injured: 'Verletzt',
  external: 'LAZ',
  other_team: 'Andere Mannschaft',
  legacy_unknown: 'Nicht erfasst',
};

export function trainingAttendanceLabel(status: TrainingAttendanceStatus): string {
  return TRAINING_STATUS_LABEL[status];
}

/** DB-Zeile → UI-Status (nur wenn Zeile existiert). */
export function dbStatusToTrainingAttendance(
  raw: string | null | undefined,
): TrainingAttendanceStatus | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'yes') return 'present';
  if (s === 'no') return 'absent';
  if (s === 'sick') return 'sick';
  if (s === 'injured') return 'injured';
  if (s === 'other_team_training') return 'other_team';
  if (s === 'external_training') return 'external';
  if (s === 'maybe') return 'present';
  return null;
}

export type TrainingAttendanceResolveOptions = {
  eventStartsAtIso?: string | null;
  nowMs?: number;
  player?: PlayerAvailabilityFlags | null;
};

function normalizeTrainingResolveOptions(
  options?: TrainingAttendanceResolveOptions | string | null,
  legacyNowMs?: number,
): TrainingAttendanceResolveOptions {
  if (options == null || typeof options === 'string') {
    return { eventStartsAtIso: options ?? undefined, nowMs: legacyNowMs };
  }
  return { nowMs: legacyNowMs, ...options };
}

/**
 * Datierter Verletzungsausfall gilt auch nach Beginn und vor einer älteren Zusage.
 * Sonst: fehlende Zeile = Dabei.
 */
export function resolveTrainingAttendanceStatus(
  rawDbStatus: string | null | undefined,
  options?: TrainingAttendanceResolveOptions | string | null,
  legacyNowMs?: number,
): TrainingAttendanceStatus {
  const opts = normalizeTrainingResolveOptions(options, legacyNowMs);
  const nowMs = opts.nowMs ?? Date.now();
  if (
    opts.player &&
    isPlayerAutoInjuredForEvent(opts.player, opts.eventStartsAtIso ?? null, nowMs)
  ) {
    return 'injured';
  }
  const mapped = dbStatusToTrainingAttendance(rawDbStatus);
  if (mapped) return mapped;
  return 'present';
}

/** Statistik: gleicher datierter Ausfall wie im Trainingscenter. */
export function resolveTrainingAttendanceStatusForStats(
  rawDbStatus: string | null | undefined,
  eventStartsAtIso?: string | null,
  nowMs?: number,
  player?: PlayerAvailabilityFlags | null,
): TrainingAttendanceStatus {
  return resolveTrainingAttendanceStatus(rawDbStatus, { eventStartsAtIso, nowMs, player });
}

export function trainingAttendanceToDb(status: TrainingAttendanceStatus): TrainingAttendanceDbStatus | null {
  if (status === 'open' || status === 'legacy_unknown') return null;
  if (status === 'present') return 'yes';
  if (status === 'absent') return 'no';
  if (status === 'sick') return 'sick';
  if (status === 'other_team') return 'other_team_training';
  if (status === 'external') return 'external_training';
  return 'injured';
}

export function trainingAttendanceBucketRank(status: TrainingAttendanceStatus): number {
  if (status === 'open') return 0;
  if (status === 'legacy_unknown') return 1;
  if (status === 'present') return 2;
  if (status === 'external' || status === 'other_team') return 3;
  if (status === 'sick') return 4;
  if (status === 'injured') return 5;
  return 6;
}

function pctExact(num: number, denom: number): number | null {
  return denom > 0 ? (num / denom) * 100 : null;
}

function pct(num: number, denom: number): number {
  const exact = pctExact(num, denom);
  return exact != null ? Math.round(exact) : 0;
}

/** Exakte Session-Quote (ohne Rundung) für Durchschnittsbildung. */
export function computeSessionParticipationPctExact(
  counts: Pick<TrainingAttendanceCounts, 'present' | 'absent' | 'external' | 'otherTeam'>,
): number | null {
  return pctExact(counts.present, counts.present + counts.absent + counts.external + (counts.otherTeam ?? 0));
}

/** Vereinstrainingsquote: Dabei / (Dabei + Abwesend + LAZ). Krank/Verletzt neutral. */
export function computeSessionParticipationPct(
  counts: Pick<TrainingAttendanceCounts, 'present' | 'absent' | 'external' | 'otherTeam'>,
): number | null {
  const exact = computeSessionParticipationPctExact(counts);
  return exact != null ? Math.round(exact) : null;
}

/** Training absolviert, einschließlich LAZ und anderer Mannschaft. Krank/Verletzt neutral. */
export function computeSessionTrainingActivityPct(
  counts: Pick<TrainingAttendanceCounts, 'present' | 'absent' | 'external' | 'otherTeam'>,
): number | null {
  const completed = counts.present + counts.external + (counts.otherTeam ?? 0);
  const exact = pctExact(completed, completed + counts.absent);
  return exact == null ? null : Math.round(exact);
}

/** Farbliche Bewertung Mannschafts-Beteiligung (Trainingszentrale). */
export function participationPctColorClass(pct: number): string {
  if (pct >= 75) return 'text-emerald-400';
  if (pct >= 50) return 'text-amber-400';
  if (pct >= 30) return 'text-orange-400';
  return 'text-red-400';
}

export function participationPctBadgeClass(pct: number): string {
  if (pct >= 75) {
    return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.12)]';
  }
  if (pct >= 50) {
    return 'border-amber-500/25 bg-amber-500/10 text-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.1)]';
  }
  if (pct >= 30) {
    return 'border-orange-500/25 bg-orange-500/10 text-orange-400 shadow-[0_0_18px_rgba(251,146,60,0.1)]';
  }
  return 'border-red-500/25 bg-red-500/10 text-red-400 shadow-[0_0_18px_rgba(248,113,113,0.1)]';
}

/**
 * Training-Übersicht (Trainer): Dabei = aktiv − (Abwesend + Krank + Verletzt + LAZ).
 */
export function countTrainingOverviewFromStatuses(
  statuses: TrainingAttendanceStatus[],
  activePlayerCount: number,
): { present: number; notPresent: number } {
  const c = countTrainingAttendanceByStatus(statuses);
  const notPresent = c.absent + c.sick + c.injured + c.external + (c.otherTeam ?? 0);
  return { present: Math.max(0, activePlayerCount - notPresent), notPresent };
}

/**
 * Profil-Auswertung (vergangene Einheiten, bereits aufgelöste Status).
 * Krank und Verletzt sind neutral. LAZ zählt zur wertbaren Basis, aber nur bei Aktivität positiv.
 */
export function computeTrainingAttendanceStats(
  sessionStatuses: TrainingAttendanceStatus[],
): TrainingAttendanceStats {
  let present = 0;
  let absent = 0;
  let sick = 0;
  let injured = 0;
  let external = 0;
  let otherTeam = 0;

  for (const st of sessionStatuses) {
    if (st === 'present' || st === 'open' || st === 'legacy_unknown') present += 1;
    else if (st === 'absent') absent += 1;
    else if (st === 'sick') sick += 1;
    else if (st === 'injured') injured += 1;
    else if (st === 'other_team') otherTeam += 1;
    else if (st === 'external') external += 1;
  }

  const teamDenom = present + external + otherTeam + absent;
  const activityDenom = present + external + otherTeam + absent;

  return {
    teamRatePct: pct(present, teamDenom),
    activityRatePct: pct(present + external + otherTeam, activityDenom),
    present,
    absent,
    sick,
    injured,
    external,
    otherTeam,
    open: 0,
    legacyUnknown: 0,
    sessionsCounted: sessionStatuses.length,
  };
}

export type TrainingAttendanceCounts = Pick<
  TrainingAttendanceStats,
  'present' | 'absent' | 'sick' | 'injured' | 'external' | 'otherTeam' | 'open' | 'legacyUnknown'
>;

export function countTrainingAttendanceByStatus(statuses: TrainingAttendanceStatus[]): TrainingAttendanceCounts {
  const s = computeTrainingAttendanceStats(statuses);
  return {
    present: s.present,
    absent: s.absent,
    sick: s.sick,
    injured: s.injured,
    external: s.external,
    otherTeam: s.otherTeam,
    open: s.open,
    legacyUnknown: s.legacyUnknown,
  };
}

/**
 * Termine-Karten (Training): gleiche Zählregel wie TrainingAttendancePanel —
 * nur aktive Kader-Spieler, fehlende event_attendance-Zeile = Dabei.
 */
export function trainingScheduleCardCounts(params: {
  rosterPlayerIds: string[];
  availabilityByPlayerId?: Record<string, string | null | undefined>;
  startsAtIso?: string | null;
  playerAvailabilityById?: Record<string, PlayerAvailabilityFlags | undefined>;
  nowMs?: number;
}): { yes: number; no: number; open: number; injured: number } {
  const byPlayer = params.availabilityByPlayerId ?? {};
  const nowMs = params.nowMs ?? Date.now();
  const statuses = params.rosterPlayerIds.map((playerId) => {
    const key = (playerId ?? '').toLowerCase();
    return resolveTrainingAttendanceStatus(byPlayer[key] ?? null, {
      eventStartsAtIso: params.startsAtIso ?? null,
      nowMs,
      player: params.playerAvailabilityById?.[key],
    });
  });
  const c = countTrainingAttendanceByStatus(statuses);
  return {
    yes: c.present,
    no: c.absent + c.sick + c.external + (c.otherTeam ?? 0),
    open: 0,
    injured: c.injured,
  };
}
