import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { MONTHS, amountInWords, type MonthTotal } from './praeExport';

export type PraePersonalDraft = {
  address: string; socialInsurance: string; birthDate: string; iban: string; bic: string;
};
export type PraeDeclarations = { sideJob?: 'yes'|'no'; singleSource?: 'yes'|'no'; transfer?: boolean };
export const EMPTY_PERSONAL_DRAFT: PraePersonalDraft = {address:'',socialInsurance:'',birthDate:'',iban:'',bic:''};

/** Blank Sport Austria 10/2023 form distributed by ÖTSV: https://www.oetsv.at/file-download/4481/formular_pauschale_reiseaufwandsentschaedigung_2023.pdf — never use a signed personal scan. */
export async function makePraePdf(template: Uint8Array, months: MonthTotal[], name: string, club: string,
  personal: PraePersonalDraft, declarations: Record<string,PraeDeclarations>): Promise<Uint8Array> {
  if(!months.length||!name.trim()) throw new Error('Name und bestätigte Trainingstage erforderlich.');
  const source=await PDFDocument.load(template);
  if(source.getPageCount()!==2)throw new Error('PRAE-Vorlage konnte nicht erkannt werden.');
  const doc=await PDFDocument.create();
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const black=rgb(0.06,0.06,0.06);
  const decimal=(n:number)=>n.toLocaleString('de-AT',{minimumFractionDigits:2,maximumFractionDigits:2});
  const birth=personal.birthDate?personal.birthDate.split('-').reverse().join('.'):'';
  for(const month of months){
    // Export only the monthly accounting sheet; privacy information remains accessible in the original.
    const [page]=await doc.copyPages(source,[0]);
    doc.addPage(page);
    const h=page.getHeight();
    function text(value:string,x:number,baseline:number,maxWidth:number,size=10,align:'left'|'center'|'right'='left'){
      if(!value.trim())return;
      const clean=value.replace(/[\r\n\t]+/g,' ').trim();
      let fit=size;
      while(fit>6.5&&font.widthOfTextAtSize(clean,fit)>maxWidth)fit-=0.25;
      const width=font.widthOfTextAtSize(clean,fit);
      if(width>maxWidth)throw new Error('Ein Formularfeld ist zu lang. Bitte kürzen.');
      const left=x+(align==='center'?(maxWidth-width)/2:align==='right'?maxWidth-width:0);
      page.drawText(clean,{x:left,y:h-baseline,font,size:fit,color:black});
    }
    function check(x:number,y:number){
      page.drawLine({start:{x:x+1,y:h-y-1},end:{x:x+7,y:h-y-7},thickness:0.9,color:black});
      page.drawLine({start:{x:x+7,y:h-y-1},end:{x:x+1,y:h-y-7},thickness:0.9,color:black});
    }
    const [year,m]=month.month.split('-').map(Number);
    if(!year||m<1||m>12)throw new Error('Ungültiger Abrechnungsmonat.');
    text(name,151,70,409);
    text(personal.socialInsurance.replace(/\s/g,''),151,91,54,9);
    text(birth,269,91,85,9);
    text(personal.address,151,139,409);
    check(122,159);
    text(MONTHS[m-1],121,198,85,10,'center');
    text(String(year),254,198,40,10,'center');
    text('Trainer - Training',389,198,171,9);
    for(const [d,amount] of Object.entries(month.days)){
      const day=Number(d);
      if(!Number.isInteger(day)||day<1||day>new Date(year,m,0).getDate())throw new Error('Ungültiger Einsatztag.');
      const col=(day-1)%10, row=Math.floor((day-1)/10);
      text(decimal(amount),118.6+44.5*col+14,216+13.85*row,28,8,'right');
    }
    text(decimal(month.total),267,273,116,12,'center');
    text(amountInWords(month.total),121,292,438,10,'center');
    text(club,151,606,172,9);
    const options=declarations[month.month]??{};
    if(options.sideJob)check(options.sideJob==='yes'?31.5:122,385.2);
    if(options.singleSource)check(options.singleSource==='yes'?31.5:122,432.8);
    if(options.transfer)check(31.5,485.3);
    text(personal.iban.toUpperCase(),151,493,291,10);
    text(personal.bic.toUpperCase(),151,516,157,10);
    // Signatures, signature dates, cash receipt and club confirmations remain blank.
  }
  doc.setTitle('PRAE - Monatsformulare');
  doc.setAuthor('SpielzeitApp');
  return doc.save();
}

/** Only a GET for the public empty form. Personal information never enters a request. */
export async function preparePraePdf(months:MonthTotal[],name:string,club:string,personal:PraePersonalDraft,
  declarations:Record<string,PraeDeclarations>):Promise<Blob>{
  const response=await fetch('/prae-formular-2023-10.pdf');
  if(!response.ok)throw new Error('PDF-Vorlage konnte nicht geladen werden.');
  const bytes=await makePraePdf(new Uint8Array(await response.arrayBuffer()),months,name,club,personal,declarations);
  return new Blob([new Uint8Array(bytes)],{type:'application/pdf'});
}
