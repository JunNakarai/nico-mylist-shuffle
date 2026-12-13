// 開発用コピーだけをローカルの模擬サイトに適用する。
import {createServer} from 'node:http';
import {mkdtempSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
let child,timer,done;
const success=new Promise(resolve=>done=resolve);
const browser=process.argv[2] || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const dir=mkdtempSync(join(tmpdir(),'shuffle-test-'));
const server=createServer((req,res)=>{
 if(req.url==='/success'){done();res.end();return;}
 console.log(req.url);
 res.setHeader('Content-Type','text/html; charset=utf-8');
 const list=req.url.startsWith('/mylist/');
 const rows=[1,2,3].map(i=>`<a href="/watch/sm${i}">テスト動画${i}</a>`).join(' ');
 res.end(`<!doctype html><main><h1>テスト一覧</h1>${rows}
 ${list?'<a href="/watch/sm1?continuous=1&playlist=demo">連続再生</a>':
 '<span>マイリスト 3件</span><button aria-pressed="false" onclick="this.setAttribute(\'aria-pressed\',\'true\')">シャッフル</button>'}</main>
 <script>
 const timer=setInterval(()=>{
 if(document.querySelector('[aria-pressed="true"]') && location.search==='?continuous=1&playlist=demo'){clearInterval(timer);fetch('/success');return}
 const b=document.querySelector('#nico-native-shuffle-v4 button');
 if(b && b.textContent==='最初からシャッフル再生'){clearInterval(timer);b.click()}
 },50)
 </script>`);
});
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)));
 manifest.content_scripts[0].matches=['http://127.0.0.1/*'];
 writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest));
 copyFileSync(new URL('./shuffle.js',import.meta.url),join(dir,'shuffle.js'));
 child=spawn(browser,['--headless','--no-first-run','--disable-background-networking',
 '--user-data-dir='+join(dir,'profile'),'--disable-extensions-except='+dir,'--load-extension='+dir,
 'http://127.0.0.1:'+server.address().port+'/mylist/123'], {stdio:'ignore'});
 await Promise.race([success,once(child,'exit').then(()=>{throw Error('ブラウザ終了')}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('オン未確認')),12000)})]);
 console.log('ローカル模擬ページでボタンから標準シャッフルのオンまで確認');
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
 rmSync(dir,{recursive:true,force:true});
}
