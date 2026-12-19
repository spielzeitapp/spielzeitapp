const externalPattern=/^ext-[A-Za-z0-9_-]{8,1800}$/;
const idPattern=/^(?:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}|ev-tournament)$/i;
function supportedExternal(raw:string):string|null{
 try{const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(u.protocol!=='https:'||u.username||u.password||u.port||!/(^|\.)(meinturnierplan\.(de|com)|tournamentbase\.com|tournament-live\.com|turnier\.live|tournamentlive\.com)$/i.test(u.hostname))return null;u.hash='';return u.href.length<=1200?u.href:null}catch{return null}
}
export function externalAudienceUrl(id:string):string|null{
 if(!externalPattern.test(id))return null;
 try{return supportedExternal(atob(id.slice(4).replace(/-/g,'+').replace(/_/g,'/')))}catch{return null}
}
const validId=(id:string)=>idPattern.test(id)||!!externalAudienceUrl(id);
export function audienceTournamentId(raw:string):string|null{
 const value=raw.trim();if(validId(value))return value;const external=supportedExternal(value);if(external)return 'ext-'+btoa(external).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 try{const url=new URL(value,'https://spielzeitapp.at');if(!['spielzeitapp.at','www.spielzeitapp.at','app.spielzeitapp.at'].includes(url.hostname)||url.protocol!=='https:'||url.username||url.password)return null;const match=/^\/(?:turnier|turnier-app)\/([^/]+)\/?$/.exec(url.pathname);const id=match?decodeURIComponent(match[1]):'';return validId(id)?id:null}catch{return null}
}
export type SavedAudienceTournament={id:string;name:string;date:string};
export function savedAudienceTournaments():SavedAudienceTournament[]{try{const rows=JSON.parse(localStorage.getItem('sz:audience:recents:v1')||'[]');return Array.isArray(rows)?rows.filter(r=>r&&typeof r.id==='string'&&validId(r.id)&&typeof r.name==='string'&&typeof r.date==='string').slice(0,12):[]}catch{return []}}
export function rememberAudienceTournament(entry:SavedAudienceTournament){try{localStorage.setItem('sz:audience:recents:v1',JSON.stringify([entry,...savedAudienceTournaments().filter(r=>r.id!==entry.id)].slice(0,12)))}catch{}}


export function audienceDateLabel(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value||'Datum offen';const date=new Date(value+'T12:00:00');if(!Number.isFinite(date.getTime()))return value;return new Intl.DateTimeFormat('de-AT',{weekday:'short',day:'numeric',month:'long',year:'numeric'}).format(date)}
