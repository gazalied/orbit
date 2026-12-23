// Optional standalone relay for the existing live delivery feature.
// Configure ALLOWED_ORIGIN in your Worker. Do not enable wildcard access.
import {POST} from './track.ts';
type Env={ALLOWED_ORIGIN:string};
export default {async fetch(request:Request,env:Env){
 const origin=request.headers.get('Origin');
 if(!env.ALLOWED_ORIGIN||origin!==env.ALLOWED_ORIGIN)return new Response('Forbidden',{status:403,headers:{'Cache-Control':'no-store'}});
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
 if(new URL(request.url).pathname!=='/track')return new Response('Not found',{status:404,headers:cors});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(request.method!=='POST')return new Response('Method not allowed',{status:405,headers:cors});
 if(Number(request.headers.get('Content-Length')||0)>4096)return new Response('Request too large',{status:413,headers:cors});
 const data=await request.text();if(data.length>4096)return new Response('Request too large',{status:413,headers:cors});
 const result=await POST(new Request(request.url,{method:'POST',body:data,headers:{'Content-Type':'application/json'}}));
 return new Response(result.body,{status:result.status,headers:{...cors,'Content-Type':'application/json'}});
}};
