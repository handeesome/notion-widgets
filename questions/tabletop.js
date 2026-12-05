(() => {
 'use strict';
 const $=id=>document.getElementById(id), params=new URLSearchParams(location.search), preview=params.get('preview')==='1';
 const KEY='notion-question-cards-v1';
 const cloud=!preview && params.has('id') ? window.QuestionCloud.create(location.search) : null;
 let settings=window.QuestionPresentation.normalize(), table=window.QuestionTable.initial(), remaining=[], questions=preview?['这里会显示抽到的问题。','这里会显示另一张问题卡。','这里会保留已抽到的问题。']:window.QUESTION_CARDS;
 let topics=questions.map(()=>'');
 const presentation=window.QuestionPresentation, topicList=$('topic-filter');
 let previewEntries=[], topicDrag;
 const topicAnimations=new Map();
 let revision=-1, ready=preview||!cloud, busy=false, poll, unsubscribe, motionTimer;
 const slots=new Map(), fields={frontTop:'封面上方',invitation:'封面标题',frontBottom:'封面下方',backTop:'问题上方',backBottom:'问题下方'};
 if(['light','dark'].includes(params.get('theme'))) document.documentElement.dataset.theme=params.get('theme');
 if(!preview && window.self===window.top) document.documentElement.classList.add('table-standalone');
 $('manage-questions').href='./dashboard.html'+(params.has('id')?'?id='+encodeURIComponent(params.get('id')):'');
 function status(text=''){ $('sync-status').textContent=text;$('sync-status').hidden=!text; }
 function saveLocal(){if(preview||cloud)return;try{const old=JSON.parse(localStorage.getItem(KEY))||{};localStorage.setItem(KEY,JSON.stringify({...old,table,tableSource:questions,remaining}));}catch{status('当前浏览器无法保存进度。');}}
 function localLoad(){try{const old=JSON.parse(localStorage.getItem(KEY))||{};settings=window.QuestionPresentation.normalize(old.settings);if(!preview){questions=old.questions?.length?old.questions:window.QUESTION_CARDS;topics=questions.map((_,i)=>old.questionMeta?.[i]?.topic||'');table=JSON.stringify(old.tableSource)===JSON.stringify(questions)&&old.table?old.table:window.QuestionTable.initial();remaining=JSON.stringify(old.tableSource)===JSON.stringify(questions)&&Array.isArray(old.remaining)?old.remaining:questions.map((_,i)=>i);}}catch{remaining=questions.map((_,i)=>i);}}
 function editable(node,key){if(!preview)return;node.classList.add('preview-copy');node.dataset.placeholder=key==='name'?'名称':fields[key];node.setAttribute('role','textbox');node.setAttribute('aria-label','编辑'+node.dataset.placeholder);node.contentEditable='plaintext-only';
  function send(commit=false){if(!ready)return;const value=node.textContent.replace(/[\r\n]+/g,' ').slice(0,100);if(node.textContent!==value)node.textContent=value;settings[key]=value;window.parent.postMessage({type:'question-preview-edit',key,value,commit},location.origin);}
  node.addEventListener('input',e=>{if(!e.isComposing)send();});node.addEventListener('compositionend',()=>send());node.addEventListener('blur',()=>send(true));node.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();node.blur();}});
 }
 function copy(node,key){if(document.activeElement!==node)node.textContent=settings[key];}
 function renderQuestion(row, text, topic){
  if(row.questionText===text && row.questionTopic===topic) return;
  row.questionText=text;
  row.questionTopic=topic;
  window.QuestionChoices.render(row.question,text,topic);
  row.question.parentElement.scrollTop=0;
 }
 function stopQuestionTurn(row){
  const previous=row.turn;
  row.turn=null;
  previous?.animation?.cancel();
 }
 function showQuestion(row,text,topic,animate){
  if(row.turn?.text===text && row.turn.topic===topic) return row.turn.done;
  stopQuestionTurn(row);
  if(!animate || !row.back.animate || matchMedia('(prefers-reduced-motion: reduce)').matches){
   renderQuestion(row,text,topic);
   return;
  }
  const turn={text,topic,animation:null};
  row.turn=turn;
  turn.done=(async()=>{
   const rotate=(from,to,easing)=>row.back.animate(
    [{transform:`rotateY(${from}deg)`},{transform:`rotateY(${to}deg)`}],
    {duration:170,easing,fill:'forwards'}
   );
   try{
    const outgoing=turn.animation=rotate(180,270,'ease-in');
    await outgoing.finished;
    if(row.turn!==turn) return;
    // Both halves use the question face so the cover stays hidden at the midpoint.
    renderQuestion(row,text,topic);
    turn.animation=rotate(90,180,'ease-out');
    outgoing.cancel();
    await turn.animation.finished;
   }catch{
    if(row.turn===turn) renderQuestion(row,text,topic);
   }finally{
    if(row.turn===turn) stopQuestionTurn(row);
   }
  })();
  return turn.done;
 }
 function moveTopicRow(row,before){
  if(row===before || row.nextElementSibling===before) return;
  const tops=new Map([...topicList.children].map(node=>[node,node.getBoundingClientRect().top]));
  for(const animation of topicAnimations.values()) animation.cancel();
  topicAnimations.clear();
  topicList.insertBefore(row,before);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for(const [node,top] of tops){
   if(node===row && topicDrag) continue;
   const delta=top-node.getBoundingClientRect().top;
   if(!node.animate || Math.abs(delta)<1) continue;
   const animation=node.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
   topicAnimations.set(node,animation);
   animation.onfinish=()=>{if(topicAnimations.get(node)===animation)topicAnimations.delete(node);};
  }
 }
 function saveTopicOrder(){
  const entries=[...topicList.children].map(row=>[row.dataset.topic,Number(row.dataset.count)]);
  settings.topicOrder=entries.map(([topic])=>topic);
  topicList.dataset.signature=JSON.stringify(entries);
  window.parent.postMessage({type:'question-preview-topic-order',order:settings.topicOrder},location.origin);
 }
 function startTopicDrag(event,row){
  if(!ready || topicDrag || event.button!==0) return;
  event.preventDefault();
  const rect=row.getBoundingClientRect();
  const ghost=row.cloneNode(true);
  ghost.classList.add('topic-drag-ghost');
  ghost.inert=true;
  ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`});
  document.body.append(ghost);
  row.classList.add('topic-placeholder');
  topicDrag={row,ghost,id:event.pointerId,original:[...topicList.children],startY:event.clientY,y:event.clientY,rect};
  topicList.setPointerCapture(event.pointerId);
  const drag=topicDrag;
  function follow(){
   if(topicDrag!==drag) return;
   const bounds=topicList.getBoundingClientRect();
   const delta=drag.y-drag.startY;
   if(drag.moved || Math.abs(delta)>=4){
    drag.moved=true;
    if(drag.y<bounds.top+28)topicList.scrollTop-=8;
    if(drag.y>bounds.bottom-28)topicList.scrollTop+=8;
    drag.ghost.style.transform=`translateY(${delta}px)`;
    const center=drag.rect.top+delta+drag.rect.height/2;
    const before=[...topicList.children].find(node=>node!==drag.row&&center<bounds.top+node.offsetTop-topicList.scrollTop+node.offsetHeight/2);
    moveTopicRow(drag.row,before||null);
   }
   drag.frame=requestAnimationFrame(follow);
  }
  drag.frame=requestAnimationFrame(follow);
 }
 function finishTopicDrag(event,save){
  const drag=topicDrag;
  if(!drag || drag.id!==event.pointerId) return;
  topicDrag=null;
  cancelAnimationFrame(drag.frame);
  if(topicList.hasPointerCapture(drag.id)) topicList.releasePointerCapture(drag.id);
  drag.ghost.remove();
  drag.row.classList.remove('topic-placeholder');
  if(!save) topicList.append(...drag.original);
  else if(drag.original.some((row,index)=>row!==topicList.children[index])) saveTopicOrder();
 }
 function renderTopicChoices(){
  if(topicDrag) return;
  const entries=presentation.orderTopics(preview?previewEntries:presentation.topicEntries(topics),settings.topicOrder);
  const signature=JSON.stringify(entries);
  if(topicList.dataset.signature!==signature){
   topicList.replaceChildren(...entries.map(([topic,count])=>{
    const text=`${topic||'全部'}（${count}）`;
    const button=document.createElement('button');
    button.type='button';
    if(!preview){
     button.dataset.topic=topic;
     button.textContent=text;
     button.title=text;
     button.addEventListener('click',()=>{if(topic===table.topic)return;$('draw-history').open=false;void act('topic',0,{topic});});
     return button;
    }
    const row=document.createElement('div');
    row.className='preview-topic-row';
    row.dataset.topic=topic;
    row.dataset.count=count;
    button.className='topic-handle';
    button.setAttribute('aria-label',`调整${topic||'全部'}的位置，可用方向键移动`);
    const title=document.createElement('span');
    title.textContent=text;
    row.append(button,title);
    button.addEventListener('pointerdown',event=>startTopicDrag(event,row));
    button.addEventListener('keydown',event=>{
     if(!ready || !['ArrowUp','ArrowDown'].includes(event.key)) return;
     event.preventDefault();
     const sibling=event.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;
     if(!sibling) return;
     moveTopicRow(row,event.key==='ArrowUp'?sibling:sibling.nextElementSibling);
     button.focus({preventScroll:true});
     saveTopicOrder();
    });
    return row;
   }));
   topicList.dataset.signature=signature;
  }
  if(!preview) topicList.querySelectorAll('button').forEach(button=>{button.disabled=busy||!ready;button.setAttribute('aria-pressed',String(button.dataset.topic===table.topic));});
  if(!preview){
   const compact=new Set(['',table.topic]);
   for(const [topic] of entries){if(compact.size>=5)break;compact.add(topic);}
   for(const button of topicList.children) button.classList.toggle('compact-extra',!compact.has(button.dataset.topic));
   $('more-topics').hidden=entries.length<=compact.size;
  }
 }
 $('more-topics').addEventListener('click',()=>{
  const expanded=$('topic-region').classList.toggle('expanded');
  $('more-topics').setAttribute('aria-expanded',String(expanded));
  $('more-topics').textContent=expanded?'收起主题':'更多主题';
 });
 editable($('widget-name'),'name');
 function render(animate=false,draw=false){
  let questionTurn;
  table=window.QuestionTable.normalize(table,questions.length);
  renderTopicChoices();
  copy($('widget-name'),'name');$('play-toggle').setAttribute('aria-checked',String(table.play==='multiple'));
  const count=1;const root=$('table-cards');
  for(const [i,row]of slots)if(i>=count){row.el.remove();slots.delete(i);}
  for(let i=0;i<count;i++){
   let row=slots.get(i);if(!row){const el=document.createElement('article');el.className='table-slot';el.innerHTML='<p class="slot-label"></p><div class="table-card"><div class="table-face table-front"><div class="table-copy-small" data-copy="frontTop"></div><div class="table-content"><div class="deck-art" aria-hidden="true"><span></span><span></span><span>?</span></div><h1 data-copy="invitation"></h1></div><div class="table-copy-small" data-copy="frontBottom"></div></div><div class="table-face table-back"><div class="table-copy-small" data-copy="backTop"></div><div class="table-content"><span class="sample-label"></span><h1 class="drawn-question" aria-live="polite"></h1></div><div class="table-copy-small" data-copy="backBottom"></div></div></div><button class="table-hit" type="button"></button>';
    const previous=document.createElement('button');previous.type='button';previous.className='table-previous';previous.textContent='上一题';previous.hidden=true;el.append(previous);
    root.append(el);row={el,card:el.querySelector('.table-card'),back:el.querySelector('.table-back'),hit:el.querySelector('.table-hit'),previous,question:el.querySelector('.drawn-question')};slots.set(i,row);
    row.hit.addEventListener('click',()=>act('draw',i));
    previous.addEventListener('click',()=>act('previous',i));
    el.querySelectorAll('[data-copy]').forEach(n=>editable(n,n.dataset.copy));
    el.querySelectorAll('.table-content').forEach(content=>content.addEventListener('click',event=>{
     const selection=window.getSelection();
     if(event.target.closest('.preview-copy') || (selection&&!selection.isCollapsed&&selection.containsNode(content,true)))return;
     void act('draw',i);
    }));
   }
   const index=table.card,open=Number.isInteger(index)&&index>=0&&index<questions.length;
   row.el.querySelector('.slot-label').hidden=true;
   const wasOpen=row.card.classList.contains('open');
   const instant=!animate&&wasOpen!==open;if(instant)row.card.classList.add('instant');row.card.classList.toggle('open',open);if(instant){void row.card.offsetWidth;row.card.classList.remove('instant');}
   row.el.querySelector('.table-front').setAttribute('aria-hidden',String(open));row.back.setAttribute('aria-hidden',String(!open));
   if(open){
    const changed=row.questionText!==questions[index] || row.questionTopic!==topics[index];
    questionTurn=showQuestion(row,questions[index],topics[index],animate&&wasOpen&&(draw||changed));
   }else stopQuestionTurn(row);
   row.el.querySelector('.sample-label').textContent=preview?'示例问题':'';
   row.el.querySelectorAll('[data-copy]').forEach(n=>{copy(n,n.dataset.copy);if(preview){const visible=n.closest('.table-back')?open:!open;n.contentEditable=visible&&ready?'plaintext-only':'false';n.tabIndex=visible&&ready?0:-1;}});
   row.hit.textContent=open?'下一题':'';
   row.hit.setAttribute('aria-label',open?'下一题':'抽取问题卡');
   row.hit.setAttribute('aria-disabled',String(busy||!ready));row.hit.disabled=!ready;
   const hidePrevious=preview||!open||!table.undo;
   if(hidePrevious && document.activeElement===row.previous)row.hit.focus();
   row.previous.hidden=hidePrevious;
   row.previous.setAttribute('aria-disabled',String(busy||!ready));
  }
  $('play-toggle').disabled=busy||!ready;
  $('draw-history').hidden=table.play!=='multiple'||!table.history.length;
  $('history-count').textContent=String(table.history.length);
  const signature=JSON.stringify(table.history.map(i=>questions[i]));
  if($('history-list').dataset.signature!==signature){$('history-list').replaceChildren(...table.history.map(i=>{const li=document.createElement('li');li.textContent=questions[i];return li;}));$('history-list').dataset.signature=signature;}
  return questionTurn;
 }
 function accept(deck,animate,draw=false){if(deck.revision<revision)return;const changed=JSON.stringify(table)!==JSON.stringify(deck.table);questions=deck.questions;topics=deck.items.map(q=>q.topic||'');remaining=deck.remaining;table=deck.table||window.QuestionTable.initial();settings=window.QuestionPresentation.normalize(deck.settings);revision=deck.revision;ready=true;return render(animate&&(changed||draw),draw);}
 async function load(animate=false){if(busy)return;try{accept(await cloud.load(),animate);status();}catch(e){ready=false;status(e.message);render();}}
 async function act(action,slot=0,value=null){if(busy||!ready)return;const flipping=action==='draw'&&table.card===null;busy=true;render();try{
   let questionTurn;
   if(cloud){const result=await cloud.tableChange(action,revision,slot,value);questionTurn=accept(result.deck,true,action==='draw'&&result.status==='ok');if(result.status==='conflict')status('其他设备刚更新了卡桌，请再点一次。');else status();}
   else{const result=window.QuestionTable.act(table,remaining,questions.length,action,slot,value,Math.random,topics);table=result.table;remaining=result.remaining;saveLocal();questionTurn=render(true,action==='draw');status();}
   if(questionTurn) await questionTurn;
   if(flipping&&table.card!==null&&!matchMedia('(prefers-reduced-motion: reduce)').matches){clearTimeout(motionTimer);motionTimer=setTimeout(()=>{busy=false;render(true);},600);return;}
  }catch(e){status(e.message);if(cloud&&!e.message.includes('题目不足'))ready=false;}busy=false;render(true);}
 $('play-toggle').addEventListener('click',()=>{ $('draw-history').open=false;void act('configure',0,{play:table.play==='single'?'multiple':'single'}); });
 if(preview){document.documentElement.classList.add('table-preview');$('preview-heading').hidden=false;$('manage-questions').hidden=true;remaining=questions.map((_,i)=>i);
  topicList.classList.add('preview-topic-list');
  topicList.addEventListener('pointermove',event=>{if(topicDrag?.id===event.pointerId)topicDrag.y=event.clientY;});
  topicList.addEventListener('pointerup',event=>finishTopicDrag(event,true));
  topicList.addEventListener('pointercancel',event=>finishTopicDrag(event,false));
  topicList.addEventListener('lostpointercapture',event=>finishTopicDrag(event,false));
  window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='question-preview')return;settings=presentation.normalize(e.data.settings);previewEntries=e.data.topics||[];ready=e.data.ready===true;render(true);});
  if(window.ResizeObserver)new ResizeObserver(()=>{window.parent.postMessage({type:'question-preview-size',height:Math.max(320,Math.min(1200,Math.ceil(document.querySelector('main').getBoundingClientRect().height))),cardTop:$('table-cards').getBoundingClientRect().top+window.scrollY},location.origin);}).observe(document.querySelector('main'));
 }else if(cloud){void load();unsubscribe=cloud.subscribe(()=>void load(true),()=>{});poll=setInterval(()=>{if(!document.hidden)void load(true);},5000);window.addEventListener('focus',()=>void load());window.addEventListener('beforeunload',()=>{unsubscribe?.();clearInterval(poll);});}
 else{localLoad();window.addEventListener('storage',e=>{if(e.key===KEY){localLoad();render(true);}});}
 render();
})();
