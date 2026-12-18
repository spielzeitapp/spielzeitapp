import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, ShieldCheck } from 'lucide-react';
import { dsPrimaryCtaClass, dsSecondaryCtaClass } from '../../lib/premiumDesignSystem';
import { PremiumCard } from '../../ui';
import { MONTHS, type MonthTotal } from './praeExport';
import { EMPTY_PERSONAL_DRAFT, preparePraePdf, type PraePersonalDraft, type PraeDeclarations } from './praePdf';

const currency=(n:number)=>n.toLocaleString('de-AT',{style:'currency',currency:'EUR'});
const monthLabel=(m:string)=>MONTHS[Number(m.slice(5))-1]+' '+m.slice(0,4);
const field='w-full min-h-11 rounded-xl border border-white/15 bg-black/10 px-3 py-2 text-sm text-inherit';
type Props={months:MonthTotal[];name:string;club:string};

export function PraePdfForm({months,name,club}:Props):React.ReactElement {
  const [personal,setPersonal]=useState<PraePersonalDraft>({...EMPTY_PERSONAL_DRAFT});
  const [declarations,setDeclarations]=useState<Record<string,PraeDeclarations>>({});
  const [selected,setSelected]=useState(months[0]?.month??'');
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const generation=useRef(0);
  const urlRef=useRef('');
  const current=months.find(m=>m.month===selected)??months[0];
  const options=declarations[current?.month??'']??{};
  function invalidate(){
    generation.current++;
    if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current='';}
    setUrl('');setBusy(false);setError('');
  }
  useEffect(()=>{
    invalidate();
    return()=>{generation.current++;if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current='';};
    // Parent recalculates months whenever the selection or rate changes.
  },[months,name,club]);
  const change=(key:keyof PraePersonalDraft,value:string)=>{invalidate();setPersonal(prev=>({...prev,[key]:value}));};
  function declaration(key:keyof PraeDeclarations,value:string|boolean){
    if(!current)return;
    invalidate();
    setDeclarations(prev=>({...prev,[current.month]:{...prev[current.month],[key]:value}}));
  }
  async function generate(){
    invalidate();
    const id=++generation.current;
    setBusy(true);
    try{
      const blob=await preparePraePdf(months,name,club,personal,declarations);
      if(id!==generation.current)return;
      const next=URL.createObjectURL(blob);urlRef.current=next;setUrl(next);
    }catch(e){if(id===generation.current)setError(e instanceof Error?e.message:'PDF konnte nicht erstellt werden.');}
    finally{if(id===generation.current)setBusy(false);}
  }
  if(!current)return <p>Bitte zuerst Trainings bestätigen.</p>;
  const [,month]=current.month.split('-').map(Number);
  const year=Number(current.month.slice(0,4));
  const days=new Date(year,month,0).getDate();
  const validSv=!personal.socialInsurance.trim()||/^\d{10}$/.test(personal.socialInsurance.replace(/\s/g,''));
  const validIban=!personal.iban.trim()||/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(personal.iban.toUpperCase().replace(/\s/g,''));
  const validBic=!personal.bic.trim()||/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(personal.bic.toUpperCase().replace(/\s/g,''));
  const enough=!!name.trim()&&validSv&&validIban&&validBic&&!(months.some(m=>declarations[m.month]?.transfer)&&!personal.iban.trim());
  return <PremiumCard variant="subtle" showAmbientGlow={false} className="space-y-4">
    <div><h2 className="text-lg font-bold">PRAE-Formular fertig ausfüllen</h2><p className="text-sm opacity-75">Für den PDF-Export. Alle Zusatzdaten sind freiwillig und bleiben nur in diesem geöffneten Formular. Es werden keine Bank- oder SV-Daten an den Server geschickt.</p></div>
    <div className="flex items-start gap-2 rounded-xl border border-white/10 p-3 text-xs"><ShieldCheck size={18} className="shrink-0"/><span>Unterschriften, Empfangsbestätigung und Vereinsbestätigung bleiben zur persönlichen Prüfung frei. Angaben in der App können jederzeit gelöscht werden.</span></div>
    <form autoComplete="off" onSubmit={e=>e.preventDefault()} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm font-semibold sm:col-span-2"><span>Wohnanschrift (optional)</span><input autoComplete="off" className={field} value={personal.address} maxLength={100} onChange={e=>change('address',e.target.value)}/></label>
      <label className="space-y-1 text-sm font-semibold"><span>Geburtsdatum (optional)</span><input autoComplete="off" className={field} type="date" value={personal.birthDate} onChange={e=>change('birthDate',e.target.value)}/></label>
      <label className="space-y-1 text-sm font-semibold"><span>SV-Nummer (optional)</span><input autoComplete="off" inputMode="numeric" className={field} value={personal.socialInsurance} maxLength={14} onChange={e=>change('socialInsurance',e.target.value)}/>{!validSv&&<span className="block text-xs text-red-400">Österreichische SV-Nummer: 10 Ziffern.</span>}</label>
      <label className="space-y-1 text-sm font-semibold"><span>IBAN (optional)</span><input autoComplete="off" spellCheck={false} className={field} value={personal.iban} maxLength={42} onChange={e=>change('iban',e.target.value.toUpperCase())}/>{!validIban&&<span className="block text-xs text-red-400">IBAN-Format kontrollieren.</span>}</label>
      <label className="space-y-1 text-sm font-semibold"><span>BIC (optional)</span><input autoComplete="off" spellCheck={false} className={field} value={personal.bic} maxLength={11} onChange={e=>change('bic',e.target.value.toUpperCase())}/>{!validBic&&<span className="block text-xs text-red-400">BIC-Format kontrollieren.</span>}</label>
    </form>
    <button type="button" className={dsSecondaryCtaClass()+' w-full'} onClick={()=>{invalidate();setPersonal({...EMPTY_PERSONAL_DRAFT});setDeclarations({});}}>Persönliche Zusatzdaten löschen</button>
    <label className="block space-y-1 text-sm font-semibold"><span>Monatsvorschau</span><select className={field} value={current.month} onChange={e=>setSelected(e.target.value)}>{months.map(m=><option key={m.month} value={m.month}>{monthLabel(m.month)}</option>)}</select></label>
    <div className="rounded-xl border border-white/10 p-3">
      <div className="flex items-center justify-between gap-2"><div><p className="text-xs opacity-70">{monthLabel(current.month)}</p><p className="font-bold">{name||'Trainername fehlt'}</p></div><p className="text-xl font-bold">{currency(current.total)}</p></div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {Array.from({length:days},(_,i)=>i+1).map(d=><div key={d} className={'min-h-12 rounded-lg p-1 text-center text-xs '+(current.days[d]?'bg-emerald-500/15 text-emerald-400':'bg-black/10 opacity-60')}><span className="block">{d}</span>{current.days[d]&&<span className="block font-bold tabular-nums">{current.days[d]} €</span>}</div>)}
      </div>
      <p className="mt-2 text-xs opacity-75">{current.count} Einheiten · {Object.keys(current.days).length} Einsatztage</p>
    </div>
    <p className="text-xs opacity-75">Bestätigungen für {monthLabel(current.month)} – bitte nur auswählen, wenn zutreffend. Leere Felder können später von Hand ergänzt werden.</p>
    <label className="block space-y-1 text-sm font-semibold"><span>Nebenberuflichkeit</span><select className={field} value={options.sideJob??''} onChange={e=>declaration('sideJob',e.target.value)}><option value="">Offen lassen</option><option value="yes">Ja (Nebenberuf)</option><option value="no">Nein (Hauptberuf)</option></select></label>
    <label className="block space-y-1 text-sm font-semibold"><span>PRAE-Bezug</span><select className={field} value={options.singleSource??''} onChange={e=>declaration('singleSource',e.target.value)}><option value="">Offen lassen</option><option value="yes">Ja (Einfachbezug)</option><option value="no">Nein (Mehrfachbezug)</option></select></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!options.transfer} onChange={e=>declaration('transfer',e.target.checked)}/>Überweisung als Zahlungsmodalität markieren</label>
    {months.some(m=>declarations[m.month]?.transfer)&&!personal.iban.trim()&&<p className="text-xs text-red-400">Bitte für Überweisung eine IBAN eintragen oder Zahlungsmodalität offen lassen.</p>}
    <p className="text-xs opacity-70">Das PDF enthält alle {months.length} ausgewählten Monatsformulare inklusive der Datenschutzseite der Vorlage. Der Verein ergänzt seine Datenschutzangaben.</p>
    <button type="button" disabled={!enough||busy} onClick={generate} className={dsPrimaryCtaClass()+' w-full disabled:opacity-40'}><FileText size={18}/>&nbsp;{busy?'PDF wird erstellt …':'PDF erstellen'}</button>
    {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
    {url&&<div className="space-y-2"><a href={url} target="_blank" rel="noreferrer" className={dsSecondaryCtaClass()+' w-full'}>PDF öffnen / Vorschau</a><a href={url} download="PRAE-Monatsformulare.pdf" className={dsPrimaryCtaClass()+' w-full'}><Download size={18}/>&nbsp;PDF herunterladen</a></div>}
  </PremiumCard>;
}
