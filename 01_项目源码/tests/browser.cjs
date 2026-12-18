// 可选的 Playwright 验证。使用独立上下文，不会打开日常 Chrome 配置。
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const base=process.env.TUNTUN_URL||'http://127.0.0.1:8016/';
const target=new URL(base);
if(!['127.0.0.1','localhost'].includes(target.hostname)||target.protocol!=='http:')throw Error('仅限本地测试地址');
const dir=process.env.TUNTUN_EVIDENCE;
if(dir)fs.mkdirSync(dir,{recursive:true});
const record={started:new Date().toISOString(),os:os.version()+' '+os.release(),node:process.version,playwright:require('playwright/package.json').version,engine:'',cases:[],downloads:[],errors:[],unexpectedOrigins:[]};
const action=(p,a,v)=>p.locator('[data-do="'+a+'"]'+(v?'[data-val="'+v+'"]':'')).first().click();
const msg=(p,q)=>p.locator(q).innerText();
async function input(p,data){for(const [k,v] of Object.entries(data))await p.locator('#'+k).fill(String(v))}
async function clipping(p,name){
 const out=await p.evaluate(()=>({width:innerWidth,page:document.documentElement.scrollWidth,
  clip:[...document.querySelectorAll('button:not(.origin):not(.answer),.summary,.decision,.session-title,.paper-scroll,.panel,.bubble,.tile,.kicker,.message,.form,.notes,.entry,dialog[open]')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+2).map(x=>x.className)}));
 assert.ok(out.page<=out.width,name+': 页面超宽 '+JSON.stringify(out));assert.equal(out.clip.length,0,name+': 组件超宽 '+JSON.stringify(out));
}
async function opened(browser,width,height,phone=false){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,acceptDownloads:true,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
 // 只读核对传给 Canvas 的文字及边界，保持原生绘制和 PNG 文件输出。
 await ctx.addInitScript(()=>{
   const native=CanvasRenderingContext2D.prototype.fillText;
   window._drawLog=[];
   CanvasRenderingContext2D.prototype.fillText=function(str,x,y,...rest){
     const w=this.measureText(str).width;
     const l=x-(this.textAlign==='right'?w:this.textAlign==='center'?w/2:0);
     window._drawLog.push({str,l,r:l+w,y,w:this.canvas.width,h:this.canvas.height});
     return native.call(this,str,x,y,...rest);
   };
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>record.errors.push(e.message));
 p.on('request',req=>{if(req.url().startsWith('http') && new URL(req.url()).origin!==target.origin)record.unexpectedOrigins.push(new URL(req.url()).origin)});
 await p.goto(base);await p.waitForSelector('#create');
 return p;
}
async function download(p,name,via='save'){
 if(via==='save')await p.evaluate(()=>window._drawLog=[]);
 const dl=p.waitForEvent('download');
 await action(p,via);
 const file=await dl;
 const b=fs.readFileSync(await file.path());
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);
 assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 assert.equal(w,1080);assert.ok(h>=1400&&h<=10000);
 const log=await p.evaluate(()=>window._drawLog);
 assert.ok(log.length>=10);
 const out=log.filter(x=>x.l<0||x.r>x.w||x.y<0||x.y>x.h);
 assert.deepEqual(out,[],name+' 绘制越界');
 const text=log.map(x=>x.str).join('');
 assert.match(text,/AI 辅助生成/);
 record.downloads.push({name,width:w,height:h,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex'),text});
 if(dir)fs.writeFileSync(path.join(dir,name+'.png'),b);
 return text;
}
async function standard(browser,v,width,height) {
 const phone=width<=760,p=await opened(browser,width,height,phone);
 const showNotes=async()=>{if(phone)await action(p,'notes')};
 const chat=async()=>{if(phone)await action(p,'chat')};
 try{
  await clipping(p,'新协商');
  await action(p,'voice',v);await action(p,'blank');
  await input(p,{task:'帮我带午餐',place:'东门',time:'12:00',points:3});
  await p.click('#create button[type=submit]');await p.waitForSelector('#event-2');
  assert.match(await msg(p,'#event-1'),/东门/);
  await action(p,'revise');await p.click('#edit button[type=submit]');assert.match(await msg(p,'#edit .error'),/至少修改/);
  await input(p,{time:'12:30',place:'西门',points:4});
  await p.click('#edit button[type=submit]');await p.waitForSelector('#event-4');
  await action(p,'decline');await p.waitForSelector('#event-6');
  const id=p.url().split('/').at(-1);
  assert.equal(await p.locator('.message').count(),6);
  await clipping(p,"拒绝");
  await showNotes();
  const d=await msg(p,'.paper');
  assert.match(d,/12:00 · 东门 · 3 积分/);assert.match(d,/12:30 · 西门 · 4 积分/);assert.doesNotMatch(d,/已送达|已付款|已接单/);
  await clipping(p,'日记');
  const dropped=await download(p,v+'-declined');
  assert.match(dropped,/拒绝|婉拒/);assert.doesNotMatch(dropped,/已送达|已付款|已接单/);assert.match(dropped,/12:30 · 西门 · 4 积分/);
  await action(p,'trace','3');await p.waitForSelector('#event-3.marked');
  await action(p,'compare');assert.equal(await p.locator('.matrix .column').count(),3);await action(p,'close');
  await p.reload();await p.waitForSelector('#event-6');assert.match(await msg(p,'.status'),/已拒绝/);
  await action(p,'fork');await p.waitForSelector('[data-do=accept]');
  await action(p,'accept');await showNotes();
  const accepted=await download(p,v+'-accepted');
  assert.match(accepted,/待履约/);assert.doesNotMatch(accepted,/已送达|已付款|已接单/);
  assert.match(accepted,/12:30 · 西门 · 4 积分/);
  const originals=await p.evaluate(id=>[JSON.parse(localStorage.getItem('tuntun16:v1:'+id)),JSON.parse(localStorage.getItem('tuntun16:v1:'+location.hash.split('/').at(-1)))],id);
  assert.deepEqual(originals[0].events.slice(0,4),originals[1].events.slice(0,4));
  assert.equal(originals[0].events[4].kind,'decline');assert.equal(originals[1].events[4].kind,'accept');
  await chat();await action(p,'delivered');await action(p,'confirm');await showNotes();
  const done=await download(p,v+'-done');assert.match(done,/已送达/);
  await p.click('nav a[href="#shelf"]');await p.waitForSelector('.shelf');
  await clipping(p,'日记架');
  assert.equal(await p.locator('.shelf .tile').count(),5);
  await p.click('a[href="#view/demo-lunch"]');await action(p,'delivered');await action(p,'confirm');
  await p.click('nav a[href="#shelf"]');await action(p,'reset');
  assert.equal(await p.locator('.shelf .tile').count(),5);
  assert.match(await msg(p,'a[href="#view/demo-lunch"]'),/待履约/);
  assert.match(await msg(p,'a[href="#view/'+id+'"]'),/已拒绝/);
  record.cases.push({case:'三种性格 · '+v,width,height,against:'原提议和改约、语气对照、点击追溯、拒绝、刷新、分支接受、确认送达、样例重置',result:'通过'});
 }finally{await p.context().close()}
}
async function privacyAndConflict(browser) {
 const p=await opened(browser,390,844,true);
 try{
  await input(p,{task:'测试昵称 user@example.invalid',place:'测试宿舍三栋404室 00000000000',time:'13:00',points:50,earliest:'14:10'});
  await p.click('#create button[type=submit]');await p.waitForSelector('#event-2');
  assert.match(await msg(p,'#event-2'),/14:10/);assert.match(await msg(p,'.status'),/待主人决定/);
  await action(p,'accept');await action(p,'notes');
  assert.match(await msg(p,'.paper'),/404室/);
  const res=await download(p,'private');
  assert.match(res,/地点已隐藏/);assert.match(res,/一件校园小事/);
  assert.match(res,/14:10/);assert.match(res,/50 积分/);
  assert.doesNotMatch(res,/测试|example|404|00000|已送达/);
  await action(p,'preview');await p.waitForSelector('canvas');
  for(const k of ['task','place','time','points']){
   await p.evaluate(()=>window._drawLog=[]);await p.uncheck('[data-privacy="'+k+'"]');
   await p.waitForSelector('#download:enabled');
  }
  const suppressed=await download(p,'strict','download');
  assert.doesNotMatch(suppressed,/14:10|13:00|50 积分|404|example/);
  assert.match(suppressed,/待履约/);
  await action(p,'close');
  const number=p.url().split('/').at(-1);
  await p.click('nav a[href="#shelf"]');
  assert.match(await msg(p,'a[href="#view/'+number+'"]'),/1 次改约 · 4 条记录/);
  record.cases.push({case:'对方主动改约与隐私开关',width:390,height:844,against:'虚构邮箱、宿舍、数字，13:00 改 14:10，50 积分，关闭全部明细',result:'通过'});
 }finally{await p.context().close()}
}
async function longTest(browser){
 const p=await opened(browser,360,800,true);
 try{
  const verylong='南校区图书馆西门外长廊入口旁边长椅'.repeat(3);
  await input(p,{task:'帮我带午餐'.repeat(7),place:verylong,points:50});
  await p.click('#create button[type=submit]');await p.waitForSelector('#event-2');
  await clipping(p,'长地点');
  for(let i=0;i<12;i++){
   await action(p,'revise');await input(p,{points:i+1});await p.click('#edit button[type=submit]');await p.waitForSelector('#event-'+(4+i*2));
  }
  assert.ok(await p.isDisabled('[data-do=revise]'));
  await action(p,'decline');await action(p,'notes');await clipping(p,"长日记");
  const long=await download(p,'long');
  assert.match(long,/改约 12/);assert.match(long,/已拒绝/);assert.match(long,/长廊/);
  record.cases.push({case:'长文本及 12 次改约',width:360,height:800,against:'35 字事项、51 字地标、多行换行、12 次改约后仍可决定',result:'通过',placeLength:verylong.length});
 }finally{await p.context().close()}
}
async function timeoutMock(browser){
 const p=await opened(browser,1280,900);
 try{
  const payload=[];
  await p.route('**/api/status',r=>r.fulfill({json:{available:true}}));
  await p.route('**/api/phrase',r=>{payload.push(r.request().postDataJSON());return r.fulfill({json:{ok:false,code:'TIMEOUT'}})});
  await p.reload({waitUntil:'networkidle'});await p.click('#create button[type=submit]');await p.waitForSelector('#event-2');
  await action(p,'model');assert.equal(payload.length,0);
  await action(p,'model-ok');await p.waitForSelector('.paper .warn');
  assert.deepEqual(payload,[{voice:'soft',state:'open',consent:true}]);assert.match(await msg(p,'.paper .warn'),/超时/);
  await action(p,'decline');assert.match(await msg(p,'.paper'),/已拒绝/);
  record.cases.push({case:'模拟模型超时，不外联',against:'拦截本地请求，检查只含性格、状态、授权三个字段。模拟 TIMEOUT 后继续决定',result:'通过'});
 }finally{await p.context().close()}
}
async function inspectServer(){
 const api=new URL('/api/phrase',base);
 for(const body of [{voice:'soft',consent:false,state:'open'},{voice:'soft',consent:true,state:'open',content:'blocked'},{voice:'crisp',consent:true,state:'unknown'}]){
  const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',Origin:target.origin},body:JSON.stringify(body)});
  assert.equal(r.status,400);
 }
 assert.equal((await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})).status,403);
 for(const rel of ['server.cjs','saig_bridge.py','tests/engine.test.mjs'])assert.equal((await fetch(new URL(rel,base))).status,404);
 record.cases.push({case:'本机服务边界',against:'错误授权、额外字段、错误状态拒绝，跨站拒绝，非公开文件不可读',result:'通过'});
}
(async()=>{
 await inspectServer();
 const browser=await chromium.launch({headless:true,channel:process.env.TUNTUN_BROWSER||'chrome'});
 record.engine=browser.version();
 try{
   for(const [v,w,h]of [['crisp',1440,1080],['soft',390,844],['sunny',320,750]])await standard(browser,v,w,h);
   await privacyAndConflict(browser);await longTest(browser);await timeoutMock(browser);
   assert.deepEqual(record.errors,[]);assert.deepEqual(record.unexpectedOrigins,[]);
   record.result='通过';console.log(record.cases);console.log('本机浏览器实际下载',record.downloads.length,'张 PNG');
 }finally{
   record.ended=new Date().toISOString();
   if(dir)fs.writeFileSync(path.join(dir,'browser.json'),JSON.stringify(record,null,2)+'\n','utf8');
   await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
