import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
const require=createRequire(import.meta.url),dir=mkdtempSync(join(tmpdir(),'laz-logo-'));
try{
 const outfile=join(dir,'test.cjs');
 await require('esbuild').build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`import React from 'react';import TestRenderer from 'react-test-renderer';import{FanTeamLogo}from './src/components/tournament/TournamentFanFixture';import{getClubLogo,hasKnownClubLogo,isLazTeamName}from './src/lib/teamLogos';export{React,TestRenderer,FanTeamLogo,getClubLogo,hasKnownClubLogo,isLazTeamName};`},bundle:true,platform:'node',format:'cjs',outfile,define:{'import.meta.env':'{}'},logLevel:'silent'});
 const {React,TestRenderer,FanTeamLogo,getClubLogo,hasKnownClubLogo,isLazTeamName}=require(outfile);
 const expected='/logos/laz-oefb.png';
 assert.equal(readFileSync('public'+expected).subarray(1,4).toString(),'PNG');
 for(const name of ['LAZ St. Pölten','LAZ Amstetten','LAZ Stockerau 1','LAZ Stockerau 2','LAZ Mistelbach','LAZ Wieselburg','LAZ Deutsch/Wagram','LAZ Horn','U12 LAZ Horn','laz-horn']){
  assert(isLazTeamName(name),name);assert(hasKnownClubLogo(name));assert.equal(getClubLogo(name),expected);
  const view=TestRenderer.create(React.createElement(FanTeamLogo,{name,ownName:name,ownLogo:'/logos/sku-amstetten.png',logos:{[name]:'/logos/placeholder-shield-a.png'}}));
  assert.equal(view.root.findByType('img').props.src,expected,name);view.unmount();
 }
 for(const name of ['SKU Amstetten','SPG Rohrbach','Lazio','Sieger Spiel 13']){assert(!isLazTeamName(name));assert.notEqual(getClubLogo(name),expected);}
 console.log('PASS all LAZ locations share the official crest; existing non-LAZ teams remain unchanged');
}finally{rmSync(dir,{recursive:true,force:true})}process.exit(0);
