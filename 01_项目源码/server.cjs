// Node.js 24。仅监听本机，SQLite 只保存公开样例与本机默认性格。
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {DatabaseSync}=require('node:sqlite');
const {examples,keys}=require('./web/engine.mjs');
const {spawn}=require('node:child_process');
const arg=process.argv.find(a=>a.startsWith('--port='));
let port=Number(arg ? arg.slice(7) : process.env.TUNTUN_PORT || 8016);
if(!Number.isInteger(port)||port<1024||port>65535) throw Error('请指定 1024–65535 的端口');
const types={'html':'text/html','css':'text/css','mjs':'text/javascript','svg':'image/svg+xml'};
const files=['index.html','style.css','app.mjs','art.mjs','engine.mjs','poster.mjs','icon.svg'];
const root=path.join(__dirname,'web');
const tools=process.env.SAIG_TOOLS_DIR||path.resolve(__dirname,'..','..','..','00_SAIG工具');
const bundled=path.join(process.env.USERPROFILE||'', '.cache','codex-runtimes','codex-primary-runtime','dependencies','python','python.exe');
const python=process.env.TUNTUN_PYTHON||(fs.existsSync(bundled)?bundled:'python');
const ready=()=>process.env.SAIG_OFFLINE!=='1' && process.env.TUNTUN_OFFLINE!=='1' && fs.existsSync(path.join(tools,'saig_client.py'));
let busy=false;
const dataDir=path.resolve(process.env.TUNTUN_DATA_DIR||path.join(__dirname,'.local'));
const storeId=require('node:crypto').createHash('sha256').update(dataDir).digest('hex').slice(0,24);
function openSettings(){
  fs.mkdirSync(dataDir,{recursive:true});
  const db=new DatabaseSync(path.join(dataDir,'diary16.sqlite'));
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS samples(id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY CHECK(id=1),
      voice TEXT NOT NULL CHECK(voice IN ('soft','sunny','crisp')));
    INSERT OR IGNORE INTO preferences VALUES(1,'soft');`);
  const add=db.prepare('INSERT OR IGNORE INTO samples VALUES (?,?)');
  for(const item of examples())add.run(item.id,JSON.stringify(item));
  return db;
}
let db;
function model(input){
  return new Promise(resolve=>{
    const task=spawn(python,['-I','-B',path.join(__dirname,'saig_bridge.py'),tools],{
      stdio:['pipe','pipe','ignore'],windowsHide:true,timeout:11000
    });
    let out='';
    task.on('error',()=>resolve({ok:false,code:'UNAVAILABLE'}));
    task.stdout.setEncoding('utf8');
    task.stdout.on('data',chunk=>{if(out.length<4096)out+=chunk});
    task.on('close',(_c,signal)=>{
      try {resolve(JSON.parse(out))} catch {resolve({ok:false,code:signal?'TIMEOUT':'UNAVAILABLE'})}
    });
    task.stdin.on('error',()=>{});
    task.stdin.end(JSON.stringify(input));
  });
}
const server=http.createServer(async(req,res)=>{
  const send=(data,status=200,mime='application/json')=>{
    res.writeHead(status,{
      'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' blob: data:; script-src 'self'; style-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
      'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'
    }); res.end(mime==='application/json'?JSON.stringify(data):data);
  };
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) return send({ok:false},403);
  const url=req.url.split('?')[0];
  if(req.method==='GET' || req.method==='HEAD'){
    if(url==='/api/status')return send({app:'tuntun16',available:ready(),store:storeId});
    if(url==='/api/settings'){
      try{
        const {voice}=db.prepare('SELECT voice FROM preferences WHERE id=1').get();
        const samples=db.prepare('SELECT body FROM samples ORDER BY rowid').all().map(r=>JSON.parse(r.body));
        return send({voice,samples});
      }catch{return send({ok:false},503)}
    }
    const file=url==='/'?'index.html':url.slice(1);
    if(!files.includes(file))return send({ok:false},404);
    return fs.readFile(path.join(root,file),(err,data)=>err?send({ok:false},404):send(data,200,types[file.split('.').at(-1)]));
  }
  if(req.method!=='POST' || !['/api/phrase','/api/settings'].includes(url))return send({ok:false},404);
  if(req.headers.origin!=='http://'+req.headers.host || req.headers['content-type']!=='application/json')return send({ok:false,code:'ORIGIN'},403);
  let data;
  try {
    let str='';for await(const chunk of req){str+=chunk;if(str.length>256)throw Error()}
    data=JSON.parse(str);
    if(url==='/api/settings'){
      if(!data||Object.keys(data).join(',')!=='voice'||!keys.includes(data.voice))throw Error();
      try{
        db.prepare('UPDATE preferences SET voice=? WHERE id=1').run(data.voice);
        return send({ok:true});
      }catch{return send({ok:false},503)}
    }
    if(!data || Object.keys(data).sort().join(',')!=='consent,state,voice' || data.consent!==true ||
    !['crisp','soft','sunny'].includes(data.voice) || !['open','accepted','declined','done'].includes(data.state))throw Error();
  } catch { return send({ok:false,code:'INVALID'},400) }
  if(!ready()||busy)return send({ok:false,code:busy?'BUSY':'UNAVAILABLE'});
  busy=true;
  try {send(await model({voice:data.voice,state:data.state}))}catch{send({ok:false,code:'UNAVAILABLE'})}finally{busy=false}
});
// 赛时只给真正绑定成功的实例设置寿命。重复启动不会更改既有实例的定时器。
let shutdown;
if(process.argv.includes('--match')){
  const bjDate=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  shutdown=Date.parse(bjDate+'T17:55:00+08:00');
  if(!['2026-12-18','2026-12-19'].includes(bjDate) || Date.now()<Date.parse(bjDate+'T10:00:00+08:00')||Date.now()>=shutdown){
    console.error('赛时实例请在规定时段内启动。');process.exit(2);
  }
}
let localUrl='http://127.0.0.1:'+port+'/';
function openWorkbench(){
  if(!process.argv.includes('--open')||process.platform!=='win32'||process.env.TUNTUN_NO_OPEN==='1')return;
  const exe=path.join(process.env.SystemRoot,'System32','rundll32.exe');
  const child=spawn(exe,['url.dll,FileProtocolHandler',localUrl],{windowsHide:true,stdio:'ignore',detached:true});
  child.on('error',()=>console.log('请在浏览器中打开 '+localUrl));child.unref();
}
function existingWorkbench(){
  // 专属直连，不读取代理配置，不跟随任何重定向，不发送 Cookie 或凭据。
  const net=require('node:net');
  const agent=new http.Agent({keepAlive:false,proxyEnv:{}});
  agent.createConnection=()=>net.createConnection({host:'127.0.0.1',port,family:4});
  return new Promise(resolve=>{
    let settled=false,req;
    const finish=ok=>{
      if(settled)return;
      settled=true;clearTimeout(deadline);req?.destroy();agent.destroy();resolve(ok);
    };
    const deadline=setTimeout(()=>finish(false),1200);
    req=http.get({host:'127.0.0.1',port,path:'/api/status',agent,
      headers:{Accept:'application/json',Connection:'close'},maxHeaderSize:8192},res=>{
      res.on('error',()=>finish(false));
      res.on('aborted',()=>finish(false));
      if(res.statusCode!==200)return finish(false);
      let size=0;const chunks=[];
      res.on('data',buf=>{
        size+=buf.length;
        if(size>2048)return finish(false);
        chunks.push(buf);
      });
      res.on('end',()=>{
        if(!res.complete)return finish(false);
        try {
          const status=JSON.parse(Buffer.concat(chunks).toString('utf8'));
          finish(status?.app==='tuntun16' && typeof status.available==='boolean' &&
            (status.store===storeId || (!status.store&&(!!arg||!!process.env.TUNTUN_PORT))));
        } catch {finish(false)}
      });
    });
    req.on('error',()=>finish(false));
  });
}
server.on('error',async e=>{
  if(e.code==='EADDRINUSE' && await existingWorkbench().catch(()=>false)){
    console.log('已连接原有豚豚日记工作台，数据和运行实例不变。 '+localUrl);
    openWorkbench();process.exitCode=0;return;
  }
  if(!arg&&!process.env.TUNTUN_PORT&&['EADDRINUSE','EACCES'].includes(e.code)&&port<65000){
    port+=100;
    localUrl='http://127.0.0.1:'+port+'/';
    server.listen(port,'127.0.0.1');
    return;
  }
  console.error(e.code==='EADDRINUSE'
    ?'端口 '+port+' 已被占用，未能确认是豚豚日记。保留原服务，请改用 node server.cjs --port=其他空闲端口。'
    :'无法启动 '+e.code);
  process.exitCode=1;
});
server.once('listening',()=>{
  try{db=openSettings()}catch(e){
    console.error('无法打开本机设置库，请检查目录权限。',e.code);
    process.exitCode=1;server.close();return;
  }
  server.once('close',()=>db.close());
  if(shutdown){
    const stop=setTimeout(()=>{server.close();server.closeAllConnections?.()},Math.max(0,shutdown-Date.now()));
    stop.unref();server.once('close',()=>clearTimeout(stop));
    console.log('赛时实例，北京时间 17:55 结束本进程。');
  }
  console.log('豚豚日记  '+localUrl+'   按 Ctrl+C 停止本次服务');
  openWorkbench();
});
server.listen(port,'127.0.0.1');
