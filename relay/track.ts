export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
const send=(value:unknown,status=200)=>Response.json(value,{status,headers});
const validHost=(u:URL,host:string)=>u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port;
const point=(p:any)=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180&&(p.latitude!==0||p.longitude!==0)?[p.longitude,p.latitude]:null;
function decode(s:string){let i=0,last=0;const a:number[]=[];while(i<s.length&&a.length<30000){let r=0,shift=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<shift;shift+=5;if(shift>35||i>s.length)throw Error('Invalid route')}while(b>=32);last+=(r&1)?~(r>>1):(r>>1);a.push(last/1e6)}return a}
async function resolveGrabLink(raw:string):Promise<URL>{
 let u:URL;try{u=new URL(raw)}catch{throw Error('Paste a complete Grab tracking link.')}
 if(validHost(u,'app.grab.com')){
   if(!/^\/s\/[a-zA-Z0-9_-]{4,100}\/?$/.test(u.pathname))throw Error('Use a Grab /s/ short link or a shared tracking link.');
   const r=await fetch(u.origin+u.pathname,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'text/html'}});
   const location=r.headers.get('location');if(r.status<300||r.status>=400||!location)throw Error('This Grab short link could not be resolved. Try the full tracking link.');
   const next=new URL(location,u);if(validHost(next,'sharelocation.grab.com'))u=next;
   else if(validHost(next,'app.grab.com')&&next.pathname==='/open'){
     const destination=next.searchParams.get('redirection')||next.searchParams.get('web_dp');if(!destination)throw Error('This Grab short link does not contain a tracking page.');u=new URL(destination);
   }else throw Error('This short link does not lead to Grab tracking.');
 }
 if(!validHost(u,'sharelocation.grab.com'))throw Error('Use a sharelocation.grab.com link or an app.grab.com/s/ short link.');
 if(!/^\/(o|p|d)\/[a-zA-Z0-9_-]{8,150}\/?$/.test(u.pathname))throw Error('This tracking link format isn’t supported.');
 return new URL(u.origin+u.pathname);
}
export async function POST(req:Request){
 try{
  const body:any=await req.json();let u:URL;try{u=await resolveGrabLink(body.url)}catch(e){return send({error:(e as Error).message},400)}
  const m=u.pathname.match(/^\/(o|p|d)\/([a-zA-Z0-9_-]+)\/?$/)!;
  const path=m[1]==='d'?`/api/v1/safety/${m[2]}/locationsharingdetails`:`/api/v1/safety/sharemyride/${m[2]}/bookingdetails`;
  const r=await fetch('https://api.grab.com'+path+'?fullData=true',{headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(!r.ok)return send({error:r.status===404||r.status===410?'This link has expired or is no longer available.':'Grab couldn’t provide tracking data. Try again shortly.'},502);
  const d:any=await r.json(),bk=d.booking||d.bookings?.[0];if(!bk)return send({error:'No delivery data is available for this link.'},404);
  let steps=d.route?.steps||[];
  try{if(d.route?.encodedSteps?.latitude&&d.route?.encodedSteps?.longitude){const a=decode(d.route.encodedSteps.latitude),b=decode(d.route.encodedSteps.longitude);steps=a.map((lat,i)=>({latitude:lat,longitude:b[i]}))}}catch{steps=[]}
  const state=bk.bookingState||'UNKNOWN';const labels:Record<string,string>={ORDER_EXECUTING:'Out for delivery',ORDER_IN_PREPARE:'Preparing your order',ORDER_EXECUTED:'Delivered',COMPLETED:'Completed',PICKING_UP:'Picking up your order',DROPPING_OFF:'On the way',CONFIRMED:'Rider confirmed'};
  return send({resolvedUrl:u.href,state,status:labels[state]||state.toLowerCase().replaceAll('_',' '),driver:d.driver?.name||'',vehicle:[d.driver?.vehicleModel,d.driver?.vehiclePlateNumber].filter(Boolean).join(' · '),rating:Number(d.driver?.rating)||0,pickup:{label:bk.pickup?.keywords||'',point:point(bk.pickup?.location)},dropoff:{label:bk.dropOff?.keywords||'',point:point(bk.dropOff?.location)},rider:point(d.driver?.location),route:steps.map(point).filter(Boolean),eta:Number(d.route?.ETA)||null,ended:/COMPLETED|ORDER_EXECUTED|CANCELLED|FAILED/.test(state)||String(d.sessionStatus).startsWith('TERMINATED')});
 }catch{return send({error:'Tracking could not be reached. Check your link and try again.'},502)}
}

