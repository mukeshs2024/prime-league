import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDatabase(path) {
  if(path !== ':memory:') mkdirSync(dirname(path), {recursive:true});
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  const schema = readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8')
    .replace(/CREATE TABLE /g,'CREATE TABLE IF NOT EXISTS ')
    .replace(/CREATE UNIQUE INDEX /g,'CREATE UNIQUE INDEX IF NOT EXISTS ')
    .replace(/CREATE INDEX /g,'CREATE INDEX IF NOT EXISTS ');
  db.exec(schema);
  return db;
}

export function d1Adapter(db) {
  class Statement {
    constructor(sql, params=[]) {this.sql=sql;this.params=params;}
    bind(...params) {return new Statement(this.sql,params);}
    execute() {
      const stmt=db.prepare(this.sql);
      if(stmt.columns().length) return {success:true,results:stmt.all(...this.params),meta:{changes:0}};
      const r=stmt.run(...this.params);
      return {success:true,results:[],meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}};
    }
    async all(){return this.execute();}
    async run(){return this.execute();}
    async first(column){const row=db.prepare(this.sql).get(...this.params);return row==null?null:column===undefined?row:row[column];}
  }
  return {
    prepare(sql){return new Statement(sql);},
    async batch(statements){
      db.exec('BEGIN IMMEDIATE');
      try {const result=statements.map(s=>s.execute());db.exec('COMMIT');return result;}
      catch(e){db.exec('ROLLBACK');throw e;}
    }
  };
}
