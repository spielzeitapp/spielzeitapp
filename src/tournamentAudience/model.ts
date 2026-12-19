import {looksLikeUnresolvedTournamentTeamName} from '../lib/tournamentUnresolvedTeam';
import type {PublicTeamTournamentPageDto} from '../lib/publicTeamTournament';
export type AudienceFixture={resultDecision?:'extra_time'|'shootout';id:string;matchId?:string;home:string;away:string;time:string;group:string;phase?:string;homeProjection?:string;awayProjection?:string;status:string;homeGoals:number|null;awayGoals:number|null;date?:string;kickoffAt?:string;plannedMinutes?:number};
export const audiencePath=(id:string)=>`/turnier-app/${encodeURIComponent(id)}`;
export function canonicalAudienceTeam(page:PublicTeamTournamentPageDto,name:string):string{
 const own=page.ownParticipantName||page.teamName;
 return [own,page.teamName,...page.allMatches.map(m=>m.ourTeamName)].includes(name)?own:name;
}
export function audienceTeams(page:PublicTeamTournamentPageDto):string[]{
 return [...new Set([page.ownParticipantName||page.teamName,...(page.schedule??[]).flatMap(m=>[m.homeTeam,m.awayTeam]),...page.allMatches.flatMap(m=>[m.homeName||m.ourTeamName,m.awayName||m.opponentName]),...(page.groupTables??[]).flatMap(g=>g.rows.map(r=>r.teamName))].filter(Boolean).map(name=>canonicalAudienceTeam(page,name)).filter(name=>!looksLikeUnresolvedTournamentTeamName(name)))].sort((a,b)=>a.localeCompare(b,'de'));
}
export const isAudienceFinal=(fixture:Pick<AudienceFixture,'phase'|'group'>)=>/^(placement|semifinal|final|knockout|quarterfinal|round_of_16|ko)$/i.test(fixture.phase??'')||/halbfinal|viertelfinal|achtelfinal|finale|finalrunde|platzierungsspiel|spiel um platz/i.test(fixture.group);
const phaseLabel=(phase:string)=>({placement:'Platzierungsspiel',semifinal:'Halbfinale',final:'Finale',knockout:'Finalrunde',quarterfinal:'Viertelfinale',round_of_16:'Achtelfinale'} as Record<string,string>)[phase]||'Turnierspiel';
export function audienceFixtures(page:PublicTeamTournamentPageDto):AudienceFixture[]{
 const canonical=(name:string)=>canonicalAudienceTeam(page,name);
 const local:AudienceFixture[]=page.allMatches.map(m=>({id:m.id,matchId:m.id,home:canonical(m.homeName||(m.ourIsHome?m.ourTeamName:m.opponentName)),away:canonical(m.awayName||(m.ourIsHome?m.opponentName:m.ourTeamName)),time:m.kickoffTimeLabel,kickoffAt:m.kickoffAt,date:m.kickoffAt?.slice(0,10),group:m.groupLabel?`Gruppe ${m.groupLabel}`:'Turnierspiel',status:m.status,homeGoals:m.ourIsHome?m.scoreOur:m.scoreOpp,awayGoals:m.ourIsHome?m.scoreOpp:m.scoreOur}));
 const scheduled=(page.schedule??[]).map(m=>{
  const own=local.find(o=>o.time===m.time&&o.home===canonical(m.homeTeam)&&o.away===canonical(m.awayTeam));
  const meta={resultDecision:m.resultDecision,phase:m.phase,group:m.roundLabel||(m.groupLabel?`Gruppe ${m.groupLabel}`:phaseLabel(m.phase)),homeProjection:looksLikeUnresolvedTournamentTeamName(m.homeTeam)&&m.homeProjection&&!looksLikeUnresolvedTournamentTeamName(m.homeProjection)?canonical(m.homeProjection):undefined,awayProjection:looksLikeUnresolvedTournamentTeamName(m.awayTeam)&&m.awayProjection&&!looksLikeUnresolvedTournamentTeamName(m.awayProjection)?canonical(m.awayProjection):undefined};
  return own?{...own,...meta,date:m.kickoffAt?.slice(0,10)||own.date||page.dateLabel,kickoffAt:m.kickoffAt||own.kickoffAt,plannedMinutes:m.plannedMinutes}:{id:m.id,...meta,date:m.kickoffAt?.slice(0,10)||page.dateLabel,kickoffAt:m.kickoffAt||undefined,plannedMinutes:m.plannedMinutes,home:canonical(m.homeTeam),away:canonical(m.awayTeam),time:m.time,status:m.status??(m.homeGoals!=null&&m.awayGoals!=null?'finished':'upcoming'),homeGoals:m.status==='live'?(m.liveHomeGoals??m.homeGoals):m.homeGoals,awayGoals:m.status==='live'?(m.liveAwayGoals??m.awayGoals):m.awayGoals};
 });
 return [...scheduled,...local.filter(m=>!scheduled.some(s=>s.id===m.id||(s.time===m.time&&s.home===m.home&&s.away===m.away)))].sort((a,b)=>a.time.localeCompare(b.time));
}
export function readAudiencePreference(id:string){try{const value=JSON.parse(localStorage.getItem(`sz:audience:v1:${id}`)||'null');return value&&typeof value.team==='string'&&typeof value.color==='string'&&/^#[a-f\d]{6}$/i.test(value.color)?value as {team:string;color:string;secondary?:string;neutral?:boolean}:null}catch{return null}}
export function saveAudiencePreference(id:string,team:string,color:string,secondary='#ffffff',neutral=false){try{localStorage.setItem(`sz:audience:v1:${id}`,JSON.stringify({team,color,secondary,neutral}));localStorage.setItem('sz:audience:last',id)}catch{/* Browser storage is optional. */}}


export type TeamKitColor={team:string;primary:string;secondary:string};
const kitHex=(value:unknown):value is string=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
export const teamKitKey=(team:string)=>team.trim().normalize('NFC').toLocaleLowerCase('de-AT');
export function readTeamKitColors(id:string):TeamKitColor[]|null{
 try{const rows=JSON.parse(localStorage.getItem('sz:audience:kits:v1:'+id)||'null');if(!Array.isArray(rows))return null;return rows.filter(r=>r&&typeof r.team==='string'&&r.team.trim()&&kitHex(r.primary)&&kitHex(r.secondary)).slice(0,200)}catch{return null}
}
export function writeTeamKitColors(id:string,rows:TeamKitColor[]):boolean{try{localStorage.setItem('sz:audience:kits:v1:'+id,JSON.stringify(rows));return true}catch{return false}}
export function changeTeamKit(rows:TeamKitColor[],team:string,colors:{primary:string;secondary:string}|null):TeamKitColor[]{
 const rest=rows.filter(r=>teamKitKey(r.team)!==teamKitKey(team));
 return colors&&kitHex(colors.primary)&&kitHex(colors.secondary)?[...rest,{team,...colors}]:rest;
}

/** Active and upcoming fixtures stay above completed results; unknown kickoff times follow known ones. */
export function groupAudienceSchedule<T extends {status:string;time:string;date?:string}>(fixtures:readonly T[]){
 const timeKey=(m:T)=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(m.time)?(m.date??'')+'T'+m.time:null;
 const byTime=(direction:1|-1)=>(a:T,b:T)=>{
  const left=timeKey(a),right=timeKey(b);
  if(left===null||right===null)return left===right?0:left===null?1:-1;
  return direction*left.localeCompare(right);
 };
 return {
  live:fixtures.filter(m=>m.status==='live').sort(byTime(1)),
  upcoming:fixtures.filter(m=>m.status==='upcoming').sort(byTime(1)),
  results:fixtures.filter(m=>m.status==='finished').sort(byTime(-1)),
  other:fixtures.filter(m=>!['live','upcoming','finished'].includes(m.status)).sort(byTime(1)),
 };
}


/** Presentation only: keep the original tournament name in the source data. */
export function audienceTournamentHeading(name:string,ageGroup?:string|null){
 const withoutFormat=name.trim().replace(/\s*\(\s*\d+\s*\+\s*\d+(?:\s*(?:vs\.?|gegen|:|–|-)\s*\d+\s*\+\s*\d+)?\s*\)\s*$/i,'').trim();
 const age=withoutFormat.match(/\s+(?:JG\.?\s*(\d{4})\s*\/\s*)?(U\s*\d{1,2})$/i);
 const title=age?withoutFormat.slice(0,age.index).trim():withoutFormat;
 return {title:title||name.trim(),subtitle:age?[age[2].replace(/\s/g,'').toUpperCase(),age[1]?'Jahrgang '+age[1]:null].filter(Boolean).join(' · '):ageGroup?.trim()||''};
}
