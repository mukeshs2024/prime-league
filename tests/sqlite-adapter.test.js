import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,d1Adapter} from '../src/sqlite-adapter.js';

test('schema, bind, reads, revision and atomic rollback',async()=>{
  const db=openDatabase(':memory:');const d=d1Adapter(db);
  const ins=d.prepare('INSERT INTO rooms(code,state,revision) VALUES(?,?,0)');
  await ins.bind('A','{}').run();
  assert.equal(await d.prepare('SELECT revision FROM rooms WHERE code=?').bind('A').first('revision'),0);
  const update=d.prepare('UPDATE rooms SET revision=revision+1 WHERE code=? AND revision=?');
  assert.equal((await update.bind('A',0).run()).meta.changes,1);
  assert.equal((await update.bind('A',0).run()).meta.changes,0);
  await assert.rejects(d.batch([ins.bind('B','{}'),ins.bind('A','{}')]));
  assert.equal(await d.prepare('SELECT code FROM rooms WHERE code=?').bind('B').first(),null);
  assert.equal((await d.prepare('SELECT * FROM rooms').all()).results.length,1);
  db.close();
});
