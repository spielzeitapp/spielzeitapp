import React, { useEffect, useRef, useState } from 'react';
import { Lock, Play, Pause, Shirt, Undo2, Volume2, VolumeX, Goal, Trophy, Crown, Clock3, Trash2, ChevronDown, BarChart3, UserPlus, Shuffle, Users, ChevronRight, X } from 'lucide-react';
import { Modal } from '../../app/ui/Modal';
import { useDemoMode } from '../../demo/DemoContext';
import { hallTiming, fitHallRemaining, calculateTrainingPlan, hallTimeMinutes, hallTimeAfter, hallWindowMinutes, creditHallFullDuration, hallPlayerTimes, prepareHallPlayers, changeHallPlayers, relieveHallPlayer, hallReliefCandidates, hallCanPlay, withHallFirstPairing, hallGameSeconds, hallPlanSeconds, withHallGameDuration, hallScorers, calculateHallSchedule, createHallDay, createHallDuelRound, createHallFollowupMatch, hallClock, hallElapsed, hallReady, hallScore, hallStandings, HALL_COLORS, HALL_NAMES, type HallDay, type HallExtraPlayer } from '../../lib/hallTraining';
import * as hallStore from '../../lib/hallTrainingStore';
import { TC_CARD } from '../tournament/tournamentCenterStyles';
import './hallMatchScreen.css';

type Player = { id: string; display_name?: string | null; name?: string | null; first_name?: string | null; last_name?: string | null };
const input = 'min-h-11 w-full rounded-xl border border-white/15 bg-[#101014] px-3 text-[16px] text-white';
const button = 'sz-club-event-action min-h-12 rounded-full border px-4 py-2 text-[16px] font-bold text-white disabled:opacity-40 touch-manipulation';
function hallColor(team: number) { return HALL_COLORS[team % HALL_COLORS.length]; }
function playerName(p: Player) { return p.display_name || p.name || `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() || 'Spieler'; }

export function HallTrainingPlanner({ eventId, startsAt, players, availableIds: rosterAvailableIds, open, onClose, onReadyChange, readOnly: eventReadOnly = false, defaultMinutes, indoor = true }: {
  eventId: string; startsAt: string; players: Player[]; availableIds: string[]; open: boolean; onClose: () => void; onReadyChange: (ready: boolean) => void; readOnly?: boolean; defaultMinutes?: number; indoor?: boolean;
}) {
  const demo = useDemoMode();
  const initialMinutes = indoor ? Math.max(15, Math.min(180, defaultMinutes ?? 60)) : Math.max(15, Math.min(30, defaultMinutes ?? 20));
  const [activeDay, setDay] = useState<HallDay>(() => createHallDay(indoor ? 3 : 2, 3, initialMinutes * 60, indoor ? 60 : 0, 360, indoor ? undefined : 1));
  const [viewPrevious, setViewPrevious] = useState(false);
  const showingPrevious = viewPrevious && Boolean(activeDay.previousDuelRound);
  const day: HallDay = showingPrevious ? activeDay.previousDuelRound! : activeDay;
  const readOnly = eventReadOnly || showingPrevious;
  const [followupMinutes, setFollowupMinutes] = useState('10');
  const [saved, setSaved] = useState<HallDay | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'teams' | 'games' | 'table' | 'times'>('teams');
  const [now, setNow] = useState(Date.now());
  const [count, setCount] = useState(indoor ? 3 : 2), [format, setFormat] = useState<HallDay['format']>(3), [minutes, setMinutes] = useState(initialMinutes), [pause, setPause] = useState(indoor ? 1 : 0), [target, setTarget] = useState(6), [cycles, setCycles] = useState(0);
  const eventClock = new Date(startsAt).toLocaleTimeString('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit', hour12: false });
  const [startTime, setStartTime] = useState(eventClock);
  const [endTime, setEndTime] = useState(() => hallTimeAfter(eventClock, initialMinutes));
  const setDuration = (value: number) => { setMinutes(value); setEndTime(hallTimeAfter(startTime, value)); };
  const [durationPickerOpen, setDurationPickerOpen] = useState(false);
  const [draftDuration, setDraftDuration] = useState(String(initialMinutes));
  const duelConfig = format === 1;
  const isDuel = day.format === 1;
  const durationMinimum = duelConfig ? 1 : 15;
  const durationPresets = duelConfig || count === 2 ? [15, 20, 25, 30] : [45, 60, 75, 90];
  const durationMaximum = count === 2 && !duelConfig ? 30 : 180;
  const validDraftDuration = /^\d+$/.test(draftDuration) && Number(draftDuration) >= durationMinimum && Number(draftDuration) <= durationMaximum;
  const stepDraftDuration = (step: number) => setDraftDuration(String(Math.max(durationMinimum, Math.min(durationMaximum, (Number(draftDuration) || durationMinimum) + step))));
  useEffect(() => { setDurationPickerOpen(false); }, [eventId, open]);
  const saving = useRef(false);
  const scorerPanel = useRef<HTMLElement | null>(null);
  const [goalPicker, setGoalPicker] = useState<{ game: number; team: number; second: number; timeUnknown?: boolean; ownGoal?: boolean; goal?: number } | null>(null);
  const [correctingGame, setCorrectingGame] = useState<number | null>(null);
  useEffect(() => { setGoalPicker(null); setCorrectingGame(null); }, [eventId, open]);
  useEffect(() => {
    if (goalPicker) { scorerPanel.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); scorerPanel.current?.focus({ preventScroll: true }); }
  }, [goalPicker]);
  const [outgoing, setOutgoing] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(8);
  const [durationSeconds, setDurationSeconds] = useState(20);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundError, setSoundError] = useState<string | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const armedGame = useRef<string | null>(null);
  const soundedGame = useRef<string | null>(null);
  const prepareSound = async () => {
    try {
      const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error('Audio unavailable');
      if (!audio.current || audio.current.state === 'closed') audio.current = new Ctor();
      if (audio.current.state !== 'running') await audio.current.resume();
      if (audio.current.state !== 'running') throw new Error('Audio suspended');
      setSoundError(null);
      return audio.current;
    } catch {
      setSoundError('Ton konnte nicht aktiviert werden. Bitte „Ton testen“ antippen und Lautstärke prüfen.');
      return null;
    }
  };
  const playSiren = (context: AudioContext) => {
    const oscillator = context.createOscillator(), gain = context.createGain(), start = context.currentTime;
    oscillator.type = 'sine';
    for (let i = 0; i < 6; i++) oscillator.frequency.linearRampToValueAtTime(i % 2 ? 620 : 920, start + i * 0.3);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.22, start + 0.03);
    gain.gain.setValueAtTime(0.22, start + 1.7);
    gain.gain.linearRampToValueAtTime(0, start + 1.8);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(start); oscillator.stop(start + 1.8);
  };
  useEffect(() => {
    armedGame.current = null; soundedGame.current = null;
    return () => { const context = audio.current; audio.current = null; if (context) void context.close().catch(() => {}); };
  }, [eventId, open]);
  const extraPlayers = day.extraPlayers ?? [];
  const extraById = new Map(extraPlayers.map(player => [player.id, player]));
  const availableIds = [...new Set([...rosterAvailableIds, ...extraById.keys()])];
  const [addMode, setAddMode] = useState<'closed' | 'choice' | 'guest' | 'club'>('closed');
  const [guestName, setGuestName] = useState('');
  const [clubSearch, setClubSearch] = useState('');
  const [clubResults, setClubResults] = useState<Awaited<ReturnType<typeof hallStore.searchHallClubPlayers>>>([]);
  const [clubStatus, setClubStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const clubCandidates = clubResults.filter(player => !extraById.has(player.id) && !players.some(existing => existing.id === player.id));
  useEffect(() => {
    setClubResults([]);
    if (addMode !== 'club' || clubSearch.trim().length < 2) { setClubStatus('idle'); return; }
    setClubStatus('loading');
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const results = demo ? [] : await hallStore.searchHallClubPlayers(eventId, clubSearch.trim());
        if (active) { setClubResults(results); setClubStatus('ready'); }
      } catch { if (active) setClubStatus('error'); }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [addMode, clubSearch, demo, eventId]);

  function addPlayer(player: HallExtraPlayer) {
    if (extraPlayers.length >= 40 || players.some(existing => existing.id === player.id) || extraById.has(player.id)) return;
    setDay(previous => ({ ...previous, extraPlayers: [...(previous.extraPlayers ?? []), player] }));
    setAddMode('closed');
    setGuestName('');
    setClubSearch('');
  }

  function closePlayerPicker() {
    setAddMode('closed');
    setGuestName('');
    setClubSearch('');
  }

  function hasPlayed(id: string) {
    return day.games.some(game => game.goals.some(goal => goal.scorerId === id)
      || Object.values(game.participation ?? {}).some(participation => participation.roster.includes(id)));
  }

  function removePlayer(id: string) {
    setDay(previous => ({
      ...previous,
      extraPlayers: previous.extraPlayers?.filter(player => player.id !== id),
      teams: previous.teams.map(team => ({ ...team, playerIds: team.playerIds.filter(playerId => playerId !== id) })),
    }));
  }
  const dirty = saved ? JSON.stringify(saved) !== JSON.stringify(day) : extraPlayers.length > 0 || day.teams.some((t, i) => t.playerIds.length > 0 || t.name !== ['Rot', 'Blau', 'Gelb', 'Grün'][i]);
  const started = day.games.some(game => game.status !== 'pending');
  const duelRosterChanged = !started && (availableIds.length !== day.teams.length ||
    day.teams.some(team => !availableIds.includes(team.playerIds[0])));
  const configDirty = (startTime !== (day.plannedStartTime ?? eventClock)) || (duelConfig ? duelRosterChanged : count !== day.teams.length || day.games.length !== count * (count - 1) / 2 * day.cycles) || format !== day.format || minutes * 60 !== day.total || Math.round(pause * 60) !== day.pause || Math.round(target * 60) !== day.target || (cycles !== 0 && cycles !== day.cycles);
  const availableKey = availableIds.join(',');
  const ready = isDuel && started ? day.games.length > 0 : hallReady(day, availableIds);
  const names = new Map([...extraPlayers.map(p => [p.id, p.name] as const), ...players.map(p => [p.id, playerName(p)] as const)]);
  const unavailable = day.teams.flatMap(t => t.playerIds).filter(id => !availableIds.includes(id));
  const init = (loaded: HallDay) => { const start = loaded.plannedStartTime ?? eventClock; setStartTime(start); setEndTime(hallTimeAfter(start, loaded.total / 60)); setDay(loaded); setSaved(structuredClone(loaded)); setCount(loaded.teams.length); setFormat(loaded.format); setMinutes(loaded.total / 60); setPause(loaded.pause / 60); setTarget(loaded.target / 60); setCycles(0); };
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setSaved(null); setRevision(0); setViewPrevious(false); setFollowupMinutes('10');
    const total = initialMinutes * 60;
    const empty = createHallDay(indoor ? 3 : 2, 3, total, indoor ? 60 : 0, 360, indoor ? undefined : 1);
    setStartTime(eventClock); setEndTime(hallTimeAfter(eventClock, empty.total / 60));
    setDay(empty); setCount(indoor ? 3 : 2); setFormat(3); setMinutes(empty.total / 60); setPause(indoor ? 1 : 0); setTarget(6); setCycles(0);
    if (demo) {
      try { const raw = sessionStorage.getItem(`hall-training-demo:${eventId}`); if (raw) init(JSON.parse(raw)); } catch { /* An unavailable demo store does not write to the backend. */ }
      setLoading(false); return;
    }
    hallStore.loadHallDay(eventId).then(row => { if (!active) return; if (row) { init(row.day); setRevision(row.revision); } setLoading(false); }).catch(e => { if (active) { setError(String(e.message)); setLoading(false); } });
    return () => { active = false; };
  }, [eventId, demo]);
  useEffect(() => { if (!showingPrevious) onReadyChange(Boolean(saved) && !loading && !error && !dirty && !configDirty && ready); }, [day, saved, loading, error, dirty, configDirty, ready, availableKey, showingPrevious, onReadyChange]);
  useEffect(() => { if (!open) return; const timer = window.setInterval(() => setNow(Date.now()), 250); return () => window.clearInterval(timer); }, [open]);
  const persist = async (next: HallDay) => {
    if (readOnly || loading || saving.current) return false;
    saving.current = true; setBusy(true); setError(null);
    try {
      const stamp = demo ? revision + 1 : await hallStore.saveHallDay(eventId, next, revision);
      if (demo) sessionStorage.setItem(`hall-training-demo:${eventId}`, JSON.stringify(next));
      setRevision(stamp); setSaved(structuredClone(next)); setDay(next); return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen'); return false; }
    finally { saving.current = false; setBusy(false); }
  };
  const close = () => { if (busy) return; if (showingPrevious) { setViewPrevious(false); setTab('games'); onClose(); return; } if ((dirty || configDirty || goalPicker || (activeIndex < 0 && durationDirty)) && !window.confirm('Ungespeicherte Änderungen verwerfen?')) return; if (saved) init(structuredClone(saved)); setGoalPicker(null); onClose(); };
  let preview: ReturnType<typeof calculateHallSchedule> | null = null;
  let calculationError = '';
  let duelPreview: HallDay | null = null;
  try {
    if (!Number.isFinite(hallTimeMinutes(startTime)) || !Number.isFinite(hallTimeMinutes(endTime))) {
      throw new Error('Bitte Beginn und Ende vollständig angeben.');
    }
    if (duelConfig) {
      const participants = availableIds.map(id => ({ id, name: names.get(id) ?? 'Spieler' }));
      duelPreview = createHallDuelRound(participants, minutes * 60, Math.round(target * 60), Math.round(pause * 60));
    } else if (!day.previousDuelRound) {
      preview = calculateTrainingPlan(count, minutes * 60, pause * 60, target * 60, cycles || undefined);
    }
  } catch (e) { calculationError = e instanceof Error ? e.message : 'Zeitplanung prüfen'; }
  const generate = async () => {
    const next = format === 1 ? duelPreview : preview &&
      createHallDay(count, format, minutes * 60, count === 2 ? 0 : pause * 60, target * 60, preview.cycles);
    if (started || !next) return;
    next.plannedStartTime = startTime;
    next.extraPlayers = day.extraPlayers;
    if (format !== 1) {
      if (!isDuel && count === day.teams.length) next.teams = structuredClone(day.teams);
      else availableIds.forEach((id, index) => next.teams[index % count].playerIds.push(id));
    }
    if (await persist(next)) setTab(duelConfig ? 'games' : 'teams');
  };
  const changeTeamCount = (nextCount: number) => {
    if (started || readOnly || busy || ![2, 3, 4].includes(nextCount)) return;
    if (nextCount < day.teams.length && day.teams.slice(nextCount).some(team => team.playerIds.length) && !window.confirm('Die Spieler der entfernten Mannschaft werden wieder nicht zugeteilt. Fortfahren?')) return;
    setCount(nextCount);
    setCycles(0); setPause(nextCount === 2 ? 0 : 1);
    if (nextCount === 2) setDuration(Math.min(30, Number.isFinite(minutes) ? minutes : 20));
    setDay(previous => ({ ...previous, teams: Array.from({ length: nextCount }, (_, i) => previous.teams[i] ?? { name: HALL_NAMES[i], playerIds: [] }) }));
  };
  const changeFormat = (nextFormat: HallDay['format']) => {
    if (nextFormat === 1 || duelConfig) {
      setTarget(nextFormat === 1 ? 2 : 6);
      setPause(nextFormat === 1 || count === 2 ? 0 : 1);
      setCycles(0);
      if (nextFormat !== 1) setCount(Math.min(4, Math.max(2, count)));
    }
    setFormat(nextFormat);
  };
  const firstPairingControl = !duelConfig && !isDuel && !started && !readOnly ? <div className="space-y-2 rounded-xl border border-white/10 p-3">
    <label className="block text-[15px] font-semibold text-white/80">Erste Begegnung wählen
      <span className="hall-pairing-select"><select aria-label="Erste Begegnung wählen" className={input} value={`${day.games[0]?.home}-${day.games[0]?.away}`} disabled={busy || loading || dirty || configDirty || !saved} onChange={e => {
        const [home, away] = e.target.value.split('-').map(Number);
        if (busy || loading || dirty || configDirty || !saved || started) return;
        void persist(withHallFirstPairing(day, home, away));
      }}>{day.teams.flatMap((team, home) => day.teams.filter((_, away) => away !== home).map(other => {
        const away = day.teams.indexOf(other);
        return <option key={`${home}-${away}`} value={`${home}-${away}`}>{team.name} – {other.name}</option>;
      }))}</select><span className="hall-pairing-value" aria-hidden="true"><span style={{ color: hallColor(day.games[0]?.home) }}>{day.teams[day.games[0]?.home]?.name}</span><span className="hall-pairing-divider">–</span><span style={{ color: hallColor(day.games[0]?.away) }}>{day.teams[day.games[0]?.away]?.name}</span><ChevronDown size={18} /></span></span>
    </label>
    <p className="text-[13px] leading-relaxed text-white/55">Alle weiteren Paarungen werden automatisch angepasst. Teams und Spielzeiten bleiben erhalten.{!saved || dirty || configDirty ? ' Bitte zuerst Planung und Mannschaften speichern.' : ''}</p>
  </div> : null;
  const assign = (id: string, team: number) => setDay(prev => ({ ...prev, teams: prev.teams.map((t, i) => ({ ...t, playerIds: [...t.playerIds.filter(x => x !== id), ...(i === team ? [id] : [])] })) }));
  const activeIndex = day.games.findIndex(g => g.status === 'running' || g.status === 'paused');
  const nextIndex = day.games.findIndex(g => g.status === 'pending');
  const nextDuelPlayerMissing = isDuel && nextIndex >= 0 &&
    [day.games[nextIndex].home, day.games[nextIndex].away].some(id => !availableIds.includes(day.teams[id].playerIds[0]));
  const current = activeIndex >= 0 ? day.games[activeIndex] : null;
  const matchSeconds = current ? hallGameSeconds(day, current) : day.seconds;
  const elapsed = current ? hallElapsed(current, matchSeconds, now) : 0;
  const nextSeconds = nextIndex >= 0 ? hallGameSeconds(day, day.games[nextIndex]) : day.seconds;
  useEffect(() => { setDurationMinutes(Math.floor(nextSeconds / 60)); setDurationSeconds(nextSeconds % 60); }, [eventId, open, nextIndex, nextSeconds]);
  const draftSeconds = durationMinutes * 60 + durationSeconds;
  const durationDirty = nextIndex >= 0 && draftSeconds !== nextSeconds;
  const durationValid = Number.isInteger(durationMinutes) && Number.isInteger(durationSeconds) && durationSeconds >= 0 && durationSeconds < 60 && draftSeconds >= 60 && draftSeconds <= 1800;
  const plannedSeconds = hallPlanSeconds(day);
  const standings = hallStandings(day), scorers = hallScorers(day);
  const finishedCount = day.games.filter(g => g.status === 'finished').length;
  const plannedStart = new Date(startsAt).getTime() + (hallTimeMinutes(day.plannedStartTime ?? eventClock) - hallTimeMinutes(eventClock)) * 60000;
  const timing = hallTiming(day, plannedStart, now);
  const clockLabel = (stamp: number) => new Date(stamp).toLocaleTimeString('de-AT', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit' });
  // The original training window stays fixed even if the first 3v3 game is shorter.
  const originalRound = activeDay.previousDuelRound ?? activeDay;
  const trainingStart = new Date(startsAt).getTime() + (hallTimeMinutes(originalRound.plannedStartTime ?? eventClock) - hallTimeMinutes(eventClock)) * 60000;
  const trainingDeadline = trainingStart + originalRound.total * 1000;
  const trainingRemaining = Math.max(0, Math.ceil((trainingDeadline - Math.max(now, trainingStart)) / 1000));
  const latestFinish = Math.max(0, ...day.games.map(game => game.finishedAt ?? 0));
  const followupStart = Math.max(now, latestFinish + (isDuel ? 0 : day.pause) * 1000, plannedStart);
  const followupEnd = followupStart + Number(followupMinutes) * 60000;
  const followupOvertime = Math.max(0, Math.ceil((followupEnd - trainingDeadline) / 1000));
  const minuteOptions = Array.from({ length: 30 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1} Min.</option>);
  const followupPicker = (label: string) => <div className="space-y-2">
    <label className="block text-[15px] font-semibold">{label}<select aria-label={label} className={`${input} mt-1`} value={followupMinutes} disabled={busy} onChange={e => setFollowupMinutes(e.target.value)}>{minuteOptions}</select></label>
    <div className="hall-plan-metrics"><div><small>Noch Trainingszeit</small><strong>{hallClock(trainingRemaining)} Min.</strong></div><div><small>Spielende bei Start jetzt</small><strong>{clockLabel(followupEnd)} Uhr</strong></div></div>
    {followupOvertime > 0 ? <p className="text-amber-200">Das Spiel dauert {hallClock(followupOvertime)} Min. über die Trainingsendzeit hinaus.</p> : <p>Danach bleiben noch {hallClock(Math.max(0, Math.floor((trainingDeadline - followupEnd) / 1000)))} Min. Trainingszeit.</p>}
  </div>;

  const playerTimes = hallPlayerTimes(day, now);
  const reliableTimes = playerTimes.players.filter(p => !p.estimated && !p.incomplete);
  const spread = reliableTimes.length > 1 ? Math.max(...reliableTimes.map(p => p.seconds)) - Math.min(...reliableTimes.map(p => p.seconds)) : 0;
  const completed = day.games.length > 0 && finishedCount === day.games.length;
  const canAppendGame = completed && !isDuel && day.teams.length === 2;
  const appendGame = async (reassign = false) => {
    const seconds = Number(followupMinutes) * 60;
    if (!canAppendGame || readOnly || busy || loading || dirty || configDirty || !ready || !/^\d+$/.test(followupMinutes) || seconds < 60 || seconds > 1800) return;
    const next = structuredClone(day);
    next.games.push({ home: 0, away: 1, seconds, status: 'pending', elapsed: 0, runningSince: null, goals: [] });
    next.cycles = next.games.length;
    const total = hallPlanSeconds(next);
    // An overtime match must never silently move the booked training deadline.
    const projectedEnd = Math.max(Date.now(), latestFinish + day.pause * 1000, plannedStart) + seconds * 1000;
    if (projectedEnd > trainingDeadline && !window.confirm(`Das weitere Spiel endet voraussichtlich nach der geplanten Endzeit (${clockLabel(trainingDeadline)} Uhr). Trotzdem hinzufügen?`)) return;
    next.total = Math.max(day.total, Math.ceil((trainingDeadline - plannedStart) / 60000) * 60);
    if (next.total > 10800) { setError('Der gesamte Spielplan darf höchstens 180 Minuten dauern.'); return; }
    next.buffer = Math.max(0, next.total - total);
    if (await persist(next)) { init(next); setTab(reassign ? 'teams' : 'games'); }
  };

  const shortenRemaining = async () => {
    if (readOnly || busy || loading || dirty || configDirty || goalPicker || durationDirty) return;
    try {
      const next = fitHallRemaining(day, plannedStart, Date.now());
      const changed = next.games.filter((g, i) => hallGameSeconds(next, g) !== hallGameSeconds(day, day.games[i]));
      if (!changed.length) return;
      if (!window.confirm(`${changed.length} verbleibende Spiele auf höchstens ${hallClock(Math.max(...changed.map(g => hallGameSeconds(next, g))))} Minuten kürzen? Laufende und beendete Spiele bleiben erhalten.`)) return;
      await persist(next);
    } catch (e) { setError(e instanceof Error ? e.message : 'Zeitplan konnte nicht angepasst werden.'); }
  };
  const teamsLocked = activeIndex >= 0;
  const gameKey = activeIndex >= 0 ? `${eventId}:${activeIndex}` : null;
  useEffect(() => {
    if (!open || loading || readOnly || !soundEnabled || !current || current.status !== 'running' || elapsed < matchSeconds || armedGame.current !== gameKey || soundedGame.current === gameKey) return;
    soundedGame.current = gameKey;
    if (audio.current?.state === 'running') {
      try { playSiren(audio.current); } catch { setSoundError('Sirene konnte nicht abgespielt werden. Bitte Ton testen.'); }
    } else setSoundError('Spielzeit abgelaufen. Ton ist nicht aktiv – bitte „Ton testen“ antippen.');
  }, [open, loading, readOnly, soundEnabled, current, elapsed, matchSeconds, gameKey]);
  const resetPlan = async () => {
    if (day.format === 1 || day.previousDuelRound || busy || readOnly || teamsLocked || dirty || configDirty) return;
    if (!window.confirm('Neuen Spielplan erstellen? Alle bisherigen Spiele, Tore und Ergebnisse dieses Hallenspieltags werden gelöscht. Die Mannschaften bleiben erhalten.')) return;
    const next = createHallDay(day.teams.length, day.format, day.total, day.pause, day.target, day.cycles);
    next.plannedStartTime = day.plannedStartTime;
    next.extraPlayers = day.extraPlayers;
    next.teams = structuredClone(day.teams);
    if (await persist(next)) { init(next); armedGame.current = null; soundedGame.current = null; }
  };
  const mutateGame = async (action: 'start' | 'pause' | 'finish' | 'undo' | 'goal', team?: number) => {
    if (dirty || configDirty || busy || loading || readOnly || goalPicker) return;
    const index = activeIndex >= 0 ? activeIndex : nextIndex;
    const next = action === 'start' && activeIndex < 0 ? prepareHallPlayers(day, index) : structuredClone(day);
    if (index < 0) return;
    const game = next.games[index], seconds = hallGameSeconds(next, game), time = hallElapsed(game, seconds);
    if (action === 'start') {
      if (!ready || (isDuel ? activeIndex < 0 && nextDuelPlayerMissing : unavailable.length > 0) || time >= seconds || (activeIndex < 0 && durationDirty)) return;
      if (soundEnabled) {
        void prepareSound().then(context => {
          if (context) armedGame.current = `${eventId}:${index}`;
        });
      }
      game.startedAt ??= Date.now(); game.status = 'running'; game.runningSince = Date.now();
    } else if (action === 'pause') { game.elapsed = time; game.runningSince = null; game.status = 'paused'; }
    else if (action === 'finish') { if (!window.confirm('Spiel beenden und Ergebnis übernehmen?')) return; game.elapsed = time; game.runningSince = null; game.status = 'finished'; game.finishedAt = Date.now(); }
    else if (action === 'undo') game.goals.pop();
    else if (action === 'goal') {
      if (team === undefined || ![game.home, game.away].includes(team) || game.status !== 'running' || time >= seconds || game.goals.length >= 200) return;
      if (!isDuel) {
        setGoalPicker({ game: index, team, second: Math.floor(time) });
        return;
      }
      game.goals.push({ team, second: Math.floor(time), scorerId: day.teams[team].playerIds[0], scorerName: day.teams[team].name });
    }
    await persist(next);
    setOutgoing(null);
    setNow(Date.now());
  };
  const goalPickerGame = goalPicker ? day.games[goalPicker.game] : null;
  const goalPickerTeam = goalPicker?.ownGoal && goalPickerGame
    ? (goalPickerGame.home === goalPicker.team ? goalPickerGame.away : goalPickerGame.home)
    : goalPicker?.team ?? 0;
  const saveRelief = async (team: number, incoming: string, replaced: string | null) => {
    if (dirty || configDirty || busy || readOnly) return;
    try {
      if (await persist(relieveHallPlayer(day, activeIndex, team, replaced, incoming))) setOutgoing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Aushilfe konnte nicht gespeichert werden.');
    }
  };
  const goalScorerIds = goalPickerGame?.participation?.[goalPickerTeam]?.roster ?? day.teams[goalPickerTeam]?.playerIds ?? [];
  const saveGoalScorer = async (scorerId?: string) => {
    if (!goalPicker || busy || saving.current || readOnly || dirty || configDirty) return;
    const next = structuredClone(day), game = next.games[goalPicker.game];
    if (!game || ![game.home, game.away].includes(goalPicker.team)) return;
    if (scorerId && !goalScorerIds.includes(scorerId)) return;
    const goal = { team: goalPicker.team, second: goalPicker.second, ...(goalPicker.timeUnknown ? { timeUnknown: true } : {}), ...(goalPicker.ownGoal ? { ownGoal: true } : {}), ...(scorerId ? { scorerId, scorerName: names.get(scorerId) ?? 'Spieler' } : {}) };
    if (goalPicker.goal !== undefined) {
      if (!game.goals[goalPicker.goal]) return;
      game.goals[goalPicker.goal] = goal;
    } else {
      if (game.status !== 'running' && game.status !== 'paused' && game.status !== 'finished') return;
      game.goals.push(goal);
    }
    if (await persist(next)) setGoalPicker(null);
  };
  const removeFinishedGoal = async (gameIndex: number, goalIndex: number) => {
    if (readOnly || busy || saving.current || loading || dirty || configDirty || goalPicker || day.games[gameIndex]?.status !== 'finished') return;
    if (!window.confirm('Dieses Tor entfernen? Spielstand, Tabelle und Torschützenliste werden neu berechnet.')) return;
    const next = structuredClone(day);
    if (!next.games[gameIndex].goals[goalIndex]) return;
    next.games[gameIndex].goals.splice(goalIndex, 1);
    await persist(next);
  };
  const goalHistory = (gameIndex: number) => {
    const game = day.games[gameIndex];
    return <ol className="hall-match-goals" aria-label={`Tore Spiel ${gameIndex + 1}`}>
      {game.goals.length ? [...game.goals].reverse().map((goal, reverseIndex) => {
        const goalIndex = game.goals.length - 1 - reverseIndex;
        return <li key={goalIndex}>
          <span className="hall-goal-time">{goal.timeUnknown ? '–' : hallClock(goal.second)}</span>
          <Goal size={17} style={{ color: hallColor(goal.team) }} aria-hidden />
          <span className="hall-goal-player"><strong>{goal.ownGoal ? 'Eigentor · ' : ''}{goal.scorerName || (goal.scorerId ? names.get(goal.scorerId) : null) || (goal.ownGoal ? 'Ohne Spielerangabe' : 'Ohne Torschützen')}</strong><small>{day.teams[goal.team].name}</small></span>
          {!readOnly ? <button type="button" className="hall-match-text-button" disabled={busy || Boolean(goalPicker) || dirty || configDirty} aria-label={`Torschütze für Tor ${goalIndex + 1} in Spiel ${gameIndex + 1} ändern`} onClick={() => setGoalPicker({ game: gameIndex, team: goal.team, second: goal.second, timeUnknown: goal.timeUnknown, ownGoal: goal.ownGoal, goal: goalIndex })}>Ändern</button> : null}
          {!readOnly && game.status === 'finished' && correctingGame === gameIndex ? <button type="button" className="hall-match-text-button text-red-300" disabled={busy || Boolean(goalPicker) || dirty || configDirty} aria-label={`Tor ${goalIndex + 1} in Spiel ${gameIndex + 1} entfernen`} onClick={() => void removeFinishedGoal(gameIndex, goalIndex)}><Trash2 size={17} aria-hidden /></button> : null}
        </li>;
      }) : <li className="hall-match-empty">{game.status === 'finished' ? 'Keine Tore erfasst.' : 'Noch keine Tore · bereit für den Anpfiff.'}</li>}
    </ol>;
  };
  const saveDuration = async () => {
    if (busy || readOnly || activeIndex >= 0 || nextIndex < 0 || dirty || configDirty || !durationValid) return;
    try {
      const next = withHallGameDuration(day, nextIndex, draftSeconds);
      const overtime = hallPlanSeconds(next) - next.total;
      if (overtime > 0 && !window.confirm(`Der Spielplan dauert damit ${hallClock(overtime)} Minuten länger als die verfügbare Trainingszeit. Spielzeit trotzdem übernehmen?`)) return;
      await persist(next);
    } catch (e) { setError(e instanceof Error ? e.message : 'Spielzeit konnte nicht gespeichert werden.'); }
  };
  const gameTime = (index: number) => {
    const actualStart = day.games[index]?.startedAt;
    if (actualStart) return clockLabel(actualStart);
    if (!isDuel && nextIndex === index && finishedCount > 0) {
      const latestFinish = Math.max(...day.games.filter(game => game.status === 'finished').map(game => game.finishedAt ?? 0));
      return clockLabel(Math.max(now, plannedStart, latestFinish + day.pause * 1000));
    }
    const start = hallTimeMinutes(day.plannedStartTime ?? eventClock) * 60;
    const offset = day.games.slice(0, index).reduce((sum, game) => sum + hallGameSeconds(day, game), 0) + index * day.pause;
    const seconds = (start + offset) % 86400;
    return `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}${seconds % 60 ? `:${String(seconds % 60).padStart(2, '0')}` : ''}`;
  };
  return <Modal open={open} onClose={durationPickerOpen ? () => setDurationPickerOpen(false) : close} className="hall-training-modal" title={durationPickerOpen ? "Dauer einstellen" : indoor ? "Hallenspieltag · Nur intern" : "Trainingsmatch · Nur intern"}
    footer={durationPickerOpen ? <div className="hall-picker-actions"><button type="button" className={button} onClick={() => setDurationPickerOpen(false)}>Abbrechen</button><button type="button" className={`${button} sz-club-tab-active`} disabled={!validDraftDuration || readOnly || busy || started} onClick={() => { setDuration(Number(draftDuration)); setDurationPickerOpen(false); }}>Minuten übernehmen</button></div> : undefined}>
    {durationPickerOpen ? <section className="hall-duration-picker">
      <p>Wie lange wollt ihr spielen?</p>
      <div className="hall-duration-stepper">
        <button type="button" aria-label="Gesamtzeit um eine Minute verkürzen" disabled={Number(draftDuration) <= durationMinimum} onClick={() => stepDraftDuration(-1)}>−</button>
        <label>Gesamtdauer<input aria-label="Individuelle Gesamtzeit Minuten" inputMode="numeric" type="number" min={durationMinimum} max={durationMaximum} step={1} value={draftDuration} onChange={e => setDraftDuration(e.target.value)} /><span>Minuten</span></label>
        <button type="button" aria-label="Gesamtzeit um eine Minute verlängern" disabled={Number(draftDuration) >= durationMaximum} onClick={() => stepDraftDuration(1)}>+</button>
      </div>
      <div className="hall-duration-presets" role="group" aria-label="Trainingsdauer wählen">{durationPresets.map(value => <button key={value} type="button" aria-label={`${value} Minuten Gesamtzeit`} aria-pressed={Number(draftDuration) === value} onClick={() => setDraftDuration(String(value))}>{value}<small>Min.</small></button>)}</div>
      <p>{validDraftDuration ? 'Minuten direkt eingeben oder mit − / + einstellen. Ende und Spielplan-Vorschau werden nach dem Übernehmen angepasst.' : `Bitte ganze Minuten zwischen ${durationMinimum} und ${durationMaximum} wählen.`}</p>
    </section> : loading ? <p role="status">Hallenspieltag wird geladen…</p> : <div className="space-y-4">
      <p className="flex items-center gap-2 text-[15px] text-white/60"><Lock className="h-4 w-4" aria-hidden />Interne Trainingsspiele · nur für Trainer</p>
      {error ? <div role="alert" className="rounded-xl border border-red-400/30 p-3 text-[16px] text-red-200"><p>{error}</p><button type="button" className={`${button} mt-2`} onClick={async () => { if ((dirty || configDirty) && !window.confirm('Änderungen verwerfen und gespeicherten Stand laden?')) return; try { setLoading(true); const row = await hallStore.loadHallDay(eventId); if (row) { init(row.day); setRevision(row.revision); } setError(null); } catch { setError('Laden fehlgeschlagen. Bitte erneut versuchen.'); } finally { setLoading(false); } }}>Gespeicherten Stand laden</button></div> : null}
      {unavailable.length ? <p className="text-[16px] text-amber-200">{unavailable.length} eingeteilte Spieler sind nicht mehr als dabei markiert. Bitte Einteilung prüfen.</p> : null}
      {activeDay.previousDuelRound ? <div className="grid grid-cols-2 gap-2" role="group" aria-label="Spielblöcke">
        <button type="button" className={`${button} ${showingPrevious ? 'sz-club-tab-active' : ''}`} aria-pressed={showingPrevious}
          disabled={busy || (!showingPrevious && (dirty || configDirty || Boolean(goalPicker) || activeIndex >= 0))}
          onClick={() => { setViewPrevious(true); setTab('table'); }}>1 gegen 1</button>
        <button type="button" className={`${button} ${!showingPrevious ? 'sz-club-tab-active' : ''}`} aria-pressed={!showingPrevious}
          onClick={() => { if (showingPrevious) { setViewPrevious(false); setTab('games'); } }}>3 gegen 3</button>
      </div> : null}
      <div className="hall-section-tabs" role="group" aria-label="Hallenspieltag Bereiche">{(['teams', 'games', 'table', 'times'] as const).map((key, i) => showingPrevious && key === 'teams' ? null : <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`${button} flex-1 px-2 ${tab === key ? 'sz-club-tab-active' : ''}`}>{[duelConfig ? 'Spieler' : 'Teams', 'Spielplan', 'Tabelle', 'Statistik'][i]}</button>)}</div>
      {saved && <section className="hall-timing-notice" aria-label="Verbleibende Trainingszeit">
        <strong><Clock3 size={18} aria-hidden />{trainingRemaining > 0 ? `Noch ${hallClock(trainingRemaining)} Min. Trainingszeit` : 'Trainingsendzeit erreicht'}</strong>
        <p>Trainingsende {clockLabel(trainingDeadline)} Uhr</p>
      </section>}
      {saved && timing.projectedEnd && !completed ? <section className={`hall-timing-notice ${timing.delay > 0 ? 'is-delayed' : ''}`} role="status">
        <strong><Clock3 size={18} aria-hidden />{timing.delay > 0 ? `${Math.ceil(timing.delay / 60)} Min. über der Endzeit` : 'Im Zeitplan'}</strong>
        <p>Geplantes Ende {clockLabel(timing.deadline)} · voraussichtlich {clockLabel(timing.projectedEnd)} Uhr</p>
        {timing.delay > 0 ? <><p>Die Prognose rechnet ab jetzt mit den gespeicherten Spielzeiten und Wechselpausen.{current?.status === 'paused' ? ' Das pausierte Spiel müsste jetzt fortgesetzt werden.' : ''}</p>{timing.pending > 0 ? <>{timing.canFit ? <button type="button" className={button} disabled={readOnly || busy || dirty || configDirty || Boolean(goalPicker) || durationDirty} onClick={() => void shortenRemaining()}>Verbleibende Spiele kürzen</button> : <p>Alle verbleibenden Spiele passen auch mit je 1 Minute nicht mehr hinein. Bitte den Ablauf oder die verfügbare Endzeit manuell anpassen.</p>}<p>Spielzeiten beibehalten: einfach weiterspielen. Es wird kein Spiel automatisch gestrichen.</p></> : <p>Das laufende Spiel wird nicht automatisch gekürzt.</p>}</> : null}
      </section> : null}
      {tab === 'teams' ? <>
        {!day.previousDuelRound ? <details className="hall-settings" open={!started && !saved}>
          <summary><Clock3 size={20} aria-hidden /><span>Zeit & Spielform<small>{duelConfig ? `${availableIds.length} Spieler · 1 gegen 1` : `${count} Teams · ${format} gegen ${format}`} · {minutes} Min.</small></span><span className="hall-expand">⌄</span></summary>
        <fieldset disabled={readOnly || busy || started} className={`${TC_CARD} space-y-3 p-4 disabled:opacity-65`}>
          <legend className="sr-only">Zeit und Spielform</legend>
          <button type="button" aria-label="Dauer einstellen" aria-haspopup="dialog" className="hall-custom-duration is-active" onClick={() => { setDraftDuration(String(minutes)); setDurationPickerOpen(true); }}><Clock3 size={20} aria-hidden /><span>Dauer · {minutes} Min.<small>Antippen zum Einstellen</small></span><span aria-hidden>✎</span></button>
          {<div className="grid grid-cols-2 gap-3">
            <label className="text-[15px] text-white/70">Beginn<input aria-label="Hallenspieltag Beginn" className={input} type="time" value={startTime} onChange={e => { setStartTime(e.target.value); setMinutes(hallWindowMinutes(e.target.value, endTime)); }} /></label>
            <label className="text-[15px] text-white/70">Ende<input aria-label="Hallenspieltag Ende" className={input} type="time" value={endTime} onChange={e => { setEndTime(e.target.value); setMinutes(hallWindowMinutes(startTime, e.target.value)); }} /></label>
            <p className="col-span-2 text-[13px] text-white/55">{Number.isFinite(minutes) ? `${minutes} Minuten verfügbar${endTime < startTime ? ' · Ende am Folgetag' : ''}. ` : ''}Die Uhrzeiten gelten für den internen Spielplan.</p>
          </div>}
          <div className="grid grid-cols-2 gap-3">
            {!duelConfig && <label className="text-[15px] text-white/70">Mannschaften<select className={input} value={count} onChange={e => changeTeamCount(Number(e.target.value))}><option value={2}>2 Teams</option><option value={3}>3 Teams</option><option value={4}>4 Teams</option></select></label>}
            <label className="text-[15px] text-white/70">Spielform<select aria-label="Spielform" className={input} value={format} onChange={e => changeFormat(Number(e.target.value) as HallDay['format'])}>{indoor && <option value={1}>1 gegen 1 · Jeder gegen jeden</option>}{Array.from({ length: indoor ? 3 : 10 }, (_, i) => i + 2).map(n => <option key={n} value={n}>{n} gegen {n}</option>)}</select></label>
            {duelConfig ? <>
              <label className="text-[15px] text-white/70">Minuten pro Duell<input aria-label="Minuten pro Duell" className={input} type="number" min={1} max={30} step="any" value={Number.isFinite(target) ? target : ''} onChange={e => setTarget(e.target.value === '' ? NaN : Number(e.target.value))} /></label>
              <label className="text-[15px] text-white/70">Wechselpause (Sek.)<input className={input} type="number" min={0} max={300} step={1} value={Number.isFinite(pause) ? Math.round(pause * 60) : ''} onChange={e => setPause(e.target.value === '' ? NaN : Number(e.target.value) / 60)} /></label>
            </> : count > 2 ? <><label className="text-[15px] text-white/70">Wechselpause (Min.)<input className={input} type="number" min={0} max={5} step={0.5} value={pause} onChange={e => setPause(Number(e.target.value))} /></label>
            <label className="text-[15px] text-white/70">{cycles === 0 ? "Max. Spielzeit je Match (Min.)" : "Wunschspielzeit (Min.)"}<input className={input} type="number" min={2} max={20} value={target} onChange={e => setTarget(Number(e.target.value))} /></label>
            <label className="text-[15px] text-white/70">Jeder gegen jeden<select className={input} value={cycles} onChange={e => setCycles(Number(e.target.value))}><option value={0}>Automatisch · kurze Wartezeiten</option>{Array.from({ length: 8 }, (_, i) => <option value={i + 1} key={i}>{i + 1} Durchgänge</option>)}</select></label></> : <p className="col-span-2 text-[14px] text-white/65">Ein Match · zwei Teams · ohne Wechselpause. Spieler einteilen und Anpfiff starten.</p>}
          </div>
          {duelConfig && duelPreview ? <section className="hall-plan-summary" aria-label="Berechnete Zeitplanung" aria-live="polite">
            <header><Clock3 size={18} aria-hidden /><strong>{duelPreview.games.length} Duelle à {hallClock(duelPreview.seconds)} Min.</strong></header>
            <p>{availableIds.length - 1} Duelle pro Spieler · {hallClock(hallPlanSeconds(duelPreview))} Min. inklusive Wechselpausen.</p>
            <p>Sieg 2 Punkte · Unentschieden 1 Punkt · Niederlage 0 Punkte</p>
          </section> : preview ? <section className="hall-plan-summary" aria-label="Berechnete Zeitplanung" aria-live="polite">
            <header><Clock3 size={18} aria-hidden /><strong>{minutes} Minuten · {count} Teams</strong><span>{count === 2 ? 'Einzelmatch' : cycles === 0 ? 'Automatisch' : 'Zeitvorschlag'}</span></header>
            <div className="hall-plan-metrics">
              <div><small>Spiele</small><strong>{preview.count} × {hallClock(preview.seconds)}</strong><small>{preview.cycles} Durchgänge</small></div>
              <div><small>Einsatzzeit je Team</small><strong>{hallClock(preview.playPerTeam)} Min.</strong><small>{preview.gamesPerTeam} Spiele pro Team</small></div>
              <div><small>Wechselpause</small><strong>{hallClock(count === 2 ? 0 : pause * 60)} Min.</strong><small>{preview.count - 1} Pausen insgesamt</small></div>
              <div><small>{'longestWaitSeconds' in preview ? 'Längste Wartephase' : 'Restpuffer'}</small><strong>{hallClock('longestWaitSeconds' in preview ? Number(preview.longestWaitSeconds) : preview.buffer)} Min.</strong><small>{'longestWaitSeconds' in preview ? 'inklusive Wechselpausen' : 'nicht verplant'}</small></div>
            </div>
            <p>{hallClock(preview.count * preview.seconds)} Min. Spielen + {hallClock((preview.count - 1) * (count === 2 ? 0 : pause * 60))} Min. Wechselpausen{preview.buffer > 0 ? ` + ${hallClock(preview.buffer)} Min. Restpuffer` : ''} = {hallClock(minutes * 60)} Min.</p>
            {count > 2 && cycles === 0 ? <p>{count === 3 ? 'Kein Team wartet zwei Spiele hintereinander. ' : ''}Alle Teams haben gleich viele Spiele. Änderungen werden sofort neu berechnet.</p> : null}
          </section> : <p role="alert" className="text-red-200">{calculationError}</p>}
          {!started ? <p className="text-[13px] leading-relaxed text-white/55">Vorschau · Erst „Zeitplanung übernehmen“ bzw. „Spielplan erstellen & speichern“ speichert den neuen Plan.</p> : null}
          <button type="button" disabled={duelConfig ? !duelPreview : !preview} className={`${button} w-full`} onClick={() => void generate()}>{saved ? 'Zeitplanung übernehmen' : 'Spielplan erstellen & speichern'}</button>
        </fieldset>
        </details> : <p className="text-[15px] text-white/65">Zwei Dreierteams einteilen. Die Dauer lässt sich im Spielplan vor dem Anpfiff ändern.</p>}
        {firstPairingControl}
        {day.games.some(game => game.seconds !== undefined) ? <p className="text-[15px] text-white/60">Individuelle Spielzeiten stehen im Spielplan. Dadurch kann die Gesamtspielzeit der Teams unterschiedlich sein.</p> : null}
        {started && !isDuel ? <p className="text-[15px] text-white/60">Spieler und Teamnamen kannst du zwischen den Spielen ändern. Bisherige Ergebnisse bleiben bei den Teamfarben, die Aufstellungen und Einsatzzeiten beim jeweiligen Spiel.</p> : null}
        {!duelConfig && <div className="hall-team-cards">{day.teams.map((team, i) => <details key={i} className="hall-settings hall-team-card" style={{ "--team-color": hallColor(i) } as React.CSSProperties}><summary><Shirt size={22} aria-hidden /><span>{team.name}<small>{team.playerIds.length} Spieler · {Math.min(day.format, team.playerIds.length)} Feld · {Math.max(0, team.playerIds.length - day.format)} Bank</small></span><span className="hall-expand">⌄</span></summary><div className="p-3"><label className="flex items-center gap-2"><Shirt className="h-6 w-6 shrink-0" style={{ color: hallColor(i) }} aria-hidden /><span className="sr-only">Name Team {i + 1}</span><input className={`${input} min-w-0 px-2 font-bold`} maxLength={32} disabled={readOnly || teamsLocked || busy} value={team.name} onChange={e => setDay(prev => ({ ...prev, teams: prev.teams.map((t, n) => n === i ? { ...t, name: e.target.value } : t) }))} /></label><p className="mt-2 text-[15px] text-white/65">{team.playerIds.length} Spieler {team.playerIds.length > day.format ? '· mit Wechselspielern' : ''}</p><p className="mt-1 break-words text-[15px] text-white/80">{team.playerIds.map(id => names.get(id) ?? 'Nicht mehr im Kader').join(' · ') || 'Noch keine Spieler'}</p></div></details>)}</div>}
        {(teamsLocked || readOnly) && extraPlayers.length > 0 ? <section className="rounded-xl border border-white/10 p-3">
          <h3 className="font-semibold">Zusätzliche Teilnehmer</h3>
          <ul className="mt-1 text-white/75">{extraPlayers.map(player => <li key={player.id}>{player.name} · {player.kind === 'guest' ? 'Gast' : player.team}</li>)}</ul>
        </section> : null}
        {teamsLocked && !isDuel ? <p className="text-[15px] text-amber-200">Bitte zuerst das aktuelle Spiel beenden. Danach kannst du die Mannschaften umstellen.</p> : null}
        {!teamsLocked && !readOnly && (!duelConfig || !started) ? <>
          <details className="hall-settings hall-roster" open={!started}>
            <summary><Shirt size={20} aria-hidden /><span>{duelConfig ? 'Teilnehmer der Duellrunde' : 'Spieler einteilen'}</span><span className="hall-expand" aria-hidden>⌄</span></summary>
            <div className="hall-roster-body">
              <div className="hall-roster-actions">
                <button type="button" className="hall-roster-action hall-roster-add" disabled={busy || extraPlayers.length >= 40} aria-expanded={addMode !== 'closed'} aria-controls="hall-roster-picker" onClick={() => addMode === 'closed' ? setAddMode('choice') : closePlayerPicker()}><UserPlus size={17} aria-hidden />Spieler hinzufügen</button>
                {!duelConfig && <button type="button" className="hall-roster-action" disabled={busy} title="Zugesagte Spieler gleichmäßig verteilen" onClick={() => { if (day.teams.some(t => t.playerIds.length) && !window.confirm('Vorhandene Einteilung neu verteilen?')) return; const next = structuredClone(day); next.teams.forEach(t => { t.playerIds = []; }); availableIds.forEach((id, i) => next.teams[i % next.teams.length].playerIds.push(id)); setDay(next); }}>
                  <Shuffle size={17} aria-hidden />Verteilen
                </button>}
              </div>
              <fieldset id="hall-roster-picker" disabled={busy} hidden={addMode === 'closed'} className="hall-roster-picker">
                <div className="hall-roster-picker-heading">
                  <h3>{addMode === 'guest' ? 'Probetraining / Gast' : addMode === 'club' ? 'Aus anderer Mannschaft' : 'Spieler hinzufügen'}</h3>
                  <button type="button" className="hall-roster-icon" aria-label="Auswahl schließen" onClick={closePlayerPicker}><X size={18} aria-hidden /></button>
                </div>
                {addMode === 'choice' ? <div className="hall-roster-choices">
                  <button type="button" className="hall-roster-choice" onClick={() => setAddMode('guest')}><UserPlus size={18} aria-hidden /><span>Probetraining / Gast</span><ChevronRight size={16} aria-hidden /></button>
                  <button type="button" className="hall-roster-choice" onClick={() => setAddMode('club')}><Users size={18} aria-hidden /><span>Aus anderer Mannschaft</span><ChevronRight size={16} aria-hidden /></button>
                </div> : null}
                {addMode === 'guest' ? <div className="hall-roster-choices">
                  <label>Name des Gasts<input className={input} autoFocus maxLength={80} value={guestName} onChange={e => setGuestName(e.target.value)} /></label>
                  <p>Nur für diesen Trainingstermin.</p>
                  <button type="button" className="hall-roster-action hall-roster-add" disabled={!guestName.trim()} onClick={() => addPlayer({ id: `guest-${crypto.randomUUID()}`, name: guestName.trim(), kind: 'guest' })}>Gast hinzufügen</button>
                </div> : null}
                {addMode === 'club' ? <div className="hall-roster-choices">
                  <label>Vereinsspieler suchen<input className={input} autoFocus maxLength={80} placeholder="Mindestens 2 Zeichen" value={clubSearch} onChange={e => setClubSearch(e.target.value)} /></label>
                  {clubStatus === 'loading' ? <p role="status">Suche läuft…</p> : null}
                  {clubStatus === 'error' ? <p role="alert">Vereinsspieler konnten nicht geladen werden. Bitte starte die Suche erneut.</p> : null}
                  {clubStatus === 'ready' ? (clubCandidates.length ? clubCandidates.map(player => <button type="button" key={player.id} className="hall-roster-choice" onClick={() => addPlayer({ ...player, kind: 'club' })}><span>{player.name} · {player.team}</span><ChevronRight size={16} aria-hidden /></button>) : <p role="status">Keine weiteren Spieler gefunden.</p>) : null}
                </div> : null}
              </fieldset>
              {[...new Set([...extraById.keys(), ...availableIds, ...day.teams.flatMap(team => team.playerIds)])].map(id => {
                const extra = extraById.get(id);
                const name = names.get(id) ?? 'Spieler';
                return <div key={id} className="hall-roster-player">
                  <div className="hall-roster-player-heading">
                    <p className="hall-roster-player-name">{name}{extra ? <span className="hall-roster-tag">{extra.kind === 'guest' ? 'Gast' : extra.team}</span> : !availableIds.includes(id) ? ' · abgemeldet' : ''}</p>
                    {extra && !hasPlayed(id) ? <button type="button" className="hall-roster-icon" aria-label={`${name} entfernen`} disabled={busy} onClick={() => removePlayer(id)}><Trash2 size={18} className="mx-auto" aria-hidden /></button> : null}
                  </div>
                  {!duelConfig && <div className="hall-team-options" role="group" aria-label={`Team für ${name}`}>{day.teams.map((team, i) => <button key={i} type="button" className={`hall-team-option ${team.playerIds.includes(id) ? 'is-selected' : ''}`} style={{ '--team-color': hallColor(i) } as React.CSSProperties} disabled={busy} aria-pressed={team.playerIds.includes(id)} onClick={() => assign(id, team.playerIds.includes(id) ? -1 : i)}><Shirt size={17} aria-hidden />{team.name}</button>)}</div>}
                </div>;
              })}
            </div>
          </details>
          {!duelConfig && <><button type="button" disabled={busy || !dirty || configDirty || (started && !ready)} className={`${button} w-full sz-club-tab-active`} onClick={() => void persist(day)}>{busy ? 'Speichert…' : !dirty && saved && !configDirty ? 'Mannschaften gespeichert ✓' : 'Mannschaften speichern'}</button>
          {!ready ? <p className="text-[15px] text-white/60">Zum Start alle Zusagen zuteilen: Jedes Team braucht mindestens {day.format} verfügbare Spieler. {started ? 'Bitte vor dem Speichern alle Teams vollständig einteilen.' : 'Eine unvollständige Einteilung kannst du als Entwurf speichern.'}</p> : null}
          {started && !day.previousDuelRound ? <button type="button" disabled={busy || dirty || configDirty} className={`${button} w-full`} onClick={() => void resetPlan()}>Neuen Spielplan erstellen</button> : null}</>}
        </> : null}
      </> : null}
      {tab === 'games' ? <>
        {goalPicker && !readOnly ? <section ref={scorerPanel} tabIndex={-1} className="hall-scorer-picker" role="region" aria-label="Torschützen auswählen">
          <div className="hall-scorer-heading"><span style={{ color: hallColor(goalPicker.team) }}><Goal size={22} aria-hidden /> {day.teams[goalPicker.team].name}</span><span>{goalPicker.timeUnknown ? 'Nachgetragen' : hallClock(goalPicker.second)}</span></div>
          <h3>{goalPicker.goal === undefined ? 'Wer hat getroffen?' : 'Torschützen ergänzen'}</h3>
          <p>{goalPicker.goal === undefined ? (day.games[goalPicker.game].status === 'finished' ? 'Tor nachtragen. Die ursprüngliche Torzeit ist nicht erfasst.' : 'Torzeit ist vorgemerkt. Die Spieluhr läuft weiter.') : 'Spielstand und Torzeit bleiben erhalten.'}</p>
          <button type="button" className="hall-match-button" aria-pressed={Boolean(goalPicker.ownGoal)} disabled={busy} onClick={() => setGoalPicker({ ...goalPicker, ownGoal: !goalPicker.ownGoal })}>Eigentor {goalPicker.ownGoal ? '✓' : ''}</button>
          {goalPicker.ownGoal ? <p>Eigentor des Gegners · zählt für {day.teams[goalPicker.team].name}. Kein Treffer in der Torschützenwertung.</p> : null}
          <div className="hall-scorer-options">{goalScorerIds.map(id => <button type="button" key={id} disabled={busy} onClick={() => void saveGoalScorer(id)}><span style={{ color: hallColor(goalPicker.team) }}><Shirt size={21} aria-hidden /></span>{names.get(id) ?? 'Spieler'}</button>)}</div>
          <button type="button" className="hall-match-button hall-match-primary" disabled={busy} onClick={() => void saveGoalScorer()}>Ohne Torschützen speichern</button>
          <button type="button" className="hall-match-text-button" disabled={busy} onClick={() => setGoalPicker(null)}>Abbrechen</button>
        </section> : null}
        {current ? <section className="hall-match-screen" aria-label="Aktuelles Trainingsspiel">
          <header className="hall-match-topline"><span className={`hall-match-status ${current.status === 'running' && elapsed < matchSeconds ? 'is-running' : ''}`}><i />{elapsed >= matchSeconds ? 'Abpfiff' : current.status === 'running' ? 'Live' : 'Pause'}</span><span>Spiel {activeIndex + 1} <span className="hall-match-muted">/ {day.games.length}</span></span><span>{day.format} gegen {day.format}</span></header>
          <div className="hall-match-scoreboard">
            {[current.home, current.away].map((team, side) => <React.Fragment key={team}>
              {side === 1 ? <span className="hall-match-score-divider" aria-hidden>:</span> : null}
              <div className="hall-match-team" style={{ '--team-color': hallColor(team) } as React.CSSProperties}><span className="hall-match-shirt"><Shirt size={30} strokeWidth={1.8} aria-hidden /></span><h3>{day.teams[team].name}</h3><strong className="hall-match-score">{hallScore(current, team)}</strong></div>
            </React.Fragment>)}
          </div>
          <div className="hall-match-clock"><span className="hall-match-eyebrow">VERBLEIBENDE SPIELZEIT</span><strong role="timer" aria-label="Verbleibende Spielzeit">{hallClock(Math.ceil(Math.max(0, matchSeconds - elapsed)))}</strong><span>{hallClock(elapsed)} gespielt · {hallClock(matchSeconds)} Min.</span></div>
          <div className="hall-match-progress" role="progressbar" aria-label="Gespielte Zeit" aria-valuemin={0} aria-valuemax={matchSeconds} aria-valuenow={Math.floor(elapsed)}><span style={{ width: `${Math.min(100, elapsed / matchSeconds * 100)}%` }} /></div>
          {elapsed >= matchSeconds ? <p role="status" className="hall-match-expired">Spielzeit abgelaufen · Spiel beenden</p> : null}
          {!readOnly ? <div className="hall-match-actions">
            <div className="hall-match-goal-actions">{[current.home, current.away].map(team => <button key={team} className="hall-match-goal-button" style={{ '--team-color': hallColor(team) } as React.CSSProperties} type="button" disabled={busy || Boolean(goalPicker) || current.status !== 'running' || elapsed >= matchSeconds} onClick={() => void mutateGame('goal', team)}><Goal size={22} aria-hidden /><span>+ Tor {day.teams[team].name}</span></button>)}</div>
            <div className="hall-match-secondary-actions"><button className="hall-match-button" type="button" disabled={busy || Boolean(goalPicker) || elapsed >= matchSeconds} onClick={() => void mutateGame(current.status === 'running' ? 'pause' : 'start')}>{current.status === 'running' ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}{current.status === 'running' ? 'Pause' : 'Weiter'}</button><button type="button" className="hall-match-button" aria-label="Letztes Tor zurücknehmen" disabled={busy || Boolean(goalPicker) || !current.goals.length} onClick={() => void mutateGame('undo')}><Undo2 size={17} aria-hidden /><span>Tor zurück</span></button></div>
            <button type="button" className="hall-match-button hall-match-finish" disabled={busy || Boolean(goalPicker)} onClick={() => void mutateGame('finish')}>Spiel beenden</button>
          </div> : null}
          <div className="hall-match-history"><h4>Spielverlauf <span>{current.goals.length} Tore</span></h4>{goalHistory(activeIndex)}</div>
        </section> : null}
        {!readOnly ? <div className="hall-sound-toolbar"><button type="button" className={`hall-sound-round ${soundEnabled ? 'is-on' : ''}`} aria-label={`Schlusssirene ${soundEnabled ? 'ausschalten' : 'einschalten'}`} aria-pressed={soundEnabled} onClick={async () => { if (soundEnabled) { setSoundEnabled(false); armedGame.current = null; } else { setSoundEnabled(true); const context = await prepareSound(); if (context && current?.status === 'running' && elapsed < matchSeconds) armedGame.current = gameKey; } }}>{soundEnabled ? <Volume2 size={23} aria-hidden /> : <VolumeX size={23} aria-hidden />}</button><div><strong>Schlusssirene {soundEnabled ? 'ein' : 'aus'}</strong><p>App geöffnet und Bildschirm eingeschaltet lassen.</p></div><button type="button" className="hall-match-text-button" onClick={async () => { const context = await prepareSound(); if (context) { playSiren(context); if (soundEnabled && current?.status === 'running') armedGame.current = gameKey; } }}>Ton testen</button>{soundError ? <p role="status">{soundError}</p> : null}</div> : null}
        {current && !isDuel ? <section className="hall-player-panel">
          <h3>Aufstellung & Wechsel</h3>
          {!current.participation ? <p>Für dieses bereits gestartete Spiel wurden keine Einsatzzeiten erfasst. Erfassung beginnt ab dem nächsten Spiel.</p> :
            [current.home, current.away].map(team => {
              const participation = current.participation![team];
              const on = participation.stints.at(-1)!.on;
              const bench = participation.roster.filter(id => !on.includes(id) && hallCanPlay(current, team, id));
              const selected = outgoing !== null && on.includes(outgoing);
              const disabled = readOnly || busy || elapsed >= matchSeconds;
              const canRequestRelief = (selected || on.length < day.format) && !readOnly && elapsed < matchSeconds;
              const candidates = canRequestRelief && !disabled
                ? hallReliefCandidates(day, activeIndex, team).filter(player => availableIds.includes(player.id))
                : [];
              const changeLineup = async (lineup: string[]) => {
                if (dirty || configDirty) return;
                try {
                  if (await persist(changeHallPlayers(day, activeIndex, team, lineup))) setOutgoing(null);
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Wechsel konnte nicht gespeichert werden.');
                }
              };
              return <div key={team} className="hall-player-team" style={{ '--team-color': hallColor(team) } as React.CSSProperties}>
                <h4>{day.teams[team].name} · {on.length} am Feld</h4>
                <div className="hall-player-chips">
                  {on.map(id => <button key={id} type="button" aria-pressed={outgoing === id} disabled={disabled}
                    onClick={() => setOutgoing(outgoing === id ? null : id)}>
                    {names.get(id) ?? 'Spieler'}{outgoing === id ? ' · Raus' : ''}
                  </button>)}
                </div>
                {bench.length > 0 ? <p>Bank · zuerst Spieler am Feld, dann Ersatz antippen</p> : null}
                <div className="hall-player-chips">
                  {bench.map(id => <div key={id}>
                    <button type="button" disabled={disabled || !selected}
                      onClick={() => void changeLineup(on.map(player => player === outgoing ? id : player))}>
                      {names.get(id) ?? 'Spieler'} · Rein
                    </button>
                    {on.length <= day.format ? <button type="button" disabled={disabled}
                      aria-label={on.length === day.format ? `Zusatzspieler ${names.get(id) ?? id}` : `${names.get(id) ?? id} aufs Feld`}
                      onClick={() => void changeLineup([...on, id])}>
                      {on.length === day.format ? '+ Zusatzspieler' : '+ Aufs Feld'}
                    </button> : null}
                  </div>)}
                </div>
                {on.length > day.format && selected ? <button type="button" className="hall-match-button" disabled={disabled}
                  onClick={() => void changeLineup(on.filter(id => id !== outgoing))}>Zusatzspieler auf Bank</button> : null}
                {canRequestRelief ? <details className="hall-settings mt-3">
                  <summary className="hall-match-button">
                    {selected ? 'Verletzt raus · Aushilfe aus anderem Team' : `+ Aushilfe für ${day.teams[team].name}`}
                  </summary>
                  <div className="space-y-2 p-3">
                    <p>{selected ? `${names.get(outgoing!) ?? 'Spieler'} pausiert für den restlichen Hallenspieltag. ` : ''}Die Aushilfe gilt für dieses Spiel.</p>
                    {candidates.map(({ id, source, onField }) => <button key={id} type="button" className="hall-match-button w-full"
                      disabled={disabled || dirty || configDirty} onClick={() => void saveRelief(team, id, selected ? outgoing : null)}>
                      {names.get(id) ?? 'Spieler'} · {day.teams[source].name} → {day.teams[team].name}{onField ? ' (vom Feld)' : ''}
                    </button>)}
                    {!busy && candidates.length === 0 ? <p>Kein Spieler aus einem anderen Team verfügbar.</p> : null}
                  </div>
                </details> : null}
              </div>;
            })}
        </section> : null}
        {nextIndex >= 0 && activeIndex < 0 ? <div className="hall-next-match">
          <span className="hall-match-eyebrow">NÄCHSTES SPIEL · {nextIndex + 1} / {day.games.length}</span>
          <h3><span className="hall-pairing-team" style={{ color: hallColor(day.games[nextIndex].home) }}>{day.teams[day.games[nextIndex].home].name}</span> <span>–</span> <span className="hall-pairing-team" style={{ color: hallColor(day.games[nextIndex].away) }}>{day.teams[day.games[nextIndex].away].name}</span></h3>
          {firstPairingControl}
          {!readOnly ? <div className="hall-duration-editor">
            <label htmlFor="hall-game-minutes"><Clock3 size={16} aria-hidden />Spielzeit vor Anpfiff</label>
            <div className="hall-duration-fields">
              <button type="button" aria-label="Spielzeit um eine Minute verkürzen" disabled={busy || draftSeconds - 60 < 60} onClick={() => setDurationMinutes(value => value - 1)}>−</button>
              <label><select id="hall-game-minutes" aria-label="Spielzeit Minuten" value={durationMinutes} disabled={busy} onChange={e => setDurationMinutes(Number(e.target.value))}>{Array.from({ length: 30 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select><span>Min.</span></label><span>:</span>
              <label><select aria-label="Spielzeit Sekunden" value={durationSeconds} disabled={busy} onChange={e => setDurationSeconds(Number(e.target.value))}>{Array.from({ length: 12 }, (_, i) => i * 5).map(value => <option key={value} value={value}>{String(value).padStart(2, '0')}</option>)}</select><span>Sek.</span></label>
              <button type="button" aria-label="Spielzeit um eine Minute verlängern" disabled={busy || draftSeconds + 60 > 1800} onClick={() => setDurationMinutes(value => value + 1)}>+</button>
            </div>
            {durationDirty ? <button type="button" className="hall-match-button" disabled={busy || !durationValid || dirty || configDirty} onClick={() => void saveDuration()}>Spielzeit übernehmen</button> : <p>Gespeichert: {hallClock(nextSeconds)} Minuten · nur für dieses Spiel</p>}
            {!durationValid ? <p role="alert">Bitte 1:00 bis 30:00 Minuten wählen.</p> : null}
          </div> : <p>Spielzeit: {hallClock(nextSeconds)} Min.</p>}
          <button type="button" className="hall-match-button hall-match-primary" disabled={busy || dirty || configDirty || durationDirty || readOnly || !ready || nextDuelPlayerMissing} onClick={() => void mutateGame('start')}>Spiel starten</button>
          {nextDuelPlayerMissing
            ? <p className="text-[15px] text-amber-200">Beide Spieler müssen für dieses Duell anwesend sein.</p>
            : (!ready || dirty || configDirty) ? <p className="text-[15px] text-amber-200">{isDuel ? 'Bitte zuerst den Spielplan mit den anwesenden Spielern speichern.' : 'Bitte zuerst Teams vollständig einteilen und speichern.'}</p> : null}
        </div> : null}
        {nextIndex < 0 && !current ? <p role="status" className="text-[18px] font-bold text-emerald-300">{isDuel ? 'Duellrunde abgeschlossen ✓' : canAppendGame ? 'Alle geplanten Spiele beendet ✓' : 'Hallenspieltag abgeschlossen ✓'}</p> : null}
        {canAppendGame && !readOnly ? <section className="hall-plan-summary">
          <header><Clock3 size={18} aria-hidden /><strong>Weiteres Spiel</strong></header>
          {followupPicker("Minuten für weiteres Spiel")}
          <p>Die bisherigen Ergebnisse, Aufstellungen und Einsatzzeiten bleiben erhalten.</p>
          <button type="button" className={`${button} sz-club-tab-active`} disabled={busy || loading || dirty || configDirty || !ready || !/^\d+$/.test(followupMinutes) || Number(followupMinutes) < 1 || Number(followupMinutes) > 30} onClick={() => void appendGame()}>Weiteres Spiel hinzufügen</button>
          <button type="button" className={`${button} w-full`} disabled={busy || loading || dirty || configDirty || !ready || !/^\d+$/.test(followupMinutes) || Number(followupMinutes) < 1 || Number(followupMinutes) > 30} onClick={() => void appendGame(true)}>Weiteres Spiel · Teams neu einteilen</button>
        </section> : null}
        {plannedSeconds > day.total && !started ? <p className="hall-match-expired">Geplante Dauer {hallClock(plannedSeconds)} Min. · {hallClock(plannedSeconds - day.total)} Min. über der verfügbaren Trainingszeit</p> : null}
        {!isDuel && <p className="text-[15px] text-white/60">Startaufstellung automatisch nach geringster erfasster Spielzeit; weitere Spieler bleiben auf der Teambank. Geplante Zeiten. Bei Verzögerungen startest du jedes Spiel selbst.</p>}
        <div className="hall-match-fixtures">{day.games.map((g, i) => <details key={i} className="hall-match-fixture">
          <summary><span className="hall-fixture-number">{i + 1}</span><span className="hall-fixture-teams"><span><span style={{ color: hallColor(g.home) }}>{day.teams[g.home].name}</span> <span className="text-white/35">–</span> <span style={{ color: hallColor(g.away) }}>{day.teams[g.away].name}</span></span><small>{gameTime(i)} · {hallClock(hallGameSeconds(day, g))} Min. · {g.status === 'finished' ? 'Beendet' : g.status === 'running' ? 'Live' : g.status === 'paused' ? 'Pause' : 'Geplant'}</small></span><strong>{g.status !== 'pending' ? `${hallScore(g, g.home)}:${hallScore(g, g.away)}` : '–:–'}</strong></summary>
          {!readOnly && g.status === 'finished' ? <div className="space-y-3 p-3">
            <button type="button" className="hall-match-button w-full" aria-label={`Ergebnis von Spiel ${i + 1} korrigieren`} aria-expanded={correctingGame === i} disabled={busy || Boolean(goalPicker) || dirty || configDirty} onClick={() => setCorrectingGame(correctingGame === i ? null : i)}>{correctingGame === i ? 'Korrektur schließen' : 'Ergebnis korrigieren'}</button>
            {g.elapsed < hallGameSeconds(day, g) ? <button type="button" className="hall-match-button w-full" disabled={busy || Boolean(goalPicker) || dirty || configDirty} onClick={async () => { if (window.confirm(`Spiel ${i + 1}: volle Spielzeit von ${hallClock(hallGameSeconds(day, g))} Minuten anrechnen? Die Spielzeiten werden neu berechnet.`)) await persist(creditHallFullDuration(day, i)); }}>Volle Spielzeit anrechnen · {hallClock(hallGameSeconds(day, g))} Min.</button> : null}
            {correctingGame === i ? <><p className="text-[14px] text-white/60">Fehlendes Tor nachtragen oder ein falsches Tor unten entfernen. Tabelle und Torschützenliste passen sich automatisch an.</p><div className="flex flex-wrap gap-2">{[g.home, g.away].map(team => <button key={team} type="button" className="hall-match-button flex-1" disabled={busy || Boolean(goalPicker) || dirty || configDirty || g.goals.length >= 200} onClick={() => setGoalPicker({ game: i, team, second: 0, timeUnknown: true })}>+ Tor {day.teams[team].name}</button>)}</div></> : null}
          </div> : null}
          {g.status === 'finished' && !isDuel && g.participation ? <div className="space-y-2 px-3 pb-3 text-[14px] text-white/65">{[g.home, g.away].map(team => <p key={team}><strong style={{ color: hallColor(team) }}>{day.teams[team].name}:</strong> {g.participation?.[team]?.roster.map(id => names.get(id) ?? 'Spieler').join(' · ') || 'Keine Aufstellung gespeichert'}</p>)}</div> : null}
          {goalHistory(i)}
        </details>)}</div>
      </> : null}
      {isDuel && completed && !readOnly && (tab === 'games' || tab === 'table') ? <section className="hall-plan-summary">
        <header><Clock3 size={18} aria-hidden /><strong>Weiterer Spielblock · 3 gegen 3</strong></header>
        {followupPicker("Minuten für 3 gegen 3")}
        <p>Die Duellergebnisse und die Tabelle bleiben abrufbar. Einen mitspielenden Trainer kannst du bei der Teameinteilung hinzufügen.</p>
        <button type="button" className={`${button} sz-club-tab-active`} disabled={busy || dirty || configDirty || !/^\d+$/.test(followupMinutes) || Number(followupMinutes) < 1 || Number(followupMinutes) > 30}
          onClick={async () => {
            if (Date.now() + Number(followupMinutes) * 60000 > trainingDeadline && !window.confirm(`Das Spiel endet nach der geplanten Trainingsendzeit (${clockLabel(trainingDeadline)} Uhr). Trotzdem hinzufügen?`)) return;
            const next = createHallFollowupMatch(day, availableIds, Number(followupMinutes), clockLabel(Date.now()));
            // The chosen match length and remaining training window are independent.
            next.total = Math.max(next.total, Math.ceil((trainingDeadline - Date.now()) / 60000) * 60);
            next.buffer = Math.max(0, next.total - hallPlanSeconds(next));
            if (await persist(next)) {
              init(next);
              armedGame.current = null;
              soundedGame.current = null;
              setTab('teams');
            }
          }}>3 gegen 3 hinzufügen</button>
      </section> : null}
      {tab === 'times' ? <section className="hall-player-panel">
        <h3 className="hall-stats-title"><BarChart3 size={22} aria-hidden />Statistik · Einsatzzeiten</h3><p>Spieler · aus den Trainingsmatches · geringste Einsatzzeit zuerst</p>
        <section className="hall-plan-summary" aria-label="Trainingsbilanz">
          <header><Clock3 size={18} aria-hidden /><strong>{completed ? 'Abschlussübersicht' : 'Zwischenstand'}</strong><span>{finishedCount} / {day.games.length} Spiele beendet</span></header>
          <div className="hall-plan-metrics"><div><small>Geplante Matchzeit · ohne Pausen</small><strong>{hallClock(day.games.reduce((sum, g) => sum + (g.originalSeconds ?? hallGameSeconds(day, g)), 0))} Min.</strong></div><div><small>Tatsächlich gespielt · ohne Pausen</small><strong>{hallClock(day.games.reduce((sum, g) => sum + hallElapsed(g, hallGameSeconds(day, g), now), 0))} Min.</strong></div></div>
          {completed && timing.projectedEnd ? <p>Letzter Abpfiff {clockLabel(timing.projectedEnd)} Uhr · geplantes Ende {clockLabel(timing.deadline)} Uhr</p> : null}
          {reliableTimes.length < 2 ? <p>Für einen verlässlichen Spielzeitvergleich fehlen noch erfasste Einsatzzeiten.</p> : spread > 0 ? <p>Spielzeitunterschied: {hallClock(spread)} Min. zwischen den zuverlässig erfassten Spielern. Spieler mit der geringsten Einsatzzeit stehen oben.</p> : <p>Die erfassten Einsatzzeiten sind derzeit ausgeglichen.</p>}
          <p>Bei unterschiedlich großen Teams können Spieler trotz gleicher Teamspielzeit unterschiedlich lange am Feld stehen. Geschätzte oder unvollständige Zeiten zählen nicht zum Vergleich.</p>
        </section>
        {playerTimes.untracked > 0 ? <p className="hall-time-note">Ältere Spiele: Bei Teams ohne Bank wird die gespielte Matchzeit anhand der aktuellen Einteilung zugeordnet (≈). Frühere Wechsel sind nicht gespeichert. Bei Teams mit Bank bleibt die individuelle Zeit unvollständig (—).</p> : null}
        {playerTimes.players.map(p => <div className="hall-player-time" key={p.id}><span>{names.get(p.id) ?? 'Spieler'}<small>{p.incomplete ? 'Unvollständig · frühere Wechsel fehlen' : p.estimated ? 'Aus Matchdauer · aktuelle Teameinteilung' : 'Mit Wechseln erfasst'}</small></span><strong>{p.incomplete ? (p.seconds > 0 ? `≥ ${hallClock(p.seconds)}` : '—') : `${p.estimated ? '≈ ' : ''}${hallClock(p.seconds)}`}<small>Min.</small></strong></div>)}
        <details className="hall-settings mt-3"><summary><Clock3 size={20} aria-hidden /><span>Spielzeiten je Match<small>Gespielte Dauer aus dem Trainingsmatch</small></span><span className="hall-expand">⌄</span></summary>{day.games.map((game, i) => game.status !== 'pending' ? <div key={i} className="hall-player-time px-3"><span>{day.teams[game.home].name} – {day.teams[game.away].name}<small>Spiel {i + 1}</small></span><strong>{hallClock(hallElapsed(game, hallGameSeconds(day, game), now))}<small>Min.</small></strong></div> : null)}</details>
      </section> : null}
      {tab === 'table' ? <div className="hall-results">
        <header className="hall-results-heading"><span><Trophy size={18} aria-hidden />Trainingstabelle</span><small>{finishedCount} / {day.games.length} Spiele beendet</small></header>
        {finishedCount > 0 && standings[0] ? <div className="hall-results-leader"><Trophy size={26} aria-hidden /><div><small>Tabellenführer</small><strong style={{ color: hallColor(standings[0].id) }}>{standings[0].name}</strong></div><b>{standings[0].points}<small>Punkte</small></b></div> : null}
        <div className="hall-standings-wrap"><table className="hall-standings"><caption className="sr-only">Interne Trainingstabelle · beendete Spiele</caption><thead><tr><th scope="col"><span className="sr-only">Platz</span>#</th><th scope="col">{isDuel ? 'Spieler' : 'Team'}</th><th scope="col">Sp.</th><th scope="col">Tore</th><th scope="col">Diff.</th><th scope="col">Pkt.</th></tr></thead><tbody>{standings.map((row, index) => <tr key={row.id} className={index === 0 && finishedCount ? 'is-leader' : ''}><td><span className="hall-rank">{index + 1}</span></td><th scope="row"><span className="hall-table-team"><i style={{ background: hallColor(row.id) }} />{row.name}</span></th><td>{row.played}</td><td>{row.goals}:{row.against}</td><td className="hall-goal-diff">{row.goals - row.against > 0 ? '+' : ''}{row.goals - row.against}</td><td><strong className="hall-points">{row.points}</strong></td></tr>)}</tbody></table></div>
        <p className="hall-results-note">Sieg {isDuel ? 2 : 3} · Unentschieden 1 · Niederlage 0 Punkte</p>
        <section className="hall-scorers"><header className="hall-results-heading"><span><Crown size={19} aria-hidden />Torschützen</span><small>Beendete Spiele</small></header>
          {scorers.players.length ? <>
            <div className="hall-scorer-king"><Crown size={25} aria-hidden /><div><small>{scorers.players.filter(row => row.rank === 1).length > 1 ? 'Torschützenkönige' : 'Torschützenkönig'}</small><strong>{scorers.players.filter(row => row.rank === 1).map(row => row.name).join(' · ')}</strong></div><b>{scorers.players[0].goals}<small>{scorers.players[0].goals === 1 ? 'Tor' : 'Tore'}</small></b></div>
            <ol className="hall-scorer-ranking">{scorers.players.map(row => <li key={row.id}><span className="hall-rank">{row.rank}</span><span className="hall-scorer-jersey" style={{ color: hallColor(row.teams[0]) }}><Shirt size={21} aria-hidden /></span><div><strong>{row.name}</strong><small>{row.teams.map(team => day.teams[team].name).join(' · ')}</small></div><b>{row.goals}<small>{row.goals === 1 ? 'Tor' : 'Tore'}</small></b></li>)}</ol>
          </> : <p className="hall-scorers-empty">Noch keine Torschützen aus beendeten Spielen. Beim Tor einen Spieler auswählen oder im Spielverlauf ergänzen.</p>}
          {scorers.unassigned ? <p className="hall-scorers-unassigned">{scorers.unassigned} {scorers.unassigned === 1 ? 'Tor noch ohne Torschützen' : 'Tore noch ohne Torschützen'} · im Spielplan nachtragen</p> : null}
        </section>
      </div> : null}
    </div>}
  </Modal>;
}

