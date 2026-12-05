(() => {
 'use strict';
 const $=id=>document.getElementById(id), params=new URLSearchParams(location.search), preview=params.get('preview')==='1';
 const KEY='notion-question-cards-v1';
 const cloud=!preview && params.has('id') ? window.QuestionCloud.create(location.search) : null;
 let settings=window.QuestionPresentation.normalize(), table=window.QuestionTable.initial(), remaining=[], questions=preview?['这里会显示抽到的问题。','这里会显示另一张问题卡。','这里会保留已抽到的问题。']:window.QUESTION_CARDS;
 let topics=questions.map(()=>'');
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
 editable($('widget-name'),'name');
 function render(animate=false){
  table=window.QuestionTable.normalize(table,questions.length);
  const themeValues=['',...new Set(topics.map(t=>t||'未分类'))];
  const signatureTopics=JSON.stringify(themeValues.map(t=>[t,t?topics.filter(x=>(x||'未分类')===t).length:questions.length]));
  if($('topic-filter').dataset.signature!==signatureTopics){
   $('topic-filter').replaceChildren(...themeValues.map(t=>{const button=document.createElement('button');button.type='button';button.dataset.topic=t;button.textContent=(t||'全部')+'（'+(t?topics.filter(x=>(x||'未分类')===t).length:questions.length)+'）';button.title=button.textContent;button.addEventListener('click',()=>{if(t===table.topic)return;$('draw-history').open=false;void act('topic',0,{topic:t});});return button;}));$('topic-filter').dataset.signature=signatureTopics;
  }
  $('topic-filter').querySelectorAll('button').forEach(button=>{button.disabled=busy||!ready;button.setAttribute('aria-pressed',String(button.dataset.topic===table.topic));});
  copy($('widget-name'),'name');$('play-toggle').setAttribute('aria-checked',String(table.play==='multiple'));
  const count=1;const root=$('table-cards');
  for(const [i,row]of slots)if(i>=count){row.el.remove();slots.delete(i);}
  for(let i=0;i<count;i++){
   let row=slots.get(i);if(!row){const el=document.createElement('article');el.className='table-slot';el.innerHTML='<p class="slot-label"></p><div class="table-card"><div class="table-face table-front"><div class="table-copy-small" data-copy="frontTop"></div><div class="table-content"><div class="deck-art" aria-hidden="true"><span></span><span></span><span>?</span></div><h1 data-copy="invitation"></h1></div><div class="table-copy-small" data-copy="frontBottom"></div></div><div class="table-face table-back"><div class="table-copy-small" data-copy="backTop"></div><div class="table-content"><span class="sample-label"></span><h1 class="drawn-question" aria-live="polite"></h1></div><div class="table-copy-small" data-copy="backBottom"></div></div></div><button class="table-hit" type="button"></button>';
    root.append(el);row={el,card:el.querySelector('.table-card'),hit:el.querySelector('button'),question:el.querySelector('.drawn-question')};slots.set(i,row);row.hit.addEventListener('click',()=>act('draw',i));el.querySelectorAll('[data-copy]').forEach(n=>editable(n,n.dataset.copy));el.querySelectorAll('.table-content').forEach(n=>n.addEventListener('click',e=>{if(!e.target.closest('.preview-copy'))void act('draw',i);}));
   }
   const index=table.card,open=Number.isInteger(index)&&index>=0&&index<questions.length;
   row.el.querySelector('.slot-label').hidden=true;
   const instant=!animate&&row.card.classList.contains('open')!==open;if(instant)row.card.classList.add('instant');row.card.classList.toggle('open',open);if(instant){void row.card.offsetWidth;row.card.classList.remove('instant');}
   row.el.querySelector('.table-front').setAttribute('aria-hidden',String(open));row.el.querySelector('.table-back').setAttribute('aria-hidden',String(!open));
   // Preserve the outgoing text during a flip to the cover. Reset scrolling only for a new question.
   if(open) renderQuestion(row,questions[index],topics[index]);
   row.el.querySelector('.sample-label').textContent=preview?'示例问题':'';
   row.el.querySelectorAll('[data-copy]').forEach(n=>{copy(n,n.dataset.copy);if(preview){const visible=n.closest('.table-back')?open:!open;n.contentEditable=visible&&ready?'plaintext-only':'false';n.tabIndex=visible&&ready?0:-1;}});
   row.hit.textContent=open?'下一题':'';
   row.hit.setAttribute('aria-label',open?'下一题':'抽取问题卡');
   row.hit.setAttribute('aria-disabled',String(busy||!ready));row.hit.disabled=!ready;
  }
  $('play-toggle').disabled=busy||!ready;
  $('draw-history').hidden=table.play!=='multiple'||!table.history.length;
  $('history-count').textContent=String(table.history.length);
  const signature=JSON.stringify(table.history.map(i=>questions[i]));
  if($('history-list').dataset.signature!==signature){$('history-list').replaceChildren(...table.history.map(i=>{const li=document.createElement('li');li.textContent=questions[i];return li;}));$('history-list').dataset.signature=signature;}
 }
 function accept(deck,animate){if(deck.revision<revision)return;const changed=JSON.stringify(table)!==JSON.stringify(deck.table);questions=deck.questions;topics=deck.items.map(q=>q.topic||'');remaining=deck.remaining;table=deck.table||window.QuestionTable.initial();settings=window.QuestionPresentation.normalize(deck.settings);revision=deck.revision;ready=true;render(animate&&changed);}
 async function load(animate=false){if(busy)return;try{accept(await cloud.load(),animate);status();}catch(e){ready=false;status(e.message);render();}}
 async function act(action,slot=0,value=null){if(busy||!ready)return;const flipping=action==='draw'&&table.card===null;busy=true;render();try{
   if(cloud){const result=await cloud.tableChange(action,revision,slot,value);accept(result.deck,true);if(result.status==='conflict')status('其他设备刚更新了卡桌，请再点一次。');else status();}
   else{const result=window.QuestionTable.act(table,remaining,questions.length,action,slot,value,Math.random,topics);table=result.table;remaining=result.remaining;saveLocal();render(true);status();}
   if(flipping&&table.card!==null&&!matchMedia('(prefers-reduced-motion: reduce)').matches){clearTimeout(motionTimer);motionTimer=setTimeout(()=>{busy=false;render(true);},600);return;}
  }catch(e){status(e.message);if(cloud&&!e.message.includes('题目不足'))ready=false;}busy=false;render(true);}
 $('play-toggle').addEventListener('click',()=>{ $('draw-history').open=false;void act('configure',0,{play:table.play==='single'?'multiple':'single'}); });
 if(preview){document.documentElement.classList.add('table-preview');$('preview-heading').hidden=false;$('manage-questions').hidden=true;remaining=questions.map((_,i)=>i);
  window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='question-preview')return;settings=window.QuestionPresentation.normalize(e.data.settings);ready=e.data.ready===true;render(true);});
  if(window.ResizeObserver)new ResizeObserver(()=>{window.parent.postMessage({type:'question-preview-size',height:Math.max(320,Math.min(1200,Math.ceil(document.querySelector('main').getBoundingClientRect().height))),cardTop:$('table-cards').getBoundingClientRect().top+window.scrollY},location.origin);}).observe(document.querySelector('main'));
 }else if(cloud){void load();unsubscribe=cloud.subscribe(()=>void load(true),()=>{});poll=setInterval(()=>{if(!document.hidden)void load(true);},5000);window.addEventListener('focus',()=>void load());window.addEventListener('beforeunload',()=>{unsubscribe?.();clearInterval(poll);});}
 else{localLoad();window.addEventListener('storage',e=>{if(e.key===KEY){localLoad();render(true);}});}
 render();
})();
