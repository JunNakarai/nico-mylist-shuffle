import {readFile} from 'node:fs/promises';
const CODE=await readFile(new URL('./shuffle.js',import.meta.url),'utf8');

async function check(useNativeLink,newTab){
 const clicks=[];
 class U{constructor(url){const m=/^(https:\/\/[^/]+)(\/[^?]*)(?:\?(.*))?$/.exec(url);if(!m)throw Error(url);this.origin=m[1];this.pathname=m[2];this.params=m[3]||"";this.searchParams={get:k=>this.params.split("&").find(x=>x.startsWith(k+"="))?.split("=")[1]};}get href(){return this.origin+this.pathname+(this.params?"?"+this.params:"");}}
 const origin="https://www.nicovideo.jp";
 const stores=()=>{const map=new Map();return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
 const session=stores(),local=stores();
 const loc={origin,pathname:"/my/mylist/123",get href(){return origin+this.pathname;},assign(url){const parsed=new U(url);if(parsed.searchParams.get("playlist")!=="opaque"||parsed.searchParams.get("continuous")!=="1")throw Error("lost queue");this.pathname=parsed.pathname;phase="watch";clicks.push("direct");}};
 let phase="list",active=false,widget,refresh;
 const mk=(text='',attrs={})=>({innerText:text,textContent:text,childElementCount:0,isConnected:true,href:attrs.href,style:{},matches:s=>s==='a'?!!attrs.href:false,getAttribute:k=>attrs[k]??null,setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>null,closest:s=>s==='a[href]'&&attrs.href?{href:attrs.href}:null,getClientRects:()=>[1],click(){this.onclick?.();},addEventListener(k,f){if(k==='click')this.onclick=f;},append(...xs){this.children=xs;},after(n){widget=n;},remove(){widget=null;}});
 const shuffle=mk('シャッフル再生',{'aria-pressed':'false'});
 shuffle.onclick=()=>{active=true;shuffle.setAttribute('aria-pressed','true');clicks.push('shuffle');};
 const marker=mk('マイリスト 3件');
 const ids=['sm1','sm2','sm3'];
 const row=id=>{const e=mk('Song '+id,{href:origin+'/watch/'+id});e.onclick=()=>{loc.pathname='/watch/'+id;clicks.push(id);};return e;};
 const panel=mk('マイリスト 3件');panel.querySelectorAll=k=>k==='img'?[{},{}]:[shuffle,...ids.map(row),row('sm100')];marker.parentElement=panel;
 const seq=mk('連続再生',useNativeLink?{href:origin+'/watch/sm1?playlist=opaque&continuous=1'}:{});
 seq.onclick=()=>{loc.pathname='/watch/sm1';phase='watch';clicks.push('seed');};
 const root=mk();root.querySelectorAll=k=>k==='a[href]'?ids.map(row):[seq];
 const doc={body:root,querySelector:()=>root,querySelectorAll:()=>phase==='watch'?[marker]:[],getElementById:()=>widget,createElement:()=>mk()};
 doc.body.append=()=>{throw Error('unexpected error banner');};
 const f=new Function('document','location','getComputedStyle','URL','sessionStorage','localStorage','MutationObserver','requestAnimationFrame','Math','setTimeout',CODE);
 f(doc,loc,()=>({visibility:'visible'}),U,session,local,class{constructor(fn){refresh=fn;}observe(){}},fn=>fn(),{floor:Math.floor,random:()=>0},fn=>fn());
 if(!widget)throw Error('missing button');
 widget.children[0].click();
 if(newTab)session.removeItem('nico-native-shuffle-request-v4');
 refresh();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 if(!active||loc.pathname!=='/watch/sm2')throw Error(useNativeLink+' '+clicks+' '+loc.pathname);
 if(useNativeLink&&clicks.includes('seed'))throw Error('seed played despite direct link');
 if(!useNativeLink&&clicks.join()!=='seed,shuffle,sm2')throw Error(clicks);
 // A simulated native player advances without the extension after the selected row.
 if(active){const next=ids.find(id=>!['sm1','sm2'].includes(id));row(next).click();}
 if(loc.pathname!=='/watch/sm3')throw Error('native fixture did not advance');
}
await check(true);
await check(false);
await check(false,true);
await check(true,true);

console.log('4 native-playlist simulations passed');
