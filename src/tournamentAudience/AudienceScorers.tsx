import React,{useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import type {AudienceFixture} from './model';
import type {PublicTeamTournamentPageDto} from '../lib/publicTeamTournament';
import {formatClock,type PersonalData} from './personalTickerModel';
import {officialFixtureScorers,privateFixtureScorers,tournamentScorers,type ScorerRow} from './scorerModel';

function MatchSource({rows,label}:{rows:ScorerRow[];label:string}){
 return <section className="audience-match-scorer-source"><h4>{label}</h4><div className="audience-match-scorer-grid">{(['home','away'] as const).map(side=><div key={side}>{rows.filter(r=>r.side===side).map(row=><div key={row.identity} className="audience-scorer-line"><span>{row.name}{row.goals>1?' ×'+row.goals:''}</span>{row.times.length?<small>{row.times.map(formatClock).join(' · ')}</small>:null}</div>)}</div>)}</div></section>;
}
export function MatchScorers({fixture,page,personal}:{fixture:AudienceFixture;page:PublicTeamTournamentPageDto;personal:PersonalData}){
 const official=officialFixtureScorers(fixture,page),own=privateFixtureScorers(fixture,personal);
 if(!official.length&&!own.length){
  return fixture.status==='finished'&&((fixture.homeGoals??0)+(fixture.awayGoals??0)>0)?<div className="audience-match-scorers"><p className="audience-small">Keine Torschützen veröffentlicht</p></div>:null;
 }
 return <div className="audience-match-scorers">{official.length?<MatchSource rows={official} label="Torschützen · offiziell"/>:null}{own.length?<MatchSource rows={own} label="Torschützen · privat"/>:null}</div>;
}
function Ranking({rows,title,empty}:{rows:ScorerRow[];title:string;empty:string}){
 return <section className="audience-card audience-scorer-ranking"><h3>{title}</h3>{rows.length?<table><thead><tr><th>#</th><th>Spieler / Team</th><th>Tore</th></tr></thead><tbody>{rows.map(r=><tr key={JSON.stringify([r.team,r.identity])}><td>{rows.findIndex(x=>x.goals===r.goals)+1}</td><th scope="row">{r.name}<small>{r.team}</small></th><td><strong>{r.goals}</strong></td></tr>)}</tbody></table>:<p>{empty}</p>}</section>;
}
export function AudienceScorers({fixtures,page,personal,selectedTeam,onBack,embedded=false}:{fixtures:AudienceFixture[];page:PublicTeamTournamentPageDto;personal:PersonalData;selectedTeam:string;onBack:()=>void;embedded?:boolean}){
 const [all,setAll]=useState(!selectedTeam);
 const team=all?undefined:selectedTeam;
 return <>{!embedded?<div className="audience-section-title"><h2>Torschützen</h2><button className="audience-feed-link" onClick={onBack}><ArrowLeft size={15}/> Spielplan</button></div>:null}{selectedTeam?<div className="audience-filters"><button aria-pressed={!all} onClick={()=>setAll(false)}>Mein Team</button><button aria-pressed={all} onClick={()=>setAll(true)}>Alle Teams</button></div>:null}<Ranking title="Meine Torschützen · privat" rows={tournamentScorers(fixtures,f=>privateFixtureScorers(f,personal),team)} empty="Noch keine Torschützen mit Namen oder Nummer privat erfasst."/><Ranking title="Offizielle Torschützen" rows={tournamentScorers(fixtures,f=>officialFixtureScorers(f,page),team)} empty="Für diese Auswahl wurden noch keine Torschützen veröffentlicht."/><p className="audience-small">Private Einträge bleiben auf diesem Gerät. Treffer im Entscheidungsschießen und Tore ohne Namen zählen nicht zur Torschützenliste.</p></>;
}
