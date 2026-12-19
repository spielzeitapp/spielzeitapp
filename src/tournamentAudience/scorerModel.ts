import type {PublicTeamTournamentPageDto} from '../lib/publicTeamTournament';
import type {AudienceFixture} from './model';
import {fixtureScoreKey,playerLabel,type PersonalData} from './personalTickerModel';

export type ScorerRow={side:'home'|'away';team:string;name:string;identity:string;goals:number;times:number[];unknown?:boolean};
function grouped(rows:ScorerRow[], ranking=false):ScorerRow[]{
 const map=new Map<string,ScorerRow>();
 for(const row of rows){
  if(ranking&&row.unknown)continue;
  const key=JSON.stringify([row.team,row.identity,ranking?'':row.side]);
  const existing=map.get(key);
  if(existing){existing.goals+=row.goals;existing.times.push(...row.times)}
  else map.set(key,{...row,times:[...row.times]});
 }
 return [...map.values()].sort((a,b)=>b.goals-a.goals||a.name.localeCompare(b.name,'de'));
}
export function privateFixtureScorers(fixture:AudienceFixture,data:PersonalData):ScorerRow[]{
 const score=data.scores[fixtureScoreKey(fixture)];
 return grouped((score?.goals??[]).map(goal=>{
  const player=data.players.find(p=>p.id===goal.playerId);
  return {side:goal.side,team:fixture[goal.side],name:player?playerLabel(player):'Ohne Namen',identity:player?.id??'unknown',unknown:!player,goals:1,times:typeof goal.second==='number'&&Number.isFinite(goal.second)?[Math.max(0,Math.floor(goal.second))]:[]};
 }));
}
export function officialFixtureScorers(fixture:AudienceFixture,page:PublicTeamTournamentPageDto):ScorerRow[]{
 const match=page.allMatches.find(m=>m.id===fixture.matchId);
 if(!match)return [];
 const side=match.ourIsHome?'home':'away', team=fixture[side];
 const details=page.matchDetails?.find(d=>d.id===match.id);
 const events=(details?.events??[]).filter(e=>e.type==='goal'&&e.playerName);
 const eventRows=grouped(events.map(e=>({side,team,name:e.playerName!,identity:e.playerName!,goals:1,times:[e.second]})));
 if(page.allMatches.filter(m=>m.kickoffTimeLabel===match.kickoffTimeLabel).length!==1)return eventRows;
 const published=(page.scorers??[]).filter(s=>!s.example&&s.time===match.kickoffTimeLabel&&s.name&&s.goals>0);
 if(!published.length)return eventRows;
 return grouped(published.map(s=>({side,team,name:s.name,identity:s.name,goals:s.goals,times:[]}))).map(row=>{
  const event=eventRows.find(e=>e.name===row.name);
  return event&&event.goals===row.goals?{...row,times:event.times}:row;
 });
}
export function tournamentScorers(fixtures:AudienceFixture[],getRows:(f:AudienceFixture)=>ScorerRow[],team?:string):ScorerRow[]{
 const unique=new Map(fixtures.map(f=>[fixtureScoreKey(f),f]));
 return grouped([...unique.values()].flatMap(getRows).filter(r=>!team||r.team===team),true);
}
