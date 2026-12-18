import test from "node:test";
import assert from "node:assert/strict";
import {keys,start,act,replay,fork,diary,speech,safeTask,safePlace,examples,role,maxRevisions} from "../web/engine.mjs";
const initial={task:'帮我拿画册',time:'12:00',place:'东门',points:3}, changed={time:'12:30',place:'西门',points:4};
const config={task:true,time:true,place:true,points:true};
const stamp='2026-12-18T10:00:00+08:00';
const newCase=(voice='soft',params={})=>start({...initial,voice,...params},'test-id',stamp);
const evidence=s=>JSON.stringify(diary(s))+' '+s.events.map(e=>speech(s,e)).join(' ');
const banned=/已送达|已付款|已接单|已支付/;
for (const voice of keys) {
 test(voice+' 原提议 → 改约 → 拒绝，切换口吻只改变文字',()=>{
  const s=newCase(voice),r=act(s,'revise',changed),d=act(r,'decline');
  assert.equal(replay(s).state,'open');assert.equal(replay(d).state,'declined');
  assert.deepEqual(replay(d).last,changed);assert.equal(d.events.length,6);
  assert.deepEqual(d.events.map(e=>e.kind),['offer','reply','revise','reply','decline','close']);
  assert.doesNotMatch(evidence(d),banned);assert.match(evidence(d),/拒绝|婉拒/);
  assert.match(diary(d).rows[0].text,/12:00 · 东门 · 3 积分/);
  assert.match(diary(d).rows[1].text,/12:30 · 西门 · 4 积分/);
  const frozen=JSON.stringify(d);
  for(const v of keys){
    assert.equal(diary(d,v).state,'declined');assert.equal(diary(d,v).final,'12:30 · 西门 · 4 积分');
    assert.deepEqual(diary(d,v).rows.flatMap(x=>[x.seq,x.replySeq]),[1,2,3,4,5,6]);
    assert.doesNotMatch(JSON.stringify(diary(d,v,config)),banned);
  }
  assert.equal(JSON.stringify(d),frozen);
  for(const e of d.events) {
    const count=new Set(keys.map(v=>speech(d,e,v))).size;
    assert.equal(count,role(e)==='me'?3:1);
  }
 });
 test(voice+' 复盘仅换结局，接受和送达两次独立动作',()=>{
  const refusal=act(act(newCase(voice),'revise',changed),'decline');
  const pending=act(fork(refusal,'other-id'),'accept');
  assert.deepEqual(pending.events.slice(0,4),refusal.events.slice(0,4));
  assert.equal(replay(refusal).state,'declined');
  assert.equal(replay(pending).state,'accepted');
  assert.match(diary(pending).summary,/待履约/);
  assert.doesNotMatch(evidence(pending),banned);
  const done=act(pending,'delivered');
  assert.equal(replay(done).state,'done');assert.match(diary(done).summary,/已送达/);
  assert.equal(done.events.length,8);
  assert.throws(()=>act(done,'delivered'));assert.throws(()=>act(refusal,'delivered'));
 });
 test(voice+' 阿汐按最早时间提改约，待决定，不能把建议当成接受',()=>{
  const s=newCase(voice,{earliest:'12:24'});
  assert.equal(replay(s).state,'open');assert.equal(replay(s).last.time,'12:24');
  assert.equal(replay(s).first.time,'12:00');assert.match(speech(s,s.events[1]),/12:24/);
  assert.match(diary(s).rows[0].reply,/12:24/);assert.doesNotMatch(evidence(s),banned);
  const revised=act(s,'revise',{...changed,time:'12:05'});
  assert.equal(replay(revised).last.time,'12:24');
  assert.equal(diary(act(revised,'accept')).final,'12:24 · 西门 · 4 积分');
  const available=act(revised,'revise',changed);
  assert.equal(replay(available).last.time,'12:30');
  assert.doesNotMatch(JSON.stringify(diary(available,voice,{...config,time:false})),/12:24|12:00|12:30|12:05/);
 });
}
test("验收样例覆盖三结局，二次改约和历史价格完整",()=>{
 const ds=examples();assert.deepEqual(ds.map(s=>replay(s).state),['done','accepted','declined']);
 assert.deepEqual(replay(ds[1]).proposals.map(e=>e.terms.points),[3,4,5]);
 assert.deepEqual(replay(ds[1]).proposals.map(e=>e.terms.place),['东门','西门','图书馆西门']);
 assert.deepEqual(new Set(ds.map(s=>s.voice)),new Set(keys));
 const amended=act(ds[1],"delivered");
 assert.equal(replay(amended).state,"done");assert.equal(replay(examples()[1]).state,"accepted");
});
test('积分、时间、文字、改约条件及空白边界',()=>{
 for(const points of [0,-1,51,4.5,'4.0','1e1','',null,'03','50 ','零',undefined,Infinity,NaN]){
   assert.throws(()=>newCase("soft",{points}));assert.throws(()=>act(newCase(),'revise',{...changed,points}));
 }
 for(const points of ['1','50',50,1])assert.equal(replay(newCase('crisp',{points})).last.points,Number(points));
 for(const val of ['25:00','00:66','7:1','00:00:00','99:00','',undefined]){
   assert.throws(()=>newCase('soft',{time:val})); if(val)assert.throws(()=>newCase('soft',{earliest:val}));
 }
 for(const obj of [{task:' '},{place:'\n'},{task:'帮'.repeat(41)},{place:'门'.repeat(61)},{place:'已送达'},{task:'已付款'}])assert.throws(()=>newCase('soft',obj));
 assert.throws(()=>act(newCase(),'revise',initial));
 assert.throws(()=>newCase('robot'));assert.throws(()=>act(newCase(),'delivered'));
});
test('禁止重复决定、篡改、越序和无效回复',()=>{
 const s=newCase(),declined=act(s,"decline");
 for(const k of ["accept","decline","revise","delivered","settle"])assert.throws(()=>act(declined,k,changed));
 for(const mutation of [
  x=>x.events.reverse(),x=>x.events[1].seq=12,x=>x.events[1].at='2000-01-01T00:00:00Z',
  x=>x.events[1].terms={...changed},x=>x.events[0].terms.points=1000,x=>x.events.pop(),x=>x.events[0].kind='receipt'
 ]){const copy=structuredClone(s);mutation(copy);assert.throws(()=>replay(copy))}
 let n=s;
 for(let i=1;i<=maxRevisions;i++)n=act(n,'revise',{...changed,points:i});
 assert.throws(()=>act(n,'revise',{...changed,points:20}));
 assert.equal(replay(act(n,'accept')).state,'accepted');
});
test("分享图词典、敏感结构、未知地点、联系方式和四个可选开关",()=>{
 for(const place of ['东门','西门','图书馆南门','南校区图书馆西门外长廊入口旁边长椅','体育馆东门'])assert.equal(safePlace(place),place);
 for(const secret of ['宿舍三号楼一单元305室','测试路12号','虚构家属区二栋','测试楼','V信demo_1600','示意邮箱@example.invalid','图书馆12345678900','图书馆一二三四五六七八九','西门①②③','南校区未知楼','<svg onload="test">']){
  assert.equal(safePlace(secret),'地点已隐藏');assert.equal(safeTask(secret),'一件校园小事');
  const s=newCase('crisp',{task:secret,place:secret});
  const exported=JSON.stringify(diary(s,'crisp',config));
  assert.doesNotMatch(exported,/宿舍|单元|305|demo_16|example|12345678900|svg|示意邮箱/);
 }
 const hidden=JSON.stringify(diary(newCase(),'soft',{time:false,task:false,place:false,points:false}));
 assert.doesNotMatch(hidden,/画册|东门|12:00|3 积分/);
});
test("随机变化的虚构条件重放 180 次，输出均来自最后事件",()=>{
 let seed=1600583;
 const rnd=n=>{seed=(seed*48271)%2147483647;return seed%n};
 for(let i=0;i<180;i++){
  let s=newCase(keys[i%3]),expected;
  const rounds=rnd(7)+1;
  for(let j=0;j<rounds;j++){
   expected={time:`${String(rnd(24)).padStart(2,'0')}:${String(rnd(60)).padStart(2,'0')}`,place:'虚构地标'+i+'-'+j,points:1+rnd(50)};
   s=act(s,'revise',expected);
  }
  const k=rnd(3);s=act(s,k?'accept':'decline');if(k===2)s=act(s,'delivered');
  const restored=JSON.parse(JSON.stringify(s));
  assert.equal(replay(restored).state,['declined','accepted','done'][k]);
  assert.deepEqual(replay(restored).last,expected);assert.equal(diary(restored).final,`${expected.time} · ${expected.place} · ${expected.points} 积分`);
  if(k!==2)assert.doesNotMatch(evidence(restored),banned);
 }
});
