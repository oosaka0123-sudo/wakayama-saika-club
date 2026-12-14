// Local test only: actual mail delivery is deliberately disabled.
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {spawn,spawnSync}=require("node:child_process");
const assert=require("node:assert/strict");
const net=require("node:net");
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"wsc-contact-"));
 const pub=path.join(dir,"web","saika","contact-api"), priv=path.join(dir,"web","wsc-contact-private");
 fs.mkdirSync(pub,{recursive:true});fs.mkdirSync(priv,{recursive:true});
 fs.copyFileSync(path.join(__dirname,"../server/contact-api/index.php"),path.join(pub,"index.php"));
 const stub=path.join(dir,"mock.php");
 fs.writeFileSync(stub,"<?php function mb_send_mail(...$args){return true;} function mb_strlen($s,$enc=null){return preg_match_all('/./us',$s);} function mb_check_encoding($s,$enc=null){return preg_match('//u',$s)===1;} function mb_language($s){return true;} function mb_internal_encoding($s){return true;}");
 const php=process.env.PHP_EXE||"php";
 const lint=spawnSync(php,["-l",path.join(pub,"index.php")],{encoding:"utf8"});
 assert.equal(lint.status,0,lint.stdout+lint.stderr);
 const socket=net.createServer();await new Promise(r=>socket.listen(0,"127.0.0.1",r));
 const port=socket.address().port;await new Promise(r=>socket.close(r));
 const server=spawn(php,["-n","-d","disable_functions=mb_send_mail,mb_strlen,mb_check_encoding,mb_language,mb_internal_encoding","-d","auto_prepend_file="+stub,"-S","127.0.0.1:"+port,"-t",pub],{stdio:"ignore"});
 const url="http://127.0.0.1:"+port+"/index.php";
 const origin="https://oosaka0123-sudo.github.io";
 const payload={name:"テスト",email:"test@example.com",category:"その他",message:"これはローカルテスト送信です。",privacy_consent:"同意する",_gotcha:""};
 const req=(method="GET",body,site=origin,type="application/json")=>fetch(url,{method,headers:{Origin:site,"Content-Type":type},...(body===undefined?{}:{body:typeof body==="string"?body:JSON.stringify(body)})});
 try {
   let started=false;
   for(let i=0;i<50;i++){try{await req();started=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}
   assert(started,"test server did not start");
   assert.equal((await req()).status,503);
   assert.equal((await req("POST",payload)).status,503);
   assert.equal((await req("GET",undefined,"https://invalid.example")).status,403);
   const preflight=await req("OPTIONS");assert.equal(preflight.status,204);assert.equal(preflight.headers.get("access-control-allow-origin"),origin);
   fs.writeFileSync(path.join(priv,"config.php"),"<?php return ['enabled'=>true,'to'=>'club@example.com','from'=>'sender@example.com','rate_key'=>'test-key-for-local-fixture-only-1234567890'];");
   assert.deepEqual(await (await req()).json(),{ok:true,ready:true});
   assert.equal((await req("POST",{...payload,_gotcha:"bot"})).status,422);
   assert.equal((await req("POST",{...payload,email:"x@example.com\r\nBcc: a@example.com"})).status,422);
   assert.equal((await req("POST",{...payload,privacy_consent:""})).status,422);
   assert.equal((await req("POST",payload,origin,"text/plain")).status,415);
   assert.equal((await req("POST","x".repeat(21000))).status,413);
   for(let i=0;i<3;i++){const r=await req("POST",payload);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});}
   assert.equal((await req("POST",payload)).status,429);
   const rate=fs.readFileSync(path.join(priv,"rate.json"),"utf8");assert(!rate.includes(payload.email));assert(!rate.includes(payload.message));
   console.log("PASS: syntax, disabled state, origin, CORS, readiness, validation, injection, consent, content type, body limit, mock delivery, rate limit, no message retention");
 }finally{server.kill();await new Promise(r=>setTimeout(r,200));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
