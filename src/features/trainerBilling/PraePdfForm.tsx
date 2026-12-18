import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, Maximize, ShieldCheck } from 'lucide-react';
import { dsPrimaryCtaClass, dsSecondaryCtaClass } from '../../lib/premiumDesignSystem';
import { PremiumCard } from '../../ui';
import { MONTHS, type MonthTotal } from './praeExport';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist';
import { EMPTY_PERSONAL_DRAFT, preparePraePdf, type PraePersonalDraft, type PraeDeclarations } from './praePdf';

const currency=(n:number)=>n.toLocaleString('de-AT',{style:'currency',currency:'EUR'});
const monthLabel=(m:string)=>MONTHS[Number(m.slice(5))-1]+' '+m.slice(0,4);
const field='w-full min-h-11 rounded-xl border border-white/15 bg-black/10 px-3 py-2 text-sm text-inherit';
type Props={months:MonthTotal[];name:string;club:string};

const ORIGINAL_PRAE_PDF = '/prae-formular-2023-10.pdf';

/** Render the actual PDF, not an HTML imitation. Canvas also works on mobile browsers
 * that do not display multi-page PDFs inside an iframe. */
export function PraeDocumentPreview({url,label,firstPage=1,pageCount=2}:{url:string;label:string;firstPage?:number;pageCount?:1|2}):React.ReactElement {
  const [offset,setOffset]=useState(0);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const pageNumber=firstPage+(pageCount===2?offset:0);
  useEffect(()=>{
    let active=true;
    let loadingTask:PDFDocumentLoadingTask|undefined;
    let rendering:RenderTask|undefined;
    const controller=new AbortController();
    setStatus('loading');
    void (async()=>{
      try{
        const response=await fetch(url,{signal:controller.signal});
        if(!response.ok)throw new Error('PDF nicht verfügbar');
        const data=new Uint8Array(await response.arrayBuffer());
        const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
        if(!active)return;
        pdfjs.GlobalWorkerOptions.workerSrc=pdfWorkerUrl;
        loadingTask=pdfjs.getDocument({data,useSystemFonts:true,isEvalSupported:false});
        const documentPdf=await loadingTask.promise;
        if(!active)return;
        const page=await documentPdf.getPage(pageNumber);
        if(!active)return;
        const canvas=document.createElement('canvas');
        const original=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:Math.min(2.5,1600/original.width)});
        canvas.width=Math.ceil(viewport.width);
        canvas.height=Math.ceil(viewport.height);
        rendering=page.render({canvas,viewport,background:'#ffffff'});
        await rendering.promise;
        if(!active||!canvasRef.current)return;
        const target=canvasRef.current;
        target.width=canvas.width;target.height=canvas.height;
        const context=target.getContext('2d');
        if(!context)throw new Error('PDF-Vorschau nicht verfügbar');
        context.drawImage(canvas,0,0);
        setStatus('ready');
      }catch{if(active)setStatus('error');}
      finally{if(active&&loadingTask)void loadingTask.destroy().catch(()=>{});}
    })();
    return()=>{active=false;controller.abort();rendering?.cancel();if(loadingTask)void loadingTask.destroy().catch(()=>{});};
  },[url,pageNumber]);
  return <section className="space-y-3 rounded-xl border border-white/10 p-2 sm:p-3" aria-label="PDF-Vorschau">
    <div className="flex items-center justify-between gap-2"><h3 className="min-w-0 text-sm font-bold">{label}</h3>{pageCount===2&&<span className="shrink-0 text-xs opacity-70">Seite {offset+1}/2</span>}</div>
    {pageCount===2&&<div className="flex items-center justify-between gap-2">
      <button type="button" className={dsSecondaryCtaClass()+' disabled:opacity-30'} disabled={offset===0} onClick={()=>setOffset(0)} aria-label="Formular"><ChevronLeft size={18}/></button>
      <span className="text-center text-xs font-semibold">{offset===0?'Abrechnungsformular':'Datenschutz'}</span>
      <button type="button" className={dsSecondaryCtaClass()+' disabled:opacity-30'} disabled={offset===1} onClick={()=>setOffset(1)} aria-label="Datenschutzseite"><ChevronRight size={18}/></button>
    </div>}
    {status==='loading'&&<p role="status" className="py-6 text-center text-sm">PDF-Vorschau wird geladen …</p>}
    {status==='error'&&<p role="alert" className="py-3 text-center text-sm">Die Vorschau konnte nicht angezeigt werden. Das Original lässt sich im Vollbild öffnen.</p>}
    <canvas ref={canvasRef} role="img" aria-label={label+' – '+(offset===0?'Abrechnungsformular':'Datenschutzseite')} className={'h-auto w-full rounded-sm bg-white '+(status==='ready'?'block':'hidden')}/>
    <a href={url} target="_blank" rel="noreferrer" className={dsSecondaryCtaClass()+' w-full'}><Maximize size={17}/>&nbsp;PDF im Vollbild öffnen</a>
  </section>;
}

export function PraeBlankPreview():React.ReactElement {
  const [open,setOpen]=useState(false);
  return <div className="space-y-3">
    <button type="button" className={dsSecondaryCtaClass()+' w-full'} onClick={()=>setOpen(v=>!v)} aria-expanded={open}><FileText size={17}/>&nbsp;{open?'Originalvorschau schließen':'Leeres Originalformular ansehen'}</button>
    {open&&<PraeDocumentPreview url={ORIGINAL_PRAE_PDF} label="Original PRAE-Formular"/>}
  </div>;
}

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
    <p className="text-xs opacity-70">Das PDF enthält {months.length} Abrechnungsseiten (eine pro Monat). Die Datenschutzinformation bleibt separat im Originalformular verfügbar.</p>
    <button type="button" disabled={!enough||busy} onClick={generate} className={dsPrimaryCtaClass()+' w-full disabled:opacity-40'}><FileText size={18}/>&nbsp;{busy?'PDF wird erstellt …':'PDF erstellen / Vorschau'}</button>
    {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
    {url&&<div className="space-y-2"><PraeDocumentPreview key={current.month} url={url} label={monthLabel(current.month)} firstPage={months.indexOf(current)+1} pageCount={1}/><a href={url} download="PRAE-Monatsformulare.pdf" className={dsPrimaryCtaClass()+' w-full'}><Download size={18}/>&nbsp;PDF herunterladen</a><a href={ORIGINAL_PRAE_PDF} target="_blank" rel="noreferrer" className="block text-center text-xs underline opacity-75">Originalformular mit Datenschutzanhang separat öffnen</a></div>}
  </PremiumCard>;
}
