// 開発用コピーだけをローカルの模擬サイトに適用する。
import {createServer} from 'node:http';
import {mkdtempSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const chrome=process.argv[2]?.endsWith('/Google Chrome');
const mode=process.argv.find(x=>x.startsWith('--icon='))?.split('=')[1];
const fallback=process.argv.includes('--fallback');
let child,timer,done;
let stage='拡張読み込み';
// 一時プロファイルの子プロセスとだけ通信する。デバッグ用ポートは開かない。
function installAndOpen(proc,path,url){
 return new Promise((resolve,reject)=>{
   const input=proc.stdio[3];
   const send=(id,method,params)=>input.write(JSON.stringify({id,method,params})+'\0');
   input.on('error',reject);
   let buffer='';
   proc.stdio[4].setEncoding('utf8').on('data',chunk=>{
     buffer+=chunk;
     while(buffer.includes('\0')){
       const end=buffer.indexOf('\0');
       const msg=JSON.parse(buffer.slice(0,end));
       buffer=buffer.slice(end+1);
       if(msg.error)return reject(Error(msg.error.message));
       if(msg.id===1){
         if(!msg.result.id)return reject(Error('拡張IDなし'));
         console.log('Chrome 拡張登録成功');
         stage='一覧表示';
         send(2,'Target.createTarget',{url});
       }
       if(msg.id===2)resolve();
     }
   });
   send(1,'Extensions.loadUnpacked',{path});
 });
}
const success=new Promise(resolve=>done=resolve);
const browser=process.argv.slice(2).find(arg=>!arg.startsWith('--')) || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const dir=mkdtempSync(join(tmpdir(),'shuffle-test-'));
const server=createServer((req,res)=>{
 if(/^\/success\/sm[123]$/.test(req.url)){console.log('選択確認',req.url);done();res.end();return;}
 console.log(req.url);
 res.setHeader('Content-Type','text/html; charset=utf-8');
 const list=req.url.startsWith('/mylist/');
 if(list)stage='拡張ボタンからの遷移';
 else if(req.url.startsWith('/watch/'))stage='シャッフルのオン';
 const rows=[1,2,3].map(i=>`<a href="/watch/sm${i}"><img alt="">テスト動画${i}</a>`).join(' ');
 res.end(`<!doctype html><style>main>a:last-child,main>button,main>a:has(+span){display:inline-flex;align-items:center;height:32px;box-sizing:border-box;background:white;color:#555;border:2px solid #eee;border-radius:4px;font:400 12px system-ui;padding:0 8px}</style><main><h1>テスト一覧</h1>${rows}
 ${list&&fallback?'<button onclick="location.href=\'/watch/sm1?continuous=1&playlist=demo\'">連続再生</button>':list?'<a href="/watch/sm1?continuous=1&playlist=demo">連続再生</a>':
 '<span>マイリスト 3件</span><button aria-pressed="false" onclick="this.setAttribute(\'aria-pressed\',\'true\')">シャッフル</button>'}</main>
 <script>
 const key='nico-native-shuffle-request-v4';
 if(!${list}){
   const request=JSON.parse(sessionStorage.getItem(key));
   if(!request || request.direct!==${!fallback})throw Error('経路不一致');
   if(${fallback} && location.pathname!=='/watch/sm1')throw Error('開始位置不一致');
   for(const row of document.querySelectorAll('main a')){
     row.onclick=e=>{
       e.preventDefault();
       history.replaceState(null,'',row.pathname+location.search);
     };
   }
   sessionStorage.expected=request.pick;
 }
 let verified=()=>document.querySelector('[aria-pressed="true"]');
 if(!${list} && ${!!mode}){
   const mode=${JSON.stringify(mode)};
   const b=document.querySelector('button');
   b.removeAttribute('aria-pressed');
   b.innerHTML='<svg width="24" height="24"></svg>';
   const tip=document.createElement('div');
   tip.role='tooltip';
   let on=mode==='on', clicks=0, finished=false;
   function render(){
     tip.textContent=mode==='unknown'?'シャッフル':on?'リストのシャッフルを解除':'リストをシャッフル';
     document.body.append(tip);
     const r=b.getBoundingClientRect();
     tip.style.cssText='position:fixed;top:'+(r.bottom+5)+'px;left:'+r.left+'px;transform:translateX(calc(-50% + 12px))';
   }
   b.onmouseenter=()=>setTimeout(render,150);
   b.onmouseleave=()=>{tip.remove();finished=true};
   b.onclick=()=>{clicks++;on=!on;render()};
   verified=()=>finished && clicks===(mode==='off'?1:0) && (mode==='unknown'?document.body.innerText.includes('シャッフルがオンか確認できません'):on&&!document.body.innerText.includes('シャッフルがオンか確認できません'));
 }
 if(${list})window.addEventListener('pageshow',()=>{
   if(!sessionStorage.returning)return;
   const check=setInterval(()=>{
     const widget=document.getElementById('nico-native-shuffle-v4');
     if(!widget?.querySelector('button'))return;
     clearInterval(check);
     if(widget.querySelector('[role=status]').textContent)throw Error('戻った後にメッセージが残っています');
     fetch('/success/'+sessionStorage.expected);
   },50);
 });
 const timer=setInterval(()=>{
 if(${list} && sessionStorage.returning){clearInterval(timer);return;}
 if(location.pathname==='/watch/'+sessionStorage.expected && verified() && location.search==='?continuous=1&playlist=demo'){clearInterval(timer);sessionStorage.returning='1';history.back();return}
 const b=document.querySelector('#nico-native-shuffle-v4 button');
 if(b && b.textContent==='シャッフル再生'){
   clearInterval(timer);
   const seq=b.parentElement.previousElementSibling;
   const a=getComputedStyle(seq), c=getComputedStyle(b);
   if(!b.querySelector('svg')||['height','fontSize','fontWeight','backgroundColor','border','color','borderRadius'].some(k=>a[k]!==c[k]))throw Error('ボタンの外観不一致');
   b.click();
   if(b.parentElement.querySelector('[role=status]').textContent)throw Error('再生開始時の不要なメッセージ');
 }
 },50)
 </script>`);
});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const manifest=JSON.parse(readFileSync(new URL('../extension/manifest.json',import.meta.url)));
 manifest.content_scripts[0].matches=manifest.content_scripts[0].matches.map(pattern=>pattern.replace('https://www.nicovideo.jp','http://127.0.0.1'));
 writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest));
 copyFileSync(new URL('../extension/shuffle.js',import.meta.url),join(dir,'shuffle.js'));
 const url='http://127.0.0.1:'+server.address().port+'/mylist/123';
 const args=chrome?['--remote-debugging-pipe','--enable-unsafe-extension-debugging','about:blank']:
   ['--disable-extensions-except='+dir,'--load-extension='+dir,url];
 child=spawn(browser,['--headless','--no-first-run','--disable-background-networking',
   '--user-data-dir='+join(dir,'profile'),...args],
   {stdio:chrome?['ignore','ignore','ignore','pipe','pipe']:'ignore'});
 const run=async()=>{
   if(chrome)await installAndOpen(child,dir,url);
   await success;
 };
 await Promise.race([
   run(),
   once(child,'exit').then(()=>{throw Error('ブラウザ終了')}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('時間切れ '+stage)),12000)})
 ]);
 console.log('模擬試験合格',mode||'aria-pressed');
}finally{
 clearTimeout(timer);
 if(child?.pid && child.exitCode===null && !child.signalCode){
   const exit=once(child,'exit');
   child.kill();
   const limit=setTimeout(()=>child.kill('SIGKILL'),3000);
   await exit;
   clearTimeout(limit);
 }
 server.close();
 rmSync(dir,{recursive:true,force:true,maxRetries:5});
}
