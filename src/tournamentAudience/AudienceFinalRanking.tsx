import React from 'react';
import {Trophy,ChevronRight} from 'lucide-react';
import type {PublicTeamTournamentPageDto} from '../lib/publicTeamTournament';
import {canonicalAudienceTeam,type AudienceFixture} from './model';
import {looksLikeUnresolvedTournamentTeamName} from '../lib/tournamentUnresolvedTeam';

export function officialFinalRanking(page:PublicTeamTournamentPageDto){
 const rows=new Map<string,{rank:number;teamName:string}>();
 for(const row of page.finalRanking??[]){
  const name=canonicalAudienceTeam(page,row.teamName);
  if(!name||looksLikeUnresolvedTournamentTeamName(name)||!Number.isInteger(row.rank)||row.rank<1||rows.has(name))continue;
  rows.set(name,{rank:row.rank,teamName:name});
 }
 return [...rows.values()].sort((a,b)=>a.rank-b.rank);
}
export function audienceTournamentComplete(page:PublicTeamTournamentPageDto,fixtures:AudienceFixture[]){
 return fixtures.length>0?fixtures.every(f=>f.status==='finished'||f.status==='canceled')&&fixtures.some(f=>f.status==='finished'):page.tournamentStatus==='finished';
}
function Medal({rank}:{rank:number}){
 return <span className="audience-medal" data-medal={rank<=3?rank:undefined} aria-label={'Platz '+rank}>{rank===1?'🥇':rank===2?'🥈':rank===3?'🥉':rank+'.'}</span>;
}
type Props={rows:ReturnType<typeof officialFinalRanking>;selectedTeam:string;complete:boolean;teamLogo:(name:string)=>React.ReactNode};
export function AudienceFinalRanking({rows,selectedTeam,complete,teamLogo,teamKit}:{rows:Props['rows'];selectedTeam:string;complete:boolean;teamLogo:Props['teamLogo'];teamKit?:(name:string)=>React.ReactNode}){
 if(!rows.length)return null;
 return <section className="audience-card audience-final-ranking"><div className="audience-final-ranking-heading"><Trophy size={21}/><div><h3>Endplatzierungen</h3><small>{complete?'Turnier beendet':'Bereits feststehende Platzierungen'}</small></div></div><ol>{rows.map(row=><li key={row.teamName} data-selected={row.teamName===selectedTeam} data-rank={row.rank}><Medal rank={row.rank}/>{teamLogo(row.teamName)}<span className="audience-final-team"><strong>{row.teamName}</strong>{row.teamName===selectedTeam?<small>Dein Team</small>:row.rank===1?<small>Turniersieger</small>:null}</span>{teamKit?.(row.teamName)}<b className="audience-final-place">{row.rank}. Platz</b></li>)}</ol></section>;
}
export function AudienceFinalSummary({rows,selectedTeam,complete,teamLogo,onOpen}:Props&{onOpen:()=>void}){
 if(!complete)return null;
 const own=rows.find(row=>row.teamName===selectedTeam),winner=rows.find(row=>row.rank===1);
 return <section className="audience-card audience-final-summary"><div className="audience-final-ranking-heading"><Trophy size={21}/><div><h3>Turnier beendet</h3><small>Endstand &amp; Platzierungen</small></div></div>{own?<div className="audience-final-summary-row" data-selected="true"><Medal rank={own.rank}/>{teamLogo(own.teamName)}<span><small>Dein Team</small><strong>{own.teamName}</strong></span><b>{own.rank}. Platz</b></div>:null}{winner&&winner.teamName!==own?.teamName?<div className="audience-final-summary-row"><Medal rank={1}/>{teamLogo(winner.teamName)}<span><small>Turniersieger</small><strong>{winner.teamName}</strong></span></div>:null}{!rows.length?<p className="audience-small">Endplatzierungen noch nicht veröffentlicht.</p>:null}<button className="audience-secondary" onClick={onOpen}>Alle Platzierungen <ChevronRight size={17}/></button></section>;
}
