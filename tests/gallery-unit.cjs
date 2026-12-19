// Minimal DOM unit tests (no browser or network required).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync(require('node:path').join(__dirname,'../js/gallery.js'),'utf8');
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.handlers={};this.textContent='';this.hidden=false;this.open=false;}
 append(...els){this.children.push(...els);}
 setAttribute(name,value){this.attrs[name]=value;}
 getAttribute(name){return this.attrs[name]??this[name];}
 removeAttribute(name){delete this.attrs[name];delete this[name];}
 addEventListener(name,fn){this.handlers[name]=fn;}
 querySelectorAll(selector){
  const matches=[];
  const check=el=>{if(selector[0]==='.'?el.className===selector.slice(1):el.tagName===selector)matches.push(el);el.children.forEach(check);};
  this.children.forEach(check);return matches;
 }
 querySelector(sel){return this.querySelectorAll(sel)[0];}
 contains(el){return this.querySelectorAll('.photo-open').includes(el);}
 focus(){}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
}
function create(tag,cls,text){const el=new Element(tag);el.className=cls;el.textContent=text??'';return el;}
function setup(result){
 const grid=create('ol','album-grid'), dialog=create('dialog','photo-viewer');
 const ids={'album-grid':grid,'photo-viewer':dialog,'viewer-caption':create('p',''),'viewer-count':create('span',''),'viewer-image':create('img',''),'album-admin':create('p',''),'album-total':create('span','','06 PHOTOS')};
 ids['album-admin'].hidden=true;
 dialog.append(create('button','viewer-close'),create('button','viewer-prev'),create('button','viewer-next'));
 for(let i=0;i<6;i++){
  const card=create('li','photo-card'),btn=create('button','photo-open'),img=create('img','');
  img.src='../assets/photos/'+(21988+i)+'.jpg'; img.alt='original '+i;
  btn.append(img,create('span','photo-name','original '+i),create('span','photo-num',String(i+1).padStart(2,'0')+' / 06'));card.append(btn);grid.append(card);
 }
 vm.runInNewContext(script,{
  document:{getElementById:id=>ids[id],createElement:tag=>new Element(tag)},
  window:{location:{}},AbortController,setTimeout,clearTimeout,fetch:async()=>result,
 });
 return {grid,dialog,ids};
}
(async()=>{
 const id='a'.repeat(32), title='<img src=x onerror=alert(1)>';
 const {grid,dialog,ids}=setup({ok:true,json:async()=>({ok:true,ready:true,photos:[{id,title},{id,title:'dupe'},{id:'../../bad'},{id:'b'.repeat(32),title:'sea'}]})});
 await new Promise(setImmediate);
 const cards=grid.querySelectorAll('.photo-open');
 assert.equal(cards.length,8);
 assert.equal(cards[0].querySelector('img').src,'../assets/photos/21988.jpg');
 assert.equal(cards[6].querySelector('.photo-name').textContent,title);
 assert.equal(cards[6].querySelectorAll('img').length,1);
 assert.equal(cards[6].querySelector('img').src,'https://saika.rss7.net/gallery-api/index.php?image='+id);
 assert.equal(ids['album-total'].textContent,'08 PHOTOS');
 assert.equal(ids['album-admin'].hidden,false);
 grid.handlers.click({target:{closest:()=>cards[6]}});
 assert.equal(dialog.open,true);
 assert.equal(ids['viewer-caption'].textContent,title);
 assert.equal(ids['viewer-count'].textContent,'07 / 08');
 dialog.querySelector('.viewer-next').handlers.click();
 assert.equal(ids['viewer-caption'].textContent,'sea');
 dialog.querySelector('.viewer-next').handlers.click();
 assert.equal(ids['viewer-caption'].textContent,'original 0');
 dialog.querySelector('.viewer-close').handlers.click();
 assert.equal(dialog.open,false);
 const offline=setup({ok:false});
 await new Promise(setImmediate);
 assert.equal(offline.grid.querySelectorAll('.photo-open').length,6);
 assert.equal(offline.ids['album-admin'].hidden,true);
 assert.equal(offline.ids['album-total'].textContent,'06 PHOTOS');
 console.log('PASS: 6 originals preserved; feed, duplicate/invalid IDs, escaped captions, lightbox and API fallback.');
})().catch(e=>{console.error(e);process.exitCode=1});
