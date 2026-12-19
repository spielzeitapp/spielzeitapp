export type PersonalPlayer={id:string;team:string;name:string;profileId?:string};
export type PersonalGoal={side:'home'|'away';playerId:string|null;at:number};
export type PersonalScore={home:number;away:number;goals:PersonalGoal[]};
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

