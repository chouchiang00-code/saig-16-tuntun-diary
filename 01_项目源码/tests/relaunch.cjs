// 在操作系统临时分配的回环端口测试复用和拒绝。只关闭本脚本自己创建的临时服务器。
const http=require("node:http"), assert=require("node:assert/strict");
const path=require("node:path"),{spawn}=require('node:child_process'),{once}=require('node:events');
const cwd=path.resolve(__dirname,'..');
const print=console.log;
const cases=[];
const serve=async handler=>{
  const s=http.createServer(handler);s.listen(0,'127.0.0.1');await once(s,'listening');return s;
};
async function run(port,proxy,cmd=false,match=false) {
  const program=cmd?process.env.ComSpec:process.execPath;
  const args=cmd?['/d','/c','一键启动.cmd']:['server.cjs','--open',...(match?['--match']:[])];
  const start=Date.now(), env={...process.env,TUNTUN_NO_OPEN:"1",TUNTUN_PORT:String(port),
    HTTP_PROXY:proxy,HTTPS_PROXY:proxy,NO_PROXY:"",http_proxy:proxy,https_proxy:proxy,no_proxy:"",NODE_USE_ENV_PROXY:"1"};
  const child=spawn(program,args,{cwd,env,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:4500});
  let out='',err='';
  child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);
  const [exit,signal]=await once(child,'close');
  assert.equal(signal,null,'启动超时');
  return {exit,elapsedMs:Date.now()-start,out,err};
}
(async()=>{
 let redirected=0;
 const trap=await serve((req,res)=>{redirected++;res.end('unexpected')});
 const url='http://127.0.0.1:'+trap.address().port+'/';
 const yes=JSON.stringify({app:'tuntun16',available:true});
 const scenarios=[
  ['已配置',200,yes,0],
  ['无适配器',200,JSON.stringify({app:'tuntun16',available:false}),0],
  ['其他应用',200,JSON.stringify({app:'foreign',available:true}),1],
  ['缺少布尔值',200,JSON.stringify({app:'tuntun16'}),1],
  ['字符串不能冒充布尔值',200,JSON.stringify({app:'tuntun16',available:'true'}),1],
  ['非 JSON',200,'<html>正常服务</html>',1],
  ['异常状态码',503,yes,1],
  ['重定向',302,yes,1],
  ['内容过大',200,' '.repeat(2049)+yes,1],
  ['不响应',200,null,1],
 ];
 try{
  for(const [name,code,body,expected] of scenarios){
   const requests=[];
   const stub=await serve((req,res)=>{
    requests.push([req.method,req.url,req.headers.host]);
    if(body===null)return;
    res.writeHead(code,{'Content-Type':'application/json',...(code===302?{Location:url}:{})});res.end(body);
   });
   try{
    const port=stub.address().port;
    const cmd=process.platform==='win32';
    const result=await run(port,url,cmd,false);
    assert.equal(result.exit,expected,name+' '+result.err);
    if(!expected) assert.match(result.out,/已连接原有豚豚日记工作台/);
    else assert.match(result.err,/未能确认是豚豚日记/);
    assert.ok(stub.listening);assert.equal(redirected,0);
    assert.deepEqual(requests,[['GET','/api/status','127.0.0.1:'+port]]);
    cases.push({name,exit:result.exit,elapsedMs:result.elapsedMs,requests:requests.length,originalStillListening:stub.listening});
   }finally{stub.close();stub.closeAllConnections?.()}
  }
 }finally{trap.close();trap.closeAllConnections?.()}
 print(JSON.stringify({startedWith:process.platform==='win32'?'Windows 一键启动.cmd':'node server.cjs --open',
  browserPopups:'TUNTUN_NO_OPEN=1',proxyOrRedirectHits:redirected,cases,finished:new Date().toISOString()},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});

