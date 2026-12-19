import type {PublicTeamTournamentPageDto} from '../lib/publicTeamTournament';
import type {TournamentPlanAnalysis} from '../lib/tournamentPlanImport';
import {externalAudienceUrl} from './tournamentLinks';

export function externalAudiencePage(id:string,analysis:TournamentPlanAnalysis):PublicTeamTournamentPageDto{
 const schedule=analysis.rawMatches.map((m,i)=>({id:m.externalMatchId||'external-slot-'+i,homeTeam:m.homeTeam,awayTeam:m.awayTeam,time:m.kickoffTimeHHmm||'–',kickoffAt:m.kickoffDate&&m.kickoffTimeHHmm?m.kickoffDate+'T'+m.kickoffTimeHHmm+':00':null,phase:m.phase,resultDecision:m.resultDecision,groupLabel:m.groupLabel,roundLabel:m.roundLabel??null,homeProjection:m.homeProjection??null,awayProjection:m.awayProjection??null,homeGoals:m.hasResult?m.homeGoals:null,awayGoals:m.hasResult?m.awayGoals:null,status:m.isLive?'live' as const:m.hasResult?'finished' as const:'upcoming' as const,liveHomeGoals:m.liveHomeGoals,liveAwayGoals:m.liveAwayGoals,plannedMinutes:m.plannedMinutes}));
 const date=analysis.rawMatches.find(m=>m.kickoffDate)?.kickoffDate;
 return {publicId:id,tournamentName:analysis.tournamentName||'Externes Turnier',dateLabel:date||'',venue:null,teamName:'',ageGroupLabel:null,teamLogoUrl:null,tournamentStatus:schedule.every(m=>m.status==='finished')?'finished':schedule.some(m=>m.status==='live')?'live':'upcoming',tournamentStatusLabel:'Offizieller Spielplan',nextMatch:null,upcomingMatches:[],results:[],allMatches:[],schedule,groupTables:analysis.groupStandings,finalRanking:analysis.finalStandings,teamLogos:Object.fromEntries(analysis.teams.filter(t=>t.logoUrl).map(t=>[t.teamName,t.logoUrl!]))};
}
export async function fetchExternalAudiencePage(id:string):Promise<{page:PublicTeamTournamentPageDto|null;error:string|null}>{
 const url=externalAudienceUrl(id);if(!url)return {page:null,error:'Ungültiger Turnierlink.'};
 try{const res=await fetch('/api/tournament-plan-analyze?url='+encodeURIComponent(url),{cache:'no-store',signal:AbortSignal.timeout(25000)});const result=await res.json();if(!res.ok||!result.ok||!Array.isArray(result.analysis?.rawMatches)||!result.analysis.rawMatches.length)return {page:null,error:'Der Turnierplan ist momentan nicht abrufbar.'};return {page:externalAudiencePage(id,result.analysis),error:null}}catch{return {page:null,error:'Externer Turnierplan ist momentan nicht erreichbar.'}}
}


