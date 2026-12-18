// 事件是唯一事实来源。话术、日记、图片都由同一段已校验的协商投影得到。
export const voices = {
  crisp: {name:"干练型", title:"先把条件说清楚", line:"先核条件，再等你拍板。", quote:"时间、地点、积分，我逐项核对。", icon:"领结"},
  soft: {name:"温柔型", title:"先问彼此的顾虑", line:"不用着急，我陪你慢慢问。", quote:"先听听对方的安排，再一起选。", icon:"小花"},
  sunny: {name:"活泼型", title:"轻快商量，礼貌收尾", line:"出发咯！有变化随时喊我。", quote:"来试试新点子！没谈成也说谢谢。", icon:"鸭舌帽"}
};
export const labels = {open:"待主人决定", accepted:"已接受 · 待履约", declined:"已拒绝", done:"已送达"};
export const stages = {offer:"最初提议", revise:"改约", reply:"对方回复", accept:"主人接受", decline:"主人拒绝", close:"我的回复", delivered:"主人确认送达", receipt:"对方回应"};
export const keys=Object.keys(voices);
export const otherVoice = v => ({crisp:"soft",soft:"sunny",sunny:"crisp"})[v];
export const role = e => ({offer:"me",revise:"me",reply:"other",accept:"owner",decline:"owner",close:"me",delivered:"owner",receipt:"other"})[e.kind];
export const maxRevisions = 12;
const assert = (ok,msg) => { if(!ok) throw Error(msg) };
const clean = (val,n,label) => {
  assert(typeof val==="string", "请填写"+label);
  const x = val.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,"").trim().replace(/\s+/g," ");
  assert(x && [...x].length<=n, label+"需为 1 至 "+n+" 个字");
  return x;
};
const validTime = t=>typeof t==="string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
const counter=(f,earliest)=>earliest && f.time<earliest ? {...f,time:earliest} : undefined;
const facts = f => {
  const place=clean(f.place,60,"地点");
  assert(validTime(f.time),"请填写有效时间");
  assert((typeof f.points==="string" || typeof f.points==="number") && /^(?:[1-9]|[1-4]\d|50)$/.test(f.points),"每笔限 1 至 50 个虚拟积分，仅限整数");
  assert(!/(?:已送达|已付款|已接单|已接受|已拒绝|待履约|已完成|已支付|已签收)/.test(place),"地点请只填写虚构地标，不要填入结果");
  return {time:f.time, place, points:Number(f.points)};
};
const eq = (a,b) => a.place===b.place && a.time===b.time && a.points===b.points;
const nextId = () => globalThis.crypto.randomUUID();
const now = () => new Date().toISOString();
const add=(events,kind,at,details)=>events.push({seq:events.length+1, at, kind, ...(details?{terms:details}:{})});
export function start({task,time,place,points,voice="soft",partner=otherVoice(voice),earliest=""},id=nextId(),at=now()) {
  const title=clean(task,40,"事项");
  assert(!/(?:已送达|已付款|已接单|已接受|已拒绝|待履约|已完成|已支付|已签收)/.test(title),"请填写要商量的事项，结果由主人确认");
  assert(keys.includes(voice)&&keys.includes(partner),"请选择豚豚的性格");
  assert(earliest==="" || validTime(earliest),"请填写对方最早方便的时间或留空");
  const events=[],first=facts({time,place,points});
  add(events,"offer",at,first);
  add(events,"reply",at,counter(first,earliest));
  const s={v:1,id,voice,partner,earliest,task:title,events}; replay(s); return s;
}
// 在恢复和每次写入时按顺序重放，杜绝越序、覆盖早先提议和非法终态。
export function replay(s) {
  assert(s && s.v===1 && typeof s.id==="string" && /^[a-z0-9-]{1,64}$/i.test(s.id) && Array.isArray(s.events),"记录格式有误");
  assert(keys.includes(s.voice)&&keys.includes(s.partner),"性格记录有误");
  assert(clean(s.task,40,"事项")===s.task,"事项格式有误");
  assert(s.earliest===undefined || s.earliest==="" || validTime(s.earliest),"对方可用时间格式有误");
  const proposals=[];
  let state="new",last=null,decision=null,finish=null,t=-Infinity;
  for(const [i,e] of s.events.entries()) {
    assert(e.seq===i+1 && typeof e.at==="string" && Date.parse(e.at)>=t,"事件顺序有误");
    t=Date.parse(e.at);
    switch(e.kind) {
      case "offer": case "revise":
        assert((e.kind==="offer" && state==="new")||(e.kind==="revise" && state==="open" && proposals.length<=maxRevisions),"不能在此时改约");
        assert(eq(e.terms,facts(e.terms)) && (!last || !eq(last,e.terms)),"请至少修改时间、地点或积分中的一项");
        proposals.push(e); last=e.terms; state="proposed"; break;
      case "reply": {
        assert(state==="proposed","对方回复无对应提议");
        const change=counter(last,s.earliest);
        assert(change ? e.terms && eq(e.terms,change) : !e.terms,"对方改约与可用时间不符");
        if(change) last=e.terms;
        state="open"; break;
      }
      case "accept": case "decline": assert(state==="open","只能在对方回复后决定一次"); decision=e; state="decided"; break;
      case "close": assert(state==="decided","请先由主人决定"); state=decision.kind==="accept"?"accepted":"declined"; break;
      case "delivered": assert(state==="accepted","只有接受后才能确认送达"); finish=e; state="delivering"; break;
      case "receipt": assert(state==="delivering","缺少送达确认"); state="done"; break;
      default: throw Error("未知事件");
    }
  }
  assert(Object.hasOwn(labels,state),"记录不完整");
  return {state, proposals, last, decision, finish, first:proposals[0].terms};
}
export function act(s,kind,data={},at=now()) {
  const {state,proposals,last}=replay(s);
  const events=s.events.slice();
  if(Date.parse(at)<Date.parse(events.at(-1).at)) at=events.at(-1).at;
  if(kind==="revise") {
    assert(state==="open","已经决定，请另开一篇");
    assert(proposals.length<=maxRevisions,"这篇已写满 12 次改约，可以继续做决定");
    const revised=facts(data);
    assert(!eq(last,revised),"请至少修改时间、地点或积分中的一项");
    add(events,kind,at,revised); add(events,"reply",at,counter(revised,s.earliest));
  } else if(kind==="accept" || kind==="decline") {
    assert(state==="open","主人已经做过决定");
    add(events,kind,at); add(events,"close",at);
  } else if(kind==="delivered") {
    assert(state==="accepted","只有接受后才能确认送达");
    add(events,"delivered",at); add(events,"receipt",at);
  } else throw Error("没有这项操作");
  const result={...s,events}; replay(result); return result;
}
// 复盘建立新分支。原协商的全部时间、提议及对话保留，旧结局仍可在日记架查看。
export function fork(s,id=nextId()) {
  const {decision}=replay(s);
  const events=decision?s.events.slice(0,decision.seq-1):s.events.slice();
  return {v:1,id,voice:s.voice,partner:s.partner,earliest:s.earliest||"",task:s.task,events,origin:s.id};
}
export const termLine = f => `${f.time} · ${f.place} · ${f.points} 积分`;
export const changed = (a,b) => [a.time!==b.time?"时间":"", a.place!==b.place?"地点":"",a.points!==b.points?"积分":""].filter(Boolean).join("、");
const wording={
  crisp:{
    offer:(t,x)=>`提议：${t}。条件为 ${x}。请确认可行性。`,
    revise:(t,x,c)=>`调整${c}。以本轮为准：${x}，能配合吗？`,
    reply:(x,i)=>`${i?"更新收到":"核对完毕"}。${x}。可配合，等主人决定。`,
    counter:x=>`时间有冲突。最早可选 ${x.time}，地点和积分不变。请确认。`,
    yes:"结论：接受。按最后一版安排，等实际送达再确认。",
    no:"这次不接受。协商到此结束，谢谢配合。",
    receipt:"送达已核实。本次互助完成。",
    intro:"先列条件，逐一核对。",
    start:"最初拟定", reviseNote:"调整至", replyNote:"对方可配合，等决定。",
    open:"尚未决定，保留最后方案。",accepted:"主人接受，待履约。",declined:"主人拒绝，本次未约成。",done:"主人确认，已送达。"
  },
  soft:{
    offer:(t,x)=>`「${t}」这件事，可以请你搭把手吗？我们约在 ${x}，你觉得合适吗？`,
    revise:(t,x,c)=>`谢谢你愿意协调。${c}有点变化，改成 ${x} 可以吗？不方便也没关系。`,
    reply:(x,i)=>`${i?"改动没关系，我理解":"谢谢你先问我的安排"}。${x}，我这边方便，慢慢等你们决定。`,
    counter:x=>`谢谢你先问我。原来的时间我不太方便，可以稍晚一点，改到 ${x.time} 吗？其他条件都合适。`,
    yes:"谢谢你愿意等。主人接受这个安排啦，等送到后再一起确认。",
    no:"谢谢你的耐心。主人这次婉拒了，不用特意跑一趟，辛苦你啦。",
    receipt:"收到送达确认啦，辛苦你一路照顾。",
    intro:"谢谢你愿意听我慢慢说。",
    start:"我先问了", reviseNote:"我们改到", replyNote:"对方说方便，愿意等。",
    open:"对方愿意等，主人还在考虑。",accepted:"主人接受啦，还待履约。",declined:"主人婉拒了。谢谢对方体谅，这次没约成。",done:"主人确认已送达，心里踏实啦。"
  },
  sunny:{
    offer:(t,x)=>`嗨！一起「${t}」怎么样？${x}。来碰个头吧！`,
    revise:(t,x,c)=>`叮！${c}换个方案！${x}。这回怎么样？`,
    reply:(x,i)=>`${i?"新方案接住啦":"好呀，听到啦"}！${x}。我可以！等你们点头。`,
    counter:x=>`等等，我还赶不过去！${x.time} 就可以啦，地点和积分照旧，怎么样？`,
    yes:"好耶！主人点头啦！先记下约定，送到再打勾。",
    no:"这回先不约啦。谢谢你陪我商量，下次见！",
    receipt:"收到啦！主人确认送达，给这次互助画颗星！",
    intro:"今天的小任务，出发！",
    start:"先约这儿", reviseNote:"换个点子", replyNote:"对方说可以，等点头！",
    open:"再等等！主人还没决定。",accepted:"好耶，主人接受！待履约，先不打勾。",declined:"主人拒绝啦，这回没约成。谢谢，下次见！",done:"主人打勾啦！已送达！"
  }
};
export function speech(s,e,voice=s.voice) {
  const {proposals,decision,last}=replay(s);
  const w=wording[role(e)==="other"?s.partner:voice];
  const prior=[...proposals].reverse().find(p=>p.seq<e.seq);
  switch(e.kind) {
    case "offer": return w.offer(s.task,termLine(e.terms));
    case "revise": return w.revise(s.task,termLine(e.terms),changed(s.events[e.seq-2].terms||prior.terms,e.terms));
    case "reply": return e.terms?w.counter(e.terms):w.reply(termLine(prior.terms),prior.kind==="revise");
    case "accept": return "我接受这份安排，待履约。"+termLine(last);
    case "decline": return "我拒绝这份提议，这次没有约成。"+termLine(last);
    case "close": return decision.kind==="accept"?w.yes:w.no;
    case "delivered": return "我确认已经送达。"+termLine(last);
    case "receipt": return w.receipt;
  }
}
function allWords(value,words) {
  const match = new Uint8Array(value.length+1);
  match[0]=1;
  for(let i=0;i<value.length;i++) if(match[i]) {
    for(const w of words) if(value.startsWith(w,i)) match[i+w.length]=1;
  }
  return !!match[value.length];
}
const publicPlaces = "校园|学校|校区|南校区|北校区|新校区|老校区|中心|第一|第二|第三|东|南|西|北|中|大学|学生|校|体育|综合|主|科技|艺术|音乐|教学|创新|樱花|梧桐|银杏|桂花|湖畔|江边|沿江|滨江|新|旧|市|人文|理工|工程|文科|理科|实验|大学生|文化|公共|食堂|图书馆|操场|体育馆|运动场|自习室|博物馆|美术馆|阅览室|校门|校门口|打印店|书店|咖啡馆|教学楼|活动中心|教学区|报告厅|广场|凉亭|长廊|走廊|连廊|北门|西门|东门|南门|门口|正门|后门|侧门|门外|门内|入口|出口|门前|门边|大厅|服务台|前台|大堂|台阶|台阶旁|树下|雕塑|喷泉|花坛|凉亭|雨棚|站台|公交站|地铁站|车站|路口|长椅|长凳|左侧|右侧|旁边|旁|下|前|外|内|附近|集合点|自习区|一楼|二楼|三楼|·| |的|靠近|对面|处|向|边|小|大".split("|");
const sensitive = /[数零壹贰叁肆伍陆柒捌玖幺两四五六七八九十百千万号室栋单元寝宿房家床座街镇村苑巷弄家院路址联系微电邮住群楼层]/u;
export function safePlace(x) {
  // 独立公共地标词典。优先处理敏感结构，再由动态规划判断能否被完整分词。
  const s=x.normalize("NFKC").trim();
  if(!s || s.length>60 || sensitive.test(s.replace(/教学楼|一楼|二楼|三楼|路口/g,"")) || /[\da-zA-Z@:/\\]/.test(s)) return "地点已隐藏";
  return allWords(s,publicPlaces) && /(门|馆|台|堂|场|书店|凉亭|长椅|楼|中心|站|校区|长廊|路口|花坛|打印店|树下|室)/.test(s) ? s : "地点已隐藏";
}
const publicTasks = "帮忙|帮我|一起|帮同学|去|顺路|替我|给同学|课后|帮|为同学|到|代|顺手|中午|傍晚|晚间|早上|从|图书馆|食堂|校园|在|去|给|取|领|借|带|还|送|拿|买|递|捎|交|归还|转交|传递|打印|换|收|一|两|份|张|本|个|杯|把|袋|盒|的|借阅|午饭|午餐|早饭|早餐|晚饭|晚餐|餐|饭|奶茶|面包|水果|咖啡|饮料|便当|三明治|饭盒|水杯|环保袋|资料|书|书本|笔记|讲义|教材|雨伞|伞|画册|画笔|作业|快递|包裹|海报|信件|信封|明信片|球拍|社团|活动|物料|文件|小册子|纸袋|钥匙|餐盒|球衣|电影票|校园卡|队服|水|羽毛球|英语|复习|打印稿|借书证|绘本|一封|一束|花|校报|照片|地图|图书|课本".split("|");
export function safeTask(x) { return allWords(x,publicTasks)?x:"一件校园小事" }
export function diary(s,voice=s.voice,privacy=null) {
  const {proposals,state,decision,finish,last}=replay(s);
  const w=wording[voice];
  const display=f=>{
    const place=privacy?(privacy.place?safePlace(f.place):"地点已隐藏"):f.place;
    return [(!privacy || privacy.time)?f.time:"时间已隐藏",place,(!privacy||privacy.points)?f.points+" 积分":"积分已隐藏"].join(" · ");
  };
  let rows=proposals.map((p,i)=>({
    seq:p.seq, label:i?"改约 "+i:"最初提议", text:(i?w.reviseNote:w.start)+" "+display(p.terms)+"。",
    replySeq:p.seq+1,reply:s.events[p.seq].terms
      ?"阿汐建议改到 "+(privacy&&!privacy.time?"稍晚的时间":s.events[p.seq].terms.time)+"，其余不变。"
      :w.replyNote,
    delta:i?changed(s.events[p.seq-2].terms||proposals[i-1].terms,p.terms):""
  }));
  if(decision) rows.push({seq:decision.seq,label:"主人决定",text:state==="done"?"主人接受最后提议，等待履约。":w[state],replySeq:decision.seq+1, reply:state==="declined"?"我向对方道谢并结束协商。":"我把决定转告了对方。"});
  if(finish) rows.push({seq:finish.seq,label:"送达确认",text:w.done,replySeq:finish.seq+1,reply:"对方收到送达确认。"});
  return {task:privacy?(privacy.task?safeTask(s.task):"一件校园小事"):s.task,summary:w[state],intro:w.intro,state,rows,final:display(last)};
}
export function examples() {
  const when=(day,h,m)=>`2026-12-${day}T${h}:${m}:00+08:00`;
  let a=start({voice:"soft",task:"帮我归还图书",time:"15:30",place:"图书馆南门",points:3},"demo-book",when(16,"13","50"));
  a=act(a,"accept",{},when(16,"13","52"));
  a=act(a,"delivered",{},when(16,"15","36"));
  let b=start({voice:"crisp",task:"帮忙带午饭",time:"11:40",place:"东门",points:3},"demo-lunch",when(17,"10","00"));
  b=act(b,"revise",{time:"12:10",place:"西门",points:4},when(17,"10","05"));
  b=act(b,"revise",{time:"12:20",place:"图书馆西门",points:5},when(17,"10","09"));
  b=act(b,"accept",{},when(17,"10","10"));
  let c=start({voice:"sunny",task:"送一把雨伞",time:"16:00",place:"操场东门",points:2},"demo-rain",when(18,"09","20"));
  c=act(c,"revise",{time:"16:30",place:"教学楼门口",points:3},when(18,"09","22"));
  c=act(c,"decline",{},when(18,"09","24"));
  return [a,b,c];
}
