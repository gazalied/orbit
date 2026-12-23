import {Point} from './rider-motion';
export function createMotorLayer(map:any,_origin:Point,getFrame:()=>{point:Point|null;heading:number;brake:number;lean:number;speed:number;visible:boolean}){
 const T=(window as any).THREE,lib=(window as any).maplibregl;
 let renderer:any,camera:any,scene:any,bike:any,body:any,rider:any,tail:any,lever:any;
 const material=(color:number)=>new T.MeshToonMaterial({color});
 function box(w:number,h:number,d:number,c:number,x=0,y=0,z=0){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(c));m.position.set(x,y,z);return m}
 function round(w:number,h:number,d:number,c:number,x=0,y=0,z=0){const m=new T.Mesh(new T.SphereGeometry(.5,18,12),material(c));m.scale.set(w,h,d);m.position.set(x,y,z);return m}
 function limb(group:any,a:number[],b:number[],r:number,c:number){const va=new T.Vector3(...a),vb=new T.Vector3(...b),v=vb.clone().sub(va);const m=new T.Mesh(new T.CylinderGeometry(r,r,v.length(),10),material(c));m.position.copy(va.add(vb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());group.add(m)}
 return {id:'orbit-motorcycle',type:'custom',renderingMode:'3d',onAdd(_map:any,gl:any){
 camera=new T.Camera();scene=new T.Scene();scene.add(new T.AmbientLight(0xffffff,.85));const light=new T.DirectionalLight(0xfff1da,1.1);light.position.set(-30,60,-20);scene.add(light);
 bike=new T.Group();body=new T.Group();bike.add(body);
 const shadow=new T.Mesh(new T.CircleGeometry(.72,24),new T.MeshBasicMaterial({color:0x07110c,transparent:true,opacity:.3,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,1.65,1);shadow.position.y=.015;bike.add(shadow);
 for(const z of [-.77,.77]){const tire=new T.Mesh(new T.TorusGeometry(.27,.085,10,20),material(0x162a2c));tire.rotation.y=Math.PI/2;tire.position.set(0,.35,z);bike.add(tire);const rim=new T.Mesh(new T.CylinderGeometry(.18,.18,.17,16),material(0xf3c880));rim.rotation.z=Math.PI/2;rim.position.copy(tire.position);bike.add(rim);const hub=new T.Mesh(new T.CylinderGeometry(.07,.07,.19,12),material(0xfff0cf));hub.rotation.z=Math.PI/2;hub.position.copy(tire.position);bike.add(hub)}
 // Rounded, retro scooter silhouette with cream trim and a peach courier helmet.
 body.add(round(.64,.57,1.35,0x78cbaa,0,.65,.16),round(.7,.8,.32,0xa6e1bf,0,.96,-.58),round(.7,.19,.72,0xf5e3b9,0,.97,.15),round(.5,.15,.78,0x25463f,0,1.01,.15),round(.5,.2,.72,0x73b993,0,.5,-.74));
 body.add(round(.38,.24,.13,0xffe7a4,0,1.16,-.77),round(.46,.33,.22,0x579c85,0,1.15,-.66));body.add(round(.29,.19,.09,0xffe8b4,0,1.16,-.8));
 limb(body,[-.19,.4,-.7],[-.19,1.2,-.6],.04,0xe8dcc0);limb(body,[.19,.4,-.7],[.19,1.2,-.6],.04,0xe8dcc0);limb(body,[-.43,1.27,-.56],[.43,1.27,-.56],.035,0x183a33);
 lever=box(.19,.03,.03,0xf9e8c7,.4,1.26,-.63);body.add(lever);tail=round(.32,.1,.06,0xb85a45,0,.83,.84);body.add(tail);
 rider=new T.Group();rider.position.set(0,1.01,.08);body.add(rider);rider.add(round(.53,.65,.4,0x346d5c,0,.4,-.04),round(.53,.5,.51,0xeab28a,0,.93,-.13),round(.45,.19,.18,0x1e403e,0,.95,-.36),round(.12,.12,.05,0xffefd2,.15,1,-.45));
 limb(rider,[-.24,.57,-.03],[-.36,.23,-.61],.07,0x3b7b67);limb(rider,[.24,.57,-.03],[.36,.23,-.61],.07,0x3b7b67);limb(rider,[-.17,.07,.1],[-.23,-.34,-.22],.09,0x203e3a);limb(rider,[.17,.07,.1],[.23,-.34,-.22],.09,0x203e3a);
 body.add(box(.6,.49,.5,0xf2cf89,0,1.2,.68),box(.62,.06,.52,0xffe7b1,0,1.47,.68),box(.07,.48,.52,0xd69d62,0,1.2,.68),box(.23,.2,.02,0xfff1cd,0,1.21,.94));scene.add(bike);
 renderer=new T.WebGLRenderer({canvas:map.getCanvas(),context:gl,antialias:true});renderer.autoClear=false;
 },render(_gl:any,args:any){const f=getFrame();if(!scene||!f.point)return;bike.visible=f.visible;bike.rotation.y=-f.heading;body.rotation.x=-f.brake*.14;body.rotation.z=f.lean;rider.rotation.x=-f.brake*.2;lever.rotation.y=f.brake*.5;tail.material.color.setHex(f.brake>.15?0xff6147:0xb85a45);
 bike.scale.setScalar(Math.max(3.2,Math.min(11,Math.pow(2,18-map.getZoom())*3)));
 const c=lib.MercatorCoordinate.fromLngLat(f.point,0),scale=c.meterInMercatorCoordinateUnits();const matrix=Array.isArray(args)||args instanceof Float32Array?args:args.defaultProjectionData?.mainMatrix;if(!matrix)return;
 const transform=new T.Matrix4().makeTranslation(c.x,c.y,c.z).scale(new T.Vector3(scale,-scale,scale)).multiply(new T.Matrix4().makeRotationX(Math.PI/2));camera.projectionMatrix=new T.Matrix4().fromArray(matrix).multiply(transform);renderer.resetState();renderer.clearDepth();renderer.render(scene,camera);
 },onRemove(){scene?.traverse((o:any)=>{o.geometry?.dispose();o.material?.dispose()});renderer?.dispose()}};
}
