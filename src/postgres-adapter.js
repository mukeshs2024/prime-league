import pg from 'pg';
import { X509Certificate } from 'node:crypto';
const {Pool,types}=pg;
types.setTypeParser(20,v=>{const n=Number(v);if(!Number.isSafeInteger(n))throw Error('Unsafe bigint');return n;});
types.setTypeParser(1700,Number);

// Only trusted, static SQL from worker.js is translated. Values remain bound.
export function translate(sql) {
  if(/;/.test(sql))throw Error('Multiple SQL statements not allowed');
  sql=sql.replace(/json_array_length\(json_extract\(state,'\$\.(\w+)'\)\)/g,"jsonb_array_length(state::jsonb->'$1')");
  sql=sql.replace(/json_extract\(state,'\$\.(managed|hour|updatedAt|roomIndex|startAt)'\)/g,(_,k)=>k==='managed'?"(CASE WHEN state::jsonb->>'managed' IN ('true','1') THEN 1 ELSE 0 END)": "(state::jsonb->>'"+k+"')::bigint");
  sql=sql.replace(/json_extract\(state,'\$\.(\w+)'\)/g,"(state::jsonb->>'$1')");
  sql=sql.replace(/CAST\((.*?) AS INTEGER\)/g,'CAST($1 AS BIGINT)');
  sql=sql.replace(/\bORDER BY rowid\b/gi,'ORDER BY created_order');
  sql=sql.replace(/\bAS (weeklyDaily|weeklyWins|roomIndex|startAt)\b/g,'AS "$1"');
  if(/^INSERT OR REPLACE INTO player_media_v5/i.test(sql))sql=sql.replace(/^INSERT OR REPLACE/i,'INSERT')+' ON CONFLICT(id) DO UPDATE SET source=EXCLUDED.source,mime=EXCLUDED.mime,data=EXCLUDED.data';
  if(/^INSERT OR IGNORE/i.test(sql))sql=sql.replace(/^INSERT OR IGNORE/i,'INSERT')+' ON CONFLICT DO NOTHING';
  sql=sql.replace(/SET count=count\+1 WHERE count</g,'SET count=request_limits_v15.count+1 WHERE request_limits_v15.count<');
  let i=0;
  return sql.replace(/'(?:''|[^'])*'|\?/g,m=>m==='?'?'$'+(++i):m);
}
export function postgresAdapter(pool){
  async function scoped(client,fn){await client.query('BEGIN');try{await client.query('SET LOCAL search_path TO prime_league, pg_catalog');const r=await fn(client);await client.query('COMMIT');return r;}catch(e){await client.query('ROLLBACK');throw e;}}
  async function run(fn){const c=await pool.connect();try{return await scoped(c,fn);}finally{c.release();}}
  class Statement{
    constructor(sql,params=[]){this.sql=translate(sql);this.params=params;}
    bind(...params){const s=Object.create(Statement.prototype);s.sql=this.sql;s.params=params;return s;}
    async execute(c){const r=await c.query(this.sql,this.params);return {success:true,results:r.rows,meta:{changes:r.command==='SELECT'?0:r.rowCount}};}
    async all(){return run(c=>this.execute(c));}
    async run(){return this.all();}
    async first(col){const r=(await this.all()).results[0];return r===undefined?null:col===undefined?r:r[col]??null;}
  }
  return {prepare:sql=>new Statement(sql),batch:statements=>run(async c=>{const results=[];for(const s of statements)results.push(await s.execute(c));return results;})};
}
// Trust the provider's published root over verified HTTPS, not the database's untrusted presented chain.
export async function openPostgres(connectionString){
  if(!connectionString)throw Error('DATABASE_URL required');
  const url=new URL(connectionString);
  for(const k of ['ssl','sslmode','sslcert','sslkey','sslrootcert','uselibpqcompat'])url.searchParams.delete(k);
  const ssl={rejectUnauthorized:true};
  if(url.hostname.endsWith('.pooler.supabase.com')||url.hostname.endsWith('.supabase.co')){
    let ca=process.env.SUPABASE_CA_CERT?.replace(/\\n/g,'\n');
    if(!ca){
      const response=await fetch('https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt',{signal:AbortSignal.timeout(15000),redirect:'error'});
      if(!response.ok)throw Error('Supabase CA download failed: '+response.status);
      ca=await response.text();
    }
    const root=new X509Certificate(ca);
    if(!root.ca||!root.subject.includes('Supabase Root 2021 CA')||!root.verify(root.publicKey)||Date.parse(root.validTo)<=Date.now())throw Error('Invalid Supabase root certificate');
    ssl.ca=ca;
    console.log('Supabase root CA loaded; TLS certificate verification enabled');
  }
  return new Pool({connectionString:url.toString(),max:4,connectionTimeoutMillis:15000,idleTimeoutMillis:30000,ssl});
}
