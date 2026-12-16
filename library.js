'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{}}
const cats=['控制器与开发板','显示与触控','摄像头','模拟与电源','传感器与开关','音频与通信','存储器','电机与机械','其他器件'];
const catIcons=['cpu','device-desktop','camera','wave-sine','radar','headphones','database','settings-2','components'];
const kinds=['全部资料','技术手册','工程图纸','应用指南','设计库'];
const scopes=['全部资料','我的收藏','最近查看'];
const stars=new Set(read('chipstars',[]));
let recent=read('chipRecent',[]), scope=0,cat=-1,kind=0,grid=read('chipGrid',false),dark=read('chipDark',false);
const query=$('query');
$('summary').textContent=docs.length+' 份资料　·　'+cats.length+' 个分类　·　'+docs.filter(d=>d.t===kinds[2]).length+' 份图纸';
const norm=s=>s.toLowerCase().replace(/[\s_–-]/g,'');
const size=n=>n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
function button(label,symbol,active,count,handler){
 const el=document.createElement('button');
 el.innerHTML=(symbol?icon(symbol):'')+label+'<em>'+count+'</em>';
 el.classList.toggle('active',active);el.setAttribute('aria-pressed',active);el.onclick=handler;return el;
}
function closeMenu(){document.body.classList.remove('open');$('menu').setAttribute('aria-expanded',false)}
function choose(s,c){scope=s;cat=c;kind=0;query.value='';$('order').selectedIndex=0;closeMenu();render();window.scrollTo(0,0)}
function sidebar(){
 $('scope').replaceChildren(...scopes.map((x,i)=>button(x,['folders','star','history'][i],cat<0&&scope===i,[docs.length,stars.size,recent.length][i],()=>choose(i,-1))));
 $('categories').replaceChildren(...cats.map((x,i)=>button(x,catIcons[i],cat===i,docs.filter(d=>d.c===x).length,()=>choose(0,i))));
}
function row(d){
 const el=document.createElement('article'),k=kinds.indexOf(d.t),ext=d.u.split('.').pop().toUpperCase();
 el.innerHTML='<a class="file"><i class="k'+k+'">'+icon(['','file-description','ruler-2','book-2','file-code'][k])+'</i><div><b></b><small>'+d.t+' · '+ext+'<span class="size-inline"> · '+size(d.s)+'</span></small></div></a><span class="cat">'+d.c+'</span><span class="size">'+size(d.s)+'</span><div class="actions"><button>'+icon('star')+'</button><a>'+icon('download')+'</a></div>';
 const [a,dl]=el.querySelectorAll('a'),star=el.querySelector('button');
 el.querySelector('b').textContent=d.n;a.title=d.f;a.href=dl.href=d.u;
 dl.download=d.f;dl.title='下载 '+d.f;dl.setAttribute('aria-label',dl.title);
 if(ext==='PDF'){a.target='_blank';a.rel='noopener'}else a.download=d.f;
 function mark(){const on=stars.has(d.u);star.classList.toggle('starred',on);star.title=on?'取消收藏':'收藏';star.setAttribute('aria-label',star.title+' '+d.n);star.setAttribute('aria-pressed',on)}
 mark();
 star.onclick=()=>{if(stars.has(d.u))stars.delete(d.u);else stars.add(d.u);write('chipstars',[...stars]);if(scope===1)render();else{mark();sidebar()}};
 a.onclick=dl.onclick=()=>{recent=[d.u,...recent.filter(u=>u!==d.u)].slice(0,30);write('chipRecent',recent);sidebar()};
 return el;
}
function render(){
 sidebar();
 const words=query.value.trim().split(/\s+/).map(norm);
 let base=docs.filter(d=>(cat<0||d.c===cats[cat])&&(!scope||(scope===1?stars.has(d.u):recent.includes(d.u)))&&words.every(w=>norm(d.n+d.f+d.c+d.t).includes(w)));
 $('types').replaceChildren(...kinds.map((x,i)=>button(x,null,i===kind,i?base.filter(d=>d.t===x).length:base.length,()=>{kind=i;render()})));
 let shown=base.filter(d=>!kind||d.t===kinds[kind]);
 const order=$('order').selectedIndex;
 if(order||scope===2)shown.sort((a,b)=>[recent.indexOf(a.u)-recent.indexOf(b.u),a.n.localeCompare(b.n,'zh'),b.s-a.s,a.s-b.s][order]);
 $('place').textContent=cat<0?scopes[scope]:cats[cat];
 $('heading').textContent=query.value.trim()?'搜索结果':$('place').textContent;
 $('num').textContent=shown.length+' 份';
 $('results').classList.toggle('cards',grid);
 for(const id of ['list','grid']){const on=(id==='grid')===grid;$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',on)}
 $('results').hidden=!shown.length;$('empty').hidden=!!shown.length;
 $('empty').querySelector('p').textContent=scope===1&&!stars.size?'点击资料旁的星标，即可在这里找到它。':scope===2&&!recent.length?'打开或下载资料后，这里会显示最近 30 份记录。':'没有匹配的资料，试试其他型号或分类。';
 $('items').replaceChildren(...shown.map(row));
}
function theme(){document.documentElement.classList.toggle('dark',dark);$('theme').innerHTML=icon(dark?'sun':'moon');$('theme').title=dark?'浅色模式':'深色模式'}
$('theme').onclick=()=>{dark=!dark;write('chipDark',dark);theme()};
$('menu').onclick=()=>{document.body.classList.add('open');$('menu').setAttribute('aria-expanded',true)};
$('close').onclick=$('shade').onclick=closeMenu;
$('reset').onclick=()=>choose(0,-1);
for(const id of ['list','grid'])$(id).onclick=()=>{grid=id==='grid';write('chipGrid',grid);render()};
query.oninput=$('order').onchange=render;
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&e.target!==query){e.preventDefault();closeMenu();query.focus()}if(e.key==='Escape')closeMenu()});
theme();render();
