import React,{useState,useEffect} from 'react';
import {type AudienceFixture} from './model';
import {type PersonalData,type PersonalScore,newLocalId,emptyScore,scoreTotals,comparePersonalScore,fixtureScoreKey,emptyClock,clockSeconds,clockAction,formatClock,estimatedClockSeconds} from './personalTickerModel';
type Props={data:PersonalData;change:(fn:(old:PersonalData)=>PersonalData)=>void;team:string};
export function PersonalRoster({data,change,team}:Props){
 const [names,setNames]=useState('');
 if(!team)return <p className="audience-small">Wähle zuerst eine Mannschaft, wenn du Spieler verfolgen möchtest.</p>;
 const add=()=>{const entries=names.split(/[\n;]+/).map(n=>n.trim().slice(0,100)).filter(Boolean);if(!entries.length)return;change(old=>{const players=[...old.players];for(const name of entries){if(!players.some(p=>p.team===team&&p.name.toLowerCase()===name.toLowerCase()))players.push({id:newLocalId(),team,name})}return {...old,players}});setNames('')};
 return <section className="audience-card audience-personal-roster"><h3>Meine Spieler · {team}</h3><p className="audience-small">Freiwillig: Nur dein Kind oder mehrere Spieler. Namen bleiben auf deinem Gerät.</p>{data.players.filter(p=>p.team===team).map(p=><div className="audience-player-row" key={p.id}><strong>{p.name}</strong><span>⚽ {Object.values(data.scores).flatMap(s=>s.goals).filter(g=>g.playerId===p.id).length}</span></div>)}<form onSubmit={e=>{e.preventDefault();add()}}><label>Spielernamen (ein Name je Zeile)<textarea value={names} onChange={e=>setNames(e.target.value)} placeholder="Name eingeben oder Kadertext einfügen" rows={3}/></label><button className="audience-secondary" type="submit" disabled={!names.trim()}>+ Spieler hinzufügen</button></form></section>;
}
function useClockNow(active:boolean){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{setNow(Date.now());if(!active)return;const tick=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(tick)},[active]);
 return now;
}
export function AudienceMatchClock({fixture,score}:{fixture:AudienceFixture;score?:PersonalScore}){
 const clock=score?.clock,now=useClockNow(clock?.runningSince!=null||(!clock&&fixture.status==='live'));
 const estimate=estimatedClockSeconds(fixture.date,fixture.time,fixture.plannedMinutes,now);
 if(clock)return <p role="timer" className="audience-clock-chip">{formatClock(clockSeconds(clock,now))} <small>{clock.finished?'Beendet':clock.runningSince===null?'Privat · Pause':'Privat'}</small></p>;
 if(fixture.status==='live'&&estimate!==null)return <p role="timer" className="audience-clock-chip">ca. {formatClock(estimate)} <small>laut Spielplan</small></p>;
 return null;
}
export function PersonalTicker({fixture,data,change,team}:Props&{fixture:AudienceFixture}){
 const key=fixtureScoreKey(fixture),score=data.scores[key]??emptyScore(),totals=scoreTotals(score);
 const clock=score.clock??emptyClock(),now=useClockNow(clock.runningSince!==null);
 const [side,setSide]=useState<'home'|'away'|null>(null);
 const [showRoster,setShowRoster]=useState(false);
 const actualTeam=side==='home'?fixture.home:fixture.away;
 const setScore=(fn:(s:PersonalScore)=>PersonalScore)=>change(old=>({...old,scores:{...old.scores,[key]:fn(old.scores[key]??emptyScore())}}));
 const add=(side:'home'|'away',playerId:string|null)=>{setScore(s=>({...s,goals:[...s.goals,{side,playerId,at:Date.now(),second:s.clock?clockSeconds(s.clock):undefined}]}));setSide(null)};
 const updateClock=(action:Parameters<typeof clockAction>[1])=>{if(action==='reset'&&!window.confirm('Private Spieluhr zurücksetzen? Tore bleiben gespeichert.'))return;setScore(s=>({...s,clock:action==='reset'?undefined:clockAction(s.clock??emptyClock(),action)}))};
 const canAdoptScore=!score.goals.length&&score.home===0&&score.away===0;
 const official=fixture.homeGoals!==null&&fixture.awayGoals!==null;
 const comparison=comparePersonalScore(score,fixture.homeGoals,fixture.awayGoals);
 return <section className="audience-card audience-personal-ticker"><h3>Mein privater Liveticker</h3><p className="audience-small">Nur auf diesem Gerät. Das offizielle Ergebnis bleibt unverändert.</p><div className="audience-private-clock"><span>Private Spielzeit{fixture.plannedMinutes?` · ${fixture.plannedMinutes} Min.`:''}</span><strong role="timer">{formatClock(clockSeconds(clock,now))}</strong><div className="audience-clock-actions">{clock.finished?<span>Spiel beendet</span>:clock.runningSince===null?<button className="audience-primary" onClick={()=>updateClock('start')}>{score.clock?'Weiter':'Anpfiff'}</button>:<button className="audience-secondary" onClick={()=>updateClock('pause')}>Pause</button>}{score.clock&&!clock.finished?<button className="audience-secondary" onClick={()=>updateClock('end')}>Abpfiff</button>:null}{score.clock?<button className="audience-secondary" onClick={()=>updateClock('reset')}>Zurücksetzen</button>:null}</div>{!score.clock&&fixture.status==='live'&&estimatedClockSeconds(fixture.date,fixture.time,fixture.plannedMinutes,now)!==null?<button className="audience-secondary" onClick={()=>setScore(s=>({...s,clock:{elapsed:estimatedClockSeconds(fixture.date,fixture.time,fixture.plannedMinutes)??0,runningSince:Date.now(),finished:false}}))}>Ab geschätzter Spielminute starten</button>:null}</div><div className="audience-private-score"><div>{fixture.home}<strong>{totals.home}</strong><button className="audience-secondary" onClick={()=>setSide('home')}>⚽ Tor</button></div><div>{fixture.away}<strong>{totals.away}</strong><button className="audience-secondary" onClick={()=>setSide('away')}>⚽ Tor</button></div></div>{side?<div className="audience-goal-picker"><strong>Torschütze · {actualTeam}</strong>{data.players.filter(p=>p.team===actualTeam).map(p=><button className="audience-secondary" key={p.id} onClick={()=>add(side,p.id)}>{p.name}</button>)}<button className="audience-primary" onClick={()=>add(side,null)}>Tor ohne Namen</button><button className="audience-secondary" onClick={()=>setSide(null)}>Abbrechen</button></div>:null}<p role="status">{official?`Offiziell: ${fixture.homeGoals} : ${fixture.awayGoals} · ${!data.scores[key]?'Noch kein eigener Eintrag':comparison==='match'?'Stimmt überein':'Abweichender persönlicher Stand'}`:'Offizieller Spielstand noch nicht verfügbar.'}</p>{official&&canAdoptScore&&(fixture.homeGoals!==0||fixture.awayGoals!==0)?<button className="audience-secondary" onClick={()=>setScore(s=>({...s,home:fixture.homeGoals!,away:fixture.awayGoals!,goals:[]}))}>Mit offiziellem Stand starten</button>:null}<div className="audience-ticker-actions"><button className="audience-secondary" disabled={!score.goals.length} onClick={()=>setScore(s=>({...s,goals:s.goals.slice(0,-1)}))}>Letztes Tor zurück</button>{team?<button className="audience-secondary" onClick={()=>setShowRoster(s=>!s)}>Spieler verwalten</button>:null}</div>{showRoster?<PersonalRoster data={data} change={change} team={team}/>:null}{score.goals.length?<ul className="audience-personal-events">{score.goals.map((g,i)=><li key={i}>⚽ {data.players.find(p=>p.id===g.playerId)?.name|| (g.side==='home'?fixture.home:fixture.away)} · {g.second!==undefined?formatClock(g.second)+' · ':''}{new Date(g.at).toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit'})}</li>)}</ul>:null}</section>;
}
export function PersonalManualMatch({data,change,team}:Props){
 const [opponent,setOpponent]=useState('');
 if(!team)return null;
 return <form className="audience-card audience-personal-roster" onSubmit={e=>{e.preventDefault();const name=opponent.trim();if(!name||name===team)return;change(old=>({...old,matches:[...old.matches,{id:'local-'+newLocalId(),home:team,away:name.slice(0,100),time:new Date().toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit'}),group:'Persönliches Spiel',status:'upcoming',homeGoals:null,awayGoals:null}]}));setOpponent('')}}><h3>Eigenes Spiel ergänzen</h3><label>Gegner<input value={opponent} onChange={e=>setOpponent(e.target.value)} placeholder="Mannschaft eingeben"/></label><button className="audience-secondary" disabled={!opponent.trim()} type="submit">Spiel privat hinzufügen</button><p className="audience-small">Manuell angelegte Spiele haben noch keinen offiziellen Abgleich.</p></form>;
}

