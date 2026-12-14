
/* 既存サイトのアダプターが、JST日付ごとの正規化済み予報を渡す。
 KSGraphs.mount(root,{days:[{date:'YYYY-MM-DD',slots:[{hour:4,wave_m:null,period_s:null,wind_ms:null,wind_arrow:'',wind_direction:'',weather_icon:'',tide_cm:null,rain_mm:null,rain_pct:null,temp_c:null}],tide_hourly_cm:[],high:[],low:[],tide_cycle:'',tide_source:'',wave_source:'',data_state:'モデル予報'}]})
 slots.hour は JST 0〜23、high/low は [{time:'HH:MM',height_cm:数値}]。
 days の date で今日・明日・明後日を特定する。未知値は null。取得元・観測所名は実際の値だけ渡す。
*/
window.KSGraphs=(()=>{
 const NS='http://www.w3.org/2000/svg',C={wave:'#0b8ca3',wind:'#f67a3a',tide:'#53d0df',rain:'#479be4',red:'#EF4444',grid:'#8fb5c4',text:'#edf5f6',muted:'#9cc6d2'};
 const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
 const timeFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const dateKey=d=>{const p=Object.fromEntries(dateFmt.formatToParts(d).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`};
 const num=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))?Number(v):null;
 const nonneg=v=>{const n=num(v);return n!==null&&n>=0?n:null};
 const fmt=(v,d=1)=>v===null?'—':v.toFixed(d);
 const add=(svg,tag,attrs={},text)=>{const e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;svg.append(e);return e};
 const text=(svg,x,y,t,attrs={})=>add(svg,'text',{x,y,fill:C.text,'font-size':10,'text-anchor':'middle',...attrs},t);
 const line=(svg,x1,y1,x2,y2,attrs={})=>add(svg,'line',{x1,y1,x2,y2,...attrs});
 const init=(svg,w,h)=>{svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w);svg.setAttribute('height',h)};
 const pathRuns=(svg,arr,x,y,color,width=3)=>{let run=[];const flush=()=>{if(run.length>1)add(svg,'polyline',{points:run.join(' '),fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});else if(run.length===1){const [cx,cy]=run[0].split(',');add(svg,'circle',{cx,cy,r:2,fill:color})}run=[]};arr.forEach((v,i)=>v===null?flush():run.push(`${x(i)},${y(v)}`));flush()};
 function mount(root,payload={}){
  if(!root)throw Error('KS graph root required');if(root.__ksg)root.__ksg.destroy();
  const q=s=>root.querySelector(s),views=[...root.querySelectorAll('[data-scroll]')],abort=new AbortController(),on=(el,event,fn,opts={})=>el.addEventListener(event,fn,{...opts,signal:abort.signal});
  let day=0,selected=0,slots=[],current={},sync=false,col=40,axis=58,w=680,data=payload,raf=0;
  const x=i=>col*(i+.5),scrollToAll=left=>{sync=true;views.forEach(v=>{if(Math.abs(v.scrollLeft-left)>.5)v.scrollLeft=left});cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>sync=false)};
  function table(labelEl,bodyEl,rows){labelEl.replaceChildren();bodyEl.replaceChildren();bodyEl.style.gridTemplateColumns=`repeat(${slots.length},${col}px)`;
   rows.forEach(([label,unit,render])=>{const h=document.createElement('div');h.className='ksg-cell';h.append(document.createTextNode(label));if(unit){const s=document.createElement('small');s.textContent=unit;h.append(s)}labelEl.append(h);
    slots.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.className='ksg-cell';b.dataset.index=i;b.setAttribute('aria-current',String(i===selected));if((label==='波高'&&s.wave_m>3)||(label==='風速'&&s.wind_ms>15))b.dataset.over='true';const value=render(s,i);if(value instanceof Node)b.append(value);else b.textContent=value;b.setAttribute('aria-label',`${s.hour}時 ${label} ${b.textContent} ${unit}`);bodyEl.append(b)})});}
  const clock=s=>String(s.hour).padStart(2,'0')+'時';
  const stack=(a,b,cls='')=>{const f=document.createDocumentFragment(),u=document.createElement('span'),v=document.createElement('small');u.textContent=a||'—';v.textContent=b||'';if(cls){u.className='ksg-arrow';v.className='ksg-dir'}f.append(u,v);return f};
  function waveChart(){const a=q('[data-wave-axis]'),s=q('[data-wave]'),h=190,top=42,bottom=184;init(a,axis,h);init(s,w,h);const y=(v,cap)=>bottom-(bottom-top)*Math.min(v/cap,1);
   add(s,'rect',{x:col*selected,y:0,width:col,height:h,fill:'#f45d43',opacity:.12});
   text(a,axis*.23,top-12,'m',{fill:'#9aeaff','font-size':9});text(a,axis*.72,top-12,'m/s',{fill:'#ffc08a','font-size':9});
   for(let i=0;i<=6;i++){const yy=y(i*.5,3);text(a,axis*.23,yy+3,(i*.5).toFixed(1),{fill:'#9aeaff'});text(a,axis*.72,yy+3,(i*2.5).toFixed(1),{fill:'#ffc08a'});line(s,0,yy,w,yy,{stroke:C.grid,opacity:.23,'stroke-dasharray':'3 5'})}
   slots.forEach((v,i)=>{line(s,x(i),top,x(i),bottom,{stroke:C.grid,opacity:.14});text(s,x(i),24,v.weather_icon||'—',{'font-size':16});if(v.wave_m!==null){const yy=y(v.wave_m,3),b=add(s,'rect',{x:x(i)-Math.min(col-6,29)/2,y:yy,width:Math.min(col-6,29),height:bottom-yy,rx:2,fill:v.wave_m>3?C.red:C.wave});add(b,'title',{},`${v.wave_m}m`)}});
   line(s,x(selected),35,x(selected),bottom,{stroke:'#fff','stroke-dasharray':'3 6',opacity:.6});
   const wind=slots.map(v=>v.wind_ms);for(let i=1;i<wind.length;i++){if(wind[i-1]===null||wind[i]===null)continue;const a=wind[i-1],b=wind[i],xa=x(i-1),xb=x(i),ya=y(a,15),yb=y(b,15);if(a>15&&b>15){line(s,xa,ya,xb,yb,{stroke:C.red,'stroke-width':3,'stroke-linecap':'round'});}else if(a>15||b>15){const crossing=xa+(xb-xa)*(15-a)/(b-a);line(s,xa,ya,crossing,top,{stroke:a>15?C.red:C.wind,'stroke-width':3,'stroke-linecap':'round'});line(s,crossing,top,xb,yb,{stroke:b>15?C.red:C.wind,'stroke-width':3,'stroke-linecap':'round'});}else line(s,xa,ya,xb,yb,{stroke:C.wind,'stroke-width':3,'stroke-linecap':'round'});}
   wind.forEach((v,i)=>{if(v===null)return;const p=add(s,'circle',{cx:x(i),cy:y(v,15),r:i===selected?4:2,fill:v>15?C.red:C.wind,stroke:i===selected?'#fff':'none','stroke-width':1.5});add(p,'title',{},`${v}m/s`);if(i===selected)text(s,Math.max(24,Math.min(w-24,x(i))),Math.max(35,y(v,15)-10),fmt(v)+'m/s',{fill:v>15?C.red:'#fcebcf','font-size':10,'font-weight':700})});
  }
  const events=arr=>(Array.isArray(arr)?arr:[]).filter(e=>e&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)&&num(e.height_cm)!==null);
  function tideChart(){const a=q('[data-tide-axis]'),s=q('[data-tide]'),h=200,top=45,bottom=182;init(a,axis,h);init(s,w,h);
   const hi=events(current.high),lo=events(current.low),levels=slots.map(v=>v.tide_cm),rain=slots.map(v=>v.rain_mm),full=Array.isArray(current.tide_hourly_cm)?current.tide_hourly_cm.map(num).filter(v=>v!==null):[];
   const all=[...full,...levels.filter(v=>v!==null),...hi.concat(lo).map(e=>num(e.height_cm))],min=all.length?Math.min(...all)-8:0,max=all.length?Math.max(...all)+8:150,range=Math.max(10,max-min),yt=v=>bottom-(v-min)/range*(bottom-top),rainMax=Math.max(1,...rain.filter(v=>v!==null));
   text(a,axis*.25,top-13,'cm',{fill:C.tide});text(a,axis*.75,top-13,'mm',{fill:C.rain});
   for(let i=0;i<3;i++){const v=min+range*i/2,yy=yt(v),ry=bottom-i*43;text(a,axis*.25,yy+3,all.length?Math.round(v):'—',{fill:C.tide});text(a,axis*.75,ry+3,fmt(rainMax*i/2),{fill:C.rain});line(s,0,yy,w,yy,{stroke:C.grid,opacity:.18,'stroke-dasharray':'3 5'})}
   add(s,'rect',{x:col*selected,y:0,width:col,height:h,fill:'#f45d43',opacity:.12});
   slots.forEach((v,i)=>{line(s,x(i),top,x(i),bottom,{stroke:C.grid,opacity:.11});if(v.rain_mm!==null&&v.rain_mm>0){const bh=v.rain_mm/rainMax*86,b=add(s,'rect',{x:x(i)-Math.min(col-10,28)/2,y:bottom-bh,width:Math.min(col-10,28),height:bh,rx:2,fill:C.rain,opacity:.86});add(b,'title',{},v.rain_mm+'mm')}});
   let run=[];const flush=()=>{if(run.length>1){const points=run.map(i=>`${x(i)} ${yt(levels[i])}`);add(s,'path',{d:`M${x(run[0])} ${bottom} L${points.join(' L')} L${x(run.at(-1))} ${bottom} Z`,fill:C.tide,opacity:.10})}run=[]};levels.forEach((v,i)=>v===null?flush():run.push(i));flush();
   pathRuns(s,levels,x,yt,C.tide);line(s,x(selected),32,x(selected),bottom,{stroke:'#fff','stroke-dasharray':'3 6',opacity:.65});
   for(const [kind,list,color] of [['満潮',hi,'#f6aa65'],['干潮',lo,'#f4dc9d']])for(const e of list){const [hh,mm]=e.time.split(':').map(Number),hour=hh+mm/60;if(hour<4||hour>20)continue;const xx=col*(hour-4+.5),yy=yt(num(e.height_cm)),labelY=yy<76?yy+15:yy-18;add(s,'circle',{cx:xx,cy:yy,r:3.8,fill:color,stroke:'#082331'});text(s,xx,labelY,kind,{fill:color});text(s,xx,labelY+10,e.time,{fill:color,'font-size':8.5})}
   if(day===0){const [hh,mm]=timeFmt.format(new Date()).split(':').map(Number),hour=hh+mm/60;if(hour>=4&&hour<=20){const idx=Math.min(15,Math.floor(hour)-4),fraction=hour-(idx+4),v=levels[idx],next=levels[idx+1];if(v!==null&&next!==null){const xx=col*(hour-4+.5),yy=yt(v+(next-v)*fraction);add(s,'circle',{cx:xx,cy:yy,r:5.5,fill:'#EF4444',stroke:'#fff','stroke-width':2,'data-now-tide':'true'})}}}
   const v=slots[selected],left=Math.max(1,Math.min(w-125,x(selected)-62));for(const [dx,bw,bg,value] of [[0,58,'#5bd0e1',v.tide_cm===null?'—':fmt(v.tide_cm,0)+'cm'],[62,62,'#77b8f3',v.rain_mm===null?'—':fmt(v.rain_mm)+'mm']]){add(s,'rect',{x:left+dx,y:5,width:bw,height:24,rx:5,fill:bg});text(s,left+dx+bw/2,21,value,{fill:'#062a37','font-weight':700,'font-size':11})}if(v.tide_cm!==null)add(s,'circle',{cx:x(selected),cy:yt(v.tide_cm),r:4.3,fill:C.tide,stroke:'#fff','stroke-width':1.6});
   const nowMarker=s.querySelector('[data-now-tide]');if(nowMarker)s.append(nowMarker);
   const available=rain.filter(v=>v!==null);q('[data-rain-state]').textContent=!available.length?'降水データ未取得':`${available.length===slots.length?'表示範囲合計':'取得済み分合計'} ${fmt(available.reduce((a,b)=>a+b,0))}mm${available.length===slots.length?'':`（${available.length}/${slots.length}時間）`}`;
   q('[data-cycle]').textContent='潮回り（目安）：'+(current.tide_cycle||'—');const list=a=>a.map(e=>`${e.time} ${e.height_cm}cm`).join('・')||'—';q('[data-events]').textContent=`${current.date||''}　満潮 ${list(hi)}　干潮 ${list(lo)}`+(full.length===24?'':'　潮位データ未取得');
  }
  function redraw(){const left=views[0].scrollLeft;waveChart();tideChart();table(q('[data-wave-labels]'),q('[data-wave-table]'),[['時刻','',clock],['波高','m',s=>fmt(s.wave_m)],['周期','秒',s=>fmt(s.period_s)],['風速','m/s',s=>fmt(s.wind_ms)],['風向','',s=>stack(s.wind_arrow,s.wind_direction,'direction')]]);table(q('[data-tide-labels]'),q('[data-tide-table]'),[['時刻','',clock],['潮位','cm',s=>fmt(s.tide_cm,0)],['降水','mm',s=>fmt(s.rain_mm)],['確率','%',s=>fmt(s.rain_pct,0)],['気温','℃',s=>fmt(s.temp_c)]]);scrollToAll(left)}
  function loadDay(reset=true){const key=dateKey(new Date(Date.now()+day*86400000));current=(Array.isArray(data.days)?data.days:[]).find(d=>d.date===key)||{date:key};const byHour=new Map((Array.isArray(current.slots)?current.slots:[]).map(s=>[Number(s.hour),s]));slots=Array.from({length:17},(_,i)=>{const hour=i+4,v=byHour.get(hour)||{};const p=nonneg(v.rain_pct);return {...v,hour,wave_m:nonneg(v.wave_m),period_s:nonneg(v.period_s),wind_ms:nonneg(v.wind_ms),tide_cm:num(v.tide_cm??current.tide_hourly_cm?.[hour]),rain_mm:nonneg(v.rain_mm),rain_pct:p!==null&&p<=100?p:null,temp_c:num(v.temp_c)}});col=Math.max(40,Math.floor((root.clientWidth-axis)/17));root.style.setProperty('--col',col+'px');w=slots.length*col;
   if(reset){const hh=Number(timeFmt.format(new Date()).split(':')[0]);selected=day===0?Math.min(16,Math.max(0,hh-4)):0}root.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.day)===day)));q('[data-state]').textContent=current.date+' '+(current.data_state|| (slots.some(s=>s.wave_m!==null||s.wind_ms!==null)?'モデル予報':'予報データ未取得'));q('[data-credit]').textContent=[current.wave_source,current.tide_source].filter(Boolean).join(' ／ ');redraw();if(reset)scrollToAll(Math.max(0,(selected-2)*col))}
  views.forEach(v=>{on(v,'scroll',()=>{if(!sync)scrollToAll(v.scrollLeft)},{passive:true});on(v,'keydown',e=>{if(e.target!==v||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();selected=e.key==='Home'?0:e.key==='End'?16:Math.max(0,Math.min(16,selected+(e.key==='ArrowRight'?1:-1)));redraw();scrollToAll(Math.max(0,(selected-2)*col))})});
  on(root,'click',e=>{const d=e.target.closest('[data-day]'),b=e.target.closest('[data-index]'),g=e.target.closest('[data-wave],[data-tide]');if(d){day=Number(d.dataset.day);loadDay();return}if(b){selected=Number(b.dataset.index);redraw();return}if(g){const pos=e.clientX-g.getBoundingClientRect().left;selected=Math.max(0,Math.min(16,Math.floor(pos/col)));redraw()}});
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>loadDay(false)):null;if(observer)observer.observe(root);const markerTimer=setInterval(()=>{if(day===0&&!document.hidden)tideChart()},60000);loadDay();const api={update(p){data=p||{};loadDay(false)},destroy(){abort.abort();clearInterval(markerTimer);if(observer)observer.disconnect();cancelAnimationFrame(raf);delete root.__ksg}};root.__ksg=api;return api;
 }
 return {mount};
})();
// 接続例：既存のデータ取得処理の完了後に呼ぶ。サンプル値は本番に表示しない。
// const graphs = KSGraphs.mount(document.querySelector('#ks-graphs'), normalizedForecast);
// graphs.update(normalizedForecast); // 既存の更新処理から呼ぶ


/* WSC adapter: existing Open-Meteo sources and locally stored JMA Wakayama astronomical tide predictions. */
(function(){
  "use strict";
  var root=document.getElementById("ks-graphs");
  if(!root)return;
  var status=document.getElementById("tw-status");
  var meteo=null,marine=null,lastLoaded=0,loading=false;
  var tideYears=new Map(),tidePending=new Map();
  function jstDate(days){return new Date(Date.now()+(9+24*days)*3600000).toISOString().slice(0,10);}
  function num(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  }
  function fmt(value, digits) {
    return value === null ? "—" : value.toFixed(digits);
  }
  function compass(degrees) {
    if (degrees === null) return "—";
    return ["北","北東","東","南東","南","南西","西","北西"][Math.floor((degrees + 22.5) / 45) % 8];
  }
  function forecastHour(api, key) {
    var hourly = api && api.hourly;
    if (!hourly || !Array.isArray(hourly.time)) return {};
    var idx = hourly.time.indexOf(key);
    if (idx < 0) return {};
    var result = {};
    Object.keys(hourly).forEach(function (name) {
      if (name !== "time" && Array.isArray(hourly[name])) result[name] = hourly[name][idx];
    });
    return result;
  }
  function weatherIcon(code, hour) {
    if (code === null) return "—";
    if (code === 0) return hour < 6 ? "🌙" : "☀️";
    if (code === 1 || code === 2) return hour < 6 ? "🌙" : "🌤️";
    if (code === 3) return "☁️";
    if (code === 45 || code === 48) return "🌫️";
    if (code >= 95) return "⛈️";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "🌨️";
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "🌧️";
    return "🌦️";
  }

  function apiUrls() {
    var weather = new URL("https://api.open-meteo.com/v1/forecast");
    var sea = new URL("https://marine-api.open-meteo.com/v1/marine");
    [weather,sea].forEach(function (url) {
      url.searchParams.set("latitude","34.281047");
      url.searchParams.set("longitude","135.000879");
      url.searchParams.set("timezone","Asia/Tokyo");
      url.searchParams.set("forecast_days","3");
    });
    weather.searchParams.set("wind_speed_unit","ms");
    weather.searchParams.set("hourly","temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,precipitation_probability");
    sea.searchParams.set("hourly","wave_height,wave_direction,wave_period");
    sea.searchParams.set("cell_selection","sea");
    return [weather,sea];
  }
  function readJson(url) {
    return fetch(url,{mode:"cors",credentials:"omit",cache:"no-store"})
      .then(function (r) {if(!r.ok)throw new Error("HTTP "+r.status);return r.json();})
      .then(function (data) {if(!data.hourly || !Array.isArray(data.hourly.time))throw new Error("Hourly forecast unavailable");return data;});
  }

  // Same locally calculated lunisolar approximation as KS; not a JMA classification.
  function tideCycleForDate(target){
    try{
      const lunar=new Intl.DateTimeFormat("en-US-u-ca-chinese",{timeZone:"Asia/Tokyo",day:"numeric"})
        .formatToParts(new Date(target+"T12:00:00+09:00"));
      const day=Number(lunar.find(p=>p.type==="day")?.value);
      if(!Number.isInteger(day)||day<1||day>30)return "—";
      if([29,30,1,2,14,15,16,17].includes(day))return "大潮";
      if([7,8,9,22,23,24].includes(day))return "小潮";
      if([10,25].includes(day))return "長潮";
      if([11,26].includes(day))return "若潮";
      return "中潮";
    }catch{return "—";}
  }
  function loadTideYear(year){
    if(tideYears.has(year))return Promise.resolve();
    if(tidePending.has(year))return tidePending.get(year);
    var promise=fetch(new URL("data/WY-"+year+".json",document.baseURI),{credentials:"same-origin"})
      .then(function(r){if(!r.ok)throw new Error("Tide HTTP "+r.status);return r.json();})
      .then(function(raw){
        if(raw.station_id!=="WY"||raw.year!==Number(year)||raw.unit!=="cm"||raw.datum!=="気象庁潮位表基準面"||raw.observation!==false||!Array.isArray(raw.days))throw new Error("Tide station mismatch");
        var days=new Map();
        raw.days.forEach(function(d){
          if(d&&typeof d.date==="string"&&d.date.startsWith(year+"-")&&Array.isArray(d.hourly_cm)&&d.hourly_cm.length===24&&d.hourly_cm.every(Number.isFinite))days.set(d.date,d);
        });
        if(!days.size)throw new Error("No tide days");
        tideYears.set(year,days);
      }).finally(function(){tidePending.delete(year);});
    tidePending.set(year,promise);
    return promise;
  }
  function refreshTides(){
    var years=Array.from(new Set([0,1,2].map(function(day){return jstDate(day).slice(0,4);})));
    years.forEach(function(year){
      if(tideYears.has(year)||tidePending.has(year))return;
      loadTideYear(year).then(function(){charts.update(payload());}).catch(function(){charts.update(payload());});
    });
  }
  function payload(){
    return {days:Array.from({length:3},function(_,day){
      var date=jstDate(day), tide=tideYears.get(date.slice(0,4))?.get(date);
      return {date:date,wave_source:"Open-Meteo（海況・気象モデル）",tide_source:tide?"気象庁・和歌山（WY）天文潮位":"和歌山（WY）潮位データ未取得",tide_hourly_cm:tide?.hourly_cm??[],high:tide?.high??[],low:tide?.low??[],tide_cycle:tideCycleForDate(date),data_state:meteo||marine?"モデル予報":"予報データ未取得",
        slots:Array.from({length:17},function(_,i){
          var hour=i+4,key=date+"T"+String(hour).padStart(2,"0")+":00",w=forecastHour(meteo,key),m=forecastHour(marine,key),dir=num(w.wind_direction_10m);
          return {hour:hour,wave_m:num(m.wave_height),period_s:num(m.wave_period),wind_ms:num(w.wind_speed_10m),
            wind_arrow:dir===null?"": ["↓","↙","←","↖","↑","↗","→","↘"][Math.floor((dir+22.5)/45)%8],
            wind_direction:dir===null?"":compass(dir),weather_icon:weatherIcon(num(w.weather_code),hour),
            tide_cm:num(tide?.hourly_cm[hour]),rain_mm:num(w.precipitation),rain_pct:num(w.precipitation_probability),temp_c:num(w.temperature_2m)};
        })};
    })};
  }
  var charts=window.KSGraphs.mount(root,payload());
  function refresh(){
    refreshTides();
    if(loading)return;loading=true;status.textContent="時間別予報を取得中";
    var urls=apiUrls();
    Promise.allSettled([readJson(urls[0]),readJson(urls[1])]).then(function(results){
      if(results[0].status==="fulfilled")meteo=results[0].value;
      if(results[1].status==="fulfilled")marine=results[1].value;
      if(!meteo&&!marine)status.textContent="予報を取得できませんでした。再読み込みしてください。";
      else if(results.every(function(r){return r.status==="fulfilled";})){lastLoaded=Date.now();status.textContent="";}
      else status.textContent="一部の予報を取得できませんでした。未取得項目は「—」です。";
      charts.update(payload());
    }).catch(function(){status.textContent="予報取得時にエラーが発生しました。";}).finally(function(){loading=false;});
  }
  window.addEventListener("pageshow",function(event){if(event.persisted&&Date.now()-lastLoaded>1800000)refresh();});
  document.addEventListener("visibilitychange",function(){if(!document.hidden&&Date.now()-lastLoaded>1800000)refresh();});
  refresh();
})();
