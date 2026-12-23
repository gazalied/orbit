// Browser transport for an independent static build. Tracking identifiers are held in memory only.
export function validateGrabLink(raw) {
  let u; try{u=new URL(raw)}catch{throw Error('Paste a complete Grab tracking link.')}
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Use an HTTPS Grab tracking link.');
  if(u.hostname==='app.grab.com'&&/^\/s\/[a-zA-Z0-9_-]{4,100}\/?$/.test(u.pathname))return {url:u.origin+u.pathname,short:true};
  if(u.hostname!=='sharelocation.grab.com'||!/^\/(o|p|d)\/[a-zA-Z0-9_-]{8,150}\/?$/.test(u.pathname))throw Error('Use a sharelocation.grab.com link or an app.grab.com/s/ short link.');
  const [,type,token]=u.pathname.split('/');
  return {url:u.origin+u.pathname,short:false,endpoint:'https://api.grab.com'+(type==='d'?'/api/v1/safety/'+token+'/locationsharingdetails':'/api/v1/safety/sharemyride/'+token+'/bookingdetails')+'?fullData=true'};
}
export function validateRelay(raw){
  let u;try{u=new URL(raw)}catch{throw Error('Enter the HTTPS address of your tracking relay.')}
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Use a trusted HTTPS relay address without credentials or query parameters.');
  return u.href;
}
function point(p){return p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180&&(p.latitude!==0||p.longitude!==0)?[p.longitude,p.latitude]:null}
function decode(s){let i=0,last=0;const a=[];while(i<s.length&&a.length<30000){let r=0,shift=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<shift;shift+=5;if(shift>35||i>s.length)throw Error('Invalid route')}while(b>=32);last+=(r&1)?~(r>>1):r>>1;a.push(last/1e6)}return a}
export function normalizeTracking(d,resolvedUrl){
  const bk=d.booking||d.bookings?.[0];if(!bk)throw Error('No delivery data is available for this link.');
  let steps=d.route?.steps||[];
  try{if(d.route?.encodedSteps?.latitude&&d.route?.encodedSteps?.longitude){const a=decode(d.route.encodedSteps.latitude),b=decode(d.route.encodedSteps.longitude);steps=a.map((lat,i)=>({latitude:lat,longitude:b[i]}))}}catch{steps=[]}
  const state=bk.bookingState||'UNKNOWN',labels={ORDER_EXECUTING:'Out for delivery',ORDER_IN_PREPARE:'Preparing your order',ORDER_EXECUTED:'Delivered',COMPLETED:'Completed',PICKING_UP:'Picking up your order',DROPPING_OFF:'On the way',CONFIRMED:'Rider confirmed'};
  return {resolvedUrl,state,status:labels[state]||state.toLowerCase().replaceAll('_',' '),driver:d.driver?.name||'',vehicle:[d.driver?.vehicleModel,d.driver?.vehiclePlateNumber].filter(Boolean).join(' · '),rating:Number(d.driver?.rating)||0,pickup:{label:bk.pickup?.keywords||'',point:point(bk.pickup?.location)},dropoff:{label:bk.dropOff?.keywords||'',point:point(bk.dropOff?.location)},rider:point(d.driver?.location),route:steps.map(point).filter(Boolean),eta:Number(d.route?.ETA)||null,ended:/COMPLETED|ORDER_EXECUTED|CANCELLED|FAILED/.test(state)||String(d.sessionStatus).startsWith('TERMINATED')};
}
export async function loadTracking(raw,relay,signal,fetcher=fetch){
  const link=validateGrabLink(raw);
  if(relay){
    const r=await fetcher(validateRelay(relay),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:link.url}),signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
    const d=await r.json();if(!r.ok)throw Error(d.error||'Live tracking unavailable');return d;
  }
  if(link.short)throw Error('Grab short links require your own tracking relay. Configure one below, or use the full sharelocation.grab.com link.');
  let r;try{r=await fetcher(link.endpoint,{headers:{Accept:'application/json'},signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})}catch(e){if(e.name==='AbortError')throw e;throw Error('Grab does not allow this browser to read tracking data directly. A self-hosted relay is needed for live tracking. The demo works without one.')}
  if(!r.ok)throw Error(r.status===404||r.status===410?'This tracking link is expired or no longer available.':'Grab did not authorize a direct browser request. Configure your tracking relay.');
  return normalizeTracking(await r.json(),link.url);
}
