const {test}=require('node:test');const assert=require('node:assert/strict');const {initial,normalize,act}=require('../tabletop-core.js');
test('single mode advances directly without recording history',()=>{
 const first=act(initial(),[0,1],2,'draw',0,null,()=>0);
 const second=act(first.table,first.remaining,2,'draw',0,null,()=>0);
 assert.equal(first.table.card,0);
 assert.equal(second.table.card,1);
 assert.deepEqual(second.table.history,[]);
 assert.equal('players' in second.table,false);
});
test('multiple mode advances directly and keeps questions from the round',()=>{
 let a=act(initial(),[0,1,2],3,'configure',0,{play:'multiple'});
 a=act(a.table,a.remaining,3,'draw',0,null,()=>0);
 assert.equal(a.table.card,0);
 a=act(a.table,a.remaining,3,'draw',0,null,()=>0);
 assert.equal(a.table.card,1);
 assert.deepEqual(a.table.history,[0,1]);
});
test('a round does not repeat and the next round clears bounded history',()=>{
 let a={table:{...initial(),play:'multiple'},remaining:[0,1]};
 for(let i=0;i<2;i++) a=act(a.table,a.remaining,2,'draw',0,null,()=>0);
 assert.deepEqual(a.table.history,[0,1]);
 a=act(a.table,a.remaining,2,'draw',0,null,()=>0);
 assert.equal(a.table.card,0);
 assert.deepEqual(a.table.history,[0]);
});
test('changing modes returns to the card back and clears history',()=>{const a=act({play:'multiple',card:0,last:0,history:[0]},[1],2,'configure',0,{play:'single'});assert.equal(a.table.card,null);assert.deepEqual(a.table.history,[]);assert.deepEqual(a.remaining,[1]);});
test('previous restores the card and round even across a reshuffle, then redraws the same next card',()=>{
 for(const play of ['single','multiple']){
  const initialTable={...initial(),play};
  const first=act(initialTable,[0,1],2,'draw',0,null,()=>0);
  const second=act(first.table,first.remaining,2,'draw',0,null,()=>0);
  const nextRound=act(second.table,second.remaining,2,'draw',0,null,()=>0);
  assert.equal(nextRound.table.card,0);
  const back=act(nextRound.table,nextRound.remaining,2,'previous');
  assert.equal(back.table.card,1);
  assert.deepEqual(back.remaining,second.remaining);
  assert.deepEqual(back.table.history,second.table.history);
  const forward=act(back.table,back.remaining,2,'draw',0,null,()=>0.999);
  assert.equal(forward.table.card,nextRound.table.card);
  assert.deepEqual(forward.table.history,nextRound.table.history);
 }
});
test('legacy multi-seat state migrates to a compact history',()=>{const a=normalize({play:'individual',players:3,turn:2,cards:[1,2,0]},3);assert.equal(a.play,'multiple');assert.equal(a.card,1);assert.deepEqual(a.history,[1,2,0]);assert.equal('players' in a,false);});
test('removed actions and invalid modes are rejected',()=>{assert.throws(()=>act(initial(),[0],1,'turn'));assert.throws(()=>act(initial(),[0],1,'configure',0,{play:'individual'}));});

test('topic draws stay within the chosen pool and one-question rounds remain usable',()=>{
 let a=act({...initial(),play:'multiple'},[0,1,2],3,'topic',0,{topic:'爱情'});
 for(let n=0;n<3;n++){a=act(a.table,a.remaining,3,'draw',0,null,()=>0,['友情','爱情','友情']);assert.equal(a.table.card,1);assert.deepEqual(a.table.history,[1]);}
 a=act(a.table,a.remaining,3,'topic',0,{topic:''});assert.deepEqual(a.remaining,[0,1,2]);assert.deepEqual(a.table.history,[]);
});
