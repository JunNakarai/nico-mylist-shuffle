import {readFile} from 'node:fs/promises';
const CODE=await readFile(new URL('../extension/shuffle.js',import.meta.url),'utf8');

async function check(useNativeLink,newTab,random,index,count=3,initial=false){
 const clicks=[];
 class U{constructor(url){const m=/^(https:\/\/[^/]+)(\/[^?]*)(?:\?(.*))?$/.exec(url);if(!m)throw Error(url);this.origin=m[1];this.pathname=m[2];this.params=m[3]||"";this.searchParams={get:k=>this.params.split("&").find(x=>x.startsWith(k+"="))?.split("=")[1]};}get href(){return this.origin+this.pathname+(this.params?"?"+this.params:"");}}
 const origin="https://www.nicovideo.jp";
 const stores=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
 const session=stores(),local=stores();
 const loc={origin,pathname:"/my/mylist/123",get href(){return origin+this.pathname;},assign(url){const parsed=new U(url);if(parsed.searchParams.get("playlist")!=="opaque"||parsed.searchParams.get("continuous")!=="1")throw Error("lost queue");this.pathname=parsed.pathname;phase="watch";clicks.push("direct");}};
 let phase="list",active=false,widget,refresh;
 const mk=(text='',attrs={})=>({innerText:text,textContent:text,childElementCount:0,isConnected:true,href:attrs.href,style:{},matches:s=>s==='a'?!!attrs.href:false,getAttribute:k=>attrs[k]??null,setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>null,querySelectorAll:()=>[],getBoundingClientRect:()=>({height:32}),closest:s=>s==='a[href]'&&attrs.href?{href:attrs.href}:null,getClientRects:()=>[1],click(){this.onclick?.();},addEventListener(k,f){if(k==='click')this.onclick=f;},appendChild(x){this.children.push(x);},append(...xs){this.children=xs;},after(n){widget=n;},remove(){widget=null;}});
 const shuffle=mk('シャッフル再生',{'aria-pressed':'false'});
 shuffle.onclick=()=>{active=true;shuffle.setAttribute('aria-pressed','true');clicks.push('shuffle');};
 const marker=mk('マイリスト '+count+'件');
 const ids=['sm1','sm2','sm3'].slice(0,count);
 if(initial){active=true;shuffle.setAttribute('aria-pressed','true');}
 const row=id=>{const e=mk('Song '+id,{href:origin+'/watch/'+id});e.onclick=()=>{loc.pathname='/watch/'+id;clicks.push(id);};return e;};
 const panel=mk('マイリスト '+count+'件');panel.querySelectorAll=k=>k==='img'?[{},{}]:[shuffle,...ids.map(row),row('sm100')];marker.parentElement=panel;
 const seq=mk('連続再生',useNativeLink?{href:origin+'/watch/sm1?playlist=opaque&continuous=1'}:{});
 seq.onclick=()=>{loc.pathname='/watch/sm1';phase='watch';clicks.push('seed');};
 const root=mk();root.querySelectorAll=k=>k==='a[href]'?ids.map(row):[seq];
 const doc={body:root,querySelector:()=>root,querySelectorAll:()=>phase==='watch'?[marker]:[],getElementById:()=>widget,createElement:()=>mk(),createElementNS:()=>mk()};
 doc.body.append=()=>{throw Error('unexpected error banner');};
 const f=new Function('document','location','getComputedStyle','URL','sessionStorage','localStorage','MutationObserver','requestAnimationFrame','Math','setTimeout',CODE);
 f(doc,loc,()=>({visibility:'visible'}),U,session,local,class{constructor(fn){refresh=fn;}observe(){}},fn=>fn(),{max:Math.max,floor:Math.floor,random:()=>random},fn=>fn());
 if(!widget)throw Error('missing button');
 widget.children[0].click();
 if(newTab)session.removeItem('nico-native-shuffle-request-v4');
 refresh();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 const expected=[useNativeLink?'direct':'seed'];
 if(!initial)expected.push('shuffle');
 if(!useNativeLink&&index!==0)expected.push(ids[index]);
 if(!active||loc.pathname!=='/watch/'+ids[index]||clicks.join()!==expected.join()){
   throw Error(JSON.stringify({useNativeLink,newTab,random,index,count,initial,clicks,expected,path:loc.pathname}));
 }
}
let passed=0;
for(const direct of [true,false])
 for(const newTab of [true,false])
  for(const initial of [false,true])
   for(const [random,index,count] of [[0,0,3],[0.5,1,3],[0.999,2,3],[0,0,2],[0.999,1,2]]){
     await check(direct,newTab,random,index,count,initial);
     passed++;
   }
console.log(passed+' 件の開始操作の模擬テストに合格');
