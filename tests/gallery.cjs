/* Run from repository root with Playwright and Chromium available:
   node tests/gallery.cjs  (set CHROMIUM_PATH if using system Chromium) */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const id='a'.repeat(32);
const second='b'.repeat(32);
const api='https://saika.rss7.net/gallery-api/index.php';
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const file=path.join(root,pathname.endsWith('/')?pathname+'index.html':pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 const ext=path.extname(file);res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.jpg':'image/jpeg'}[ext]||'application/octet-stream'));res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  const url='http://127.0.0.1:'+server.address().port+'/gallery/';
  const malicious='<img src=x onerror=alert(1)>';
  await page.route(api+'?*',async route=>{
   const u=new URL(route.request().url());
   if(u.searchParams.has('list')) await route.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ok:true,ready:true,photos:[{id,title:malicious},{id,title:'duplicate'},{id:'../bad',title:'bad'},{id:second,title:'海の風景'}]})});
   else await route.fulfill({status:404,body:''});
  });
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelectorAll('.photo-open').length===8);
  assert.equal(await page.locator('.photo-open').count(),8);
  assert.equal(await page.locator('.photo-open img').first().getAttribute('src'),'../assets/photos/21988.jpg');
  assert.equal(await page.locator('#album-total').innerText(),'08 PHOTOS');
  assert.equal(await page.locator('.photo-name').nth(6).textContent(),malicious);
  assert.equal(await page.locator('#album-admin').isVisible(),true);
  await page.locator('.photo-open').nth(6).click();
  assert.equal(await page.locator('#viewer-caption').textContent(),malicious);
  assert.equal(await page.locator('#viewer-count').textContent(),'07 / 08');
  await page.locator('.viewer-next').click();
  assert.equal(await page.locator('#viewer-caption').textContent(),'海の風景');
  await page.locator('.viewer-next').click();
  assert.equal(await page.locator('#viewer-caption').textContent(),'釣果の計測風景');
  await page.locator('.viewer-close').click();
  assert.equal(await page.locator('#photo-viewer').isVisible(),false);
  await page.unroute(api+'?*');
  await page.route(api+'?*',route=>route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'Unavailable'}));
  await Promise.all([page.waitForResponse(r=>r.url().includes('?list=1')),page.reload()]);
  assert.equal(await page.locator('.photo-open').count(),6);
  assert.equal(await page.locator('#album-admin').isVisible(),false);
  assert.equal(await page.locator('#album-total').innerText(),'06 PHOTOS');
  await page.locator('.photo-open').first().click();
  assert.equal(await page.locator('#viewer-count').textContent(),'01 / 06');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS: dynamic photos, deduplication, ID validation, text-only captions, original ordering, lightbox, outage fallback');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
