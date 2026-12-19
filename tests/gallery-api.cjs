// Integration test with PHP's built-in local server and throwaway credentials.
// Requires PHP 8+, GD, mbstring and Node 20+. No production endpoint or data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const {spawn, execFileSync} = require('node:child_process');
const {randomBytes} = require('node:crypto');

const temp = fs.mkdtempSync(path.join(os.tmpdir(),'wsc-gallery-'));
const pub = path.join(temp,'public');
const priv = path.join(temp,'wsc-gallery-private');
const endpointDir = path.join(pub,'gallery-api');
const sessionDir = path.join(temp,'sessions');
const password = randomBytes(24).toString('hex');
const php = (...args) => execFileSync('php',args,{encoding:'utf8'}).trim();
let child;
async function availablePort(){
 const s=net.createServer();
 await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});
 const port=s.address().port;
 await new Promise(resolve=>s.close(resolve));
 return port;
}
function csrf(html){
 const match=html.match(/name="csrf" value="([a-f0-9]{64})"/);
 assert.ok(match,'CSRF field missing');
 return match[1];
}
(async()=>{
 try{
  fs.mkdirSync(endpointDir,{recursive:true});
  fs.mkdirSync(priv);
  fs.mkdirSync(sessionDir);
  fs.copyFileSync(path.join(__dirname,'../server/gallery-api/index.php'),path.join(endpointDir,'index.php'));
  fs.writeFileSync(path.join(priv,'.htaccess'),'Require all denied\n');
  const hash=php('-r','echo password_hash($argv[1], PASSWORD_DEFAULT);',password);
  fs.writeFileSync(path.join(priv,'config.php'),"<?php return ['password_hash' => '"+hash+"'];");
  const photo=path.join(temp,'photo.jpg');
  php('-r','$im=imagecreatetruecolor(8,6);imagefill($im,0,0,imagecolorallocate($im,100,120,150));imagejpeg($im,$argv[1]);imagedestroy($im);',photo);
  const port=await availablePort();
  child=spawn('php',['-d','session.save_path='+sessionDir,'-d','post_max_size=12M','-d','upload_max_filesize=10M','-d','memory_limit=256M','-S','127.0.0.1:'+port,'-t',pub],{stdio:['ignore','ignore','pipe']});
  let stderr='';
  child.stderr.on('data',x=>{stderr+=x.toString()});
  const api='http://127.0.0.1:'+port+'/gallery-api/index.php';
  for(let i=0;i<80;i++){
   try{const r=await fetch(api+'?list=1');if(r.status===200)break;if(i===79)throw Error('API failed to become ready: '+r.status);}
   catch(e){if(i===79)throw Error('PHP did not start: '+stderr+' '+e.message);}
   await new Promise(r=>setTimeout(r,100));
  }
  async function get(params='',headers={}){return fetch(api+params,{headers,redirect:'manual'});}
  let cookie='';
  function updateCookie(r){const s=r.headers.get('set-cookie');if(s)cookie=s.split(';',1)[0];}
  async function admin(){
   const r=await get('',cookie?{Cookie:cookie}:{});
   updateCookie(r);assert.equal(r.status,200);return r.text();
  }
  async function post(form,withCookie=true){
   const r=await fetch(api,{method:'POST',body:form,headers:withCookie&&cookie?{Cookie:cookie}:{},redirect:'manual'});
   if(withCookie)updateCookie(r);return r;
  }
  // Public health, exact CORS, no public listing of storage or credentials.
  let r=await get('?list=1',{Origin:'https://oosaka0123-sudo.github.io'});
  assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://oosaka0123-sudo.github.io');
  assert.deepEqual(await r.json(),{ok:true,ready:true,photos:[]});
  r=await get('?list=1',{Origin:'https://untrusted.example'});
  assert.equal(r.headers.get('access-control-allow-origin'),null);
  assert.equal((await get('?image=../config.php')).status,404);
  assert.equal((await fetch('http://127.0.0.1:'+port+'/wsc-gallery-private/config.php')).status,404);
  r=await post(new URLSearchParams({action:'upload'}),false);assert.equal(r.status,403);
  let html=await admin();assert.match(html,/合言葉を入力/);
  r=await post(new URLSearchParams({action:'upload',csrf:csrf(html)}));assert.equal(r.status,403);
  r=await post(new URLSearchParams({action:'login',csrf:csrf(html),password:'wrong'}));
  assert.equal(r.status,303);html=await admin();assert.match(html,/合言葉が違う/);
  r=await post(new URLSearchParams({action:'login',csrf:csrf(html),password}));
  assert.equal(r.status,303);html=await admin();assert.match(html,/写真を公開する/);
  const token=csrf(html);
  function upload(data,consent='yes'){
   const form=new FormData();
   form.append('action','upload');form.append('csrf',token);form.append('title','<b>テスト写真</b>');
   if(consent)form.append('consent',consent);
   form.append('photo',new Blob([data],{type:'image/jpeg'}),'sample.jpg');
   return form;
  }
  const bytes=fs.readFileSync(photo);
  r=await post(upload(bytes,''));assert.equal(r.status,303);
  assert.match(await admin(),/公開の確認にチェック/);
  r=await post(upload(Buffer.from('fake jpeg')));assert.equal(r.status,303);
  assert.match(await admin(),/読み込めません/);
  assert.deepEqual((await (await get('?list=1')).json()).photos,[]);
  r=await post(upload(bytes));assert.equal(r.status,303);
  html=await admin();assert.match(html,/写真を公開しました/);
  assert.match(html,/&lt;b&gt;テスト写真&lt;\/b&gt;/);
  let photos=(await (await get('?list=1')).json()).photos;
  assert.equal(photos.length,1);assert.equal(photos[0].title,'<b>テスト写真</b>');assert.match(photos[0].id,/^[a-f0-9]{32}$/);
  const id=photos[0].id;
  r=await get('?image='+id);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');
  const returned=Buffer.from(await r.arrayBuffer());assert.equal(returned[0],255);assert.equal(returned[1],216);
  assert.ok(fs.existsSync(path.join(priv,id+'.jpg')));
  r=await post(new URLSearchParams({action:'hide',id,csrf:token}));assert.equal(r.status,303);
  assert.deepEqual((await (await get('?list=1')).json()).photos,[]);
  assert.equal((await get('?image='+id)).status,404);assert.ok(fs.existsSync(path.join(priv,id+'.jpg')));
  r=await post(new URLSearchParams({action:'restore',id,csrf:token}));assert.equal(r.status,303);
  assert.equal((await get('?image='+id)).status,200);
  r=await post(new URLSearchParams({action:'logout',csrf:token}));assert.equal(r.status,303);
  assert.match(await admin(),/合言葉を入力/);
  r=await post(new URLSearchParams({action:'hide',id,csrf:token}));assert.equal(r.status,403);
  assert.equal((await get('?image='+id)).status,200);
  console.log('PASS: PHP health, CORS, private storage, auth, CSRF, invalid images, consent, publish, hide, restore, logout.');
 }finally{
  if(child){child.kill();await new Promise(r=>{if(child.exitCode!==null)r();else child.once('exit',r)})}
  fs.rmSync(temp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
