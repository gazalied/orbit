const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const {join,extname}=require('node:path');
(async()=>{
 const server=createServer(async(req,res)=>{
  const pn=new URL(req.url,'http://localhost').pathname;
  const rel=pn.slice('/orbit/'.length)||'index.html';
  if(!pn.startsWith('/orbit/')){res.writeHead(404);res.end();return;}
  try{const b=await readFile(join(__dirname,'../dist',rel));res.writeHead(200,{'Content-Type':{'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml'}[extname(rel)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/orbit/');
 await page.getByRole('heading',{name:'Your food. On a side quest.'}).waitFor();
 await page.getByRole('button',{name:'Preparing',exact:true}).click();
 await page.getByRole('heading',{name:'Preparing your order'}).waitFor();
 await page.getByRole('button',{name:'Preview +5 min delay'}).click();
 await page.getByRole('button',{name:'Ride',exact:true}).click();
 await page.getByRole('heading',{name:'Out for delivery'}).waitFor();
 await page.getByRole('button',{name:'Start demo'}).click();
 await page.waitForTimeout(8000);
 await page.getByRole('button',{name:'Ride along'}).waitFor();
 await page.waitForTimeout(2500);
 if(errors.length)throw Error(errors.join('\n'));
 const canvas=await page.locator('canvas').count(),mapError=await page.locator('.map-error').count();
 console.log({mobile:'controls passed',canvas,mapError,errors});
 await page.screenshot({path:'/tmp/orbit-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:900});
 await page.getByRole('button',{name:'2D',exact:true}).click();
 await page.getByRole('button',{name:'3D',exact:true}).click();
 await page.getByRole('button',{name:'Reset to demo'}).click();
 await page.getByRole('button',{name:'Start demo'}).waitFor();
 await page.getByLabel('Got a link? Let’s follow it.').fill('https://example.com/not-grab');
 await page.getByRole('button',{name:'Launch my delivery'}).click();
 await page.getByRole('alert').filter({hasText:'Grab'}).waitFor();
 console.log('Desktop controls and invalid-link check passed');
 if(errors.length)throw Error(errors.join('\n'));
 await page.screenshot({path:'/tmp/orbit-desktop.png',fullPage:true});
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
