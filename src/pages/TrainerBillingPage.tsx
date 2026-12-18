import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import { useSession } from '../auth/useSession';
import { supabase } from '../lib/supabaseClient';
import { PageShell, PremiumCard, SectionTitle } from '../ui';
import { dsPrimaryCtaClass, dsSecondaryCtaClass } from '../lib/premiumDesignSystem';
import { PraeBlankPreview, PraePdfForm } from '../features/trainerBilling/PraePdfForm';
import { RATES, MONTHS, localDate, canceled, isThroughToday, setVisibleTrainingSelection, summarize, downloadPrae, type TrainingEvent, type RateKey } from '../features/trainerBilling/praeExport';

const money=(n:number)=>n.toLocaleString('de-AT',{style:'currency',currency:'EUR'});
const monthLabel=(m:string)=>MONTHS[Number(m.slice(5))-1]+' '+m.slice(0,4);
const dateLabel=(iso:string)=>new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(iso));
const timeLabel=(iso:string)=>new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
const field='w-full min-h-11 rounded-xl border border-white/15 bg-black/10 px-3 py-2 text-sm text-inherit';
const trainerRole=(r:string)=>['trainer','co_trainer','head_coach','admin'].includes(r.trim().toLowerCase());

export function TrainerBillingPage():React.ReactElement {
  const {user,effectiveRole,memberships,selectedTeamSeasonId,selectedTeamSeason,loading:sessionLoading}=useSession();
  const authorized=!!user?.id&&!!selectedTeamSeasonId&&trainerRole(effectiveRole)&&memberships.some(m=>m.team_season_id===selectedTeamSeasonId&&trainerRole(m.role));
  if(sessionLoading)return <p className="p-6">Trainerabrechnung wird geladen …</p>;
  if(!authorized||!selectedTeamSeasonId)return <Navigate to="/app/mehr" replace/>;
  const label=selectedTeamSeason?.display_name||selectedTeamSeason?.team?.name||'Gewählte Mannschaft';
  return <BillingWorkspace key={user!.id+':'+selectedTeamSeasonId} seasonId={selectedTeamSeasonId} userId={user!.id} teamLabel={label}/>;
}

function BillingWorkspace({seasonId,userId,teamLabel}:{seasonId:string;userId:string;teamLabel:string}):React.ReactElement {
  const todayDate=localDate(new Date().toISOString());
  const today=todayDate.slice(0,7);
  const [from,setFrom]=useState(today);
  const [to,setTo]=useState(today);
  const [name,setName]=useState('');
  const [club,setClub]=useState('');
  useEffect(()=>{
    let active=true;
    void supabase.from('profiles').select('first_name,last_name,display_name').eq('id',userId).maybeSingle().then(({data,error})=>{
      if(!active||error||!data)return;
      const full=[data.first_name,data.last_name].filter(Boolean).join(' ').trim()||String(data.display_name??'').trim();
      if(full&&!/@|^spielzeitapp$/i.test(full))setName(current=>current||full);
    });
    return()=>{active=false;};
  },[userId]);
  const [rateKey,setRateKey]=useState<RateKey|''>('');
  const [view,setView]=useState<'days'|'months'>('days');
  const [events,setEvents]=useState<TrainingEvent[]>([]);
  const [checked,setChecked]=useState<Set<string>>(new Set());
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [exportError,setExportError]=useState('');
  const [showPdfForm,setShowPdfForm]=useState(false);
  useEffect(()=>{if(showPdfForm)document.getElementById('prae-pdf-form')?.scrollIntoView({behavior:'smooth',block:'start'});},[showPdfForm]);
  const validRange=!!from&&!!to&&from<=to&&to<=today;
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');setEvents([]);setChecked(new Set());
    // Existing authenticated, season-scoped RLS; no service key and no writes.
    const load=async()=>{
      try{
        const all:TrainingEvent[]=[];
        // UTC midnight after the local calendar day safely includes all of today's
        // Vienna dates; the calendar-date filter below removes any early tomorrow rows.
        const upperBound=new Date(Date.parse(todayDate+'T00:00:00Z')+86400000).toISOString();
        for(let offset=0;;offset+=500){
          const {data,error:err}=await supabase.from('events').select('id,starts_at,status,location')
            .eq('team_season_id',seasonId).or('kind.eq.training,type.eq.training')
            .lt('starts_at',upperBound).order('starts_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+499);
          if(err)throw err;
          const rows=(data??[]) as TrainingEvent[];
          all.push(...rows);
          if(rows.length<500)break;
          if(offset>=4500)throw new Error('Zu viele Termine für die Vorschau.');
        }
        if(active)setEvents(all.filter(e=>isThroughToday(e,todayDate)));
      }catch(e){if(active)setError(e instanceof Error?e.message:'Trainingstermine konnten nicht geladen werden.');}
      finally{if(active)setLoading(false);}
    };
    void load();
    return()=>{active=false;};
  },[seasonId,todayDate]);
  const filtered=useMemo(()=>validRange?events.filter(e=>{const m=localDate(e.starts_at).slice(0,7);return m>=from&&m<=to&&isThroughToday(e,todayDate);}):[],[events,from,to,validRange,todayDate]);
  const rate=rateKey?RATES[rateKey]:0;
  const months=useMemo(()=>summarize(filtered,checked,rate,todayDate),[filtered,checked,rate,todayDate]);
  const selectable=filtered.filter(e=>!canceled(e));
  const selectedInRange=selectable.filter(e=>checked.has(e.id)).length;
  const upcomingTodaySelected=selectable.some(e=>checked.has(e.id)&&Date.parse(e.starts_at)>Date.now());
  const count=months.reduce((sum,m)=>sum+m.count,0);
  const total=months.reduce((sum,m)=>sum+m.total,0);
  const toggle=(id:string)=>setChecked(old=>{const next=new Set(old);next.has(id)?next.delete(id):next.add(id);return next;});
  function exportForm(){
    setExportError('');
    try{downloadPrae(months,name,club);}catch(e){setExportError(e instanceof Error?e.message:'Export fehlgeschlagen.');}
  }
  return <PageShell background="more" className="page w-full px-3 py-6" contentClassName="mx-auto max-w-3xl space-y-4">
    <Link to="/app/mehr" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft size={17}/> Mehr</Link>
    <SectionTitle subtitle={teamLabel}>Trainerabrechnung</SectionTitle>
    <PremiumCard variant="subtle" showAmbientGlow={false} className="space-y-3">
      <div className="flex items-center gap-2"><ShieldCheck size={19}/><span className="text-sm font-semibold">Abrechnung vorbereiten</span></div>
      <p className="text-sm opacity-75">Wähle die absolvierten Trainings aus. Das heutige Training kann vorläufig mit ausgewählt werden. Die Auswahl wird nicht gespeichert.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold"><span>Trainername für Formular</span><input className={field} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Vor- und Nachname"/></label>
        <label className="space-y-1 text-sm font-semibold"><span>Auszahlender Verein (optional)</span><input className={field} value={club} onChange={e=>setClub(e.target.value)} placeholder="Vereinsname"/></label>
        <label className="space-y-1 text-sm font-semibold"><span>Von Monat</span><input type="month" className={field} max={today} value={from} onChange={e=>setFrom(e.target.value)}/></label>
        <label className="space-y-1 text-sm font-semibold"><span>Bis Monat</span><input type="month" className={field} max={today} value={to} onChange={e=>setTo(e.target.value)}/></label>
      </div>
      {!validRange&&<p role="alert" className="text-sm">Bitte einen gültigen Zeitraum bis zum aktuellen Monat wählen.</p>}
      <label className="block space-y-1 text-sm font-semibold"><span>Lizenz / Satz pro absolviertem Training</span>
      <select className={field} value={rateKey} onChange={e=>setRateKey(e.target.value as RateKey|'')}>
        <option value="">Bitte auswählen</option><option value="none">Ohne Lizenz · 8 €</option><option value="D">D-Lizenz · 12 €</option><option value="C">C-Lizenz · 16 €</option>
      </select></label>
      <p className="text-xs opacity-70">Ein Satz pro Export. Bei einem Lizenzwechsel unterschiedliche Zeiträume separat exportieren.</p>
    </PremiumCard>
    <PremiumCard variant="subtle" showAmbientGlow={false} className="grid grid-cols-2 gap-3">
      <div><p className="text-xs opacity-70">{upcomingTodaySelected?'Ausgewählte Einheiten':'Bestätigte Einheiten'}</p><p className="text-3xl font-bold tabular-nums">{count}</p></div>
      <div><p className="text-xs opacity-70">Abrechnung</p><p className="text-3xl font-bold tabular-nums">{rateKey?money(total):'—'}</p></div>
    </PremiumCard>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Ansicht">
      <button type="button" aria-pressed={view==='days'} className={view==='days'?dsPrimaryCtaClass():dsSecondaryCtaClass()} onClick={()=>setView('days')}>Trainingstage</button>
      <button type="button" aria-pressed={view==='months'} className={view==='months'?dsPrimaryCtaClass():dsSecondaryCtaClass()} onClick={()=>setView('months')}>Monate</button>
    </div>
    {loading?<p className="text-sm opacity-75">Trainings werden geladen …</p>:error?<p role="alert" className="text-sm text-red-400">{error}</p>:
    view==='days'?<PremiumCard variant="subtle" showAmbientGlow={false} className="space-y-2">
      {filtered.length>0&&<div className="space-y-2 pb-2">
        <p className="text-xs opacity-75" aria-live="polite">{selectedInRange} von {selectable.length} Trainings ausgewählt</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={selectedInRange===selectable.length} onClick={()=>setChecked(old=>setVisibleTrainingSelection(filtered,old,true,todayDate))} className={dsSecondaryCtaClass()+' min-w-0 disabled:opacity-40'}>Alle auswählen</button>
          <button type="button" disabled={selectedInRange===0} onClick={()=>setChecked(old=>setVisibleTrainingSelection(filtered,old,false,todayDate))} className={dsSecondaryCtaClass()+' min-w-0 disabled:opacity-40'}>Auswahl aufheben</button>
        </div>
      </div>}
      {filtered.length===0?<p className="text-sm opacity-70">Keine Trainings bis einschließlich heute im Zeitraum.</p>:filtered.map(event=>{
        const isCanceled=canceled(event), marked=checked.has(event.id)&&!isCanceled;
        const isToday=localDate(event.starts_at)===todayDate;
        const upcoming=isToday&&Date.parse(event.starts_at)>Date.now();
        return <label key={event.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 px-3 py-3">
          <CalendarDays size={20} className="shrink-0 opacity-70"/>
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{dateLabel(event.starts_at)} · {timeLabel(event.starts_at)} {isToday&&<span className="text-xs font-semibold text-[rgb(var(--club-accent-text-rgb))]"> · Heute</span>}</span><span className="block truncate text-xs opacity-70">{event.location||'Training'}</span><span className="text-xs opacity-75">{isCanceled?'Abgesagt':upcoming?(marked?'Geplant · vorläufig ausgewählt':'Geplant · vorläufig auswählbar'):marked?'Anwesend bestätigt':'Anwesenheit bestätigen'}</span></span>
          {isCanceled?<span className="text-xs opacity-60">0 €</span>:<><span className="shrink-0 text-sm font-bold">{marked&&rateKey?money(rate):'—'}</span><input type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--club-accent-text-rgb))]" checked={marked} onChange={()=>toggle(event.id)} aria-label={'Anwesenheit am '+dateLabel(event.starts_at)}/></>}
        </label>;
      })}
    </PremiumCard>:<PremiumCard variant="subtle" showAmbientGlow={false} className="space-y-2">
      {months.length===0?<p className="text-sm opacity-70">Noch keine Anwesenheiten bestätigt.</p>:months.map(m=><div key={m.month} className="flex items-center gap-3 border-b border-white/10 py-3 last:border-0"><CheckCircle2 size={20} className="shrink-0"/><div className="flex-1"><p className="font-bold">{monthLabel(m.month)}</p><p className="text-xs opacity-70">{m.count} Einheiten · {Object.keys(m.days).length} Einsatztage</p></div><p className="font-bold">{rateKey?money(m.total):'—'}</p></div>)}
    </PremiumCard>}
    {upcomingTodaySelected&&<p role="status" className="text-sm opacity-80">Ein heutiges Training ist noch geplant. Verwende die Abrechnung erst nach tatsächlich absolviertem Training.</p>}
    <PremiumCard variant="subtle" showAmbientGlow={false} className="space-y-3">
      <h2 className="font-bold">Offizielles PRAE-Formular</h2>
      <PraeBlankPreview />
      <button type="button" disabled={loading||!!error||!validRange||!rateKey||!name.trim()||count===0} onClick={()=>setShowPdfForm(v=>!v)} className={dsPrimaryCtaClass()+' w-full disabled:opacity-40'} aria-expanded={showPdfForm}>{showPdfForm?'Formular schließen (Zusatzdaten löschen)':'Formular fertig ausfüllen / PDF'}</button>
      <p className="text-sm opacity-75">PDF mit Originalformular und Vorschau; alternativ die editierbare Excel-Vorlage je Monat (mehrere Monate als ZIP). Persönliche Daten kannst du später ergänzen.</p>
      <button type="button" disabled={loading||!!error||!validRange||!rateKey||!name.trim()||count===0} onClick={exportForm} className={dsPrimaryCtaClass()+' w-full disabled:opacity-40'}><Download size={18}/>&nbsp;PRAE {months.length>1?'Monatsformulare (ZIP)':'Formular (Excel)'}</button>
      {exportError&&<p role="alert" className="text-sm text-red-400">{exportError}</p>}
      <a className="block text-xs underline opacity-75" href="https://www.sportaustria.at/de/service-center/recht-und-finanzen/aufwandsentschaedigung-und-abrechnungsformulare" target="_blank" rel="noreferrer">Originalvorlage und Hinweise von Sport Austria</a>
    </PremiumCard>
    {showPdfForm && !loading && !error && validRange && !!rateKey && !!name.trim() && count>0 && <div id="prae-pdf-form" className="scroll-mt-24"><PraePdfForm months={months} name={name} club={club}/></div>}
  </PageShell>;
}
