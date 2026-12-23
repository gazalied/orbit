"use client";
import {useEffect,useRef,useState} from 'react';
import {Box,Layers,LocateFixed,Maximize2,Minimize2,Plus,Minus,Orbit,Navigation,Bike,Package,Pause,Play} from 'lucide-react';
import {createMotorLayer} from '../lib/motor-scene';
import {RiderMotion,Point,sample,distance} from '../lib/rider-motion';
import {Arrival,StatusScene} from './Arrival';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import * as THREE from 'three';
// Route-only map keeps camera, pins and rider available when remote basemap tiles cannot load.
function routeOnlyStyle():any{return {version:8,sources:{},layers:[{id:'offline-bg',type:'background',paint:{'background-color':'#20332a'}}]}}
export type Delivery={state?:string;resolvedUrl?:string;status:string;driver:string;vehicle:string;rating:number;pickup:{label:string;point:Point|null};dropoff:{label:string;point:Point|null};rider:Point|null;route:Point[];eta:number|null;ended:boolean};
const pinSvg=(kind:string)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${kind==='pickup'?'<path d="M8 3v7m-3-7v5a3 3 0 0 0 6 0V3M8 11v10M18 3c-3 3-3 8 0 8V3v18"/>':'<path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/>'}</svg>`;
export default function DeliveryMap({data,isDemo,paused,setPaused,fullscreen,setFullscreen,demoRoute,demoStarted,demoRun,onStartDemo}:{data:Delivery;isDemo:boolean;paused:boolean;setPaused:(v:boolean)=>void;fullscreen:boolean;setFullscreen:(v:boolean)=>void;demoRoute:Point[];demoStarted:boolean;demoRun:number;onStartDemo:()=>void}){
 const miniHost=useRef<HTMLDivElement>(null),mini=useRef<any>(null),miniMarker=useRef<any>(null),miniReady=useRef(false);
 const host=useRef<HTMLDivElement>(null),map=useRef<any>(null),pins=useRef<any[]>([]),motion=useRef(new RiderMotion()),latest=useRef({data,isDemo,paused,demoStarted,demoRun}),followRef=useRef(false),orbitRef=useRef(false),clock=useRef(0),lastSource=useRef(''),position=useRef<Point|null>(null),fallback=useRef<any>(null),frameState=useRef<any>({point:null,heading:0,brake:0,lean:0,speed:0,visible:true});
 const [ready,setReady]=useState(false),[tilt,setTilt]=useState(true),[follow,setFollow]=useState(false),[orbit,setOrbit]=useState(false),[error,setError]=useState(''),[intro,setIntro]=useState(true),[demoFinished,setDemoFinished]=useState(false),[routeOnly,setRouteOnly]=useState(false);

 latest.current={data,isDemo,paused,demoStarted,demoRun};followRef.current=follow;orbitRef.current=orbit;
 function fit(){const m=map.current;if(!m)return;const d=latest.current.data;const p=[d.pickup.point,d.dropoff.point,d.rider,...d.route].filter(Boolean) as Point[];if(!p.length)return;const b=new (window as any).maplibregl.LngLatBounds(p[0],p[0]);p.forEach(q=>b.extend(q));m.setPadding({top:0,bottom:0,left:0,right:0});m.fitBounds(b,{padding:window.innerWidth>700?100:60,maxZoom:17,duration:1100})}
 useEffect(()=>{let owned:any=null;let disposed=false,raf=0,last=0,demoElapsed=0,lastRun=-1,heading=0,lastMini=-1000,orbitOffset=0,styleTimer:ReturnType<typeof setTimeout>|undefined;setReady(false);(window as any).maplibregl=maplibregl;(window as any).THREE=THREE;
 Promise.resolve().then(()=>{if(disposed||!host.current)return;const lib=(window as any).maplibregl;
 const m=new lib.Map({container:host.current,style:'https://tiles.openfreemap.org/styles/dark',center:demoRoute[0],zoom:16.5,pitch:58,bearing:-26,antialias:true});map.current=m;owned=m;
 const minimap=new lib.Map({container:miniHost.current,style:'https://tiles.openfreemap.org/styles/dark',center:demoRoute[0],zoom:15.6,pitch:0,bearing:0,interactive:false,attributionControl:false});mini.current=minimap;
 styleTimer=setTimeout(()=>{if(disposed)return;if(!m.isStyleLoaded()){setRouteOnly(true);m.setStyle(routeOnlyStyle());}if(!miniReady.current)minimap.setStyle(routeOnlyStyle());},7000);
 minimap.on('load',()=>{if(disposed)return;minimap.addSource('mini-route',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:latest.current.data.route}}});minimap.addLayer({id:'mini-line',type:'line',source:'mini-route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#c1f69f','line-width':3}});miniReady.current=true;const marker=document.createElement('div');marker.className='mini-rider';marker.innerHTML='<svg viewBox="0 0 24 24"><path d="m12 3 8 17-8-4-8 4z" fill="#d8ffb7" stroke="#183224" stroke-width="2"/></svg>';miniMarker.current=new lib.Marker({element:marker,rotationAlignment:'map'}).setLngLat(latest.current.data.rider||demoRoute[0]).addTo(minimap)});
 m.on('dragstart',()=>{setFollow(false);setOrbit(false)});m.on('error',(e:any)=>{if(/WebGL|context lost/i.test(e.error?.message||''))setError('3D graphics are unavailable in this browser. Try reloading with hardware acceleration enabled.')});
 m.on('load',()=>{if(disposed)return;const sources=m.getStyle().sources;const source=Object.keys(sources).find(k=>sources[k].type==='vector');if(source)m.addLayer({id:'orbit-buildings',type:'fill-extrusion',source,'source-layer':'building',minzoom:14,paint:{'fill-extrusion-color':'#304a3c','fill-extrusion-height':['coalesce',['get','render_height'],['get','height'],8],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.75}});
 m.addSource('delivery',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:[]}}});for(const [id,width,opacity] of [['glow',18,.16],['line',5,1]] as const)m.addLayer({id,type:'line',source:'delivery',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#baffaa','line-width':width,'line-opacity':opacity,...(id==='glow'?{'line-blur':7}:{})}});
 let hasModel=false;try{if((window as any).THREE){m.addLayer(createMotorLayer(m,demoRoute[0],()=>frameState.current));hasModel=true}}catch{/* Use the vector motorcycle if 3D is unavailable. */}
 const icon=document.createElement('div');icon.className='motor-fallback';icon.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4"><circle cx="17" cy="45" r="10"/><circle cx="49" cy="45" r="10"/><path d="m17 45 11-20 12 20H17l12-12h13l7 12M39 18h6l4 27M25 21h10"/><circle cx="30" cy="12" r="5" fill="currentColor"/></svg>';fallback.current=new lib.Marker({element:icon}).setLngLat(demoRoute[0]).addTo(m);icon.style.display='none';
 setReady(true);fit();
 const demoLength=demoRoute.slice(1).reduce((sum,p,i)=>sum+distance(demoRoute[i],p),0),demoDuration=demoLength/8;
 const animate=(now:number)=>{if(disposed)return;const dt=Math.min(.05,(now-(last||now))/1000);last=now;const state=latest.current;
 if(state.demoRun!==lastRun){lastRun=state.demoRun;demoElapsed=0;setDemoFinished(false);heading=sample(demoRoute,0).heading;}
 if(!state.paused){clock.current+=dt*1000;if(state.demoStarted&&!/prepar|pick/i.test(state.data.status))demoElapsed+=dt;}
 if(!state.demoStarted)demoElapsed=0;const f=frameState.current;let pose:any;
 if(state.isDemo){const raw=Math.min(1,demoElapsed/demoDuration),eased=(raw<.96?raw:.96+.04*((raw-.96)/.04-.5*Math.pow((raw-.96)/.04,2)))/.98;const route=state.data.route.length>1?state.data.route:demoRoute;const s=sample(route,Math.min(1,eased));const delta=Math.atan2(Math.sin(s.heading-heading),Math.cos(s.heading-heading));heading+=delta*(1-Math.exp(-dt*16));pose={point:s.point,heading,speed:raw<1&&state.demoStarted?8:0,lean:Math.max(-.16,Math.min(.16,delta*.45)),brake:raw>.96&&raw<1?Math.sin((raw-.96)/.04*Math.PI)*.65:0};if(/prepar|pick/i.test(state.data.status)){pose.point=state.data.pickup.point||route[0];pose.speed=0;pose.brake=0;}if(raw>=1&&!demoFinished)setDemoFinished(true);}
 else{if(!state.paused)motion.current.tick(clock.current);pose=motion.current;}
 f.point=state.data.rider?pose.point:null;f.heading=pose.heading||0;f.speed=pose.speed||0;f.brake=pose.brake||0;f.lean=pose.lean||0;f.visible=true;position.current=f.point;
 if(f.point){fallback.current.setLngLat(f.point);fallback.current.setRotation(f.heading*180/Math.PI);icon.style.display=hasModel?'none':'block';}else icon.style.display='none';
  if(orbitRef.current)orbitOffset+=dt*14;else orbitOffset=0;
 if(f.point&&followRef.current&&!m.isMoving()){const c=m.getCenter(),alpha=1-Math.exp(-dt*5),targetBearing=f.heading*180/Math.PI+orbitOffset,delta=((targetBearing-m.getBearing()+540)%360)-180;m.jumpTo({center:[c.lng+(f.point[0]-c.lng)*alpha,c.lat+(f.point[1]-c.lat)*alpha],bearing:m.getBearing()+delta*(1-Math.exp(-dt*3)),pitch:72,padding:{top:m.getCanvas().clientHeight*.3,bottom:0,left:0,right:0}})}
 if(f.point&&miniReady.current&&clock.current-lastMini>160){lastMini=clock.current;mini.current.jumpTo({center:f.point});miniMarker.current?.setLngLat(f.point).setRotation(f.heading*180/Math.PI)}
 if(orbitRef.current&&!followRef.current&&!m.isMoving())m.jumpTo({bearing:m.getBearing()+dt*7});
 if(!state.paused)m.triggerRepaint();raf=requestAnimationFrame(animate)};raf=requestAnimationFrame(animate);
 });}).catch(()=>setError('The map could not load. Check your connection and reload.'));
 return()=>{disposed=true;clearTimeout(styleTimer);cancelAnimationFrame(raf);pins.current.forEach(p=>p.remove());pins.current=[];if(map.current===owned)map.current=null;if(owned?.getStyle())owned.remove();miniReady.current=false;miniMarker.current?.remove();mini.current?.remove();mini.current=null;};
 },[]);
 useEffect(()=>{if(!ready||!map.current?.getStyle())return;const m=map.current,lib=(window as any).maplibregl;const key=isDemo?'demo':data.resolvedUrl||'live';const reset=key!==lastSource.current;lastSource.current=key;
 if(data.rider)motion.current.target(data.rider,data.route,clock.current,reset);else if(!isDemo){motion.current.point=null;}
 pins.current.forEach(p=>p.remove());pins.current=[];for(const [point,kind,label] of [[data.pickup.point,'pickup','Pickup'],[data.dropoff.point,'destination','Destination']] as const){if(!point)continue;const el=document.createElement('div');el.className='pin '+kind;el.innerHTML=pinSvg(kind);pins.current.push(new lib.Marker({element:el}).setLngLat(point).setPopup(new lib.Popup({offset:25}).setText(label)).addTo(m))}
 if(miniReady.current)mini.current.getSource('mini-route')?.setData({type:'Feature',geometry:{type:'LineString',coordinates:data.route}});m.getSource('delivery')?.setData({type:'Feature',geometry:{type:'LineString',coordinates:isDemo?data.route:motion.current.displayRoute}});if(reset){setIntro(isDemo);setOrbit(false);setFollow(false);fit()}
 },[ready,data,isDemo]);
 useEffect(()=>{if(ready&&map.current?.getStyle())map.current.easeTo({pitch:tilt?60:0,duration:900})},[tilt,ready]);
 useEffect(()=>{if(ready&&!follow&&map.current?.getStyle())map.current.setPadding({top:0,bottom:0,left:0,right:0})},[follow,ready]);
 useEffect(()=>{if(!ready)return;const t=setTimeout(()=>{map.current?.resize();mini.current?.resize()},50);return()=>clearTimeout(t)},[fullscreen,ready]);
 function chase(){if(isDemo&&!demoStarted)onStartDemo();setPaused(false);setFollow(true);setIntro(false);setTilt(true);if(position.current)map.current?.flyTo({center:position.current,zoom:20,pitch:72,bearing:frameState.current.heading*180/Math.PI,padding:{top:(map.current?.getCanvas().clientHeight||560)*.3,bottom:0,left:0,right:0},duration:1400})}
 return <div data-camera-mode={follow?(orbit?"follow-orbit":"follow"):orbit?"orbit":"free"} className={"map-panel "+(follow?"rider-view":"")}><div ref={host} className="map"/><div className={"mini-map "+(follow?"visible":"")} aria-label="Rider mini map"><div ref={miniHost} className="mini-map-canvas"/><span className="mini-north">N</span><span className="mini-caption">Route overview</span></div>{error&&<div role="alert" className="map-error">{error}</div>}{routeOnly&&<div className="route-only">Route only · basemap unavailable</div>}<div className="map-top"><span className="badge"><i/>{isDemo?(demoStarted?'DEMO PLAYGROUND':'DEMO PREVIEW'):data.ended?'DELIVERY ENDED':paused?'UPDATES PAUSED':'LIVE DELIVERY'}</span><button className="expand" aria-label={fullscreen?'Exit full screen':'Full screen map'} onClick={()=>{setFullscreen(!fullscreen);setIntro(false)}}>{fullscreen?<Minimize2 size={17}/>:<Maximize2 size={17}/>}<span>{fullscreen?'Exit focus':'Full screen'}</span></button></div>
 {isDemo&&(!demoStarted||demoFinished)&&<div className="demo-launch"><span className="demo-launch-icon"><Bike size={28}/></span><small>TAKE A LITTLE TEST RIDE</small><h2>{demoFinished?'One more lap?':'A proper ride.'}</h2><p>Follow a real OSM road route through the city.</p><button onClick={()=>{onStartDemo();setIntro(false);setOrbit(false);setFollow(true);setTilt(true);map.current?.flyTo({center:demoRoute[0],zoom:20,pitch:72,bearing:sample(demoRoute,0).heading*180/Math.PI,padding:{top:(map.current?.getCanvas().clientHeight||560)*.3,bottom:0,left:0,right:0},duration:1000})}}><Play size={15}/>{demoFinished?'Replay demo':'Start demo'}</button></div>}
 <div className="zoom"><button aria-label="Zoom in" onClick={()=>map.current?.zoomIn()}><Plus size={18}/></button><button aria-label="Zoom out" onClick={()=>map.current?.zoomOut()}><Minus size={18}/></button><button aria-label="Fit delivery" onClick={()=>{setFollow(false);setOrbit(false);fit()}}><LocateFixed size={18}/></button></div>
 <span className="route-credit">Route: © OpenStreetMap contributors</span><div className="map-bottom"><div className="toggle"><button className={tilt?'selected':''} onClick={()=>setTilt(true)}><Box size={14}/>3D</button><button className={!tilt?'selected':''} onClick={()=>{setFollow(false);setOrbit(false);setTilt(false)}}><Layers size={14}/>2D</button></div><div className="camera-actions"><button className={'ride-button '+(follow?'on':'')} aria-label="Ride along" aria-pressed={follow} onClick={chase} disabled={!data.rider}><Bike size={16}/><span>Ride along</span></button><button className={orbit?'on':''} onClick={()=>{setOrbit(!orbit);setIntro(false)}} aria-pressed={orbit} aria-label={orbit?'Stop orbit':'Orbit camera'}><Orbit size={16}/></button><button aria-label={paused?'Resume updates':'Pause updates'} onClick={()=>setPaused(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button></div></div>
 </div>
}









