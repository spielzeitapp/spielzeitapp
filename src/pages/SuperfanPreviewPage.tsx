import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Gift, MapPin, ScanLine, Trophy } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { isStagingApp } from '../lib/appEnvironment';
import { PageShell } from '../ui';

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

export function SuperfanPreviewPage(): React.ReactElement {
  const [balls, setBalls] = useState(7);
  const [status, setStatus] = useState('');
  if (!isStagingApp()) return <Navigate to="/app/mehr" replace />;
  const ready = balls >= 10;
  return (
    <PageShell background="more" className="page w-full min-w-0 px-3 py-4 sm:px-4" contentClassName="mx-auto max-w-lg space-y-4">
      <Link to="/app/mehr" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft className="h-4 w-4"/> Mehr</Link>
      <section className="relative min-h-[245px] overflow-hidden rounded-3xl bg-[#141014] text-white">
        <img src="/feed/demo-team-victory-rohrbach-sponsor.webp" alt="Jubelndes Nachwuchsteam" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent"/>
        <div className="relative flex min-h-[245px] flex-col justify-end px-5 pb-5 pt-20">
          <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/85"><Trophy className="h-4 w-4"/> NSG Gölsental</div>
          <h1 className="text-4xl font-black uppercase leading-none tracking-tight text-white">Superfan</h1>
          <p className="mt-2 text-base font-semibold">Dein Verein. Deine Treue.</p>
        </div>
      </section>
      <section className="rounded-3xl border border-neutral-500/20 bg-neutral-500/5 p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Dein Sammelpass</h2><span className="text-sm font-bold text-[rgb(var(--club-accent-text-rgb))]">{balls} von 10</span></div>
        <div className="my-4 grid grid-cols-5 gap-2">{Array.from({ length: 10 }, (_, i) => <Ball key={i} collected={i < balls}/>)}</div>
        <div className="flex items-center gap-3 rounded-2xl bg-neutral-500/10 px-3 py-3"><Gift className="h-7 w-7 shrink-0 text-[rgb(var(--club-accent-text-rgb))]"/><div><p className="font-bold">{ready ? 'Dein Freigetränk ist bereit!' : 'Nächste Belohnung: Freigetränk'}</p><p className="text-sm opacity-75">{ready ? 'Test-Einlösung möglich' : 'Noch ' + (10 - balls) + ' Bälle sammeln'}</p></div></div>
        <button type="button" className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a51d38] px-4 py-3 font-bold text-white" onClick={() => { if (ready) { setBalls(0); setStatus('Testgutschein eingelöst.'); } else { setBalls(v => Math.min(v+1, 10)); setStatus('Testball gutgeschrieben!'); } }}><ScanLine className="h-5 w-5"/>{ready ? 'Einlösung simulieren' : 'QR-Check-in simulieren'}</button>
        <p role="status" className="mt-2 min-h-5 text-center text-sm font-medium">{status}</p>
      </section>
      <section className="rounded-2xl border border-neutral-500/20 p-4"><h2 className="mb-3 text-lg font-bold">So sammelst du Bälle</h2><div className="flex items-center gap-3"><MapPin className="h-5 w-5 shrink-0 text-[rgb(var(--club-accent-text-rgb))]"/><div className="flex-1"><p className="font-semibold">Beim Heimspiel einchecken</p><p className="text-sm opacity-70">QR-Code am Tischaufsteller scannen</p></div><ChevronRight className="h-5 w-5 opacity-50"/></div></section>
      <div className="rounded-xl border border-amber-500/30 p-3 text-sm"><strong>TEST-Vorschau:</strong> 7 Beispielbälle. Check-in und Einlösen sind Simulationen, noch ohne echte QR-Code- oder Datenbankanbindung. <button type="button" className="ml-1 underline" onClick={() => {setBalls(7); setStatus('');}}>Zurücksetzen</button></div>
    </PageShell>
  );
}
