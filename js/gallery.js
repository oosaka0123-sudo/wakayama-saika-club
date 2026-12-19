(function(){
"use strict";
const API = "https://saika.rss7.net/gallery-api/index.php";
const grid = document.getElementById("album-grid");
const dialog = document.getElementById("photo-viewer");
if (!grid || !dialog) return;
const cards = () => Array.from(grid.querySelectorAll(".photo-open"));
const img = document.getElementById("viewer-image");
const caption = document.getElementById("viewer-caption");
const count = document.getElementById("viewer-count");
const close = dialog.querySelector(".viewer-close");
let current = 0, lastTrigger = null;
function show(index){
 const list = cards();
 if (!list.length) return;
 current = (index + list.length) % list.length;
 const card = list[current];
 const thumb = card.querySelector("img");
 img.src = thumb.getAttribute("src");
 img.alt = thumb.alt;
 caption.textContent = card.querySelector(".photo-name").textContent.trim();
 count.textContent = String(current+1).padStart(2,"0")+" / "+String(list.length).padStart(2,"0");
}
grid.addEventListener("click", e => {
 const card = e.target.closest(".photo-open");
 if (!card || !grid.contains(card)) return;
 if (typeof dialog.showModal !== "function") {
  window.location.href = card.querySelector("img").src;
  return;
 }
 lastTrigger = card;
 show(cards().indexOf(card));
 dialog.showModal();
 close.focus();
});
close.addEventListener("click",()=>dialog.close());
dialog.querySelector(".viewer-prev").addEventListener("click",()=>show(current-1));
dialog.querySelector(".viewer-next").addEventListener("click",()=>show(current+1));
dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener("keydown",e=>{
 if(e.key==="ArrowLeft"){e.preventDefault();show(current-1)}
 if(e.key==="ArrowRight"){e.preventDefault();show(current+1)}
});
dialog.addEventListener("close",()=>{img.removeAttribute("src");if(lastTrigger)lastTrigger.focus()});
function element(tag, cls, value){
 const el = document.createElement(tag);
 el.className = cls;
 if (value !== undefined) el.textContent = value;
 return el;
}
function addPhoto(photo){
 const title = typeof photo.title === "string" && photo.title.trim() ? photo.title.slice(0,160) : "クラブの活動写真";
 const li = element("li","photo-card");
 const b = element("button","photo-open");
 b.type = "button";
 b.setAttribute("aria-label",title+"の写真を拡大");
 const image = element("span","photo-image");
 const thumb = document.createElement("img");
 thumb.src = API+"?image="+photo.id;
 thumb.alt = title;
 thumb.loading = "lazy";
 thumb.decoding = "async";
 const zoom = element("span","photo-zoom","＋");
 zoom.setAttribute("aria-hidden","true");
 image.append(thumb,zoom);
 const meta = element("span","photo-meta");
 meta.append(element("span","photo-tag","CLUB PHOTO"),element("span","photo-num",""));
 b.append(image,meta,element("span","photo-name",title));
 li.append(b);
 grid.append(li);
}
async function loadPhotos(){
 const abort = new AbortController();
 const timer = setTimeout(()=>abort.abort(),8000);
 try{
  const response = await fetch(API+"?list=1",{credentials:"omit",cache:"no-store",signal:abort.signal});
  if(!response.ok) return;
  const result = await response.json();
  if(result.ok!==true || result.ready!==true || !Array.isArray(result.photos)) return;
  const seen = new Set();
  result.photos.slice(0,500).forEach(photo=>{
   if(!photo || typeof photo.id!=="string" || !/^[0-9a-f]{32}$/.test(photo.id) || seen.has(photo.id)) return;
   seen.add(photo.id);
   addPhoto(photo);
  });
  const all = cards();
  const length = String(all.length).padStart(2,"0");
  all.forEach((card,i)=>{card.querySelector(".photo-num").textContent=String(i+1).padStart(2,"0")+" / "+length});
  document.getElementById("album-total").textContent = length+" PHOTOS";
  document.getElementById("album-admin").hidden = false;
  if(dialog.open) show(current);
 }catch(e){ /* Keep the pre-existing static gallery available during API outages. */ }
 finally{clearTimeout(timer)}
}
loadPhotos();
})();
