import {landscape} from './art.mjs';
import {diary,voices,labels} from './engine.mjs';
const W=1080;
const ink='#173f47',muted='#426565',teal='#146b61',paper='#fffdf3';
const face='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
const font=(size,bold=false)=>`${bold?700:400} ${size}px ${face}`;
function wrap(ctx,text,max,fontSpec) {
  ctx.font=fontSpec;
  const lines=[];let part='';
  for(const ch of text){
    if(part&&ctx.measureText(part+ch).width>max){
      if(/[。，、！·？）]/.test(ch)&&part.length>1){const prior=[...part];const last=prior.pop();lines.push(prior.join(""));part=last+ch}
      else {lines.push(part.trim());part=ch.trimStart()}
    }else part+=ch;
  }
  if(part)lines.push(part.trim());
  // 末行太短时向前平衡。数字、时间和“积分”尽量保持在同一行。
  if(lines.length>1){
    const prev=lines.at(-2), tail=lines.at(-1);
    const both=prev+tail;
    if(tail.length<=4 || /^(?:分。|。|积分。|·)/.test(tail)){
      const candidates=[];
      for(let i=3;i<both.length-3;i++){
        const a=both.slice(0,i).trimEnd(),b=both.slice(i).trimStart();
        if(!a || !b || /^[。，、！·？：）:分]/.test(b) || /\d[:\d]?$/.test(a)&&/^[:\d]/.test(b))continue;
        const w1=ctx.measureText(a).width,w2=ctx.measureText(b).width;
        if(Math.max(w1,w2)<=max)candidates.push([Math.abs(w1-w2)+(/[·，。？]/.test(a.at(-1))?0:145),a,b]);
      }
      if(candidates.length){const [,a,b]=candidates.sort((x,y)=>x[0]-y[0])[0];lines.splice(-2,2,a,b)}
    }
  }
  return lines;
}
async function artImage(v,b){
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(landscape(v,b));
  await img.decode();return img;
}
export async function makePoster(s,v,preferences) {
  const [scene]=await Promise.all([artImage(v,s.partner),document.fonts.ready]);
  const d=diary(s,v,preferences);
  const canvas=document.createElement('canvas');
  canvas.width=W;
  const c=canvas.getContext('2d',{alpha:false});
  const task=wrap(c,d.task,902,font(64,true));
  const rows=d.rows.map(r=>({...r,lines:wrap(c,r.text,712,font(38,true))}));
  const last=d.state==="open"?d.summary:"最后提议 · "+d.final;
  const lines=wrap(c,last,846,font(37,true));
  const introY=456+task.length*79;
  let y=introY+96;
  for(const r of rows){r.top=y; y+=r.lines.length*56+100}
  const resultY=y+20,resultH=100+lines.length*54;
  const height=Math.max(1410,resultY+resultH+168);
  if(height>10000)throw Error('内容过长，请在预览里关闭部分细节后保存。');
  canvas.height=height;canvas.setAttribute("aria-label","脱敏分享图，"+d.task+"，"+labels[d.state]);
  const box=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
  const text=(t,x,y,f,col=ink,align='left')=>{c.fillStyle=col;c.font=f;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y)};
  const line=(x,y,x1,y1,col,width=2,dashes=[])=>{c.beginPath();c.setLineDash(dashes);c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle=col;c.lineWidth=width;c.stroke();c.setLineDash([])};
  c.fillStyle=paper;c.fillRect(0,0,W,height);
  c.fillStyle='#e3f3e4';c.fillRect(0,0,W,390);
  c.fillStyle='#278d8b';c.fillRect(0,331,W,57);
  c.drawImage(scene,271,28,847,367);
  const fade=c.createLinearGradient(236,0,487,0);fade.addColorStop(0,'#e3f3e4');fade.addColorStop(1,'rgba(227,243,228,0)');
  c.fillStyle=fade;c.fillRect(0,0,500,397);
  text("豚豚日记",66,96,font(60,true),teal);
  const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'}).format(new Date(s.events[0].at));
  text(date,70,178,font(31,true),muted);
  box(68,225,216,66,33,'#ffffff');
  text("小澜 · "+voices[v].name,176,257,font(27,true),teal,'center');
  box(0,340,W,height-340,49,paper);
  task.forEach((t,i)=>text(t,74,430+i*79,font(64,true)));
  text(d.intro,78,introY-16,font(35),muted);
  line(78,introY+37,1002,introY+37,'#b9cfc2',2,[11,10]);
  for(const r of rows) {
    const y=r.top;
    box(74,y-23,181,56,20,r.label==='主人决定'?'#ffdea6':'#d9f2e8');
    text(r.label,164,y+4,font(31,true),teal,'center');
    r.lines.forEach((t,i)=>text(t,286,y+2+i*56,font(38,true)));
    text(r.reply,286,y+r.lines.length*56+5,font(32),muted);
    if(r!==rows.at(-1))line(76,y+r.lines.length*56+50,1001,y+r.lines.length*56+50,'#deded0',2,[6,9]);
  }
  const col=({open:'#45647b',accepted:'#236a73',declined:'#964b36',done:teal})[d.state];
  box(69,resultY,942,resultH,32,d.state==='declined'?'#ffeddf':'#e2f3eb');
  text(labels[d.state],111,resultY+44,font(30,true),col);
  lines.forEach((t,i)=>text(t,111,resultY+103+i*54,font(37,true),col));
  line(79,height-106,1000,height-106,'#c9d7cd');
  text("虚构校园互助  ·  虚拟积分",78,height-59,font(26),muted);
  text("AI 辅助生成  ·  仅限 #16 使用",1001,height-59,font(26),muted,'right');
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('图片生成失败，请换用新版 Chrome 或 Edge。')),'image/png'));
  return {canvas,blob,name:`豚豚日记_${voices[v].name}_${d.state}_${s.id.slice(0,9)}.png`};
}
export function downloadPoster(item){
  const anchor=document.createElement('a'),url=URL.createObjectURL(item.blob);
  anchor.href=url;anchor.download=item.name;document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
