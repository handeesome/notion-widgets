const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=['questions.js','presentation.js','dashboard.js'].map(file=>fs.readFileSync('questions/'+file,'utf8')).join('\n');
const tick=async()=>{for(let i=0;i<35;i++)await Promise.resolve();};
function setup({service=null}={}) {
  const nodes=new Map();const timers=new Map();const events={};let timerID=0;
  const node=()=>({children:[],handlers:{},style:{},classList:{toggle(){}},scrollHeight:71,value:'',textContent:'',hidden:false,disabled:false,focus(){},showModal(){this.open=true;},close(){this.open=false;this.handlers.close?.();},replaceChildren(...items){this.children=[];this.append(...items);},append(...items){for(const item of items){this.children.push(item);item.parent=this;}},after(item){item.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,item);},remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);},addEventListener(t,f){this.handlers[t]=f;},setAttribute(k,v){this[k]=v;}});
  const el=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
  const quickGrid=el('quick-grid');
  quickGrid.append(el('quick-add-note'));
  quickGrid.insertBefore=(note,before)=>{note.parent=quickGrid;quickGrid.children.splice(quickGrid.children.indexOf(before),0,note);};
  const frame={postMessage(){}};el('widget-preview').contentWindow=frame;
  let stored=JSON.stringify({questions:['旧问题'],questionMeta:[{id:'old-id',created_at:'2020-01-01T00:00:00.000Z'}],mode:'box'});
  vm.runInNewContext(source,{window:{QUESTION_CARDS:['示例问题'],QuestionCloud:service?{create:()=>service}:null,addEventListener:(type,fn)=>{events[type]=fn;}},document:{hidden:false,activeElement:null,documentElement:{dataset:{}},getElementById:el,createElement:node},location:{origin:'https://widgets.test',search:service?'?id=cloud':''},URLSearchParams,Date,Intl,crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=>stored,setItem:(k,v)=>{stored=v;}},setTimeout(fn){const id=++timerID;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),setInterval(){return 1;},clearInterval(){}});
  return{el,events,previewEdit:(key,value,commit=false)=>events.message({origin:'https://widgets.test',source:frame,data:{type:'question-preview-edit',key,value,commit}}),rows:()=>el('question-rows').children,fire:(id,type='click')=>el(id).handlers[type](),flush(){for(const[id,fn]of[...timers]){timers.delete(id);fn();}},saved:()=>JSON.parse(stored)};
}
test('the eye reveals read-only text and editing requires a separate button',async()=>{
  const page=setup();await tick();const row=page.rows()[0];const input=row.children[2];const eye=row.children[0].children[1].children[0];
  assert.equal(input.hidden,true);assert.equal(input.value,'');assert.equal(row.children[1].textContent,'***');
  const edit=row.children[0].children[1].children[1];
  eye.handlers.click();assert.equal(row.children[1].textContent,'旧问题');assert.equal(input.hidden,true);assert.equal(input.disabled,true);assert.equal(edit.hidden,false);assert.equal(row.children[3].dateTime,'2020-01-01T00:00:00.000Z');
  edit.handlers.click();assert.equal(input.value,'旧问题');assert.equal(input.hidden,false);assert.equal(input.disabled,false);assert.equal(edit.textContent,'完成');
  edit.handlers.click();assert.equal(input.hidden,true);assert.equal(row.children[1].textContent,'旧问题');assert.equal(edit.textContent,'修改');
  eye.handlers.click();assert.equal(input.value,'');assert.equal(input.hidden,true);
  assert.equal(edit.hidden,true);assert.deepEqual(page.saved().questions,['旧问题']);
});
test('adding persists immediately and records a timestamp without a save button',async()=>{
  const page=setup();await tick();page.el('new-questions').value='新的讨论问题';await page.fire('add');
  const saved=page.saved();assert.deepEqual(saved.questions,['旧问题','新的讨论问题']);assert.ok(Number.isFinite(Date.parse(saved.questionMeta[1].created_at)));assert.equal(page.el('new-questions').value,'');
});
test('editing auto-saves while keeping the original creation time and focused row node',async()=>{
  const page=setup();await tick();const row=page.rows()[0];row.children[0].children[1].children[0].handlers.click();row.children[0].children[1].children[1].handlers.click();row.children[2].value='修改旧问题';row.children[2].handlers.input();page.flush();await tick();
  assert.deepEqual(page.saved().questions,['修改旧问题']);assert.equal(page.saved().questionMeta[0].created_at,'2020-01-01T00:00:00.000Z');assert.equal(page.rows()[0],row);
});
test('removing persists immediately, while removal of the final question is rejected',async()=>{
  const page=setup();await tick();page.el('new-questions').value='第二个问题';await page.fire('add');page.rows()[1].children[0].children[1].children[2].handlers.click();await tick();assert.deepEqual(page.saved().questions,['旧问题']);
  page.rows()[0].children[0].children[1].children[2].handlers.click();await tick();assert.deepEqual(page.saved().questions,['旧问题']);assert.equal(page.el('retry').hidden,false);
});
test('a cloud add merges with a concurrent addition and retries a version conflict',async()=>{
  let deck={revision:0,items:[{id:'one',text:'原问题',created_at:'2020-01-01T00:00:00Z'}]};let writes=0;
  const service={load:async()=>JSON.parse(JSON.stringify(deck)),subscribe(){return()=>{};},async change(action,version,{questions}){writes++;if(writes===1){deck={revision:1,items:[...deck.items,{id:'two',text:'另一台新增',created_at:'2020-02-01T00:00:00Z'}]};return{status:'conflict',deck:JSON.parse(JSON.stringify(deck))};}deck={revision:2,items:questions.map((q,i)=>({...q,id:q.id||'three',created_at:'2020-01-01T00:00:00Z'}))};return{status:'ok',deck};}};
  const page=setup({service});await tick();page.el('new-questions').value='本机新增';await page.fire('add');assert.deepEqual(deck.items.map(q=>q.text),['原问题','另一台新增','本机新增']);assert.equal(writes,2);
});
test('an edit conflict preserves local input and requires explicit retry before overwriting',async()=>{
  let deck={revision:0,items:[{id:'one',text:'原问题',created_at:'2020-01-01T00:00:00Z'}]};
  const service={load:async()=>JSON.parse(JSON.stringify(deck)),subscribe(){return()=>{};},async change(action,version,{questions}){deck={revision:deck.revision+1,items:questions.map(q=>({...q,created_at:'2020-01-01T00:00:00Z'}))};return{status:'ok',deck};}};
  const page=setup({service});await tick();const row=page.rows()[0];row.children[0].children[1].children[0].handlers.click();row.children[0].children[1].children[1].handlers.click();row.children[2].value='本机草稿';row.children[2].handlers.input();deck.items[0].text='别人修改';deck.revision++;page.flush();await tick();
  assert.equal(deck.items[0].text,'别人修改');assert.equal(row.children[2].value,'本机草稿');assert.equal(page.el('retry').hidden,false);await page.fire('retry');assert.equal(deck.items[0].text,'本机草稿');
});

test('finishing editing saves a pending draft and returns to read-only paper text',async()=>{
  const page=setup();await tick();const row=page.rows()[0];const controls=row.children[0].children[1].children;
  controls[0].handlers.click();controls[1].handlers.click();row.children[2].value='刚修改的问题';row.children[2].handlers.input();controls[1].handlers.click();await tick();
  assert.equal(row.children[2].hidden,true);assert.equal(row.children[1].textContent,'刚修改的问题');assert.deepEqual(page.saved().questions,['刚修改的问题']);
});

test('home copy auto-saves separately from the question list and survives later additions',async()=>{
  const page=setup();await tick();page.previewEdit('invitation','今天想聊些什么？');page.flush();await tick();
  assert.equal(page.saved().settings.invitation,'今天想聊些什么？');assert.deepEqual(page.saved().questions,['旧问题']);
  page.el('new-questions').value='新问题';await page.fire('add');assert.equal(page.saved().settings.invitation,'今天想聊些什么？');
});

test('cloud settings merge other fields and preserve question progress',async()=>{
  let deck={revision:3,settings:{name:'原名称'},current:0,revealed:true,remaining:[],items:[{id:'one',text:'原问题',created_at:'2020-01-01T00:00:00Z'}]};let writes=0;
  const service={load:async()=>JSON.parse(JSON.stringify(deck)),subscribe(){return()=>{};},async updateSettings(revision,settings){assert.equal(revision,deck.revision);writes++;if(writes===1){deck.settings.frontTop='别处的改动';deck.revision++;return{status:'conflict',deck};}deck={...deck,revision:deck.revision+1,settings:{...deck.settings,...settings}};return{status:'ok',deck};}};
  const page=setup({service});await tick();page.previewEdit('name','新的名称');page.flush();await tick();
  assert.equal(deck.settings.name,'新的名称');assert.equal(deck.settings.frontTop,'别处的改动');assert.equal(deck.current,0);assert.equal(deck.revealed,true);assert.equal(writes,2);
});

test('removed visual mode and theme controls or untrusted senders cannot change settings',async()=>{
  const page=setup();await tick();page.previewEdit('mode','box',true);page.previewEdit('theme','dark',true);page.events.message({origin:'https://widgets.test',source:{},data:{type:'question-preview-edit',key:'name',value:'恶意',commit:true}});page.flush();await tick();assert.equal(page.saved().settings,undefined);
});

test('leaving an untouched inline field cannot overwrite a remote change',async()=>{
  const page=setup();await tick();page.previewEdit('name','未输入的旧内容',true);await tick();assert.equal(page.saved().settings,undefined);
});

test('the preview saves reordered topics without editing the questions',async()=>{
  const page=setup();await tick();
  page.el('new-topic').value='友情';page.el('new-questions').value='友情题';await page.fire('add');
  const reorder=order=>page.events.message({origin:'https://widgets.test',source:page.el('widget-preview').contentWindow,data:{type:'question-preview-topic-order',order}});
  reorder(['友情','','未分类']);await tick();
  assert.deepEqual(page.saved().settings.topicOrder,['友情','','未分类']);
  reorder(['','未分类','友情']);await tick();
  assert.deepEqual(page.saved().settings.topicOrder,['','未分类','友情']);
  reorder(['友情','友情','']);await tick();
  assert.deepEqual(page.saved().settings.topicOrder,['','未分类','友情']);
  assert.deepEqual(page.saved().questions,['旧问题','友情题']);
});

const batchList = page => page.el('batch-existing').children.filter(row => !row.hidden);
const batchText = row => row.children[0];
const batchTopic = row => row.children[1].children[0];
const batchRemove = row => row.children[1].children[1].handlers.click();
function batchPaste(page, text) {
  batchText(batchList(page).at(-1)).handlers.paste({clipboardData:{getData:()=>text},preventDefault(){}});
}

test('the manager stages edits and saves them with distinct pasted questions',async()=>{
  const page=setup();await tick();page.fire('open-batch');
  const item=batchText(batchList(page)[0]);
  assert.equal(item.contentEditable,'plaintext-only');
  item.textContent='改过的问题';item.handlers.input({isComposing:false});
  batchPaste(page,'• 新问题甲\n- 新问题乙\n• 新问题甲');
  assert.deepEqual(page.saved().questions,['旧问题']);
  await page.fire('submit-batch');
  assert.deepEqual(page.saved().questions,['改过的问题','新问题甲','新问题乙']);
  assert.equal(page.saved().questionMeta[0].created_at,'2020-01-01T00:00:00.000Z');
  assert.equal(page.el('batch-dialog').open,false);
});

test('a concurrent edit prevents the entire batch from overwriting or partially appending',async()=>{
  let writes=0;let deck={revision:0,items:[{id:'one',text:'原问题',created_at:'2020-01-01T00:00:00Z'}]};
  const service={load:async()=>JSON.parse(JSON.stringify(deck)),subscribe(){return()=>{};},async change(action,version,{questions}){writes++;deck={revision:deck.revision+1,items:questions.map(q=>({...q,id:q.id||'new-id',created_at:'2020-01-01T00:00:00Z'}))};return{status:'ok',deck};}};
  const page=setup({service});await tick();page.fire('open-batch');const item=batchText(batchList(page)[0]);item.textContent='本机修改';item.handlers.input({isComposing:false});batchPaste(page,'• 待加入的问题');deck.items[0].text='别处修改';deck.revision++;
  await page.fire('submit-batch');assert.equal(writes,0);assert.equal(page.el('batch-dialog').open,true);assert.equal(page.el('batch-retry').hidden,false);assert.equal(item.textContent,'本机修改');await page.fire('batch-retry');assert.deepEqual(deck.items.map(q=>q.text),['本机修改','待加入的问题']);assert.equal(writes,1);
});

test('the unified list continues from its final question and always leaves a blank row',async()=>{
  const page=setup();await tick();page.fire('open-batch');const first=batchText(batchList(page).at(-1));assert.equal(first['data-placeholder'],'继续添加问题…');first.textContent='末尾新增的问题';first.handlers.input({isComposing:false});assert.equal(batchText(batchList(page).at(-1)).textContent,'');first.handlers.keydown({key:'Enter',isComposing:false,preventDefault(){}});const next=batchText(batchList(page).at(-1));next.textContent='再加一个问题';next.handlers.input({isComposing:false});await page.fire('submit-batch');assert.deepEqual(page.saved().questions,['旧问题','末尾新增的问题','再加一个问题']);
});

test('the filtered manager preselects the topic for every pasted question and saves per-question changes',async()=>{
  const page=setup();await tick();
  page.el('new-topic').value='爱情';page.el('new-questions').value='要换主题\n要移除';await page.fire('add');
  const topic=page.rows()[0].children.at(-1);
  topic.value='友情';topic.handlers.change();await tick();
  page.el('dashboard-topic').value='爱情';page.fire('dashboard-topic','change');
  assert.equal(page.rows()[0].hidden,true);
  page.fire('open-batch');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['要换主题','要移除','']);
  assert.equal(batchTopic(batchList(page).at(-1)).value,'爱情');
  batchRemove(batchList(page)[1]);
  batchTopic(batchList(page)[0]).value='友情';
  batchPaste(page,'• 批量新增甲\n- 批量新增乙\n批量新增丙');
  const staged=batchList(page);
  assert.deepEqual(staged.map(row=>batchTopic(row).value),['友情','爱情','爱情','爱情','爱情']);
  batchTopic(staged[3]).value='';
  assert.deepEqual(page.saved().questions,['旧问题','要换主题','要移除']);
  await page.fire('submit-batch');
  assert.deepEqual(page.saved().questions,['旧问题','要换主题','批量新增甲','批量新增乙','批量新增丙']);
  assert.deepEqual(page.saved().questionMeta.map(q=>q.topic),['友情','友情','爱情','爱情','']);
});

test('clicking the backdrop retains the draft until the user saves or discards it',async()=>{
  const page=setup();await tick();page.fire('open-batch');
  batchRemove(batchList(page)[0]);
  await page.fire('submit-batch');
  assert.match(page.el('batch-status').textContent,/1–500 个问题/);
  const dialog=page.el('batch-dialog');
  dialog.getBoundingClientRect=()=>({left:20,right:300,top:20,bottom:400});
  const inside={target:dialog,clientX:40,clientY:40};
  const outside={target:dialog,clientX:10,clientY:40};
  dialog.handlers.pointerdown(inside);dialog.handlers.click(outside);
  assert.equal(dialog.open,true);
  dialog.handlers.pointerdown(outside);dialog.handlers.click(outside);
  assert.equal(dialog.open,false);
  page.fire('open-batch');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['']);
  assert.match(page.el('batch-status').textContent,/已恢复/);
  page.fire('discard-batch');
  page.fire('open-batch');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['旧问题','']);
});

test('changing the manager filter preserves pending changes and updates the blank row topic',async()=>{
  const page=setup();await tick();
  page.el('new-topic').value='友情';page.el('new-questions').value='友情题';await page.fire('add');
  page.fire('open-batch');
  const scope=page.el('batch-scope');
  assert.equal(scope.children[0].textContent,'全部题目');
  scope.value='友情';page.fire('batch-scope','change');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['友情题','']);
  assert.equal(batchTopic(batchList(page).at(-1)).value,'友情');
  batchPaste(page,'新友情题');
  scope.value='未分类';page.fire('batch-scope','change');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['旧问题','']);
  batchRemove(batchList(page)[0]);
  scope.value='友情';page.fire('batch-scope','change');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['友情题','新友情题','']);
  await page.fire('submit-batch');
  assert.deepEqual(page.saved().questions,['友情题','新友情题']);
  assert.deepEqual(page.saved().questionMeta.map(item=>item.topic),['友情','友情']);
});

test('quick choices can be added, edited and removed in their note gallery',async()=>{
  const page=setup();await tick();
  page.fire('open-quick');
  page.el('quick-add').value='早起 or 熬夜\n甜 or 咸';
  await page.fire('quick-add','blur');
  assert.equal(page.el('quick-dialog').open,true);
  assert.equal(page.rows().length,1);
  assert.equal(page.el('open-quick').textContent,'⚡ 快问快答（2）');
  const notes=page.el('quick-grid').children.slice(0,-1);
  assert.equal(notes.length,2);
  const [label,input,remove]=notes[0].children;
  assert.deepEqual(label.children.map(node=>node.textContent),['早起',' or ','熬夜']);
  label.handlers.click();
  assert.equal(input.hidden,false);
  input.value='早睡 or 晚睡';
  input.handlers.input();
  await input.handlers.blur();
  assert.deepEqual(label.children.map(node=>node.textContent),['早睡',' or ','晚睡']);
  await remove.handlers.click();
  assert.equal(notes[0].hidden,true);
  assert.equal(page.el('quick-removal').hidden,false);
  assert.deepEqual(page.saved().questions,['旧问题','早睡 or 晚睡','甜 or 咸']);
  page.fire('undo-quick-removal');
  assert.equal(notes[0].hidden,false);
  await remove.handlers.click();
  page.flush();await tick();
  assert.deepEqual(page.saved().questions,['旧问题','甜 or 咸']);
  assert.equal(page.saved().questionMeta[1].topic,'⚡ 快问快答');
  page.fire('close-quick');
  page.fire('open-batch');
  assert.deepEqual(batchList(page).map(row=>batchText(row).textContent),['旧问题','']);
});

test('the new theme button saves a seventh theme with the next question',async()=>{
  const page=setup();await tick();
  for(let i=0;i<6;i++){
    page.el('new-topic').value='主题'+i;page.el('new-questions').value='问题'+i;
    await page.fire('add');
  }
  assert.equal(page.el('open-topic').disabled,false);
  page.fire('open-topic');
  assert.equal(page.el('topic-dialog').open,true);
  page.el('topic-name').value='成长';page.fire('create-topic');
  assert.equal(page.el('topic-dialog').open,false);
  assert.equal(page.el('new-topic').value,'成长');
  page.el('new-questions').value='成长问题';await page.fire('add');
  assert.equal(page.saved().questions.length,8);
  assert.equal(page.saved().questionMeta.at(-1).topic,'成长');
});

test('each question menu lists every existing theme and can create a theme for that question',async()=>{
 const page=setup();await tick();for(const name of ['爱情','成长']){page.el('new-topic').value=name;page.el('new-questions').value=name+'问题';await page.fire('add');}
 const menu=page.rows()[1].children.at(-1);assert.deepEqual(new Set(menu.children.map(o=>o.value)),new Set(['','成长','爱情','__new__']));
 menu.value='成长';menu.handlers.change();await tick();assert.equal(page.saved().questionMeta[1].topic,'成长');
 menu.value='__new__';menu.handlers.change();assert.equal(page.el('topic-dialog').open,true);page.el('topic-name').value='日常';page.fire('create-topic');await tick();assert.equal(page.saved().questionMeta[1].topic,'日常');assert.equal(page.el('new-topic').value,'');
});
