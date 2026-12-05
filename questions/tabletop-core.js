(() => {
 const initial=()=>({play:'single',card:null,history:[],last:null,topic:''});
 function normalize(state,total){
  const valid=i=>Number.isInteger(i)&&i>=0&&i<total;
  if(!state)return initial();
  const legacy=Array.isArray(state.cards)?state.cards.filter(valid):[];
  const play=['multiple','individual'].includes(state.play)?'multiple':'single';
  const card=valid(state.card)?state.card:!('card' in state)?legacy[0]??null:null;
  const next={play,card,topic:typeof state.topic==='string'?state.topic:'',history:play==='multiple'?[...new Set((Array.isArray(state.history)?state.history:legacy).filter(valid))]:[],last:valid(state.last)?state.last:card};
  if(card!==null && valid(state.undo?.card) && Array.isArray(state.undo.remaining) && Array.isArray(state.undo.history)){
   next.undo={card:state.undo.card,last:valid(state.undo.last)?state.undo.last:state.undo.card,remaining:state.undo.remaining.filter(valid),history:state.undo.history.filter(valid)};
  }
  if(valid(state.nextCard)) next.nextCard=state.nextCard;
  return next;
 }
 function act(state,remaining,total,action,slot=0,value=null,random=Math.random,topics=[]){
  const next=normalize(state,total);let pool=[...new Set(remaining.filter(i=>Number.isInteger(i)&&i>=0&&i<total))];
  if(action==='configure'){
   if(!['single','multiple'].includes(value?.play))throw Error('抽牌方式不正确');
   Object.assign(next,initial(),{play:value.play,last:next.last,topic:next.topic});
   delete next.undo;delete next.nextCard;
  }else if(action==='topic'){
   if(typeof value?.topic!=='string'||value.topic.length>30)throw Error('主题不正确');
   Object.assign(next,initial(),{play:next.play,topic:value.topic});pool=Array.from({length:total},(_,i)=>i);
   delete next.undo;delete next.nextCard;
  }else if(action==='previous'){
   if(!next.undo) return {table:next,remaining:pool};
   const {card,last,history,remaining}=next.undo;
   next.nextCard=next.card;
   Object.assign(next,{card,last,history});
   delete next.undo;
   pool=remaining;
  }else if(action==='draw'){
   const before={card:next.card,last:next.last,history:[...next.history],remaining:[...pool]};
   const eligible=Array.from({length:total},(_,i)=>i).filter(i=>!next.topic||(topics[i]||'未分类')===next.topic);
   const available=pool.filter(i=>eligible.includes(i));const fresh=!available.length;
   if(fresh){pool=Array.from({length:total},(_,i)=>i);next.history=[];}
   if(!pool.length)throw Error('题库中没有问题。');
   const active=fresh?eligible:available;
   const choices=fresh&&active.length>1?active.filter(i=>i!==next.last):active;
   if(!choices.length)throw Error('这个主题还没有问题。');
   const picked=choices.includes(next.nextCard)?next.nextCard:choices[Math.floor(random()*choices.length)];
   delete next.nextCard;
   if(before.card!==null && before.card!==picked) next.undo=before;
   next.card=picked;next.last=picked;
   pool=pool.filter(i=>i!==picked);if(next.play==='multiple')next.history.push(picked);
  }else throw Error('操作不正确');
  return {table:next,remaining:pool};
 }
 const api={initial,normalize,act};if(typeof module!=='undefined')module.exports=api;else window.QuestionTable=api;
})();
