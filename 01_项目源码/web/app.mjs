import {voices, labels, keys, stages, role, otherVoice, replay, act, start, fork, speech, diary, examples, termLine, maxRevisions} from './engine.mjs';
import {avatar,landscape,icon} from './art.mjs';
import {makePoster,downloadPoster} from './poster.mjs';
const $=q=>document.querySelector(q);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const day=x=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'}).format(new Date(x));
const fullDate=x=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'}).format(new Date(x));
const stamp=x=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(x));
const now=()=>new Date().toISOString();
let demo=examples(),settingsReady=false;
const key='tuntun16:v1:';
let memory=new Map(),sessions=[],route='new',current,voice='soft',viewVoice='soft',mobileTab='chat',toastTimer;
let localOK=true,available=false,photo,photoGeneration=0,tagline=null;
// 仅读取公共演示模板和性格枚举，私人日记始终保留在浏览器。
try{
  const settings=await (await fetch('/api/settings',{signal:AbortSignal.timeout(2000)})).json();
  if(keys.includes(settings.voice)&&settings.samples.length===demo.length&&
    settings.samples.every((entry,i)=>entry.id===demo[i].id&&replay(entry))){
    demo=settings.samples;voice=settings.voice;settingsReady=true;
  }
}catch{}
const preferences=()=>({task:true,place:true,time:true,points:true});
let privacy=preferences();
const app=$('#app'),modal=$('#modal');
const badge=s=>`<span class="status ${s}">${labels[s]}</span>`;
const pill=(n,x)=>`<span class="smalltag">${icon(n,15)} ${x}</span>`;
function toast(msg,duration=2700) {
  clearTimeout(toastTimer); const t=$('#toast');
  t.textContent=msg;t.classList.add('visible');
  toastTimer=setTimeout(()=>t.classList.remove('visible'),duration);
}
function records(){
  const all=new Map(demo.map(s=>[s.id,s]));
  try {
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(!k?.startsWith(key))continue;
      try {const s=JSON.parse(localStorage.getItem(k)); replay(s); if(key+s.id===k)all.set(s.id,s)}catch{}
    }
  }catch{localOK=false}
  for(const [id,s] of memory) all.set(id,s);
  return [...all.values()];
}
function save(s,before) {
  replay(s);
  try{
    const older=localStorage.getItem(key+s.id);
    if(before && older && JSON.stringify(before)!==older)throw Error('另一页刚更新了这篇日记，请刷新后重试');
    localStorage.setItem(key+s.id,JSON.stringify(s)); memory.delete(s.id);
  }catch(e){
    if(e.message?.startsWith("另一页"))throw e;
    memory.set(s.id,s);localOK=false;toast('浏览器限制保存，这篇仅在当前页面保留',4600);
  }
  sessions=records();
}
const isSample=s=>demo.some(d=>s.id===d.id);
const link=id=>'#view/'+id;
const taskPreset={task:'帮忙带午饭',time:'12:00',place:'东门',points:3,earliest:''};
function fields(f,includeTask=true) {
  return `${includeTask?`<label class="wide">想请对方帮什么忙？<input name="task" id="task" required maxlength="40" autocomplete="off" value="${esc(f.task)}" placeholder="例如，顺路还书"></label>`:''}
    <div class="pair">
    <label>约定时间<input type="time" name="time" id="time" value="${esc(f.time)}" required></label>
    <label>虚拟积分 <small>1–50</small><input type="number" inputmode="numeric" min="1" max="50" name="points" id="points" required value="${esc(f.points)}" placeholder="1–50"></label>
    </div>
    <label class="wide">见面地点<input name="place" id="place" required maxlength="60" autocomplete="off" value="${esc(f.place)}" placeholder="例如，图书馆西门"></label>`;
}
function nav(){
  $('#nav').innerHTML=`<div class="shell navinner">
    <a href="#new" class="brand"><img src="icon.svg" width="39" height="39" alt="">豚豚日记</a>
    <nav><a href="#new" class="${route==='new'?'active':''}">${icon('pen',17)} 新协商</a><a href="#shelf" class="${route==='shelf'?'active':''}">${icon('book',17)} 日记架</a></nav>
    <div class="utility"><span class="localmode"><i></i>${tagline?.ok?'SAIG 寄语 · 本地记录':'本地规则模式'}</span><button class="plain" data-do="help" aria-label="使用说明">${icon("help",20)}<span>使用说明</span></button></div>
  </div>`;
}
const companion=(id,flip=false)=>`<span class="face ${id}">${avatar(id,flip)}</span>`;
function chooseVoice(){
  $('#personalities').innerHTML=keys.map(v=>`<button class="person ${v}" type="button" data-do="voice" data-val="${v}" aria-pressed="${v===voice}">
    <span class="tick">${v===voice?icon('yes',15):''}</span>
    <span class="portrait">${avatar(v,true)}</span>
    <strong>${voices[v].name}</strong><span>${voices[v].title}</span>
  </button>`).join('');
  $('#voice-preview').innerHTML=`<span class="quotes">“</span><span>${voices[voice].line}</span>`;
  $('#hero-art').innerHTML=landscape(voice,otherVoice(voice));
}
function home(){
  app.innerHTML=`<div class="shell">
    <section class="hero">
      <div class="hero-copy">
        <div class="kicker"><b>江城校园</b><span></span>${fullDate(now())}<small class="compact-mode">本地规则</small></div>
        <h1>今天，我替你去商量<span>。</span></h1>
        <p>选一种性格，把小事交给我。<br>每次改约和决定，都记进日记。</p>
      </div>
      <div id="hero-art" aria-hidden="true"></div>
    </section>
    <div class="compose">
      <section class="panel select-voice">
        <div class="row"><h2><span class="step">01</span>选我的性格</h2>
          ${settingsReady?'<button class="link" data-do="defaultVoice">设为本机默认</button>':''}</div>
        <div id="personalities" aria-label="三种性格"></div>
        <div id="voice-preview"></div>
      </section>
      <section class="panel new-task">
        <div class="row"><h2><span class="step">02</span>说说小任务</h2><button class="link" data-do="blank">清空重填</button></div>
        <form id="create">${fields(taskPreset)}
        <label class="optional-time"><span>阿汐最早方便时间 <small>选填</small></span><input id="earliest" name="earliest" type="time" aria-label="阿汐最早方便时间"></label>
        <p role="alert" class="error"></p><button class="primary wide" type="submit">开始协商 ${icon('send')}</button>
        </form>
      </section>
    </div>
    <section class="samples"><div class="row"><h2>翻翻日记样例</h2><a class="link" href="#shelf">全部日记 ${icon('right',16)}</a></div>
      <div class="shelf-grid">${cards(sessions.filter(isSample))}</div>
    </section>
  </div>`;
  chooseVoice();
}
function cards(list) {
  return list.map(s=>{
    const r=replay(s);
    return `<a class="tile ${s.voice}" href="${link(s.id)}">
      <div class="row">${badge(r.state)}<span class="when">${day(s.events[0].at)} · ${voices[s.voice].name}</span></div>
      <h3>${esc(s.task)}</h3>
      <div class="excerpt">${diary(s).summary}</div>
      <div class="tilefoot"><span>${s.events.filter(e=>e.kind==='revise'||(e.kind==='reply'&&e.terms)).length} 次改约 · ${s.events.length} 条记录</span>${icon('right',18)}</div>
      <span class="miniart">${avatar(s.voice)}</span>
    </a>`;
  }).join('');
}
function shelf(){
  const own=sessions.filter(s=>!isSample(s)).sort((a,b)=>Date.parse(b.events.at(-1).at)-Date.parse(a.events.at(-1).at));
  app.innerHTML=`<div class="shell shelf">
    <div class="row shelfhead"><div><h1>我的日记架</h1><p>${localOK?'只保存在当前浏览器，随时回来复盘。':'此浏览器限制保存，仅在本页暂存。'}</p></div><a class="primary" href="#new">${icon('add')} 新协商</a></div>
    <div class="row"><h2>三份样例</h2><button data-do="reset" class="link">${icon('refresh',15)} 恢复样例</button></div>
    <div class="shelf-grid">${cards(sessions.filter(isSample))}</div>
    <div class="row"><h2>自己写的 <small>${own.length} 篇</small></h2></div>
    <div class="shelf-grid">${cards(own)||'<p class="empty">点「新协商」，让豚豚写下第一篇。</p>'}</div>
  </div>`;
}
function chatRows(s,v){
  return s.events.map(e=>{
    const r=role(e),mine=r==='me',owner=r==='owner',vis=mine?v:s.partner;
    return `<article class="message ${r}" id="event-${e.seq}" tabindex="-1">
      ${owner?'':companion(vis,mine)}
      <div><div class="who"><strong>${owner?'主人 · 我':(mine?'小澜':'阿汐')+' · '+voices[vis].name}</strong>
      <small>#${e.seq}　${e.kind==="reply"&&e.terms?"对方改约":stages[e.kind]}　${stamp(e.at)}</small></div>
      <div class="bubble">${esc(speech(s,e,v))}</div></div>
    </article>`;
  }).join('');
}
function decisions(s,r) {
  const last=termLine(r.last);
  return `<div class="decision" id="decision">
    <div class="summary"><span>${r.state==='declined'?'最后提议':r.state==='open'?(s.events.at(-1).terms?'阿汐建议':'请主人决定'):'确认方案'}</span><strong>${esc(last)}</strong></div>
    <div class="actions">
     ${r.state==='open'?`
     <button data-do="revise" class="light" ${r.proposals.length>maxRevisions?'disabled':''}>${icon('pen',17)} 改约</button>
     <button data-do="decline" class="negative">${icon('no')} 拒绝</button>
     <button data-do="accept" class="primary">${icon('yes')} 接受</button>`:
     `<button class="light" data-do="fork">${icon('swap',17)} 换个决定</button>
     ${r.state==='accepted'?'<button class="primary" data-do="delivered">'+icon('yes',17)+' 确认已送达</button>':'<a class="primary" href="#new">'+icon('add',17)+' 新协商</a>'}`}
    </div>
    ${r.state==='open' && r.proposals.length>maxRevisions?'<small>已写满 12 次改约，请接受或拒绝。</small>':''}
    ${s.origin?'<small>这是一篇新的复盘，原结局已保留在日记架。</small>':''}
  </div>`;
}
function pageDiary(s,v){
  const d=diary(s,v);
  return `<div class="paper-heading">
    <div><div class="pdate">${fullDate(s.events[0].at)}</div><h2>豚豚日记</h2></div>
    <div class="seal">${avatar(v)}<span>${voices[v].name}</span></div>
    </div>
    <h3>${esc(d.task)}</h3>
    <div class="preface">${esc(tagline?.ok?tagline.text:d.intro)}<button data-do="model" class="inklink">${icon('star',16)} ${tagline?.ok?'SAIG 寄语':'换句寄语'}</button></div>
    ${tagline&&!tagline.ok?'<div class="warn">'+esc(tagline.reason)+'，保留本地原句。</div>':''}
    <div class="notes">
    ${d.rows.map(r=>`<div class="entry">
      <button data-do="trace" data-val="${r.seq}" class="origin" title="定位到第 ${r.seq} 条协商记录">
        <b>${r.label}<span>${r.delta?'改了'+r.delta:''}</span></b><em>#${r.seq} ↗</em>
        <span>${esc(r.text)}</span>
      </button>
      <button class="answer" data-do="trace" data-val="${r.replySeq}">${r.reply}<em>#${r.replySeq} ↗</em></button>
      </div>`).join('')}
    </div>
    <div class="ending ${d.state}"><b>${labels[d.state]}</b><span>${d.state==='open'?d.summary:'最后提议 · '+esc(d.final)}</span></div>
    <div class="shareactions"><button class="light" data-do="preview">${icon('picture')} 分享图预览</button><button class="primary" data-do="save">${icon('save')} 一键保存 PNG</button></div>
    <div class="notefoot">${icon('shield',15)} 保存前自动隐藏联系方式、私密地点与未知事项</div>`;
}
function renderSession(scroll=true) {
  const s=current,r=replay(s),v=viewVoice;
  app.innerHTML=`<div class="shell session ${mobileTab==='chat'?'show-chat':'show-notes'}">
    <div class="row session-head"><div class="session-title"><a class="back" href="#shelf" aria-label="返回日记架">${icon('back',20)}</a>
      <div><small>${isSample(s)?'日记样例':'我的协商'}　/　${r.proposals.length} 轮 · ${s.events.length} 条记录</small><h1>${esc(s.task)}</h1></div>
      ${badge(r.state)}</div>
      <button class="light" data-do="compare">${icon('stack')} 三种性格对照</button>
    </div>
    <div class="switchbar"><span>小澜的语气</span>
      ${keys.map(k=>`<button class="voice-tab ${k}" data-do="switch" data-val="${k}" aria-pressed="${v===k}">${avatar(k)} ${voices[k].name}</button>`).join('')}
      <small>${s.voice===v?'原始性格':'语气预览 · 原始为'+voices[s.voice].name}　·　切换不改事实</small>
    </div>
    <div class="compact-mode session-mode">${tagline?.ok?'SAIG 寄语 · 本地记录':'本地规则模式'}</div><div class="mobile-tabs"><button class="${mobileTab==='chat'?'active':''}" data-do="chat">${icon('chat')} 协商记录</button><button class="${mobileTab==='notes'?'active':''}" data-do="notes">${icon('book')} 日记与分享</button></div>
    <div class="workgrid">
      <section class="panel conversation">
        <div class="row chat-head"><h2>${icon('chat',19)} 双豚豚协商</h2><small>${fullDate(s.events[0].at)} · 北京时间</small></div>
        <div class="chat-rows" id="chat-rows">${chatRows(s,v)}</div>
        ${decisions(s,r)}
      </section>
      <section class="panel paper">
       <div class="paper-scroll">${pageDiary(s,v)}</div>
      </section>
    </div>
  </div>`;
  if(scroll) {const list=$('#chat-rows');list.scrollTop=list.scrollHeight;const notes=$('.notes');notes.scrollTop=notes.scrollHeight}
  nav();
}
function routeNow(){
  sessions=records();closeModal();tagline=null;privacy=preferences();mobileTab="chat";
  const [p,id]=location.hash.slice(1).split('/');
  current=sessions.find(s=>s.id===id);
  route=p==='view' && current?'view':p==='shelf'?'shelf':'new';
  nav();
  if(route==='new') home();
  else if(route==='shelf') shelf();
  else { viewVoice=current.voice;renderSession() }
  window.scrollTo({top:0});
}
function openModal(title,html,kind='') {
  modal.className=kind;
  modal.innerHTML=`<div class="row dialog-head"><h2 id="modal-title">${title}</h2><button class="close" data-do="close" aria-label="关闭">${icon('no',22)}</button></div>${html}`;
  if(!modal.open)modal.showModal();
}
function closeModal(){if(modal.open)modal.close();photoGeneration++;photo=null}
function compare(){
  const s=current;
  const lines=s.events.filter(e=>role(e)==='me');
  openModal('同一段协商，三种说法',`<p>只换小澜的语气。阿汐的回复、主人决定和每一版条件保持相同。</p>
   <div class="matrix">${keys.map(v=>`<article class="column ${v}">
    <div class="row"><h3>${voices[v].name}</h3>${companion(v)}</div>
    ${lines.map(e=>`<div><small>#${e.seq}　${stages[e.kind]}</small><p>${esc(speech(s,e,v))}</p></div>`).join('')}
    <div class="last-note"><small>日记收尾</small><p>${diary(s,v).summary}</p></div>
    <button class="light wide" data-do="switch" data-val="${v}">查看${voices[v].name} ${icon('right',15)}</button>
   </article>`).join('')}</div>`,'big');
}
function update(kind,data) {
  const next=act(current,kind,data);save(next,current);current=next;tagline=null;closeModal();renderSession();
  toast(({decline:'已拒绝，日记保留最后提议。',accept:'已接受，仍待履约。',delivered:'已记录主人确认送达。',revise:'改约已记录，阿汐给出了新回复。'})[kind]);
}
function trace(seq) {
  if(mobileTab!=='chat') {mobileTab='chat';renderSession(false)}
  const row=$('#event-'+seq);
  document.querySelectorAll('.marked').forEach(el=>el.classList.remove('marked'));
  row.classList.add('marked');row.focus({preventScroll:true});
  row.scrollIntoView({block:'nearest',behavior:'smooth'});
  toast('已定位到 #'+seq+' · '+stages[current.events[seq-1].kind]);
}
function help(){
  openModal("使用说明",`<div class="help">
    <h3>先认识两只小江豚</h3><p>小澜代表你，阿汐代表另一位虚构同学。先选小澜的性格，填写校园小事、时间、地点与 1–50 个虚拟积分。</p>
    <h3>从提议到决定</h3><p>选填阿汐最早方便时间，如约得太早，阿汐会主动提出新时间。看阿汐的回复，点「改约」可调整最多 12 次。由主人接受或拒绝，接受后要另按「确认已送达」才算完成。点「换个决定」生成复盘，保留原篇。</p>
    <h3>每句话都能核对</h3><p>在日记里点任一句带编号的记录，定位原话。点「三种性格对照」看同一事实的不同表达。原性格始终保留。</p>
    <h3>只分享想留下的部分</h3><p>默认仅本机规则。可单次授权 SAIG 生成一句寄语，事实和图片均不使用该句。PNG 只保留词典内的校园事项和公共地标，其他内容自动隐藏。请勿录入真实隐私。</p>
    <p>日记仅存此浏览器。恢复样例只重建示例，不删除个人记录。图为 AI 辅助生成的原创示意，仅用于本题。</p></div>`);
}
async function makePreview(){
  const token=++photoGeneration;photo=null;
  const target=$('#poster');
  if(!target)return;
  $('#download').disabled=true;
  const item=await makePoster(current,viewVoice,{...privacy});
  if(token!==photoGeneration||!modal.open)return;
  photo=item;target.replaceChildren(item.canvas);
  $('#dimensions').textContent=`${item.canvas.width} × ${item.canvas.height} 像素 · PNG`;
  $('#download').disabled=false;
}
async function showPreview(){
  openModal('分享图预览',`<div class="poster-wrap">
    <div id="poster">正在本地排版…</div>
    <div class="choices"><h3>留下哪些细节？</h3>
      <p>画面只保留可识别的校园事项和公共地标。联系方式、精确住址及未识别的描述会自动隐藏。</p>
      ${Object.entries({task:"校园事项",place:"公共地标",time:"约定时间",points:"虚拟积分"}).map(([k,x])=>`<label><input type="checkbox" data-privacy="${k}" ${privacy[k]?'checked':''}>${x}</label>`).join('')}
      <p id="dimensions"></p>
      <button class="primary wide" id="download" data-do="download" disabled>${icon('save')} 保存 PNG</button>
      <small>只保存到本机，不发送给任何人。</small>
    </div>
  </div>`,'preview');
  await makePreview();
}
async function requestModel(){
  const s=current,v=viewVoice;
  const b=$('#consent-request');b.disabled=true;b.textContent="正在获取寄语…";
  let result;
  try {
    const res=await fetch('/api/phrase',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({voice:v,state:replay(s).state,consent:true}),signal:AbortSignal.timeout(12500)});
    result=await res.json();
  }catch{result={ok:false,code:'TIMEOUT'}}
  if(!modal.open || $('#consent-request')!==b || s!==current||v!==viewVoice)return;
  tagline=result.ok?result:{ok:false,reason:({CONFLICT:"寄语含不适合的事实或风格",TIMEOUT:"模型超时",BUSY:"模型忙",HTTP_429:"模型限流"})[result.code]||"模型不可用"};
  closeModal();renderSession();
}
document.addEventListener('change',e=>{
  const k=e.target.dataset.privacy;
  if(k && Object.hasOwn(privacy,k)){privacy[k]=e.target.checked;makePreview().catch(()=>{$('#poster').textContent='图片生成失败，请使用新版 Chrome 或 Edge。'})}
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();const f=ev.target;const data=Object.fromEntries(new FormData(f));
  try {
    if(f.id==='create') {const s=start({...data,voice});save(s);location.hash=link(s.id)}
    if(f.id==='edit')update('revise',data);
  }catch(e){f.querySelector('.error').textContent=e.message}
});
document.addEventListener('click',async ev=>{
  const node=ev.target.closest('[data-do]');if(!node||node.disabled)return;
  const a=node.dataset.do,v=node.dataset.val;
  try {
    if(a==='voice'){voice=v;chooseVoice();$('#personalities [aria-pressed=true]').focus({preventScroll:true})}
    if(a==='defaultVoice'){
      const choice=voice;
      node.disabled=true;
      try{
        const r=await fetch('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({voice:choice}),signal:AbortSignal.timeout(5000)});
        if(!r.ok)throw Error();
        toast('本机默认性格已设为'+voices[choice].name);
      }catch{toast('未能保存默认性格，请检查本机服务后重试。')}
      finally{node.disabled=false}
    }
    if(a==='blank'){
      const form=$('#create');const clear=node.textContent==='清空重填';
      for(const k of Object.keys(taskPreset)) form.elements[k].value=clear?'':taskPreset[k];
      node.textContent=clear?'填入示例':'清空重填';$('#task').focus();
    }
    if(a==='help') help();
    if(a==='close')closeModal();
    if(a==='compare') compare();
    if(a==='switch'){viewVoice=v;tagline=null;closeModal();renderSession()}
    if(a==='chat'||a==='notes'){mobileTab=a;renderSession();$('.mobile-tabs').scrollIntoView({block:'nearest'})}
    if(a==='trace')trace(Number(v));
    if(a==='revise'){
      const r=replay(current);
      openModal('提出改约',`<p>上一版　${esc(termLine(r.last))}</p><form id="edit">${fields(r.last,false)}
        <p class="error" role="alert"></p>
        <button class="primary wide" type="submit">发送改约 ${icon('send')}</button></form>`);
    }
    if(['accept','decline'].includes(a))update(a);
    if(a==='delivered')openModal('确认已经送达？',`<p>请仅在虚拟场景确实完成后确认。本次约定为 ${esc(termLine(replay(current).last))}。</p><div class="actions"><button class="light" data-do="close">仍待履约</button><button class="primary" data-do="confirm">确认送达</button></div>`);
    if(a==='confirm') update('delivered');
    if(a==='fork'){const s=fork(current);save(s);location.hash=link(s.id);toast('原日记已保留，请在复盘中重新决定。')}
    if(a==='preview')await showPreview();
    if(a==='save'){
      node.disabled=true;try{const result=await makePoster(current,viewVoice,{...privacy});downloadPoster(result);toast('已生成脱敏 PNG，请查看浏览器下载。')}finally{node.disabled=false}
    }
    if(a==='download'&&photo){downloadPoster(photo);$('#dimensions').textContent='已生成 PNG，请查看浏览器下载。'}
    if(a==='reset'){for(const s of demo){try{localStorage.removeItem(key+s.id)}catch{}memory.delete(s.id)}sessions=records();shelf();toast('已恢复 3 份样例，自己的日记不变。')}
    if(a==='model')openModal('日记寄语',`<p>默认按本地性格写寄语。可在现场允许且有比赛免费额度时，仅发送「${voices[viewVoice].name}」「${labels[replay(current).state]}」两个标签，请 SAIG 写一句感想。不发送自填内容，寄语不写入事实或分享图。</p>
      ${available?'<button id="consent-request" class="primary wide" data-do="model-ok">授权本次使用比赛免费额度</button>':'<p class="warn">当前未检测到比赛适配器，保留本地寄语。</p>'}
      <button class="plain wide" data-do="local">使用本地寄语</button>`);
    if(a==='model-ok') await requestModel();
    if(a==='local'){tagline=null;closeModal();renderSession()}
  }catch(err){if(modal.open){let warn=modal.querySelector('.error');if(!warn){warn=document.createElement('p');warn.className='error';modal.append(warn)}warn.textContent=err.message}else toast(err.message,4200)}
});
modal.addEventListener('click',ev=>{if(ev.target===modal){const r=modal.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)closeModal()}});
window.addEventListener('hashchange',routeNow);
window.addEventListener('storage',e=>{if(e.key?.startsWith(key)&&route!=='new'&&!modal.open)routeNow()});
routeNow();
fetch('/api/status').then(r=>r.json()).then(s=>{available=s.available}).catch(()=>{});

