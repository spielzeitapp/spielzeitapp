import assert from 'node:assert/strict';import {createRequire} from 'node:module';import{mkdtempSync,rmSync,readFileSync}from'node:fs';import{tmpdir}from'node:os';import{join}from'node:path';
const require=createRequire(import.meta.url),dir=mkdtempSync(join(tmpdir(),'audience-app-'));
try{
 const out=join(dir,'test.cjs');await require('esbuild').build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`import React from 'react';import TestRenderer,{act} from 'react-test-renderer';import{MemoryRouter}from'react-router-dom';import{AudienceApp}from'./src/tournamentAudience/AudienceApp';import{LaunchSplash}from'./src/tournamentAudience/LaunchSplash';import{audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}from'./src/tournamentAudience/model';export{React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference};`},bundle:true,platform:'node',format:'cjs',outfile:out,logLevel:'silent',define:{'import.meta.env':'{}'},plugins:[{name:'public-data-only',setup(b){b.onResolve({filter:/lib\/publicTeamTournament$/},a=>({path:a.path,namespace:'public'}));b.onLoad({filter:/.*/,namespace:'public'},()=>({contents:'export const fetchPublicTeamTournamentPage=async()=>globalThis.audienceResponse;'}));}}]});
 const {React,TestRenderer,act,MemoryRouter,AudienceApp,LaunchSplash,audienceTeams,audienceFixtures,readAudiencePreference,saveAudiencePreference}=require(out);
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};globalThis.document={visibilityState:'visible'};Object.defineProperty(globalThis,'navigator',{value:{userAgent:'iPhone',platform:'iPhone',maxTouchPoints:1},configurable:true});
 let refresh;globalThis.window={location:{origin:'https://app.spielzeitapp.at',hostname:'app.spielzeitapp.at'},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},setInterval:(fn,ms)=>{if(ms===5000)refresh=fn;return 1},clearInterval(){},scrollTo(){}};
 const page={publicId:'test',tournamentName:'Testcup',dateLabel:'27. Nov.',venue:'Halle',teamName:'Heim',ownParticipantName:'Heim',ageGroupLabel:'U12',accentColor:'#cf2039',allMatches:[{id:'finished',homeName:'Gast',awayName:'Heim',ourTeamName:'Heim',opponentName:'Gast',ourIsHome:false,kickoffTimeLabel:'17:14',status:'finished',scoreOur:2,scoreOpp:1}],schedule:[{id:'sched',homeTeam:'Gast',awayTeam:'Heim',time:'17:14',phase:'group',homeGoals:null,awayGoals:null},{id:'next',homeTeam:'Gast',awayTeam:'Dritte',time:'17:28',phase:'group',homeGoals:null,awayGoals:null}],groupTables:[{groupLabel:'A',rows:[{teamName:'Gast',rank:1,played:1,goalsFor:1,goalsAgainst:2,points:0}]}],scorers:[]};
 assert.deepEqual(audienceTeams(page),['Dritte','Gast','Heim']);const fixtures=audienceFixtures(page);assert.equal(fixtures.length,2,'own result merges once into official schedule');assert.equal(fixtures[0].homeGoals,1);assert.equal(fixtures[0].awayGoals,2,'away perspective is preserved');assert.equal(fixtures[0].status,'finished');
 saveAudiencePreference('other','Heim','#123456');assert.equal(readAudiencePreference('other').team,'Heim');assert.equal(readAudiencePreference('test'),null,'preferences isolated by tournament');
 globalThis.audienceResponse={page,error:null};let view;const mount=()=>React.createElement(MemoryRouter,{initialEntries:['/test']},React.createElement(AudienceApp));const text=n=>typeof n==='string'?n:(n.children||[]).map(text).join(' ');
 await act(async()=>{view=TestRenderer.create(mount())});assert(!JSON.stringify(view.toJSON()).includes('Wähle dein Team'),'public entry opens all teams immediately');assert(view.root.findByProps({'aria-label':'Turnier-App Navigation'}));assert.equal(view.root.findByProps({className:'audience-personal'}).props.style['--audience-accent'],'#cf2039','club color is the default');await act(async()=>view.root.findByProps({'aria-label':'Tagmodus'}).props.onClick());assert.equal(view.root.findByProps({className:'audience-personal'}).props.style['--audience-accent'],'#cf2039');await act(async()=>view.root.findByProps({'aria-label':'Nachtmodus'}).props.onClick());
 await act(async()=>view.root.findByProps({className:'audience-team-switch'}).props.onClick());
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).trim()==='Gast').props.onClick());assert(JSON.stringify(view.toJSON()).includes('Wähle deine Vereinsfarben'));await act(async()=>view.root.findByProps({'aria-label':'Blau–Weiß'}).props.onClick());assert.equal(readAudiencePreference('test').color,'#1567cf');assert.equal(readAudiencePreference('test').secondary,'#ffffff');assert.equal(readAudiencePreference('test').neutral,false);assert.equal(readAudiencePreference('test').team,'Gast');assert(view.root.findByProps({'aria-labelledby':'install-title'}));assert(JSON.stringify(view.toJSON()).includes('Zum Home-Bildschirm'));assert(JSON.stringify(view.toJSON()).includes('Lege die App zuerst auf den Home-Bildschirm'),'iPhone needs installed app before permission');
 await act(async()=>view.root.findByProps({'aria-label':'Anleitung schließen'}).props.onClick());assert(view.root.findByProps({'aria-label':'Turnier-App Navigation'}));assert(JSON.stringify(view.toJSON()).includes('Kein Spiel verpassen'));assert(JSON.stringify(view.toJSON()).includes('Benachrichtigungen einrichten'));assert(JSON.stringify(view.toJSON()).includes('Dein nächstes Spiel'));
 const navigate=async label=>act(async()=>view.root.findByProps({'aria-label':'Turnier-App Navigation'}).findAllByType('button').find(b=>text(b).includes(label)).props.onClick());await navigate('Tabellen');assert(view.root.findAllByType('table').length===1);assert(view.root.findByProps({'data-selected':true}));await navigate('Mein Team');
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Spielverlauf ansehen')).props.onClick());assert(view.root.findByProps({'aria-labelledby':'audience-match-title'}),'game details stay inside spectator app');await act(async()=>view.root.findByProps({'aria-label':'Spielverlauf schließen'}).props.onClick());assert(JSON.stringify(view.toJSON()).includes('Spielerprofile und Torschützen werden angezeigt, sobald'));
 // Private roster and score ledger remain independent of imported results.
 const roster=view.root.findAllByProps({className:'audience-card audience-personal-roster'})[0];
 await act(async()=>roster.findByType('textarea').props.onChange({target:{value:'Testkind\nWeiterer Spieler'}}));
 await act(async()=>roster.findByType('form').props.onSubmit({preventDefault(){}}));
 assert(JSON.stringify(view.toJSON()).includes('Testkind'));
 await act(async()=>view.root.findAllByProps({className:'audience-detail-link audience-ticker-open'})[0].props.onClick());
 const ticker=view.root.findByProps({className:'audience-card audience-personal-ticker'});
 await act(async()=>ticker.findAllByType('button').find(b=>text(b).trim()==='⚽ Tor').props.onClick());
 await act(async()=>ticker.findAllByType('button').find(b=>text(b).trim()==='Testkind').props.onClick());
 assert(JSON.stringify(view.toJSON()).includes('Abweichender persönlicher Stand'));
 assert.equal(page.allMatches[0].scoreOur,2,'official score is unchanged');
 const privateData=JSON.parse(store.get('sz:audience:personal:v1:test'));
 assert.equal(privateData.players.length,2);
 assert.equal(Object.values(privateData.scores)[0].goals.length,1);
 await act(async()=>ticker.findAllByType('button').find(b=>text(b).includes('Letztes Tor zurück')).props.onClick());
 assert.equal(Object.values(JSON.parse(store.get('sz:audience:personal:v1:test')).scores)[0].goals.length,0);
 // Local family profile defaults to yellow, can link an existing roster entry without duplicating it.
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Spielerprofil & Fotobox')).props.onClick());
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('übernehmen')&&text(b).includes('Testkind')).props.onClick());
 const profile=JSON.parse(store.get('sz:audience:family:v1'))[0];assert.equal(profile.name,'Testkind');assert.equal(profile.shirt,'#f4c742');
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Für Gast mittickern')).props.onClick());
 const linked=JSON.parse(store.get('sz:audience:personal:v1:test'));assert.equal(linked.players.length,2);assert.equal(linked.players[0].profileId,profile.id);
 assert(JSON.stringify(view.toJSON()).includes('Spielerkarte teilen / speichern'));
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Zurück zum Turnier')).props.onClick());
 await navigate('Mein Team');
 const linkedTicker=view.root.findByProps({className:'audience-card audience-personal-ticker'});
 await act(async()=>linkedTicker.findAllByType('button').find(b=>text(b).trim()==='⚽ Tor').props.onClick());
 await act(async()=>linkedTicker.findAllByType('button').find(b=>text(b).trim()==='Testkind').props.onClick());
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Spielerprofil & Fotobox')).props.onClick());
 assert(JSON.stringify(view.toJSON()).includes('Mitgetickerte Spiele'));
 assert(JSON.stringify(view.toJSON()).includes('persönliche Tore'));
 assert.equal(page.allMatches[0].scoreOur,2);
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Zurück zum Turnier')).props.onClick());
 globalThis.audienceResponse={page:null,error:'offline'};await act(async()=>refresh());assert(JSON.stringify(view.toJSON()).includes('Verbindung unterbrochen'));assert(JSON.stringify(view.toJSON()).includes('Testcup'),'loaded content retained during failure');
 await act(async()=>view.unmount());globalThis.audienceResponse={page,error:null};await act(async()=>{view=TestRenderer.create(mount())});assert(!JSON.stringify(view.toJSON()).includes('Wähle dein Team'),'remember selected team after reopening');await act(async()=>view.unmount());
 // The neutral path skips color selection and saves an all-teams preference.
 store.delete('sz:audience:v1:test');await act(async()=>{view=TestRenderer.create(mount())});
 await act(async()=>view.root.findByProps({className:'audience-team-switch'}).props.onClick());
 await act(async()=>view.root.findAllByType('button').find(b=>text(b).includes('Ohne Team · Alle Spiele')).props.onClick());
 assert.equal(readAudiencePreference('test').team,'');assert.equal(readAudiencePreference('test').neutral,true);
 assert(!JSON.stringify(view.toJSON()).includes('Wähle deine Vereinsfarben'));assert(view.root.findByProps({'aria-labelledby':'install-title'}));
 await act(async()=>view.unmount());
 const manifest=JSON.parse(readFileSync('public/turnier-app/manifest.webmanifest'));assert.equal(manifest.scope,'/turnier-app/');assert.equal(manifest.id,'/turnier-app/');assert(manifest.icons.every(i=>i.src.startsWith('/turnier-app/')));assert(!readFileSync('src/tournamentAudience/main.tsx','utf8').includes('AuthProvider'),'independent audience entry has no login provider');assert(readFileSync('public/turnier-app/sw.js','utf8').includes("'push'"),'spectator worker handles real notifications');
 let endSplash;window.setTimeout=fn=>{endSplash=fn;return 1};window.clearTimeout=()=>{};let childMounts=0;
 function Child(){React.useEffect(()=>{childMounts++},[]);return React.createElement('p',null,'Loaded tournament')}
 await act(async()=>{view=TestRenderer.create(React.createElement(LaunchSplash,null,React.createElement(Child)))});
 assert(view.root.findByProps({'aria-label':'Spielzeit Turniere wird geöffnet'}));assert.equal(childMounts,1,'data child starts during splash');
 await act(async()=>endSplash());assert.equal(view.root.findAllByProps({'aria-label':'Spielzeit Turniere wird geöffnet'}).length,0);await act(async()=>view.update(React.createElement(LaunchSplash,null,React.createElement(Child))));assert.equal(childMounts,1,'refresh keeps existing tournament mounted');assert.equal(view.root.findAllByProps({'aria-label':'Spielzeit Turniere wird geöffnet'}).length,0,'background render never restarts splash');await act(async()=>view.unmount());
 assert(readFileSync('turniere.html','utf8').includes('tournament-splash'),'pre-React launch already branded');
 console.log('PASS club selection, tournament-scoped preferences, five-tab navigation, own/away score merge, refresh retention, installation guidance, honest push status and independent PWA identity');
}finally{rmSync(dir,{recursive:true,force:true})}process.exit(0);

