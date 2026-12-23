export type Point = [number, number];
export const distance = (a: Point, b: Point) => Math.hypot((b[0]-a[0])*111320*Math.cos(a[1]*Math.PI/180),(b[1]-a[1])*111320);
export const mix = (a: Point,b: Point,t:number):Point => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export function sample(points:Point[], fraction:number):{point:Point;heading:number} {
  if(points.length<2)return {point:points[0]||[0,0],heading:0};
  const lengths=points.slice(1).map((p,i)=>distance(points[i],p));
  let left=lengths.reduce((a,b)=>a+b,0)*Math.max(0,Math.min(1,fraction));
  for(let i=0;i<lengths.length;i++){
    if(left<=lengths[i]||i===lengths.length-1){const a=points[i],b=points[i+1];return {point:mix(a,b,lengths[i]?left/lengths[i]:0),heading:Math.atan2((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),(b[1]-a[1]))};}
    left-=lengths[i];
  }
  return {point:points[points.length-1],heading:0};
}
function project(p:Point,route:Point[]){let best={point:p,index:0,d:Infinity,t:0};for(let i=0;i<route.length-1;i++){const a=route[i],b=route[i+1],cos=Math.cos(p[1]*Math.PI/180),dx=(b[0]-a[0])*cos,dy=b[1]-a[1];const t=Math.max(0,Math.min(1,(((p[0]-a[0])*cos*dx)+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));const q=mix(a,b,t),d=distance(p,q);if(d<best.d)best={point:q,index:i,d,t};}return best;}
export function pathBetween(a:Point,b:Point,route:Point[]):Point[]{
 if(route.length<2)return [a,b];const start=project(a,route),end=project(b,route);
 // Prefer the road polyline when both observations are close to it; don't snap across unrelated roads.
 if(start.d>90||end.d>90||end.index+end.t<start.index+start.t)return [a,b];
 return [start.point,...route.slice(start.index+1,end.index+1),end.point].filter((p,i,arr)=>i===0||distance(arr[i-1],p)>.05);
}
export class RiderMotion {
 point:Point|null=null;heading=0;speed=0;brake=0;lean=0;displayRoute:Point[]=[];
 private points:Point[]=[];private started=0;private duration=10000;private total=0;private lastTime=0;private previousTarget:Point|null=null;private previousRoute:Point[]=[];private headingTarget=0;
 target(point:Point,route:Point[],now:number,reset=false){
  if(reset||!this.point){const snapped=project(point,route);point=snapped.d<90?snapped.point:point;this.displayRoute=route;this.heading=sample(route.slice(snapped.index),.001).heading;this.headingTarget=this.heading;this.total=0;this.lean=0;this.point=point;this.points=[point,point];this.previousTarget=point;this.speed=0;this.brake=0;this.lastTime=now;this.previousRoute=route;return;}
  if(this.previousTarget&&distance(this.previousTarget,point)<.6){this.previousTarget=point;return;}
  this.points=pathBetween(this.point,point,this.previousRoute.length>1?this.previousRoute:route);this.previousRoute=route;this.total=this.points.slice(1).reduce((s,p,i)=>s+distance(this.points[i],p),0);this.started=now;this.duration=10000;this.previousTarget=point;const end=project(point,route);this.displayRoute=[...this.points,...route.slice(end.index+1)];
 }
 tick(now:number){
  const dt=Math.min(.1,Math.max(.001,(now-(this.lastTime||now))/1000));this.lastTime=now;
  if(!this.point||!this.points.length)return;
  const t=Math.max(0,Math.min(1,(now-this.started)/this.duration));
  // Constant-speed middle; a smooth deceleration in the last 18% of an update.
  const tail=.18;const u=t<1-tail?t:(1-tail)+tail*((t-(1-tail))/tail-0.5*Math.pow((t-(1-tail))/tail,2));
  const fraction=u/(1-tail/2);const s=sample(this.points,fraction);const old=this.point;this.point=s.point;
  const targetSpeed=distance(old,this.point)/dt;const lastSpeed=this.speed;this.speed+=(targetSpeed-this.speed)*(1-Math.exp(-dt*6));
  if(this.total>1&&t<1)this.headingTarget=s.heading;
  let delta=Math.atan2(Math.sin(this.headingTarget-this.heading),Math.cos(this.headingTarget-this.heading));this.heading+=delta*(1-Math.exp(-dt*14));this.lean+=(Math.max(-.2,Math.min(.2,delta))*(this.speed>1?1:0)-this.lean)*(1-Math.exp(-dt*5));
  const stop=lastSpeed>1&&targetSpeed<lastSpeed*.45;const deceleration=t>.82&&t<1&&this.total>1?Math.sin((t-.82)/.18*Math.PI)*.7:0;this.brake=Math.max(deceleration,Math.min(1,this.brake*Math.exp(-dt*3)+(stop?dt*8:0)));
 }
}




