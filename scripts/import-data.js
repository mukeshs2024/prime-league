import {readFileSync} from 'node:fs';
import {openDatabase} from '../src/sqlite-adapter.js';
const file=process.argv[2];if(!file)throw Error('Usage: npm run db:import -- /secure/path/reference.json');
const data=JSON.parse(readFileSync(file,'utf8'));
const allowed=new Set(['game_data','cricsheet_archive_batches','import_batches','matchup_batches','matchups_v2','player_media_v5','position_batches','prime_intl_matchups_v21','prime_season_evidence_v20','xi_format_data_v17','xi_membership_v1']);
const db=openDatabase(process.env.DATABASE_PATH||'./data/prime.sqlite');
db.exec('BEGIN IMMEDIATE');
try{
  for(const [table,rows] of Object.entries(data)){
    if(!allowed.has(table)||!Array.isArray(rows))throw Error('Unsupported reference table: '+table);
    const cols=db.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name);
    const stmt=db.prepare('INSERT OR REPLACE INTO '+table+'('+cols.join(',')+') VALUES('+cols.map(()=>'?').join(',')+')');
    for(const row of rows){if(cols.some(c=>!Object.hasOwn(row,c)))throw Error('Missing column: '+table);stmt.run(...cols.map(c=>row[c]));}
  }
  const get=k=>{const row=db.prepare('SELECT payload FROM game_data WHERE key=?').get(k);return row&&JSON.parse(row.payload);};
  const report=get('report'),players=get('players'),sets=get('auction_sets');
  if(report?.statisticalBatches!==114||!Array.isArray(players)||!players.length||players.length!==report.uniqueElitePlayers||sets?.sets?.flatMap(s=>s.ids).length!==players.length)throw Error('Incomplete core reference data; import rolled back.');
  db.exec('COMMIT');console.log('Core reference data imported. Arena datasets and image coverage still require validation.');
}catch(e){db.exec('ROLLBACK');throw e;}finally{db.close();}
