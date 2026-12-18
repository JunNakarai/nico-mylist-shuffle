(() => {
'use strict';
const LIST=/^\/(?:my\/)?mylist\/(\d+)\/?$/, WATCH=/^\/watch\/((?:sm|so|nm)?\d+)\/?$/;
const KEY='nico-native-shuffle-request-v4', WIDGET='nico-native-shuffle-v4';
const control='button,[role="button"],[role="switch"],a[href]';
const watchId=()=>location.pathname.match(WATCH)?.[1];
const root=()=>document.querySelector('main,[role="main"]')||document.body;
const clean=x=>(x||'').replace(/\s+/g,'').trim();
const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden],[aria-hidden="true"]');
const usable=e=>visible(e)&&!e.closest('[disabled],[aria-disabled="true"]');
const playbackControl=e=>visible(e)&&!e.matches(':disabled,[aria-disabled="true"]');
function hints(e){
  const ids=['aria-describedby','aria-labelledby'].flatMap(k=>(e.getAttribute(k)||'').split(/\s+/)).filter(Boolean);
  return [...ids.map(id=>document.getElementById(id)?.textContent),
    ...['data-tooltip','data-tip','data-title','data-tippy-content','aria-description'].map(k=>e.getAttribute(k)),
    e.parentElement?.childElementCount===1?e.parentElement.getAttribute?.('title'):null];
}
const labels=e=>[e.innerText,...hints(e),...['title','aria-label','data-tooltip-content'].map(k=>e.getAttribute(k)),e.querySelector('svg title')?.textContent].map(clean);
const titleText=e=>[e.innerText,e.getAttribute('title'),e.getAttribute('aria-label'),e.querySelector('img')?.getAttribute('alt')].map(clean).filter(x=>x.length>=4);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(find,ms){
  const end=Date.now()+ms;
  do{const value=find();if(value)return value;await sleep(100);}while(Date.now()<end);
  return null;
}
function anchorId(a){
  try{const u=new URL(a.href,location.href);return u.origin===location.origin?u.pathname.match(WATCH)?.[1]:null;}catch{return null;}
}
function sourceEntries(container){
  const result=new Map();
  for(const a of container.querySelectorAll('a[href]')){
    if(!visible(a)||a.closest('nav,aside,footer,[role="navigation"],[role="dialog"]'))continue;
    const id=anchorId(a);
    if(!id)continue;
    const row=result.get(id)||{id,titles:[]};
    row.titles=[...new Set([...row.titles,...titleText(a)])].slice(0,6);
    result.set(id,row);
  }
  return [...result.values()];
}
function exactlyOne(els){return els.length===1?els[0]:null;}
function binding(container){
  const match=el=>labels(el).some(x=>/シャッフル|ランダム再生|^shuffle/i.test(x));
  return exactlyOne([...container.querySelectorAll(control)].filter(el=>playbackControl(el)&&match(el)));
}
function state(el){
  if(!el)return null;
  for(const key of ['aria-pressed','aria-checked','data-state','data-active','data-enabled']){
    const v=el.getAttribute(key);
    if(['true','on','checked','active'].includes(v))return true;
    if(['false','off','unchecked','inactive'].includes(v))return false;
  }
  const ls=labels(el);
  if(ls.some(x=>/(?:を)?(?:解除|停止)(?:する)?$|(?:オフ|無効)にする$|^disable/i.test(x)))return true;
  if(ls.some(x=>/(?:オン|有効)にする$|^enable/i.test(x)))return false;
  return listAction(ls);
}
function listAction(texts){
  if(texts.some(x=>/^リストのシャッフルを解除(する)?$/.test(x)))return true;
  if(texts.some(x=>/^リストをシャッフル(する)?$|^リストのシャッフルを有効にする$/.test(x)))return false;
  return null;
}
// Some icon buttons only expose their action while hovered.
async function inspectIcons(panel,current){
  const icons=[...panel.querySelectorAll('button,[role="button"],[role="switch"]')]
    .filter(e=>playbackControl(e)&&!e.closest('a[href]')&&e.querySelector('svg')&&!clean(e.innerText)).slice(0,6);
  for(const el of icons){
    if(watchId()!==current||!el.isConnected)return false;
    const hover=on=>{
      for(const type of (on?['pointerover','pointerenter','mouseover','mouseenter']:['pointerout','pointerleave','mouseout','mouseleave'])){
        const EventClass=type.startsWith('pointer')?PointerEvent:MouseEvent;
        el.dispatchEvent(new EventClass(type,{bubbles:!/(enter|leave)$/.test(type),pointerType:'mouse'}));
      }
    };
    const read=()=>{
      const named=binding(panel);
      if(named===el&&state(el)!==null)return state(el);
      // Only accept a native tooltip immediately above/below this icon.
      const r=el.getBoundingClientRect();
      const tips=[...document.querySelectorAll('[role="tooltip"],[data-part="content"],[data-tippy-content],body > div')]
        .filter(t=>visible(t)&&t.textContent.length<40).filter(t=>{
          const b=t.getBoundingClientRect();
          return Math.abs(b.left+b.width/2-r.left-r.width/2)<32 &&
            Math.min(Math.abs(b.bottom-r.top),Math.abs(b.top-r.bottom))<24;
        });
      return listAction(tips.map(t=>clean(t.textContent)));
    };
    const before=read();
    if(before!==null)continue;
    try{
      hover(true);
      const result=await waitFor(()=>{
        const value=read();
        return value===null?null:{value};
      },800);
      if(!result)continue;
      if(result.value)return true;
      if(watchId()!==current||!el.isConnected||!playbackControl(el)||read()!==false)return false;
      el.click();
      return !!(await waitFor(()=>read()===true,1500));
    }finally{hover(false);}
  }
  return false;
}
function choices(panel,rows){
  const allowed=new Map(rows.map(x=>[x.id,x.titles]));
  const picks=new Map();
  for(const e of panel.querySelectorAll('a[href],button,[role="button"]')){
    if(!usable(e))continue;
    let id=anchorId(e);
    if(!id && (e.matches('button,[role="button"]'))){
      const titles=titleText(e);
      const matching=rows.filter(row=>row.titles.some(t=>titles.includes(t)));
      if(matching.length===1)id=matching[0].id;
    }
    if(allowed.has(id)&&id!==watchId()&&!picks.has(id)){
      if(e.matches('a')&&e.target&&e.target!=='_self')continue;
      picks.set(id,e);
    }
  }
  return [...picks].map(([id,el])=>({id,el}));
}
function panelFor(req){
  // Locate the native playlist by its "マイリスト N件" line and its actual entries.
  let fallback=null;
  for(const label of document.querySelectorAll('span,small,p,div')){
    if(label.childElementCount>3||!/^マイリスト\d+件$/.test(clean(label.textContent))||!visible(label))continue;
    let node=label.parentElement;
    for(let depth=0;node&&node!==document.body&&depth<7;depth++,node=node.parentElement){
      if(req.name&&!clean(node.innerText).includes(req.name))continue;
      const videos=choices(node,req.rows);
      if(videos.length && binding(node))return {panel:node,shuffle:binding(node)};
      if(!fallback && videos.length && node.querySelectorAll('img').length>=2) fallback={panel:node,shuffle:null};
    }
  }
  return fallback;
}
function choose(items,random=Math.random){return items[Math.floor(random()*items.length)];}

function nativeStartLink(seq, picks){
  const native=seq.closest('a[href]')||seq.querySelector('a[href]');
  if(!native)return null;
  try{
    const url=new URL(native.href,location.href);
    if(url.origin!==location.origin||!WATCH.test(url.pathname)||url.searchParams.get('continuous')!=='1'||!url.searchParams.get('playlist'))return null;
    const pick=choose(picks);
    if(!pick)return null;
    url.pathname='/watch/'+pick.id;
    return url.href;
  }catch{return null;}
}
function planNative(req){
  const candidates=req.rows;
  return { ...req, pick:choose(candidates)?.id||null };
}

function remember(req){
  sessionStorage.setItem(KEY,JSON.stringify(req));
  // Some native controls open a new tab. Match the starting video and playlist name before using that request.
  if(req.seed)try{localStorage.setItem(KEY,JSON.stringify(req));}catch{}
}
function getRequest(){
  for(const scope of [sessionStorage,localStorage])try{
    const req=JSON.parse(scope.getItem(KEY)||'null');
    if(!req||!Array.isArray(req.rows)||!Number.isFinite(req.until)||Date.now()>req.until||req.until-Date.now()>30000)continue;
    if(scope===localStorage&&(!req.seed||watchId()!==(req.direct?req.pick:req.seed)))continue;
    return req;
  }catch{}
  return null;
}
function clear(req){
  for(const scope of [sessionStorage,localStorage])try{
    if(JSON.parse(scope.getItem(KEY)||'null')?.until===req.until)scope.removeItem(KEY);
  }catch{}
}
const button=(text,click)=>{
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.style.cssText='background:#583a98;color:#fff;border:0;padding:7px 12px;border-radius:6px;font:700 13px system-ui;cursor:pointer;margin:3px';
  b.addEventListener('click',click);return b;
};
function shuffleButton(seq,click){
  const b=document.createElement('button');
  b.type='button';
  b.title='最初からシャッフル再生';
  b.addEventListener('click',click);
  // Read visual properties only. Keep the native link and its actions separate.
  const style=getComputedStyle(seq);
  const label=getComputedStyle([...seq.querySelectorAll('span')].find(e=>clean(e.innerText)==='連続再生')||seq);
  b.style.cssText='display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;gap:6px;margin:0;white-space:nowrap;cursor:pointer;width:auto;vertical-align:middle';
  for(const key of ['backgroundColor','border','borderRadius','boxShadow','padding']){
    b.style[key]=style[key];
  }
  for(const key of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','color']){
    b.style[key]=label[key];
  }
  b.style.height=seq.getBoundingClientRect().height+'px';
  const svg=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
  const icon=svg('svg'),path=svg('path');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  icon.style.cssText='width:1.3em;height:1.3em;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round';
  path.setAttribute('d','M3 6h2c2 0 3 1 4 3m6 6c1 2 2 3 4 3h2m-3-3 3 3-3 3M3 18h2c6 0 8-12 14-12h2m-3-3 3 3-3 3');
  icon.append(path);
  b.append(icon,'シャッフル再生');
  return b;
}
function list(){
  if(document.getElementById(WIDGET))return;
  const seq=exactlyOne([...root().querySelectorAll(control)].filter(e=>playbackControl(e)&&labels(e).includes('連続再生')));
  if(!seq)return;
  const box=document.createElement('span');box.id=WIDGET;
  const note=document.createElement('span');note.setAttribute('role','status');
  const gap=parseFloat(getComputedStyle(seq.parentElement).columnGap)||0;
  box.style.cssText='display:inline-flex;align-items:center;vertical-align:middle';
  box.style.marginLeft=Math.max(0,8-gap-(parseFloat(getComputedStyle(seq).marginRight)||0))+'px';
  box.append(shuffleButton(seq,()=>{
    const rows=sourceEntries(root());
    if(rows.length<2){note.textContent='一覧から動画を2本以上確認できません。';return;}
    let name='';
    for(let node=seq.parentElement,i=0;node&&node!==document.body&&i<6;node=node.parentElement,i++){
      const titles=[...node.querySelectorAll('h1,h2,h3,[role="heading"]')].filter(visible);
      if(titles.length===1){name=clean(titles[0].innerText);break;}
    }
    const req=planNative({rows,name,seed:rows[0].id,until:Date.now()+30000});
    const direct=nativeStartLink(seq,rows.filter(r=>r.id===req.pick));
    try{remember({...req,direct:!!direct});}
    catch{note.textContent='再生の準備を保存できません。';return;}
    note.textContent='';
    if(direct)location.assign(direct);else seq.click();
  }),note);
  const interaction=document.createElement('style');
  interaction.textContent=`span#${WIDGET} > button:is(:hover,:focus-visible) {
    background-color: #505050 !important;
    color: #fff !important;
  }`;
  box.appendChild(interaction);
  seq.after(box);
}
function notice(text,onPick){
  if(document.getElementById(WIDGET))return;
  const box=document.createElement('div');box.id=WIDGET;
  box.style.cssText='position:fixed;bottom:16px;right:16px;z-index:99999;color:#231937;background:#fff;padding:8px 12px;max-width:380px;border-radius:8px;box-shadow:0 2px 12px #0004;font:13px system-ui';
  box.append(document.createTextNode(text));
  if(onPick)box.append(button('オンにしたので、ここからランダムに選ぶ',()=>{if(onPick())box.remove();}));
  box.append(button('閉じる',()=>box.remove()));
  document.body.append(box);
}
async function watch(){
  const req=getRequest();if(!req)return;
  const current=watchId();
  const found=await waitFor(()=>watchId()===current&&panelFor(req),10000);
  clear(req);
  if(!found){notice('ニコニコのマイリスト欄を特定できませんでした。右側の標準の操作で続けてください。');return;}
  let confirmed=false, inspected=false;
  if(state(binding(found.panel))===null){
    await waitFor(()=>state(binding(found.panel))!==null,600);
    if(watchId()!==current)return;
    if(state(binding(found.panel))===null){inspected=true;confirmed=await inspectIcons(found.panel,current);}
  }
  if(watchId()!==current)return;
  const shuffle=binding(found.panel);
  if(!inspected&&state(shuffle)===false){
    shuffle.click();
    await waitFor(()=>state(binding(found.panel))===true,1300);
  }
  function pick(){
    if(watchId()!==current||!found.panel.isConnected)return false;
    const items=choices(found.panel,req.rows);
    if(current===req.pick)return true;
    if(!items.length)return false;
    // Use the native playlist row, not a constructed URL or an extension queue.
    const item=items.find(row=>row.id===req.pick)||choose(items);
    item.el.click();
    return true;
  }
  if(confirmed||state(binding(found.panel))===true){
    if(!pick())notice('マイリスト欄から次に再生する動画を選べませんでした。');
  }else {
    const selected=pick();
    if(location.pathname===('/watch/'+current)||!selected){
      notice('シャッフルがオンか確認できません。右側の交差矢印を確認してください。');
    }
  }
}
let lastPath='', scheduled=false;
function refresh(){
  const path=location.pathname;
  if(path!==lastPath){lastPath=path;document.getElementById(WIDGET)?.remove();if(WATCH.test(path))void watch();}
  if(LIST.test(path))list();
}
new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;refresh();});}}).observe(document.body,{childList:true,subtree:true});
refresh();
})();
