import assert from 'node:assert/strict';import {createRequire} from 'node:module';import{mkdtempSync,rmSync,readFileSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';
const require=createRequire(import.meta.url),dir=mkdtempSync(join(tmpdir(),'audience-app-'));
try{
 const out=join(dir,'test.cjs');await require('esbuild').build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`import React from 'react';import TestRenderer,{act} from 'react-test-renderer';import{MemoryRouter}from'react-router-dom';import{AudienceApp}from'./src/tournamentAudience/AudienceApp';import{LaunchSplash}from'./src/tournamentAudience/LaunchSplash';import{audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}from'./src/tournamentAudience/model';export{React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference};`},bundle:true,platform:'node',format:'cjs',outfile:out,logLevel:'silent',define:{'import.meta.env':'{}'},plugins:[{name:'public-data-only',setup(b){b.onResolve({filter:/lib\/publicTeamTournament$/},a=>({path:a.path,namespace:'public'}));b.onLoad({filter:/.*/,namespace:'public'},()=>({contents:'export const fetchPublicTeamTournamentPage=async()=>globalThis.audienceResponse;'}));}}]});
 const {React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}=require(out);
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};globalThis.document={visibilityState:'visible'};Object.defineProperty(globalThis,'navigator',{value:{userAgent:'iPhone',platform:'iPhone',maxTouchPoints:1},configurable:true});
 let refresh;globalThis.window={location:{origin:'https://app.spielzeitapp.at',hostname:'app.spielzeitapp.at'},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},setInterval:(fn,ms)=>{if(ms===5000)refresh=fn;return 1},clearInterval(){},scrollTo(){}};
 const now=Date.parse('2026-12-19T15:50:00+01:00');
 Date.now=()=>now;
 const fixture=(id,homeTeam,awayTeam,time,kickoffAt,status)=>({id,homeTeam,awayTeam,time,kickoffAt,status,plannedMinutes:10,phase:'group',homeGoals:status==='finished'?1:null,awayGoals:status==='finished'?0:null});
 const page={publicId:'test',tournamentName:'LAZ Stockerau Vorstufenturnier JG2015/U12 (4+1vs4+1)',dateLabel:'2026-12-19',teamName:'Heim',ownParticipantName:'Heim',allMatches:[],schedule:[
 fixture('done','Dritte','Heim','15:25','2026-12-19T15:25:00+01:00','finished'),
 fixture('live','Gast','Dritte','15:47','2026-12-19T15:47:00+01:00','live'),
 fixture('other','Gast','Dritte','15:58','2026-12-19T15:58:00+01:00','upcoming'),
 fixture('own','Heim','Gast','16:31','2026-12-19T16:31:00+01:00','upcoming')
 ]};
 saveAudiencePreference('test','Heim','#f47b20');
 globalThis.audienceResponse={page,error:null};
 const mount=()=>React.createElement(MemoryRouter,{initialEntries:['/test']},React.createElement(AudienceApp));
 const txt=n=>typeof n==='string'?n:(n.children||[]).map(txt).join(' ');
 let view;
 await act(async()=>{view=TestRenderer.create(mount())});
 assert.equal(txt(view.root.findByType('h1')),'LAZ Stockerau Vorstufenturnier');
 assert.equal(txt(view.root.findByProps({className:'audience-title-subtitle'})),'U12 · Jahrgang 2015');
 await act(async()=>view.root.findByProps({'aria-label':'Turnier-App Navigation'}).findAllByType('button').find(b=>txt(b).includes('Live')).props.onClick());
 const matches=view.root.findAllByProps({className:'audience-match'});
 assert.equal(matches.length,2);
 assert.equal(matches[0].props['data-status'],'live');
 assert.equal(matches[1].props['data-status'],'upcoming');
 assert(txt(matches[1]).includes('Heim'));
 assert(txt(matches[1]).includes('41:00'));
 assert(!matches.some(m=>m.props['data-status']==='finished'));
 const liveButton=matches[0].findByProps({className:'audience-detail-link audience-ticker-open'});
 assert.equal(liveButton.props['data-live'],true);
 assert(txt(liveButton).includes('Live tickern'));
 await act(async()=>liveButton.props.onClick());
 assert(view.root.findByProps({'aria-labelledby':'private-match-title'}));
 await act(async()=>view.root.findByProps({'aria-label':'Zum Turnier zurück'}).props.onClick());
 const mediaButton=view.root.findAllByProps({className:'audience-match'})[0].findByProps({className:'audience-secondary audience-match-media-open'});
 await act(async()=>mediaButton.props.onClick());
 assert.equal(txt(view.root.findByProps({id:'private-match-title'})),'Foto & Video');
 assert.equal(view.root.findByProps({accept:'image/*,video/*'}).props.multiple,true);
 assert.equal(view.root.findByProps({accept:'video/*'}).props.capture,'environment');
 assert(txt(view.root.findByProps({className:'audience-match-media'})).includes('Mediathek'));
 assert(!txt(view.root.findByProps({className:'audience-matchcenter-content'})).includes('Verbleibende Spielzeit'));
 await act(async()=>view.root.findByProps({'aria-label':'Zum Turnier zurück'}).props.onClick());
 page.schedule[3]={...page.schedule[3],time:'16:35',kickoffAt:'2026-12-19T16:35:00+01:00'};
 globalThis.audienceResponse={page:{...page,schedule:[...page.schedule]},error:null};
 await act(async()=>refresh());
 assert(txt(view.root.findAllByProps({className:'audience-match'})[1]).includes('45:00'));
 const scheduleButton=view.root.findAllByType('button').find(b=>txt(b).includes('Spielplan & Ergebnisse'));
 assert(scheduleButton,'live view offers an explicit schedule button');
 await act(async()=>scheduleButton.props.onClick());
 const archived=view.root.findAllByProps({className:'audience-match'}).find(m=>m.props['data-status']==='finished');
 assert(archived,'completed games remain accessible via the schedule');
 assert(!txt(archived).includes('Bis Anpfiff'));
 assert(txt(archived).includes('Spielbericht ansehen'));
 await act(async()=>view.unmount());
 console.log('PASS live first, next selected team only, kickoff countdown with offset and refresh, finished games only in schedule, private matchcenter');
}finally{rmSync(dir,{recursive:true,force:true})}process.exit(0);
