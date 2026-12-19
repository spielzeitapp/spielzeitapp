import React,{useEffect,useState} from 'react';
/** The tournament loads underneath the short branded launch screen. */
export function LaunchSplash({children}:{children:React.ReactNode}){
 const family=document.title==='Spielzeit Family'||/^\/turnier-app\/family\/?$/.test(window.location.pathname);
 const name=family?'Spielzeit Family':'Spielzeit Turniere';
 const [opening,setOpening]=useState(true);
 useEffect(()=>{const timer=window.setTimeout(()=>setOpening(false),1000);return()=>window.clearTimeout(timer)},[]);
 return <>{opening?<div className="tournament-splash" role="status" aria-label={name+' wird geöffnet'}><div className="tournament-splash-brand"><img className="tournament-splash-icon" src={family?'/turnier-app/family-icon-512.png':'/turnier-app/clock-icon-512.png'} alt="" width="230" height="230"/><img className="tournament-splash-wordmark" src="/intro/spielzeitapp-wordmark-angular.png" alt="SpielzeitApp"/><h1>{family?'Family':'Turniere'}</h1><p><span>Unser Team.</span><span>Unsere Momente.</span><span>Unser Spiel.</span></p></div></div>:null}{children}</>;
}
