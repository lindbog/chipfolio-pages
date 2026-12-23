'use strict';
const $ = id => document.getElementById(id);
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon));
document.querySelectorAll('[data-dismiss]').forEach(el => el.onclick=()=>el.closest('dialog').close());

function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem(key)) ?? fallback} catch {return fallback}
}
function write(key, value) {
  try {localStorage.setItem(key,JSON.stringify(value));return true} catch {return false}
}
const cats=categories.map(x=>x.name);
const catIcons=categories.map(x=>x.icon);
const kinds=['全部资料','技术手册','工程图纸','应用指南','设计库'];
const scopes=['全部资料','我的收藏','最近查看','我的笔记'];
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/×/g,'x').replace(/[\s_–.－-]/g,'');
const size=n=>n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
const pageCounts=read('chipCounts',{});
const series=$('series');
const library=[...docs,...officialCatalog].map(d=>{
  const id=d.u.split('/').pop().split('.')[0], ext=d.u.split('.').pop().toUpperCase();
  const model=d.n.toUpperCase().match(/(?:STM32[A-Z][0-9]{3}|OV[0-9]{4}|GT[0-9]{3,4}|WKS[A-Z0-9]+|RDA[0-9]{4}|LT[0-9]{3})/)?.[0]||'';
  const original=d.c;
  const keyword=({'23f81c2c46e1':'LTST-C190YKT LED 黄灯','66c734e83c79':'接触式图像传感器 CIS','db181540efe5':'石英谐振器 8MHz'})[id];
  d={...d,...classify(d,id)};
  return {...d,id,ext,pdf:ext==='PDF',pages:pageCounts[id]||0,title:d.n,
    tags:[],model:d.part||model,search:norm([original,keyword,d.group,d.spec,d.code,d.alias,d.f,d.n,d.c,d.t,ext].join('|'))};
});
const branches=cats.map((name,i)=>{
 const docs=library.filter(d=>d.c===name);
 const children=[...new Set(docs.map(d=>d.group))].sort((a,b)=>a.localeCompare(b,'zh',{numeric:true}));
 return {name,docs,children};
});
const vendors=['安路','高云','紫光同创','AMD / Xilinx','通用原理图'];
branches[1].children.sort((a,b)=>vendors.indexOf(a)-vendors.indexOf(b));
let leaf='';
function filterBranch(){
 const bar=$('seriesBar'),chips=$('children');
 const branch=branches[cat];
 const options=branch?[branch]:branches;
 series.replaceChildren(new Option(branch?'全部'+(cat===0?'系列':'子类'):'全部器件',''));
 for(const b of options){
   const set=document.createElement('optgroup');set.label=b.name;
   for(const name of b.children)set.append(new Option(name+' · '+b.docs.filter(d=>d.group===name).length,name));
   series.append(set);
 }
 series.value=leaf;
 const inline=branch&&branch.children.length<=7;
 chips.hidden=!inline;series.hidden=!!inline;
 $('branchName').textContent=branch?branch.name:'分类直达';
 $('clearBranch').hidden=!branch;
 chips.replaceChildren();
 if(inline)for(const name of ['',...branch.children]){
   chips.append(button(name||'全部',null,name===leaf,branch.docs.filter(d=>!name||d.group===name).length,()=>selectGroup(name)));
 }
 bar.hidden=scope!==0;
 $('hot').hidden=!!branch||scope!==0||!!query.value.trim();
}
function selectGroup(name){
 if(name)cat=branches.findIndex(b=>b.children.includes(name));
 leaf=name;kind=0;query.value='';render();
}
series.onchange=()=>selectGroup(series.value);
$('clearBranch').onclick=()=>choose(0,-1);
const byId = new Map(library.map(d=>[d.id,d]));
const validPaths = new Set(library.map(d=>d.u));
const safePaths = arr => Array.isArray(arr)? [...new Set(arr.filter(u=>validPaths.has(u)))]:[];
const stars = new Set(safePaths(read('chipstars',[])));
let recent=safePaths(read('chipRecent',[])), progress=read('chipPages',{}), notes=read('chipNotes',{});
let scope=0,cat=-1,kind=0,grid=read('chipGrid',!matchMedia('(max-width:680px)').matches),dark=read('chipDark',false);
const query=$('query');
const notePages=d=>Object.keys(notes[d.id]||{}).map(Number).sort((a,b)=>a-b);
const hasNote=d=>notePages(d).length>0;
const lastPage=d=>Math.max(1,Math.min(d.pages||100000,progress[d.id]||1));
const noteText=(d,p)=>notes[d.id]?.[p]||'';
const tokens=s=>s.trim().split(/\s+/).map(norm).filter(Boolean);
function matches(d,words) {
  return words.every(w=>d.search.includes(w)||notePages(d).some(p=>norm(noteText(d,p)).includes(w)));
}
function remember(d) {
  recent=[d.u,...recent.filter(u=>u!==d.u)].slice(0,30);
  write('chipRecent',recent);
}
function starButton(el,d,onChange) {
  const on=stars.has(d.u);
  el.innerHTML=icon('star');
  el.classList.toggle('starred',on);
  el.title=on?'取消收藏':'收藏';
  el.setAttribute('aria-label',el.title+' '+d.title);
  el.setAttribute('aria-pressed',on);
  el.onclick=()=>{
    if(stars.has(d.u)) stars.delete(d.u); else stars.add(d.u);
    write('chipstars',[...stars]);
    starButton(el,d,onChange);
    onChange?.();
  };
}
function button(label,symbol,active,count,handler){
  const el=document.createElement('button');
  if(symbol) el.innerHTML=icon(symbol);
  el.append(label);
  if(count!==null){const n=document.createElement('em');n.textContent=count;el.append(n)}
  el.classList.toggle('active',active);
  el.setAttribute('aria-pressed',active);
  el.onclick=handler;
  return el;
}
function closeMenu(){
  document.body.classList.remove('open');
  $('menu').setAttribute('aria-expanded',false);
  document.querySelector('main').inert=false;
}
function choose(s,c,term=''){
  leaf='';scope=s;cat=c;kind=0;query.value=term;$('order').selectedIndex=0;
  closeMenu();render();window.scrollTo(0,0);
}
function sidebar(){
  const counts=[library.length,stars.size,recent.length,library.filter(hasNote).length];
  $('scope').replaceChildren(...scopes.map((x,i)=>button(x,['folders','star','history','notes'][i],cat<0&&!leaf&&scope===i,counts[i],()=>choose(i,-1))));
  const nav=$('categories');nav.replaceChildren();
  branches.forEach(({name,docs},i)=>{
    const section=sections.find(([start])=>start===i);
    if(section){const h=document.createElement('h3');h.textContent=section[1];nav.append(h)}
    const parent=button(name,catIcons[i],cat===i,docs.length,()=>choose(0,i));
    if(cat===i)parent.setAttribute('aria-current','true');
    nav.append(parent);
  });
}
function resume(){
  const d=recent.map(u=>library.find(v=>v.u===u)).find(v=>v?.pdf&&progress[v.id]);
  $('resume').hidden=!!leaf||!d||!d.pages||cat!==-1||scope!==0||kind!==0||!!query.value;
  if($('resume').hidden)return;
  $('resume').innerHTML=icon('book-2')+'继续阅读<b></b><small>第 '+lastPage(d)+' / '+d.pages+' 页</small>'+icon('chevron-right');
  $('resume').querySelector('b').textContent=d.title;
  $('resume').onclick=()=>openReader(d);
}

let localOnly=false;
const todayIndex=()=>Math.floor((Date.now()+28800000)/86400000);
function deviceData(d,type){
 const data=read('chipUsageV1',{}),day=todayIndex();
 if(d){
   const item=data[d.id]??={views:0,downloads:0,days:{}};
   const pair=item.days[day]??=[0,0];
   if(type==='v'){item.views++;pair[0]++}else{item.downloads++;pair[1]++}
   for(const t in item.days)if(+t<day-29)delete item.days[t];
   write('chipUsageV1',data);
 }
 return new Map(Object.entries(data).map(([id,item])=>{
   let weekV=0,weekD=0,todayV=0,todayD=0,monthV=0,monthD=0;
   for(const [t,pair] of Object.entries(item.days)){
     if(+t===day){todayV+=pair[0];todayD+=pair[1]}
     if(+t>=day-29&&+t<=day){monthV+=pair[0];monthD+=pair[1]}
     if(+t>=day-6&&+t<=day){weekV+=pair[0];weekD+=pair[1]}
   }
   return [id,{id,views:item.views,downloads:item.downloads,weekV,weekD,todayV,todayD,monthV,monthD}];
 }));
}
let counts=null,expanded=false;
function totals(id){
 const n=counts?.get(id);
 return counts?(localOnly?'本机 · ':'')+'浏览 '+(n?.views||0)+'　下载 '+(n?.downloads||0):'浏览 —　下载 —';
}
let hotMetric='weekV',period='week';
const ranges={today:'今日',week:'近 7 天',month:'近 30 天',all:'总榜'};
const periods=[...$('periods').querySelectorAll('button')];
for(const el of periods)el.onclick=()=>{period=el.value;expanded=false;paintHot()};
for(const metric of ['weekV','weekD']){
 $(metric).onclick=()=>{
   if(metric===hotMetric)return;
   hotMetric=metric;expanded=false;paintHot();
 };
}
function paintHot(){
 for(const el of periods)el.setAttribute('aria-pressed',el.value===period);
 const key=period==='all'?(hotMetric==='weekV'?'views':'downloads'):period+hotMetric.slice(-1);
 const label=hotMetric==='weekV'?'浏览':'下载点击';
 for(const metric of ['weekV','weekD'])$(metric).setAttribute('aria-pressed',metric===hotMetric);
 document.querySelector('.hotHead strong').textContent=localOnly?'本机热门榜':'热门榜';
 const list=$('leaders');
 list.replaceChildren();
 const top=[...(counts?.values()||[])].filter(n=>byId.get(n.id)?.t==='技术手册'&&n[key]>0)
 .sort((a,b)=>b[key]-a[key]||a.id.localeCompare(b.id)).slice(0,10);
 $('hotToggle').hidden=top.length<=3;
 $('hotToggle').textContent=expanded?'收起 ↑':'展开前十 ↓';
 $('hotToggle').setAttribute('aria-expanded',expanded);
 top.slice(0,expanded?10:3).forEach((n,i)=>{
   const d=byId.get(n.id),b=document.createElement('button');
   b.innerHTML='<em></em><strong></strong><span></span>';
   b.firstChild.textContent=String(i+1).padStart(2,'0');
   b.children[1].textContent=d.title;b.title=d.title;
   b.lastChild.textContent=n[key]+' 次'+label;
   b.onclick=()=>openReader(d);list.append(b);
 });
 const description=top.length?ranges[period]+' · 按技术手册'+label+'次数排名':ranges[period]+'暂无技术手册'+label+'记录';
 $('hotInfo').textContent=counts?(localOnly?'全站统计暂不可用，仅显示本机记录 · ':'')+description+' · 下方资料显示累计次数':'正在加载全站统计…';
 document.querySelectorAll('.meter').forEach(el=>el.textContent=totals(el.dataset.doc));
}
$('hotToggle').onclick=()=>{expanded=!expanded;paintHot()};
const endpoint='https://ejhntokgoekwsntxnptm.supabase.co/rest/v1/rpc/chipfolio_periods';
const publicKey='sb_publishable_Pd6QCsK7z05yOuMPmDi8sg_5n6mvi29';
async function loadTotals(body){
 const res=await fetch(endpoint,{
   method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},
   body:JSON.stringify(body?{event:body}:{}),credentials:'omit',referrerPolicy:'no-referrer',
   keepalive:!!body,signal:AbortSignal.timeout(10000)
 });
 if(!res.ok)throw Error();
 const rows=await res.json();
 if(!Array.isArray(rows))throw Error();
 return rows;
}
let queue=Promise.resolve();
function syncCounts(body){
 queue=queue.then(async()=>{
   try{
     const rows=await loadTotals(body);
     counts=new Map(rows.map(n=>[n.id,n]));localOnly=false;
   }catch{
     localOnly=true;counts=deviceData();
   }
   paintHot();
 });
 return queue;
}
const hits=new Map();
function hit(d,type){
 const key=d.id+'/'+type,now=Date.now();
 if(now-(hits.get(key)||0)<3000)return;
 hits.set(key,now);
 const saved=deviceData(d,type);
 if(localOnly){counts=saved;paintHot()}
 syncCounts(key);
}
paintHot();syncCounts();
setInterval(()=>{if(!document.hidden)syncCounts()},60000);

function row(d,words){
  const el=document.createElement('article'), k=kinds.indexOf(d.t);
  el.className='k'+k;
  const page=notePages(d).find(p=>words.some(w=>norm(noteText(d,p)).includes(w))) || (scope===3?notePages(d)[0]:0);
  const info=[d.part?d.code:d.ext,d.pages?d.pages+' 页':'',size(d.s)].filter(Boolean);
  el.innerHTML='<a class="file"><div class="thumb"></div><div class="title"><b></b><small></small></div></a>'+
    '<span class="badge">'+d.t+'</span><span class="cat">'+d.group+'</span><span class="size">'+size(d.s)+'</span>'+
    '<div class="actions"><button></button><a>'+icon('download')+'</a></div>';
  const [a,dl]=el.querySelectorAll('a'), thumb=el.querySelector('.thumb');
  thumb.innerHTML=icon(catIcons[cats.indexOf(d.c)]);
  const caption=document.createElement('strong');
  caption.textContent=d.model||d.n.split(/[ _]/)[0].slice(0,12);
  thumb.append(caption);
  el.querySelector('b').textContent=d.title;
  const small=el.querySelector('small');
  const meter=document.createElement('div');
  meter.className='meter';meter.dataset.doc=d.id;
  meter.textContent=totals(d.id);small.after(meter);
  small.textContent=(grid?'':d.t+' · ')+(grid||matchMedia('(max-width:1130px)').matches?info:info.slice(0,-1)).join(' · ');
  if(d.part){
    small.textContent='HTML · '+d.spec;
    const source=document.createElement('a');
    source.href=d.source;source.target='_blank';source.rel='noopener noreferrer';
    source.className='factory';source.textContent=d.code+' · '+(d.source.endsWith('.pdf')?'原厂 PDF':'原厂资料')+' ↗';
    source.onclick=()=>{hit(d,'v');remember(d);sidebar()};
    el.insertBefore(source,el.querySelector('.actions'));
  }
  if(hasNote(d)){
    const mark=document.createElement('span');
    mark.className='noted';mark.innerHTML=icon('notes');mark.title='有笔记';
    small.append(mark);
  }
  if(page){
    const excerpt=document.createElement('div');
    excerpt.className='excerpt';excerpt.textContent=(d.pdf?'第 '+page+' 页 · ':'')+noteText(d,page);
    small.after(excerpt);
  }
  if(d.pages>1&&progress[d.id]){
    const bar=document.createElement('span');bar.className='progress';
    bar.style.width=(100*lastPage(d)/d.pages)+'%';thumb.append(bar);
  }
  a.title=d.f;a.href=dl.href=d.u;
  dl.download=d.f;dl.title='下载 '+d.f;dl.setAttribute('aria-label',dl.title);
  dl.onclick=()=>{hit(d,"d");remember(d);sidebar()};
  if(d.part){
    a.target='_blank';a.rel='noopener';a.onclick=()=>{hit(d,'v');remember(d);sidebar()};
    starButton(el.querySelector('button'),d,()=>scope===1?render():sidebar());
    return el;
  }
  if(d.pdf) {a.target='_blank';a.rel='noopener'} else a.download=d.f;
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey){hit(d,d.pdf?'v':'d');return;}
    e.preventDefault();openReader(d,page||lastPage(d),!!page);
  };
  starButton(el.querySelector('button'),d,()=>scope===1?render():sidebar());
  return el;
}
function render(){
  sidebar();resume();filterBranch();
  const words=tokens(query.value);
  const base=library.filter(d=>(!leaf||d.group===leaf)&&(cat<0||d.c===cats[cat])&&
    [true,stars.has(d.u),recent.includes(d.u),hasNote(d)][scope]&&matches(d,words));
  $('types').replaceChildren(...kinds.map((x,i)=>button(x,null,i===kind,i?base.filter(d=>d.t===x).length:base.length,()=>{kind=i;render()})));
  const shown=base.filter(d=>!kind||d.t===kinds[kind]);
  const order=$('order').selectedIndex;
  if(order||scope===2)shown.sort((a,b)=>[recent.indexOf(a.u)-recent.indexOf(b.u),a.title.localeCompare(b.title,'zh'),b.s-a.s,a.s-b.s,b.pages-a.pages][order]);
  $('place').textContent=cat<0?scopes[scope]:cats[cat]+(leaf?' / '+leaf:'');
  $('heading').textContent=words.length?'搜索结果':$('place').textContent;
  $('num').textContent=shown.length+' 份';
  $('results').classList.toggle('cards',grid);
  for(const id of ['list','grid']){
    const on=(id==='grid')===grid;
    $(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',on);
  }
  $('results').hidden=!shown.length;$('empty').hidden=!!shown.length;
  $('empty').querySelector('p').textContent=scope===1&&!stars.size?'点击星标收藏常用资料。':scope===2&&!recent.length?'打开或下载资料后，这里会显示最近 30 份记录。':scope===3&&!library.some(hasNote)?'打开资料后，可以给当前页添加笔记。':'没有匹配的资料，试试其他型号或分类。';
  $('items').replaceChildren(...shown.map(d=>row(d,words)));
  $('quick').replaceChildren(...['STM32','FPGA','OV2640','GT911'].map((key,i)=>
    button(key,null,i===1?cat===1:query.value===key,null,()=>i===1?choose(0,cat===1?-1:1):choose(0,-1,query.value===key?'':key))));
}
function theme(){
  document.documentElement.classList.toggle('dark',dark);
  $('theme').innerHTML=icon(dark?'sun':'moon');$('theme').title=dark?'浅色模式':'深色模式';
}
$('summary').textContent=library.length+' 份资料　·　'+cats.length+' 个分类　·　'+library.filter(d=>d.t===kinds[2]).length+' 份图纸';
$('theme').onclick=()=>{dark=!dark;write('chipDark',dark);theme()};
$('menu').onclick=()=>{
  document.body.classList.add('open');$('menu').setAttribute('aria-expanded',true);
  document.querySelector('main').inert=true;$('close').focus();
};
matchMedia('(max-width:920px)').onchange=closeMenu;
matchMedia('(max-width:1130px)').onchange=()=>render();
$('close').onclick=$('shade').onclick=closeMenu;
$('home').onclick=$('reset').onclick=()=>choose(0,-1);
for(const id of ['list','grid'])$(id).onclick=()=>{grid=id==='grid';write('chipGrid',grid);render()};
query.oninput=$('order').onchange=()=>render();
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&e.target!==query){e.preventDefault();closeMenu();query.focus()}
  if(e.key==='Escape')closeMenu();
});
window.addEventListener('scroll',()=>{$('backTop').hidden=scrollY<650},{passive:true});
$('backTop').onclick=()=>window.scrollTo(0,0);

function stats(){
  $('stats').textContent=stars.size+' 份收藏  ·  '+Object.keys(progress).length+' 份进度  ·  '+library.reduce((n,d)=>n+notePages(d).length,0)+' 条笔记';
}
$('backup').onclick=()=>{stats();$('backupStatus').textContent='';$('backupBox').showModal()};
$('export').onclick=()=>{
  const data=JSON.stringify({app:'chipfolio',version:1,stars:[...stars],recent,progress,notes},null,2);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download='芯册备份-'+new Date().toISOString().slice(0,10)+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('import').onclick=()=>$('restore').click();
$('restore').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try {
    if(file.size>16000000)throw Error();
    const data=JSON.parse(await file.text());
    if(data?.app!=='chipfolio'||data.version!==1||!Array.isArray(data.stars)||!Array.isArray(data.recent))throw Error();
    const nextNotes=JSON.parse(JSON.stringify(notes)), nextProgress={...progress};
    for(const d of library) {
      const p=data.progress?.[d.id];
      if(d.pdf&&!progress[d.id]&&Number.isInteger(p)&&p>=1&&p<=(d.pages||100000))nextProgress[d.id]=p;
      for(const [key,val] of Object.entries(data.notes?.[d.id]||{})){
        if(!/^[1-9]\d*$/.test(key)||Number(key)>(d.pdf?d.pages||100000:1)||typeof val!=='string'||val.length>2000||!val.trim())continue;
        (nextNotes[d.id]??={})[key]??=val;
      }
    }
    const nextStars=new Set([...stars,...safePaths(data.stars)]);
    const nextRecent=safePaths([...recent,...data.recent]).slice(0,30);
    if(!write('chipNotes',nextNotes)||!write('chipPages',nextProgress)||!write('chipstars',[...nextStars])||!write('chipRecent',nextRecent)){
      $('backupStatus').textContent='浏览器存储不可用或空间不足，未能完整导入。';return;
    }
    notes=nextNotes;progress=nextProgress;recent=nextRecent;nextStars.forEach(u=>stars.add(u));
    stats();render();$('backupStatus').textContent='导入完成，已有内容已保留。';
  }catch{$('backupStatus').textContent='无法读取，请选择芯册导出的 JSON 备份。'}
};
theme();render();
