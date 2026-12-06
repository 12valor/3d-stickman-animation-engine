import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {registerCharacter} from './cast-registry.mjs';
import {createEpisodeCast} from './episode-cast.cjs';

test('registers independent appearances and silhouettes without changing the base', () => {
  const looks={kid:{main:'#ff0000',hat:'cap'}};
  const shapes={kid:{w:1,h:1}};
  assert.equal(registerCharacter(looks,shapes,'pinya-pina',{base:'kid',look:{main:'#ee55aa',hat:null},shape:{w:.97}}),'pinya-pina');
  assert.deepEqual(looks.kid,{main:'#ff0000',hat:'cap'});
  assert.deepEqual(shapes['pinya-pina'],{w:.97,h:1});
  assert.equal(looks['pinya-pina'].hat,null);
  assert.throws(()=>registerCharacter(looks,shapes,'pinya-pina',{base:'kid'}),/already/);
  assert.throws(()=>registerCharacter(looks,shapes,'test',{base:'unknown'}),/Unknown/);
  assert.throws(()=>registerCharacter(looks,shapes,'test',{base:'kid',shape:{w:NaN}}),/Invalid/);
});

test('episode defaults are stable and give different stories their own cast', () => {
  const a=createEpisodeCast('alamat-ng-pinya');
  const b=createEpisodeCast('alamat-ng-makahiya');
  assert.deepEqual(a,createEpisodeCast('alamat-ng-pinya'));
  assert.notDeepEqual(a.lead.look,b.lead.look);
  assert.notEqual(a.lead.id,b.lead.id);
  assert.notEqual(a.lead.look.main,a.support.look.main);
});
