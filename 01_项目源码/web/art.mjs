// 本题专用原创矢量示意形象。纯几何路径，无外部图片、字体或联网请求。
const ink="#174652";
const dots=(n,x,y)=>Array.from({length:n},(_,i)=>`<circle cx="${x+i*9}" cy="${y}" r="1.7"/>`).join("");
const sparkle=(x,y,s,c="#ffa754")=>`<path fill="${c}" d="M${x} ${y-s}q2 ${s-2} ${s} ${s}q-${s-2} 2 -${s} ${s}q-2 -${s-2} -${s} -${s}q${s-2} -2 ${s} -${s}Z"/>`;
function badge(v) {
  if(v==="crisp")return `<path d="M49 112Q81 131 111 93l7 11q-18 40-63 23Z" fill="#33578a"/>
    <path d="M84 121Q68 105 66 118v14q1 8 17-3 21 10 19 1l-3-16q-4-5-15 7Z" fill="#ffbf55"/>
    <circle cx="84" cy="125" r="5" fill="#ff9167"/>
    <g fill="none" stroke-width="3.5"><circle cx="55" cy="79" r="16"/><path d="m71 78 22-6M39 78q-10-6-17 1"/></g>
    <path d="M47 75l4-5" stroke="#fff" stroke-width="2.5"/>`;
  if(v==="soft")return `<g transform="translate(98 40) rotate(16)"><path d="M8 0q10-25 26-15Q32-1 8 0" fill="#73bd87"/>
    <path d="M0-12C-9-28-26-14-13-4C-33-1-25 17-9 10C-9 28 9 26 8 10C25 19 30 0 13-4C26-16 7-25 0-12Z" fill="#ff9987"/>
    <circle cx="0" cy="0" r="6.5" fill="#ffdf72"/></g>
    <path d="M62 123Q93 130 112 102l6 7q-13 37-53 25Z" fill="#ffc2a8"/>
    <path d="m87 129 9 16 8-13 15-2-17-11" fill="#fc8b81"/>`;
  return `<g transform="rotate(10 71 38)"><path d="M40 44Q43 8 75 7Q107 7 109 43Z" fill="#ffbb46"/>
    <path d="M75 7q15 7 14 32M60 11Q49 25 50 39" fill="none" stroke-width="2" stroke="#df8846"/>
    <path d="M104 40Q52 28 20 44Q5 55 41 53Q75 42 104 44Z" fill="#fc7c4f"/>
    <ellipse cx="72" cy="8" rx="6" ry="3.7" fill="#f89252"/>
    <path d="m61 19 5 4 6-3-2 6 4 5-6-1-5 5v-7l-6-4 6-1" stroke="none" fill="#fff5cc"/></g>`;
}
function body(v) {
  const light={crisp:"#77bde0",soft:"#83d4c6",sunny:"#76cddc"}[v]||"#78cada";
  const shade={crisp:"#4793c4",soft:"#50b9aa",sunny:"#43aece"}[v]||"#48b1cf";
  return `<g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.5">
  <path fill="${shade}" d="M51 105Q23 112 31 134Q50 133 72 121Z"/>
  <path fill="${light}" d="M19 79C22 51 41 30 71 31C109 30 128 52 139 87Q147 105 157 106Q157 87 179 80Q189 94 173 111Q199 110 197 130Q175 135 162 121C140 152 93 151 59 131C34 119 13 101 19 79Z"/>
  <path fill="${shade}" stroke="none" d="M137 86Q144 104 155 107Q144 119 121 122Q135 115 135 96Z"/>
  <path fill="#fffcf1" stroke="none" d="M21 90Q39 101 63 94C91 82 98 126 150 130C122 153 72 138 52 124Q26 107 21 90Z"/>
  <path d="M89 102Q117 107 107 137Q86 136 78 112" fill="${shade}"/>
  <path d="M21 91Q35 101 49 90" fill="none"/>
  <ellipse fill="#ff9a8a" cx="74" cy="91" rx="10.5" ry="5.5" stroke="none" opacity=".82"/>
  ${v==="sunny"?'<path d="M48 82Q54 68 63 81M28 97q8 15 15-3" fill="#ff9581"/>':'<ellipse cx="55" cy="79" rx="4.8" ry="6.8" fill="#143844" stroke="none"/><circle cx="56" cy="76.5" r="1.7" stroke="none" fill="white"/>'}
  <path d="M34 61Q39 50 51 46" fill="none" stroke="#fff" stroke-width="5" opacity=".75"/>
  ${badge(v)}
  </g>`;
}
const start=(x,y,label="")=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${y}" width="${x}" height="${y}" ${label?'role="img" aria-label="'+label+'"':'aria-hidden="true"'}>`;
export function avatar(v,flip=false) {
  return start(208,166)+`<g transform="${flip?'translate(208 0) scale(-1 1)':''}">${body(v)}</g></svg>`;
}
export function landscape(v,partner="crisp") {
  const skyline=Array.from({length:34},(_,i)=>{
    const h=8+(i*47)%38;
    return `<rect x="${i*21+15}" y="${190-h}" width="${10+i%8}" height="${h}" rx="2"/>`;
  }).join("");
  const posts=[180,425].map(x=>`<path d="M${x-4} 188v-91h8v91ZM${x-10} 98v-5h20v5Z" fill="#69a996"/>`).join("");
  const cables=Array.from({length:13},(_,i)=>`<path d="M${181+20*i} ${101+53*Math.sin(Math.PI*i/12)}V168"/>`).join("");
  return start(720,312,"两只原创豚豚在江桥下传递纸船，AI 辅助创作")+`
    <circle cx="474" cy="131" r="99" fill="#ffd688"/>
    <path fill="#fffdf2" d="M268 98q-1-20 22-15q11-37 45-17q15-10 24 6q26-5 30 11q24-4 24 15ZM502 72q1-13 18-10q8-22 26-15q18 0 19 12q21-7 30 6q17-1 19 7Z"/>
    <path fill="#c3e0cd" d="M6 192Q70 159 150 181Q191 140 283 172Q399 133 476 176Q613 103 720 157V209H10Z"/>
    <g fill="#98cbbd">${skyline}</g>
    <g fill="none" stroke="#69a996" stroke-width="2.5"><path d="M46 163Q123 159 180 98Q304 211 425 98Q511 166 631 168"/>${cables}</g>
    <path d="M43 169H690" stroke="#6aa493" stroke-width="6"/>${posts}
    <g fill="none" stroke="#387974" stroke-width="3.2" stroke-linecap="round"><path d="M376 47q15 0 20 11q8-9 20-6M415 29q11 1 16 8q6-6 14-4M122 52q10 1 17 10q6-9 16-8"/></g>
    <path fill="#8fd3c8" d="M0 220q70-38 137-26q125-21 250-7q112-20 207-2q58-15 126-12v143H0Z"/>
    <path fill="#bde9d3" d="M0 218Q115 175 205 215Q368 247 499 206Q600 188 720 224V312H0Z"/>
    <g transform="translate(356 65) scale(-1.25 1.25) rotate(9 101 87)">${body(v)}</g>
    <g transform="translate(411 105) scale(1.11 1.11) rotate(-11 101 87)">${body(partner)}</g>
    <path fill="#56b7ae" d="M0 240Q119 205 211 245Q306 284 416 235Q520 196 622 232Q682 254 720 219V312H0Z"/>
    <path fill="#278d8b" d="M0 265Q97 235 225 270Q302 296 487 261Q603 233 720 270V312H0Z"/>
    <g fill="none" stroke="#daf2dc" stroke-linecap="round" stroke-width="4"><path d="M64 256q35-10 64 0M490 229q37-7 54-1M154 271q18 1 43 9M404 286q35-4 64-11M564 258q29-3 57 2M75 293q45-16 70-10M245 251q23 7 49 4M611 291q27 0 50-4"/></g>
    <g transform="translate(286 196) rotate(-6 65 32)" stroke="${ink}" stroke-linejoin="round" stroke-width="3">
     <path d="M28 37 73 1l30 37Z" fill="#fff9dd"/><path d="m0 27 80 8 52-12-36 37H29Z" fill="#fffdf3"/><path d="m31 60 49-25 52-12-36 37Z" fill="#ffb85a"/><path d="M73 1 58 34l22 1Z" fill="#ff987c"/>
    </g>
    ${sparkle(365,142,13)}${sparkle(646,101,17)}${sparkle(169,78,9)}${sparkle(395,125,6)}
    <g fill="none" stroke="#fffef3" stroke-width="3"><circle cx="121" cy="135" r="8"/><circle cx="100" cy="110" r="4"/><circle cx="618" cy="146" r="7"/><circle cx="624" cy="127" r="3"/></g>
    <g fill="#fefcf0">${dots(3,83,236)}${dots(3,535,285)}</g>
  </svg>`;
}
const paths={
  add:"M12 5v14M5 12h14", back:"m14 6-6 6 6 6M8 12h12",right:"M5 12h14m-6-6 6 6-6 6",
  send:"M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3",pen:"M4 20l4-1L21 6l-3-3L5 16l-1 4Zm11-14 3 3",
  clock:"M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM12 7v5l3 2",yes:"m4 12 5 5L20 6",no:"M6 6l12 12M18 6 6 18",
  book:"M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",save:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  chat:"M5 4h14q2 0 2 2v10q0 2-2 2h-8l-6 4v-4q-2 0-2-2V6q0-2 2-2ZM7 9h10M7 13h6",
  spot:"M19 10q0 5-7 11-7-6-7-11a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  help:"M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0ZM9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01",
  picture:"M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 17l5-5 4 4 3-3 6 6M17 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0Z",
  shield:"m12 3 8 3v6q0 6-8 9-8-3-8-9V6l8-3ZM8 12l3 3 5-6",swap:"M4 8h16l-4-4M20 16H4l4 4",
  stack:"m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",refresh:"M20 5v6h-6M4 19v-6h6M19 10A7 7 0 0 0 6 7M5 14a7 7 0 0 0 13 3",
  star:"m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z"
};
export const icon=(name,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;

