import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { PRAE_TEMPLATE_BASE64 } from './praeTemplate';

export const MONTHS = ['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
export const RATES = { none: 8, D: 12, C: 16 } as const;
export type RateKey = keyof typeof RATES;
export type TrainingEvent = { id: string; starts_at: string; status: string | null; location: string | null };
export type MonthTotal = { month: string; count: number; total: number; days: Record<number, number> };

export function localDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(iso));
  const get = (type: string) => parts.find(p=>p.type===type)?.value ?? '';
  return get('year')+'-'+get('month')+'-'+get('day');
}
export function canceled(event: TrainingEvent): boolean {
  return ['canceled','cancelled','abgesagt'].includes(String(event.status??'').toLowerCase());
}
/** The accounting period includes the entire current calendar day in Vienna, not just elapsed times. */
export function isThroughToday(event: TrainingEvent, today = localDate(new Date().toISOString())): boolean {
  return Number.isFinite(Date.parse(event.starts_at)) && localDate(event.starts_at) <= today;
}
/** Bulk selection is limited to the visible date range; canceled and later-day events never count. */
export function setVisibleTrainingSelection(events: TrainingEvent[], checked: ReadonlySet<string>, select: boolean, today: string): Set<string> {
  const next = new Set(checked);
  for (const event of events) {
    if (!isThroughToday(event,today) || canceled(event)) continue;
    if (select) next.add(event.id); else next.delete(event.id);
  }
  return next;
}
export function summarize(events: TrainingEvent[], checked: ReadonlySet<string>, rate: number, today = localDate(new Date().toISOString())): MonthTotal[] {
  const byMonth = new Map<string,MonthTotal>();
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.id) || !checked.has(event.id) || canceled(event) || !isThroughToday(event,today)) continue;
    seen.add(event.id);
    const date=localDate(event.starts_at), month=date.slice(0,7), day=Number(date.slice(8));
    const entry=byMonth.get(month)??{month,count:0,total:0,days:{}};
    entry.days[day]=(entry.days[day]??0)+rate;
    entry.count++; entry.total+=rate;
    byMonth.set(month,entry);
  }
  return [...byMonth.values()].sort((a,b)=>a.month.localeCompare(b.month));
}
export function amountInWords(n: number): string {
  if (!Number.isSafeInteger(n)||n<0||n>999999) throw new Error('Ungültiger Betrag');
  const units=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
  const tens=['','','zwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig'];
  if(n<20)return units[n];
  if(n<100)return (n%10?(n%10===1?'ein':units[n%10])+'und':'')+tens[Math.floor(n/10)];
  if(n<1000)return (Math.floor(n/100)===1?'ein':units[Math.floor(n/100)])+'hundert'+(n%100?amountInWords(n%100):'');
  return (Math.floor(n/1000)===1?'ein':amountInWords(Math.floor(n/1000)))+'tausend'+(n%1000?amountInWords(n%1000):'');
}
const xmlEscape=(s:string)=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function setCell(xml:string, ref:string, value:string|number):string {
  const rx=new RegExp('<c\\b(?=[^>]*\\br="'+ref+'")([^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/c>)');
  if(!rx.test(xml)) throw new Error('PRAE-Vorlage geändert: '+ref);
  return xml.replace(rx,(_all,attributes:string)=>{
    const attrs=attributes.replace(/\s+t="[^"]*"/g,'');
    return typeof value==='number'
      ? '<c'+attrs+'><v>'+value+'</v></c>'
      : '<c'+attrs+' t="inlineStr"><is><t xml:space="preserve">'+xmlEscape(value)+'</t></is></c>';
  });
}
export function dayCell(day:number):string {
  if(!Number.isInteger(day)||day<1||day>31)throw new Error('Ungültiger Tag');
  const cols=['C','F','I','L','O','R','U','X','AA','AD'];
  return cols[(day-1)%10]+(12+Math.floor((day-1)/10));
}
export function fillSheetXml(xml:string, month:MonthTotal, name:string, club:string):string {
  const [year,m]=month.month.split('-').map(Number);
  if(!year||m<1||m>12||!name.trim())throw new Error('Name und Monat erforderlich');
  let result=setCell(xml,'D4',name.trim());
  result=setCell(result,'B11',MONTHS[m-1]);
  result=setCell(result,'K11',year);
  result=setCell(result,'T11','Trainer – Training');
  if(club.trim())result=setCell(result,'D42',club.trim());
  for(const [d,amount] of Object.entries(month.days))result=setCell(result,dayCell(Number(d)),amount);
  result=setCell(result,'B18',amountInWords(month.total));
  const totalRx=/(<c\b[^>]*\br="L16"[^>]*>[\s\S]*?<v>)[^<]*(<\/v><\/c>)/;
  if(!totalRx.test(result))throw new Error('Summenformel der Vorlage fehlt');
  result=result.replace(totalRx,(_match,a,b)=>a+month.total+b);
  return result;
}
export function createPrae(month:MonthTotal, name:string, club:string):Uint8Array {
  const blank=Uint8Array.from(atob(PRAE_TEMPLATE_BASE64),char=>char.charCodeAt(0));
  const entries=unzipSync(blank);
  const path='xl/worksheets/sheet1.xml';
  entries[path]=strToU8(fillSheetXml(strFromU8(entries[path]),month,name,club));
  // Trainer checkbox only; leave all personal declarations and payment controls untouched.
  const control='xl/ctrlProps/ctrlProp3.xml';
  const ctrl=strFromU8(entries[control]);
  if(!ctrl.includes('objectType="CheckBox"'))throw new Error('Trainer-Kontrollkästchen fehlt');
  entries[control]=strToU8(ctrl.replace('objectType="CheckBox"','objectType="CheckBox" checked="Checked"'));
  const vml='xl/drawings/vmlDrawing1.vml';
  const original=strFromU8(entries[vml]);
  const trainerShape=/(<v:shape\b[^>]*o:spid="_x0000_s1037"[\s\S]*?)(<\/x:ClientData>)/;
  if(!trainerShape.test(original))throw new Error('Trainer-Feld fehlt');
  entries[vml]=strToU8(original.replace(trainerShape,'$1<x:Checked>1</x:Checked>$2'));
  // All other template parts (logo, formulas, print settings, editable fields, privacy page) preserved.
  return zipSync(entries);
}
export function downloadPrae(months:MonthTotal[],name:string,club:string):void {
  if(!months.length)throw new Error('Keine bestätigten Trainings');
  const files:Record<string,Uint8Array>={};
  for(const month of months)files['PRAE-'+month.month+'.xlsx']=createPrae(month,name,club);
  const single=months.length===1;
  const filename=single?Object.keys(files)[0]:'PRAE-Monatsformulare.zip';
  const data=single?files[filename]:zipSync(files);
  const blob=new Blob([new Uint8Array(data)],{type:single?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/zip'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=filename;
  document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
