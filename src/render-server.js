import http from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { openDatabase,d1Adapter } from './sqlite-adapter.js';
import worker from './worker.js';

const hash=process.env.BETA_AUTH_HASH||'';
if(!/^[a-f0-9]{64}$/.test(hash)) throw Error('Set BETA_AUTH_HASH to a SHA-256 lowercase hexadecimal digest.');
const port=Number(process.env.PORT||10000);
const origin=new URL(process.env.PUBLIC_ORIGIN||process.env.RENDER_EXTERNAL_URL||('http://localhost:'+port)).origin;
const db=openDatabase(process.env.DATABASE_PATH||'./data/prime.sqlite');
const env={DB:d1Adapter(db),BETA_AUTH_HASH:hash,PRIME_PUBLIC_ORIGIN:origin,PRIME_INDEXABLE:'0'};
const pending=new Set();
const ctx={waitUntil(p){const task=Promise.resolve(p).catch(e=>console.error('Background task failed',e.message)).finally(()=>pending.delete(task));pending.add(task);}};
function scheduled(){Promise.resolve(worker.scheduled({},env,ctx)).catch(e=>console.error('Scheduler failed',e.message));}
scheduled();
const timer=setInterval(scheduled,60000);timer.unref();

const server=http.createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,origin);
    if(url.origin!==origin) {res.writeHead(400);res.end();return;}
    if(url.pathname==='/healthz' && ['GET','HEAD'].includes(req.method)){
      db.prepare('SELECT 1').get();
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      res.end(req.method==='HEAD'?undefined:JSON.stringify({ok:true}));return;
    }
    const headers=new Headers();
    for(const [k,v] of Object.entries(req.headers)) if(v!==undefined) for(const x of Array.isArray(v)?v:[v])headers.append(k,x);
    headers.delete('cf-connecting-ip');
    // Do not trust client-supplied IP headers. Conservative socket-level rate limits.
    headers.set('cf-connecting-ip',req.socket.remoteAddress||'unknown');
    let body;
    if(!['GET','HEAD'].includes(req.method)){
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>1024*1024){res.writeHead(413);res.end();return;}chunks.push(chunk);}
      body=Buffer.concat(chunks);
    }
    const response=await worker.fetch(new Request(url,{method:req.method,headers,body}),env,ctx);
    const out={};
    for(const [k,v] of response.headers) if(k!=='set-cookie')out[k]=v;
    const cookies=response.headers.getSetCookie();if(cookies.length)out['set-cookie']=cookies;
    res.writeHead(response.status,out);
    if(!response.body||req.method==='HEAD'){res.end();return;}
    await pipeline(Readable.fromWeb(response.body),res);
  }catch(e){console.error('Request failed',e.message);if(!res.headersSent){res.writeHead(500,{'content-type':'application/json'});res.end('{"error":"Service unavailable"}');}else res.destroy();}
});
server.listen(port,'0.0.0.0',()=>console.log('Prime League listening on '+port));
process.once('SIGTERM',()=>{clearInterval(timer);server.close(async()=>{await Promise.allSettled([...pending]);db.close();process.exit(0);});});
