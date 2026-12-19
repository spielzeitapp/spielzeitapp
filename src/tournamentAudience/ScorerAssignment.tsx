import React,{useState} from 'react';
import {Pencil} from 'lucide-react';
import type {AudienceFixture} from './model';
import {assignPersonalScorer,emptyScore,fixtureScoreKey,formatClock,newLocalId,playerLabel,type PersonalData,type ScorerTarget} from './personalTickerModel';

export function ScorerAssignment({fixture,data,change}:{fixture:AudienceFixture;data:PersonalData;change:(fn:(old:PersonalData)=>PersonalData)=>void}){
 const key=fixtureScoreKey(fixture), score=data.scores[key]??emptyScore();
 const [target,setTarget]=useState<ScorerTarget|null>(null),[name,setName]=useState(''),[number,setNumber]=useState('');
 const hasGoals=score.home+score.away+score.goals.length>0;
 const canAdopt=fixture.status==='finished'&&fixture.resultDecision!=='shootout'&&!score.shootout&&!score.extraTime&&fixture.homeGoals!==null&&fixture.awayGoals!==null&&!hasGoals&&fixture.homeGoals+fixture.awayGoals>0;
 if(!hasGoals&&!canAdopt)return null;
 const open=(t:ScorerTarget)=>{setTarget(t);setName('');setNumber('')};
 const save=(playerId:string|null)=>{if(!target)return;change(old=>assignPersonalScorer(old,fixture,target,playerId));setTarget(null)};
 const add=()=>{if(!target||(!name.trim()&&!number))return;const team=fixture[target.side],n=name.trim().slice(0,100),nr=number;change(old=>{
  const existing=old.players.find(p=>p.team===team&&(n?p.name.trim().toLowerCase()===n.toLowerCase():p.number===nr));
  const player=existing??{id:newLocalId(),team,name:n,number:nr};
  const players=existing?old.players.map(p=>p.id===existing.id&&nr?{...p,number:nr}:p):[...old.players,player];
  return assignPersonalScorer({...old,players},fixture,target,player.id);
 });setTarget(null)};
 return <section className="audience-tracked audience-scorer-edit"><h3>Torschützen nachtragen</h3><p className="audience-small">Treffer zuordnen oder korrigieren – der Spielstand bleibt gleich. Nur auf deinem Gerät.</p>
 {canAdopt?<button className="audience-secondary" onClick={()=>change(old=>{const s=old.scores[key]??emptyScore();if(s.home||s.away||s.goals.length||s.shootout||s.extraTime)return old;return {...old,scores:{...old.scores,[key]:{...s,home:fixture.homeGoals!,away:fixture.awayGoals!}}}})}>Offiziellen Stand übernehmen</button>:null}
 {(['home','away'] as const).map(side=><div key={side} className="audience-scorer-edit-team"><strong>{fixture[side]}</strong>{score.goals.map((g,i)=>{if(g.side!==side)return null;const p=data.players.find(x=>x.id===g.playerId);return <button key={i} className="audience-scorer-edit-row" onClick={()=>open({side,index:i})}><span><b>{p?playerLabel(p):'Tor ohne Namen'}</b><small>{g.second!==undefined?formatClock(g.second)+' gespielt':g.fromScore?'Nachgetragen':'Spielminute nicht erfasst'}</small></span><Pencil size={16} aria-hidden="true"/><span className="sr-only">Torschütze bearbeiten</span></button>})}{score[side]>0?<button className="audience-scorer-edit-row" onClick={()=>open({side})}><span><b>{score[side]} {score[side]===1?'Tor':'Tore'} ohne Zuordnung</b><small>Torschützen hinzufügen</small></span><Pencil size={16} aria-hidden="true"/></button>:null}{!score[side]&&!score.goals.some(g=>g.side===side)?<small className="audience-small">Keine privaten Tore</small>:null}</div>)}
 {target?<form className="audience-scorer-edit-form audience-personal-roster" onSubmit={e=>{e.preventDefault();add()}}><h4>{fixture[target.side]} · Torschütze</h4>{data.players.filter(p=>p.team===fixture[target.side]).map(p=><button type="button" className="audience-secondary" key={p.id} onClick={()=>save(p.id)}>{playerLabel(p)}</button>)}<div className="audience-roster-fields"><label>Nr.<input aria-label="Rückennummer Torschütze" value={number} inputMode="numeric" maxLength={3} onChange={e=>setNumber(e.target.value.replace(/\D/g,''))} placeholder="8"/></label><label>Name<input aria-label="Name Torschütze" value={name} onChange={e=>setName(e.target.value)} placeholder="Spielername"/></label></div><button className="audience-primary" disabled={!name.trim()&&!number} type="submit">Spieler speichern &amp; Tor zuordnen</button>{target.index!==undefined?<button type="button" className="audience-secondary" onClick={()=>save(null)}>Ohne Namen</button>:null}<button type="button" className="audience-secondary" onClick={()=>setTarget(null)}>Abbrechen</button></form>:null}
 </section>;
}
