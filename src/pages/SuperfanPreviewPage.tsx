import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Gift, MapPin, Navigation, ScanLine, Trophy } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { isStagingApp } from '../lib/appEnvironment';
import { PageShell } from '../ui';
import { checkIn, redeem, demoMatches, demoRewards, initialSuperfan, type DemoMatch, type SuperfanState } from '../features/superfan/previewRules';

function Ball({ collected }: { collected: boolean }) {
  const panel = collected ? '#202124' : '#66636c';
  return (
    <div className={'flex aspect-square items-center justify-center rounded-xl ' + (collected ? 'bg-[rgb(var(--club-accent-text-rgb)/0.18)]' : 'bg-neutral-500/10')} aria-label={collected ? 'Gesammelt' : 'Offen'}>
      <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
        <circle cx="24" cy="24" r="20" fill={collected ? '#f5f5f5' : '#39363e'} stroke={collected ? '#fff' : '#66636c'} strokeWidth="1.5"/>
        <g fill={panel}><path d="M24 13 34 20 30 32 18 32 14 20Z"/><path d="M15 5 24 4 33 5 28 10 20 10Z"/><path d="M4 19 8 11 12 18 9 25 4 28Z"/><path d="M44 19 40 11 36 18 39 25 44 28Z"/><path d="M8 35 15 35 20 43 14 42Z"/><path d="M40 35 33 35 28 43 34 42Z"/></g>
        <path d="M24 13V9M14 20 9 19M34 20 39 19M18 32 14 37M30 32 34 37" fill="none" stroke={panel} strokeWidth="1.4"/>
      </svg>
    </div>
  );
}


const storageKey = 'superfan-preview-v2';
function loadPass(): SuperfanState {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (raw) {
      const value = JSON.parse(raw);
      if (Number.isInteger(value.balance) && value.balance >= 0 && Array.isArray(value.checked) && Array.isArray(value.redeemed)) return value;
    }
  } catch { /* test pass remains usable without storage */ }
  return initialSuperfan();
}
export function SuperfanPreviewPage(): React.ReactElement {
  const [pass, setPass] = useState(loadPass);
  const [status, setStatus] = useState('');
  const [home, setHome] = useState(false);
  useEffect(() => { try { sessionStorage.setItem(storageKey, JSON.stringify(pass)); } catch { /* optional preview storage */ } }, [pass]);
  if (!isStagingApp()) return <Navigate to="/app/termine" replace />;
  const balls = pass.balance;
  const next = demoRewards.find(r => r.cost > balls);
  const collect = (match: DemoMatch) => {
    const changed = checkIn(pass, match, match.kind === 'home' ? 'qr' : 'gps');
    setPass(changed);
    setStatus(changed === pass ? 'Check-in nicht möglich oder bereits gesammelt.' : '+1 Ball · ' + match.title);
  };
  return (
    <PageShell background="more" className="page w-full min-w-0 px-3 py-4 sm:px-4" contentClassName="mx-auto max-w-lg space-y-4">
      <Link to="/app/termine" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft className="h-4 w-4"/> Termine</Link>
      <section className="relative min-h-[245px] overflow-hidden rounded-3xl bg-[#141014] text-white">
        <img src="/feed/demo-team-victory-rohrbach-sponsor.webp" alt="Jubelndes Nachwuchsteam" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent"/>
        <div className="relative flex min-h-[245px] flex-col justify-end px-5 pb-5 pt-20">
          <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/85"><Trophy className="h-4 w-4"/> NSG Gölsental</div>
          <h1 className="text-4xl font-black uppercase leading-none tracking-tight text-white">Superfan</h1>
          <p className="mt-2 text-base font-semibold">Gesammelt wird überall. Belohnt wird daheim.</p>
        </div>
      </section>
      <section className="rounded-3xl border border-neutral-500/20 bg-neutral-500/5 p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Dein Sammelpass</h2><span className="text-sm font-bold text-[rgb(var(--club-accent-text-rgb))]">{balls} Bälle</span></div>
        <div className="my-4 grid grid-cols-5 gap-2">{Array.from({ length: 10 }, (_, i) => <Ball key={i} collected={i < balls}/>)}</div>
        <div className="flex items-center gap-3 rounded-2xl bg-neutral-500/10 px-3 py-3"><Gift className="h-7 w-7 shrink-0 text-[rgb(var(--club-accent-text-rgb))]"/><div><p className="font-bold">{next ? next.title : 'Alle Testprämien erreichbar'}</p><p className="text-sm opacity-75">{next ? 'Noch ' + (next.cost - balls) + ' Bälle bis zur nächsten Prämie' : 'Wähle deine Prämie'}</p></div></div>
        <p role="status" className="mt-2 min-h-5 text-center text-sm font-medium">{status}</p>
      </section>
      <section className="space-y-3 rounded-2xl border border-neutral-500/20 p-4">
        <div className="flex justify-between gap-2"><h2 className="text-lg font-bold">Ball sammeln</h2><span className="text-xs opacity-70">Beispielspieltag</span></div>
        {demoMatches.map(match => {
          const done = pass.checked.includes(match.id);
          return <div key={match.id} className="space-y-2 rounded-xl bg-neutral-500/10 p-3">
            <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">{match.title}</p><p className="text-sm opacity-75">{match.time} · {match.kind === 'home' ? 'QR am Tischaufsteller' : 'GPS am Auswärtsplatz'}</p></div><span className="shrink-0 text-sm">{done ? '✓ Gesammelt' : match.open ? '+1 Ball' : 'Gesperrt'}</span></div>
            {match.kind === 'away' && <button type="button" className="flex w-full items-center gap-2 rounded-lg border border-neutral-500/30 p-2 text-sm" onClick={() => setStatus('TEST: Navi öffnet später die echte Adresse des Auswärtsmatches.')}><Navigation className="h-4 w-4"/> Navigation (Demo)</button>}
            <button type="button" disabled={!match.open || done} className="flex w-full justify-center items-center gap-2 rounded-xl bg-[#a51d38] px-3 py-2 font-semibold text-white disabled:opacity-40" onClick={() => collect(match)}>{match.kind === 'home' ? <ScanLine className="h-5 w-5"/> : <MapPin className="h-5 w-5"/>}{done ? 'Bereits gesammelt' : !match.open ? 'Noch nicht verfügbar' : match.kind === 'home' ? 'QR-Scan simulieren' : 'GPS-Check-in simulieren'}</button>
          </div>;
        })}
      </section>
      <section className="space-y-3 rounded-2xl border border-neutral-500/20 p-4">
        <h2 className="text-lg font-bold">Deine Prämien</h2><p className="text-sm opacity-75">Einlösen ausschließlich am Heimplatz.</p>
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={home} onChange={e => setHome(e.target.checked)}/> Test: Kantinenpersonal bestätigt Einlösung daheim</label>
        {demoRewards.map(reward => <div key={reward.id} className="flex items-center gap-2 rounded-xl bg-neutral-500/10 p-3">
          <Gift className="h-5 w-5 shrink-0"/><div className="flex-1"><p className="font-semibold">{reward.title}</p><p className="text-sm opacity-75">{reward.cost} Bälle</p></div>
          <button type="button" disabled={!home || balls < reward.cost} className="rounded-lg border border-neutral-500/30 px-3 py-2 text-sm font-semibold disabled:opacity-40" onClick={() => {const result=redeem(pass,reward.id,home);setPass(result);setHome(false);setStatus(result===pass?'Nicht einlösbar':'Testprämie eingelöst: '+reward.title);}}>Einlösen</button>
        </div>)}
        {pass.redeemed.length>0&&<p className="text-sm opacity-70">{pass.redeemed.length} Testprämien eingelöst</p>}
      </section>
      <div className="rounded-xl border border-amber-500/30 p-3 text-sm"><strong>TEST-Vorschau:</strong> Beispielspieltag, lokales Testguthaben, simulierte QR-/GPS-Check-ins und Einlösung. Keine echten Gutscheine. <button type="button" className="ml-1 underline" onClick={() => {setPass(initialSuperfan());setStatus('');setHome(false);}}>Zurücksetzen</button></div>
    </PageShell>
  );
}
