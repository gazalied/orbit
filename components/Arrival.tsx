"use client";
import {useEffect,useRef,useState} from 'react';
import {Clock3,PackageCheck,Utensils} from 'lucide-react';
export function Arrival({eta,isDemo=false,ended=false,compact=false}:{eta:number|null;isDemo?:boolean;ended?:boolean;compact?:boolean}){
 const [now,setNow]=useState(0),[old,setOld]=useState<number|null>(null),[revision,setRevision]=useState(0);
 const accepted=useRef<number|null>(null),demoTime=useRef(0);
 const timestamp=ended?null:isDemo?(eta||demoTime.current):eta;
 useEffect(()=>{const n=Date.now()/1000;demoTime.current=Math.floor(n)+480;setNow(n);const t=setInterval(()=>setNow(Date.now()/1000),15000);return()=>clearInterval(t)},[]);
 useEffect(()=>{setNow(Date.now()/1000);if(timestamp&&accepted.current&&Math.floor(timestamp/60)!==Math.floor(accepted.current/60)){setOld(accepted.current);setRevision(n=>n+1)}if(timestamp)accepted.current=timestamp;else{accepted.current=null;setOld(null)}},[timestamp]);
 const clock=(value:number)=>new Date(value*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
 const minutes=timestamp&&timestamp>now?Math.ceil((timestamp-now)/60):null;
 return <div className={'arrival '+(compact?'compact':'')} aria-live="polite"><div className="arrival-minutes"><strong>{minutes??'—'}</strong><span>{minutes?'min':'ETA'}</span></div><div className="arrival-clock"><small>{ended?'DELIVERY COMPLETE':isDemo?'DEMO ARRIVAL':'ESTIMATED ARRIVAL'}</small><div className="clock-line"><Clock3 size={13}/>{minutes?<><span key={revision} className="new-time">{clock(timestamp!)}</span>{old&&<s className="old-time">{clock(old)}</s>}</>:<span>{ended?'Enjoy your meal':'Waiting for Grab'}</span>}</div>{old&&minutes&&<span className="revised-label">Arrival estimate updated</span>}</div></div>
}
export function StatusScene({status}:{status:string}){
 const preparing=/prepar/i.test(status),pickup=/pick/i.test(status);if(!preparing&&!pickup)return null;
 return <div className={'status-scene '+(pickup?'collecting':'cooking')}><div className="steam"><i/><i/><i/></div><svg viewBox="0 0 120 75" aria-hidden="true"><path d="M15 65h90" stroke="currentColor" opacity=".2"/><g className="parcel"><path d="M40 27h40l5 35H35z" fill="#9adf88"/><path d="M49 29v-6a11 11 0 0 1 22 0v6" fill="none" stroke="#ddffd0" strokeWidth="4"/><path d="m51 45 7 7 13-15" fill="none" stroke="#284b30" strokeWidth="4" strokeLinecap="round"/></g><g className="collect-hand"><path d="M110 38 91 39 72 52" fill="none" stroke="#d4f9bf" strokeWidth="9" strokeLinecap="round"/></g></svg><span>{preparing?<Utensils size={13}/>:<PackageCheck size={13}/>} {preparing?'Good things are cooking':'Next stop: your doorstep'}</span></div>
}




