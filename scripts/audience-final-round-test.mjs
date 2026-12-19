import assert from 'node:assert/strict';import {createRequire} from 'node:module';import{mkdtempSync,rmSync,readFileSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';
const require=createRequire(import.meta.url),dir=mkdtempSync(join(tmpdir(),'audience-app-'));
try{
 const out=join(dir,'test.cjs');await require('esbuild').build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`import React from 'react';import TestRenderer,{act} from 'react-test-renderer';import{MemoryRouter}from'react-router-dom';import{AudienceApp}from'./src/tournamentAudience/AudienceApp';import{LaunchSplash}from'./src/tournamentAudience/LaunchSplash';import{audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}from'./src/tournamentAudience/model';import{externalAudiencePage}from'./src/tournamentAudience/externalAudience';export{externalAudiencePage,React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference};`},bundle:true,platform:'node',format:'cjs',outfile:out,logLevel:'silent',define:{'import.meta.env':'{}'},plugins:[{name:'public-data-only',setup(b){b.onResolve({filter:/lib\/publicTeamTournament$/},a=>({path:a.path,namespace:'public'}));b.onLoad({filter:/.*/,namespace:'public'},()=>({contents:'export const fetchPublicTeamTournamentPage=async()=>globalThis.audienceResponse;'}));}}]});
 const {externalAudiencePage,React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}=require(out);
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};globalThis.document={visibilityState:'visible'};Object.defineProperty(globalThis,'navigator',{value:{userAgent:'iPhone',platform:'iPhone',maxTouchPoints:1},configurable:true});
 let refresh;globalThis.window={location:{origin:'https://app.spielzeitapp.at',hostname:'app.spielzeitapp.at'},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},setInterval:(fn,ms)=>{if(ms===5000)refresh=fn;return 1},clearInterval(){},scrollTo(){}};
 const selected='LAZ St. Pölten';
 const fixture=(externalMatchId,homeTeam,awayTeam,phase,kickoffTimeHHmm,extra={})=>({externalMatchId,homeTeam,awayTeam,phase,kickoffTimeHHmm,kickoffDate:'2026-12-19',plannedMinutes:10,hasResult:false,homeGoals:null,awayGoals:null,...extra});
 const analysis={tournamentName:'Testcup',teams:[{teamName:selected},{teamName:'LAZ Horn'},{teamName:'LAZ Deutsch/Wagram'}],rawMatches:[
 fixture('group','LAZ Horn',selected,'group','16:31',{groupLabel:'B'}),
 fixture('semi','3. Gruppe A','4. Gruppe B','placement','16:46',{homeProjection:'LAZ Deutsch/Wagram',awayProjection:selected}),
 fixture('final','Sieger Spiel 13','Sieger Spiel 14','final','17:58',{roundLabel:'Finale'})
 ]};
 const page=externalAudiencePage('test',analysis);
 assert.equal(page.schedule[1].awayProjection,selected);
 const finals=audienceFixtures(page).filter(m=>['placement','final'].includes(m.phase));
 assert.equal(finals.length,2);
 assert.equal(finals[0].group,'Platzierungsspiel');
 assert.equal(finals[0].awayProjection,selected);
 saveAudiencePreference('test',selected,'#f47b20');
 globalThis.audienceResponse={page,error:null};
 const mount=()=>React.createElement(MemoryRouter,{initialEntries:['/test']},React.createElement(AudienceApp));
 const txt=n=>typeof n==='string'?n:(n.children||[]).map(txt).join(' ');
 let view;
 await act(async()=>{view=TestRenderer.create(mount())});
 assert(txt(view.root).includes('Vorläufig ·'));
 const button=view.root.findAllByType('button').find(b=>txt(b).trim()==='Finalrunde');
 assert(button);
 await act(async()=>button.props.onClick());
 let matches=view.root.findAllByProps({className:'audience-match'});
 assert.equal(matches.length,2);
 assert(txt(matches[0]).includes('LAZ Deutsch/Wagram')||txt(matches[0]).includes('Deutsch/Wagram'));
 assert(txt(matches[0]).includes('Vorläufig ·'));
 assert.equal(matches[0].findAllByProps({className:'audience-detail-link audience-ticker-open'}).length,0);
 assert.equal(matches[1].findAllByProps({className:'audience-detail-link audience-ticker-open'}).length,0);
 analysis.rawMatches[1]=fixture('semi','LAZ Deutsch/Wagram',selected,'placement','16:46');
 globalThis.audienceResponse={page:externalAudiencePage('test',analysis),error:null};
 await act(async()=>refresh());
 matches=view.root.findAllByProps({className:'audience-match'});
 assert(!txt(matches[0]).includes('Vorläufig'));
 assert.equal(matches[0].findAllByProps({className:'audience-detail-link audience-ticker-open'}).length,1);
 // Once the last official game is finished, show the selected team's final position and the medals.
 analysis.rawMatches=analysis.rawMatches.map((m,i)=>({...m,homeTeam:i===2?'LAZ Horn':m.homeTeam,awayTeam:i===2?'LAZ Deutsch/Wagram':m.awayTeam,hasResult:true,homeGoals:1,awayGoals:0}));
 analysis.finalStandings=[{rank:3,teamName:selected},{rank:1,teamName:'LAZ Horn'},{rank:2,teamName:'LAZ Deutsch/Wagram'}];
 globalThis.audienceResponse={page:externalAudiencePage('test',analysis),error:null};
 await act(async()=>refresh());
 const summary=view.root.findByProps({className:'audience-card audience-final-summary'});
 assert(/3\s*\. Platz/.test(txt(summary)));assert(txt(summary).includes('Turniersieger'));
 await act(async()=>summary.findAllByType('button').find(b=>txt(b).includes('Alle Platzierungen')).props.onClick());
 const rank=view.root.findByProps({className:'audience-card audience-final-ranking'});
 const ranked=rank.findAllByType('li');
 assert.deepEqual(ranked.map(r=>r.props['data-rank']),[1,2,3]);assert.equal(ranked[2].props['data-selected'],true);
 assert(txt(ranked[0]).includes('🥇'));assert(txt(ranked[1]).includes('🥈'));assert(txt(ranked[2]).includes('🥉'));
 await act(async()=>view.unmount());
 console.log('PASS final-round filter, provisional source labels, own-team projection and automatic confirmation; unresolved games cannot be ticked');
}finally{rmSync(dir,{recursive:true,force:true})}process.exit(0);
