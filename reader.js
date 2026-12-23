'use strict';
const reader=$('reader'), narrowReader=matchMedia('(max-width: 850px)');
const assetRoot=new URL('vendor/pdfjs/',document.baseURI).href;
let primary,secondary,noticeTimer,returnFocus;
const clamp=(v,min,max)=>Math.min(Math.max(v,min),max);
function message(text){
  $('notice').textContent=text;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').textContent='',2800);
}
const makeButton=(name,label,action)=>{
  const el=document.createElement('button');
  el.title=label;el.setAttribute('aria-label',label);el.innerHTML=icon(name);el.onclick=action;
  return el;
};
const pageLink=(d,p)=>d.u+(d.pdf?'#page='+p:'');
const cleanText=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
class Pane {
  constructor(root,d,page){
    this.root=root;this.d=d;this.page=page;this.zoom=1;this.rotation=0;this.ticket=0;this.findId=0;
    this.fit=false;
    root.hidden=false;
    root.innerHTML='<div class="pane-name"><b></b></div><div class="bar"></div><div class="find" hidden></div><div class="viewport" tabindex="0"><div class="sheet"></div><div class="state" role="status"></div></div>';
    root.setAttribute('aria-label',d.title);
    const name=root.querySelector('.pane-name');name.firstChild.textContent=d.title;
    if(root.id==='second'){
      name.append(makeButton('refresh','更换对照资料',pickDocument),makeButton('x','退出对照',endCompare));
    }
    this.viewport=root.querySelector('.viewport');
    this.sheet=root.querySelector('.sheet');
    this.state=root.querySelector('.state');
    this.bar=root.querySelector('.bar');
    this.find=root.querySelector('.find');
    if(!d.pdf){
      this.bar.hidden=true;
      this.fallback(d.ext+' 文件，请下载后使用对应软件打开。');
      return;
    }
    this.before=makeButton('chevron-left','上一页',()=>this.go(this.page-1));
    this.after=makeButton('chevron-right','下一页',()=>this.go(this.page+1));
    this.field=document.createElement('input');
    this.field.type='text';this.field.inputMode='numeric';this.field.setAttribute('aria-label','页码');
    this.field.onfocus=()=>this.field.select();
    this.field.onchange=()=>this.go(Number(this.field.value));
    this.field.onkeydown=e=>{if(e.key==='Enter')this.field.blur()};
    this.total=document.createElement('span');this.total.textContent='/ '+(d.pages||'…');
    this.scale=makeButton('zoom-reset','按宽度适配',()=>{this.fit=false;this.zoom=1;this.paint()});
    this.scale.className='zoomLabel';
    this.smaller=makeButton('minus','缩小',()=>this.changeZoom(1/1.25));
    this.larger=makeButton('plus','放大',()=>this.changeZoom(1.25));
    const split=document.createElement('span');split.className='split';
    this.bar.append(this.before,this.field,this.total,this.after,split,this.smaller,this.scale,this.larger,
      makeButton('maximize','适应整页',()=>{this.fit=true;this.paint()}),
      makeButton('rotate-clockwise','顺时针旋转',()=>{this.rotation=(this.rotation+90)%360;this.paint()}),
      makeButton('file-search','文内查找',()=>this.toggleFind()));
    this.find.innerHTML='<input type="search" aria-label="文内关键词" placeholder="输入关键词，回车查找下一页"><small role="status"></small>';
    this.term=this.find.firstChild;
    this.hint=this.find.lastChild;
    this.find.append(makeButton('chevron-left','上一个匹配页',()=>this.search(-1)),
      makeButton('chevron-right','下一个匹配页',()=>this.search(1)),
      makeButton('x','关闭查找',()=>this.toggleFind()));
    this.term.oninput=()=>{this.findId++;this.lastTerm='';this.hint.textContent=''};
    this.term.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)this.search(e.shiftKey?-1:1)};
    this.updateBar();
    this.state.textContent='正在载入 PDF…';
    this.resize=new ResizeObserver(()=>{
      clearTimeout(this.debounce);
      this.debounce=setTimeout(()=>{if(this.viewport.clientWidth)this.paint(true)},140);
    });
    this.resize.observe(this.viewport);
    this.load();
  }
  async load(){
    try{
      const api=await import('./vendor/pdfjs/pdf.min.mjs');
      if(this.dead)return;
      api.GlobalWorkerOptions.workerSrc=assetRoot+'pdf.worker.min.mjs';
      this.api=api;
      this.task=api.getDocument({url:new URL(this.d.u,document.baseURI).href,
        cMapUrl:assetRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:assetRoot+'standard_fonts/',
        wasmUrl:assetRoot+'wasm/',iccUrl:assetRoot+'iccs/',isEvalSupported:false,
        disableAutoFetch:true,disableStream:true,rangeChunkSize:262144});
      this.task.onProgress=({loaded,total})=>{
        if(!this.dead&&!this.pdf&&total)this.state.textContent='正在载入 PDF · '+Math.min(100,Math.round(100*loaded/total))+'%';
      };
      this.pdf=await this.task.promise;
      if(this.dead)return;
      this.d.pages=this.pdf.numPages;
      pageCounts[this.d.id]=this.d.pages;
      write('chipCounts',pageCounts);
      this.total.textContent='/ '+this.pdf.numPages;
      this.go(this.page);
      if(this.d.pages>1)this.bar.prepend(makeButton('list-search','章节目录',()=>showOutline(this)));
    }catch(error){
      if(!this.dead){console.warn('PDF load',error);this.fallback('无法在站内预览，请打开原件。')}
    }
  }
  updateBar(){
    this.field.value=this.page;
    this.before.disabled=this.page<=1;this.after.disabled=this.page>=this.d.pages;
    this.scale.textContent=Math.round(this.zoom*100)+'%';
    this.larger.disabled=this.zoom>=5;this.smaller.disabled=this.zoom<=0.25;
  }
  fallback(text){
    this.sheet.replaceChildren();this.sheet.removeAttribute('style');
    this.state.hidden=false;this.state.textContent=text;
    const link=document.createElement('a');link.href=pageLink(this.d,this.page);link.className='primary';
    if(this.d.pdf){link.target='_blank';link.rel='noopener';link.textContent='打开原件'}
    else{link.onclick=()=>hit(this.d,'d');link.download=this.d.f;link.textContent='下载 '+this.d.ext}
    this.state.append(link);
  }
  go(page,fromFind=false){
    if(!this.pdf)return;
    if(!fromFind){this.findId++;this.lastTerm='';this.hint.textContent=''}
    const n=Number.isInteger(page)?clamp(page,1,this.d.pages):this.page;
    this.page=n;this.updateBar();
    this.viewport.scrollTo(0,0);
    if(this===primary){updateNote();syncPage();$('meta').firstChild.textContent=[this.d.c,this.d.t,this.d.ext,this.d.pages+' 页',size(this.d.s)].join(' · ')}
    this.paint();
  }
  changeZoom(factor){
    this.fit=false;this.zoom=clamp(this.zoom*factor,0.25,5);
    this.paint(true);
  }
  async paint(keepPosition=false){
    if(!this.pdf||this.dead||!this.viewport.clientWidth)return;
    const ticket=++this.ticket;
    this.job?.cancel();this.textLayer?.cancel();
    const view=this.viewport, sheet=this.sheet, n=this.page;
    const cx=(view.scrollLeft+view.clientWidth/2)/Math.max(1,view.scrollWidth);
    const cy=(view.scrollTop+view.clientHeight/2)/Math.max(1,view.scrollHeight);
    if(this.displayed!==n){sheet.replaceChildren();sheet.removeAttribute('style');this.state.hidden=false;this.state.textContent='第 '+n+' 页载入中…'}
    try{
      const page=await this.pdf.getPage(n);
      if(ticket!==this.ticket)return;
      const rotation=(page.rotate+this.rotation)%360;
      const base=page.getViewport({scale:1,rotation});
      const width=Math.max(120,view.clientWidth-32),height=Math.max(100,view.clientHeight-32);
      const unit=width/base.width;
      if(this.fit)this.zoom=Math.min(1,height/base.height/unit);
      const vp=page.getViewport({scale:unit*this.zoom,rotation});
      this.updateBar();
      const ratio=Math.min(Math.max(1.5,devicePixelRatio),2,Math.sqrt(12000000/(vp.width*vp.height)),8000/Math.max(vp.width,vp.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(vp.width*ratio);canvas.height=Math.ceil(vp.height*ratio);
      canvas.setAttribute('aria-label',this.d.title+' 第 '+n+' 页');
      this.job=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp,transform:[ratio,0,0,ratio,0,0]});
      await this.job.promise;
      if(ticket!==this.ticket)return;
      this.displayed=n;this.state.hidden=true;
      const layer=document.createElement('div');
      layer.className='textLayer';
      sheet.style.width=vp.width+'px';sheet.style.height=vp.height+'px';
      layer.style.setProperty('--total-scale-factor',vp.scale*(vp.userUnit||1));
      sheet.replaceChildren(canvas,layer);
      if(keepPosition)view.scrollTo(cx*view.scrollWidth-view.clientWidth/2,cy*view.scrollHeight-view.clientHeight/2);
      else view.scrollTo(0,0);
      progress[this.d.id]=n;write('chipPages',progress);
      try{
        this.textLayer=new this.api.TextLayer({textContentSource:page.streamTextContent(),container:layer,viewport:vp});
        await this.textLayer.render();
        if(ticket===this.ticket)this.highlight();
      }catch{ /* Scans and restricted text still have a rendered page. */ }
    }catch(error){
      if(ticket===this.ticket&&!this.dead){console.warn('PDF render',error);this.fallback('此页无法渲染，请打开原件。')}
    }
  }
  toggleFind(){
    this.find.hidden=!this.find.hidden;this.findId++;
    if(!this.find.hidden){this.term.focus();this.term.select()}
    else{this.lastTerm='';this.hint.textContent='';this.highlight()}
  }
  highlight(){
    const word=this.lastTerm;
    const spans=this.sheet.querySelectorAll('.textLayer span');
    for(const el of spans)el.classList.toggle('match',!!word&&cleanText(el.textContent).includes(word));
    const hit=this.sheet.querySelector('.match');
    if(hit)hit.scrollIntoView({block:'center',inline:'nearest'});
  }
  async search(dir){
    const word=cleanText(this.term.value),id=++this.findId;
    if(!word||!this.pdf){this.hint.textContent=word?'加载中':'请输入关键词';return}
    const count=this.d.pages,start=this.page,offset=word===this.lastTerm?1:0;
    this.lastTerm=word;
    try{
      for(let i=offset;i<count+offset;i++){
        const n=(start-1+dir*i+count)%count+1;
        if(id!==this.findId)return;
        this.hint.textContent='查找第 '+n+' 页';
        const page=await this.pdf.getPage(n);
        if(id!==this.findId)return;
        const text=await page.getTextContent();
        if(id!==this.findId)return;
        const found=cleanText(text.items.map(x=>x.str).join('')).includes(word);
        if(n!==this.page)page.cleanup();
        if(found){
          this.hint.textContent='第 '+n+' 页';
          if(n===this.displayed&&n===this.page)this.highlight();
          else this.go(n,true);
          return;
        }
      }
      this.hint.textContent='未找到文本';this.highlight();
    }catch{if(id===this.findId)this.hint.textContent='查找中断'}
  }
  destroy(){
    this.dead=true;this.findId++;this.ticket++;
    this.resize?.disconnect();clearTimeout(this.debounce);
    this.job?.cancel();this.textLayer?.cancel();
    this.task?.destroy().catch(()=>{});
    this.root.replaceChildren();this.root.hidden=true;
  }
}


function setDetails(on){
  $('details').hidden=!on;
  $('info').classList.toggle('active',on);$('info').setAttribute('aria-pressed',on);
}
function noteList(){
  const d=primary.d, pages=notePages(d);
  const box=$('annotations');box.replaceChildren();
  if(!d.pdf||!pages.length)return;
  const title=document.createElement('h4');title.textContent='已记笔记 · '+pages.length;
  box.append(title);
  for(const p of pages){
    const link=document.createElement('button');
    const number=document.createElement('span');number.textContent='第 '+p+' 页';
    const excerpt=document.createElement('b');excerpt.textContent=noteText(d,p);
    link.append(number,excerpt);link.classList.toggle('active',p===primary.page);
    link.onclick=()=>{primary.go(p);if(narrowReader.matches)setDetails(false)};
    box.append(link);
  }
}
function updateNote(){
  const {d,page}=primary;
  $('raw').href=pageLink(d,page);
  $('noteLabel').textContent=d.pdf?'第 '+page+' 页笔记':'资料笔记';
  $('memo').value=noteText(d,page);$('saved').textContent='';
  noteList();
}
$('memo').oninput=()=>{
  const {d,page}=primary;
  const text=$('memo').value;
  if(text.trim()) (notes[d.id]??={})[page]=text;
  else if(notes[d.id])delete notes[d.id][page];
  $('saved').textContent=write('chipNotes',notes)?'已保存':'未保存，请导出备份';
  noteList();
};
function aligned(d){
  const model=primary.d.model;
  return !!model&&d.model===model;
}
function option(d,handler){
  const el=document.createElement('button');
  el.innerHTML=icon(d.pdf?'file-description':'file-code');
  const info=document.createElement('span');info.textContent=d.title;
  const extra=document.createElement('small');extra.textContent=d.t+' · '+(d.pages?d.pages+' 页':d.ext)+' · '+size(d.s);
  info.append(extra);el.append(info);el.onclick=()=>handler(d);
  return el;
}
function alternatives(){
  const d=primary.d;
  const score=v=>aligned(v)?3:v.group===d.group?2:v.c===d.c?1:0;
  return library.filter(x=>x!==d).sort((a,b)=>score(b)-score(a));
}
function updateDetails(){
  const d=primary.d;
  $('meta').replaceChildren();
  const meta=document.createElement('p');
  meta.textContent=[d.c,d.t,d.ext,d.pages?d.pages+' 页':'',size(d.s)].filter(Boolean).join(' · ');
  const name=document.createElement('small');name.textContent=d.f;
  $('meta').append(meta,name);
  $('tags').replaceChildren(...d.tags.map(t=>{
    const el=document.createElement('span');el.textContent=t;return el;
  }));
  const related=$('related');
  related.replaceChildren();
  const others=alternatives().filter(v=>v.c===d.c||aligned(v)).slice(0,5);
  if(others.length){
    const title=document.createElement('h4');title.textContent='相关资料';
    related.append(title,...others.map(v=>option(v,x=>openReader(x))));
  }
  updateNote();$('details').querySelector('.details-body').scrollTop=0;
}
function endCompare(){
  secondary?.destroy();secondary=null;
  reader.classList.remove('comparing');
  $('compare').classList.remove('active');$('compare').setAttribute('aria-pressed',false);
  $('compare').querySelector('span').textContent='对照';$('compare').setAttribute('aria-label','对照');
}
function compareWith(d){
  $('pick').close();
  endCompare();setDetails(false);
  reader.classList.add('comparing');
  $('compare').classList.add('active');$('compare').setAttribute('aria-pressed',true);
  $('compare').querySelector('span').textContent='退出对照';$('compare').setAttribute('aria-label','退出对照模式');
  secondary=new Pane($('second'),d,lastPage(d));
  hit(d,'v');remember(d);
}
function filterOptions(){
  const words=tokens($('pickQuery').value);
  const hits=alternatives().filter(x=>x.pdf&&matches(x,words));
  $('options').replaceChildren(...hits.map(v=>option(v,compareWith)));
  if(!hits.length)$('options').textContent='未找到其他匹配的 PDF';
  $('options').scrollTop=0;
}
function pickDocument(){
  $('pickQuery').value='';filterOptions();$('pick').showModal();$('pickQuery').focus();
}
$('pickQuery').oninput=filterOptions;
$('compare').onclick=()=>{
  if(secondary)endCompare();else pickDocument();
};
$('info').onclick=()=>{
  if(secondary)endCompare();
  setDetails($('details').hidden);
};
$('fold').onclick=()=>setDetails(false);
function openReader(d,p=lastPage(d),note=false){
  if(d.part){hit(d,'v');remember(d);sidebar();window.open(d.u,'_blank','noopener');return}
  const page=clamp(Math.floor(+p)||1,1,d.pdf?d.pages||100000:1);
  if(!reader.open)returnFocus=document.activeElement;
  endCompare();primary?.destroy();
  $('notice').textContent='';
  $('readTitle').textContent=d.title;$('readTitle').title=d.f;
  $('compare').hidden=$('raw').hidden=!d.pdf;
  $('download').onclick=()=>hit(d,'d');$('download').href=d.u;$('download').download=d.f;
  starButton($('mark'),d);
  setDetails(note||!narrowReader.matches||!d.pdf);
  primary=new Pane($('first'),d,page);
  hit(d,'v');remember(d);updateDetails();
  if(!reader.open){
    reader.showModal();
    if(!location.hash.startsWith('#read='))history.pushState({fromList:true},'','#read='+d.id+'&p='+page);
  }
  syncPage();
  $('return').focus({preventScroll:true});
}
function syncPage(){
  if(reader.open&&primary)history.replaceState(history.state,'','#read='+primary.d.id+'&p='+primary.page);
}
function fromLink(){
  const values=new URLSearchParams(location.hash.slice(1)), d=byId.get(values.get('read'));
  if(d&&!d.part){openReader(d,values.get('p')||1);syncPage()}
  else if(reader.open)reader.close();
}
function exitReader(){
  if(history.state?.fromList)history.back();
  else{history.replaceState(null,'',location.pathname+location.search);reader.close()}
}
$('return').onclick=exitReader;
reader.oncancel=e=>{
  e.preventDefault();
  if(!primary.find.hidden)primary.toggleFind();
  else if(secondary)endCompare();
  else if(narrowReader.matches&&!$('details').hidden)setDetails(false);
  else exitReader();
};
reader.onclose=()=>{
  endCompare();primary?.destroy();primary=null;
  const old=returnFocus?.closest('article')?.querySelector('a.file')?.getAttribute('href');
  render();
  const focus=old?[...document.querySelectorAll('a.file')].find(a=>a.getAttribute('href')===old):returnFocus;
  focus?.focus({preventScroll:true});returnFocus=null;
};
$('share').onclick=async()=>{
  syncPage();
  const link=location.href;
  try{await navigator.clipboard.writeText(link);message(primary.d.pdf?'已复制第 '+primary.page+' 页链接':'已复制资料链接')}
  catch{window.prompt('复制资料链接',link)}
};
document.addEventListener('keydown',e=>{
  if(!reader.open||$('pick').open)return;
  const pane=secondary&&secondary.root.contains(document.activeElement)?secondary:primary;
  if(!pane?.d.pdf)return;
  if(e.target.matches('input,textarea,select')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();pane.go(pane.page+(e.key==='ArrowLeft'?-1:1));
  }
});
window.addEventListener('popstate',fromLink);
fromLink();
async function showOutline(pane){
  const box=$('outlineBox'),q=$('outlineQuery'),list=$('chapters');
  q.value='';q.oninput=null;list.textContent='正在读取目录…';
  box.showModal();q.focus();
  try{
    const tree=await pane.pdf.getOutline();
    if(!box.open||pane.dead)return;
    const entries=[];
    function walk(items,depth){
      for(const item of items||[]){
        if(item.dest)entries.push({item,depth});
        walk(item.items,depth+1);
      }
    }
    walk(tree,0);
    if(!entries.length){list.textContent='原件没有内置目录，可使用文内查找。';return}
    function filter(){
      const term=cleanText(q.value);
      const matches=entries.filter(e=>!term||cleanText(e.item.title).includes(term));
      list.replaceChildren();
      for(const {item,depth} of matches){
        const b=document.createElement('button');
        b.textContent=item.title;b.style.paddingLeft=(8+Math.min(depth,4)*14)+'px';
        b.onclick=async()=>{
          try{
            const dest=typeof item.dest==='string'?await pane.pdf.getDestination(item.dest):item.dest;
            const ref=dest[0],idx=Number.isInteger(ref)?ref:await pane.pdf.getPageIndex(ref);
            if(!Number.isInteger(idx)||idx<0||idx>=pane.d.pages)throw Error();
            box.close();pane.go(idx+1);
          }catch{b.textContent=item.title+'（定位失败）'}
        };
        list.append(b);
      }
      if(!matches.length)list.textContent='未找到匹配章节';
      list.scrollTop=0;
    }
    q.oninput=filter;filter();
  }catch{list.textContent='目录读取失败，请使用文内查找。'}
}
