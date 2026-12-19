export type PersonalPlayer={id:string;team:string;name:string;number?:string;profileId?:string};
export type PersonalGoal={side:'home'|'away';playerId:string|null;at:number;second?:number;fromScore?:boolean};
export type PersonalClock={elapsed:number;runningSince:number|null;finished:boolean};
export const emptyClock=():PersonalClock=>({elapsed:0,runningSince:null,finished:false});
export function clockSeconds(clock:PersonalClock,now=Date.now()){return Math.max(0,Math.floor(clock.elapsed+(clock.runningSince===null?0:Math.max(0,now-clock.runningSince)/1000)))}
export function clockAction(clock:PersonalClock,action:'start'|'pause'|'end'|'reset',now=Date.now()):PersonalClock{
 if(action==='reset')return emptyClock();
 if(action==='start')return clock.finished||clock.runningSince!==null?clock:{...clock,runningSince:now};
 return {elapsed:clockSeconds(clock,now),runningSince:null,finished:action==='end'||clock.finished};
}
export function formatClock(seconds:number){return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}
export function estimatedClockSeconds(date:string|undefined,time:string,minutes:number|undefined,now=Date.now()):number|null{
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time))return null;
 const start=Date.parse(date+'T'+time+':00');if(!Number.isFinite(start)||now<start)return null;
 const seconds=Math.floor((now-start)/1000);return minutes&&minutes>0?Math.min(seconds,minutes*60):seconds;
}
export type PersonalSub={playerId:string;type:'in'|'out';second:number;at:number};
export type PersonalRole='starter'|'bench';
export type PersonalKick={side:'home'|'away';goal:boolean;at:number};
export type PersonalShootout={rounds:number;kicks:PersonalKick[];finished:boolean};
export type PersonalExtraTime={startSecond:number;minutes:number;goldenGoal?:boolean;winningGoalAt?:number;reduction?:{startPlayers:number;minPlayers:number}};
export type PersonalScore={home:number;away:number;goals:PersonalGoal[];clock?:PersonalClock;subs?:PersonalSub[];lineup?:Record<string,PersonalRole>;extraTime?:PersonalExtraTime;shootout?:PersonalShootout};
export function setPlayerRole(score:PersonalScore,playerId:string,role:PersonalRole):PersonalScore{
 if(score.clock?.finished||(score.subs??[]).some(e=>e.playerId===playerId))return score;
 return {...score,lineup:{...score.lineup,[playerId]:role}};
}
export function playerTracked(score:PersonalScore,playerId:string){return !!score.lineup?.[playerId]||(score.subs??[]).some(e=>e.playerId===playerId)}
export function playerPlaying(score:PersonalScore,playerId:string){const last=[...(score.subs??[])].reverse().find(e=>e.playerId===playerId);return last?last.type==='in':score.lineup?.[playerId]==='starter'}
export function playerSeconds(score:PersonalScore,playerId:string,now=Date.now()){
 let total=0,start:number|null=score.lineup?.[playerId]==='starter'?0:null;
 for(const e of score.subs??[]){if(e.playerId!==playerId)continue;if(e.type==='in'&&start===null)start=e.second;else if(e.type==='out'&&start!==null){total+=Math.max(0,e.second-start);start=null}}
 return total+(start===null?0:Math.max(0,personalPlayingSeconds(score,now)-start));
}
export function togglePlayer(score:PersonalScore,playerId:string,now=Date.now()):PersonalScore{
 if(score.clock?.finished||score.extraTime?.reduction&&reductionStatus(score,now)?.remaining===0)return score;
 const type=playerPlaying(score,playerId)?'out':'in';
 return {...score,subs:[...(score.subs??[]),{playerId,type,second:personalPlayingSeconds(score,now),at:now}]};
}
export function playerLabel(player:PersonalPlayer){return [player.number?'#'+player.number:'',player.name].filter(Boolean).join(' ')||'Spieler'}

export type PersonalMatch={id:string;home:string;away:string;time:string;group:string;status:string;homeGoals:null;awayGoals:null};
export type PersonalData={players:PersonalPlayer[];scores:Record<string,PersonalScore>;matches:PersonalMatch[]};
export const emptyScore=():PersonalScore=>({home:0,away:0,goals:[]});
export const newLocalId=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);
export function readPersonalData(id:string):PersonalData{
 try{const d=JSON.parse(localStorage.getItem('sz:audience:personal:v1:'+id)||'null');if(d&&Array.isArray(d.players)&&d.scores&&typeof d.scores==='object')return {...d,matches:Array.isArray(d.matches)?d.matches:[]}}catch{}
 return {players:[],scores:{},matches:[]};
}
export function writePersonalData(id:string,data:PersonalData):boolean{try{localStorage.setItem('sz:audience:personal:v1:'+id,JSON.stringify(data));return true}catch{return false}}
export function scoreTotals(s:PersonalScore){return {home:s.home+s.goals.filter(g=>g.side==='home').length,away:s.away+s.goals.filter(g=>g.side==='away').length}}
export function comparePersonalScore(s:PersonalScore,officialHome:number|null,officialAway:number|null){
 if(officialHome===null||officialAway===null)return 'waiting';
 const totals=scoreTotals(s);return totals.home===officialHome&&totals.away===officialAway?'match':'different';
}
export const fixtureScoreKey=(m:{id:string;home:string;away:string})=>JSON.stringify([m.id,m.home,m.away]);


// Decision phases are private and separate from regular goals/playing time.
export function beginExtraTime(s:PersonalScore,minutes:number,now=Date.now(),goldenGoal=false):PersonalScore {
 const totals=scoreTotals(s);
 if(!s.clock?.finished||s.extraTime||s.shootout||totals.home!==totals.away||!Number.isInteger(minutes)||minutes<1||minutes>30)return s;
 const elapsed=clockSeconds(s.clock,now);
 return {...s,extraTime:{startSecond:elapsed,minutes,goldenGoal},clock:{elapsed,runningSince:now,finished:false}};
}
export function beginShootout(s:PersonalScore,rounds:number):PersonalScore {
 const totals=scoreTotals(s);
 if(!s.clock?.finished||s.shootout||totals.home!==totals.away||![3,5].includes(rounds))return s;
 return {...s,shootout:{rounds,kicks:[],finished:false}};
}
export function shootoutTotals(shootout:PersonalShootout) {
 const home=shootout.kicks.filter(k=>k.side==='home'),away=shootout.kicks.filter(k=>k.side==='away');
 return {home:home.filter(k=>k.goal).length,away:away.filter(k=>k.goal).length,homeAttempts:home.length,awayAttempts:away.length};
}
export function shootoutDecided(shootout:PersonalShootout) {
 const t=shootoutTotals(shootout),remainingHome=Math.max(0,shootout.rounds-t.homeAttempts),remainingAway=Math.max(0,shootout.rounds-t.awayAttempts);
 if(t.homeAttempts<=shootout.rounds&&t.awayAttempts<=shootout.rounds)return t.home>t.away+remainingAway||t.away>t.home+remainingHome;
 return t.homeAttempts===t.awayAttempts&&t.home!==t.away;
}
export function recordShootoutKick(s:PersonalScore,side:'home'|'away',goal:boolean,now=Date.now()):PersonalScore {
 const sh=s.shootout;
 if(!sh||sh.finished||shootoutDecided(sh))return s;
 const t=shootoutTotals(sh);
 if(side==='home'&&t.homeAttempts>t.awayAttempts||side==='away'&&t.awayAttempts>t.homeAttempts)return s;
 return {...s,shootout:{...sh,kicks:[...sh.kicks,{side,goal,at:now}]}};
}
export function finishShootout(s:PersonalScore):PersonalScore {
 return s.shootout&&shootoutDecided(s.shootout)?{...s,shootout:{...s.shootout,finished:true}}:s;
}
export function undoShootoutKick(s:PersonalScore):PersonalScore {
 return s.shootout?.kicks.length?{...s,shootout:{...s.shootout,kicks:s.shootout.kicks.slice(0,-1),finished:false}}:s;
}
export function personalResultLabel(s:PersonalScore):string {
 const t=scoreTotals(s),base=t.home+' : '+t.away;
 if(s.shootout){const sh=shootoutTotals(s.shootout);return base+' · '+sh.home+' : '+sh.away+(s.shootout.finished?' n. E.':' im Entscheidungsschießen');}
 return base+(s.extraTime?(s.clock?.finished?(s.extraTime.winningGoalAt!==undefined?' · Golden Goal':' n. V.'):' · '+(s.extraTime.goldenGoal?'Golden Goal':'Verlängerung')):'');
}

export function recordPersonalGoal(s:PersonalScore,goal:PersonalGoal):PersonalScore {
 if(s.shootout||s.extraTime?.winningGoalAt!==undefined)return s;
 if(s.extraTime?.reduction&&s.clock&&(goal.second??clockSeconds(s.clock,goal.at))>=s.extraTime.startSecond+s.extraTime.minutes*60)return finishReductionAtLimit(s,goal.at);
 const next={...s,goals:[...s.goals,goal]};
 if(s.extraTime?.goldenGoal&&s.clock&&!s.clock.finished){
  return {...next,clock:{elapsed:Math.max(s.extraTime.startSecond,goal.second??clockSeconds(s.clock,goal.at)),runningSince:null,finished:true},extraTime:{...s.extraTime,winningGoalAt:goal.at}};
 }
 return next;
}
export function undoPersonalGoal(s:PersonalScore):PersonalScore {
 if(s.shootout||!s.goals.length)return s;
 const last=s.goals[s.goals.length-1];
 const next={...s,goals:s.goals.slice(0,-1)};
 if(last.fromScore)return {...next,[last.side]:next[last.side]+1};
 if(s.extraTime?.winningGoalAt===last.at&&s.clock){
  return {...next,extraTime:{...s.extraTime,winningGoalAt:undefined},clock:{...s.clock,runningSince:null,finished:false}};
 }
 return next;
}

/** Tournament-specific golden goal with one player per side leaving after each scoreless minute. */
export function beginReductionExtraTime(s:PersonalScore,startPlayers:number,minPlayers:number,now=Date.now()):PersonalScore {
 if(!Number.isInteger(startPlayers)||!Number.isInteger(minPlayers)||startPlayers<2||startPlayers>11||minPlayers<1||minPlayers>=startPlayers)return s;
 const started=beginExtraTime(s,startPlayers-minPlayers+1,now,true);
 if(started===s||!started.extraTime)return s;
 return {...started,extraTime:{...started.extraTime,reduction:{startPlayers,minPlayers}}};
}
export function reductionStatus(s:PersonalScore,now=Date.now()){
 const extra=s.extraTime,rule=extra?.reduction;
 if(!extra||!rule||!s.clock)return null;
 const elapsed=Math.max(0,clockSeconds(s.clock,now)-extra.startSecond),total=extra.minutes*60;
 const players=Math.max(rule.minPlayers,rule.startPlayers-Math.floor(elapsed/60));
 return {players,minimum:rule.minPlayers,reduced:rule.startPlayers-players,remaining:Math.max(0,total-elapsed),nextIn:Math.min(Math.max(0,total-elapsed),60-elapsed%60),atMinimum:players===rule.minPlayers};
}
export function finishReductionAtLimit(s:PersonalScore,now=Date.now()):PersonalScore{
 const state=reductionStatus(s,now);
 if(!state||state.remaining>0||!s.clock||s.clock.finished||!s.extraTime)return s;
 return {...s,clock:{elapsed:s.extraTime.startSecond+s.extraTime.minutes*60,runningSince:null,finished:true}};
}

export function personalPlayingSeconds(s:PersonalScore,now=Date.now()):number{
 if(!s.clock)return 0;
 const elapsed=clockSeconds(s.clock,now);
 return s.extraTime?.reduction?Math.min(elapsed,s.extraTime.startSecond+s.extraTime.minutes*60):elapsed;
}

export type ScorerTarget={side:PersonalGoal['side'];index?:number};
/** Assign an existing goal, including one previously stored in the score base. Never changes the result. */
export function assignPersonalScorer(data:PersonalData,fixture:{id:string;home:string;away:string},target:ScorerTarget,playerId:string|null,now=Date.now()):PersonalData {
 const key=fixtureScoreKey(fixture),score=data.scores[key];
 if(!score||playerId!==null&&!data.players.some(p=>p.id===playerId&&p.team===fixture[target.side]))return data;
 if(target.index!==undefined){
  const goal=score.goals[target.index];if(!goal||goal.side!==target.side)return data;
  return {...data,scores:{...data.scores,[key]:{...score,goals:score.goals.map((g,i)=>i===target.index?{...g,playerId}:g)}}};
 }
 if(score[target.side]<=0||!playerId)return data;
 return {...data,scores:{...data.scores,[key]:{...score,[target.side]:score[target.side]-1,goals:[...score.goals,{side:target.side,playerId,at:now,fromScore:true}]}}};
}

/** Change a private player's label without changing the ID referenced by match and goal events. */
export function editPersonalPlayer(data:PersonalData,id:string,name:string,number:string):PersonalData {
 const n=name.trim().slice(0,100),nr=number.replace(/\D/g,'').slice(0,3);
 if(!n&&!nr)return data;
 const existing=data.players.find(p=>p.id===id);
 if(!existing)return data;
 return {...data,players:data.players.map(p=>p.id===id?{...p,name:n,number:nr}:p)};
}
/** Reuse a number-only player when the name becomes known. Do not merge two named players by shirt number. */
export function upsertPersonalPlayer(data:PersonalData,team:string,name:string,number:string):{data:PersonalData;playerId:string|null} {
 const n=name.trim().slice(0,100),nr=number.replace(/\D/g,'').slice(0,3);
 if(!team||!n&&!nr)return {data,playerId:null};
 const named=n?data.players.find(p=>p.team===team&&p.name.trim().toLowerCase()===n.toLowerCase()):undefined;
 const numbered=nr?data.players.find(p=>p.team===team&&p.number===nr&&(!n||!p.name.trim())):undefined;
 const existing=named??numbered;
 if(existing)return {data:editPersonalPlayer(data,existing.id,n||existing.name,nr||existing.number||''),playerId:existing.id};
 const player={id:newLocalId(),team,name:n,number:nr};
 return {data:{...data,players:[...data.players,player]},playerId:player.id};
}
