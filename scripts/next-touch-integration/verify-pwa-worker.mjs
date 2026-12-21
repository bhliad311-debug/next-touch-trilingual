// Node-only checks for the real public worker; no browser, external network or storage.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const code=readFileSync(new URL('../../public/service-worker.js',import.meta.url),'utf8');
function harness(lang,network){
 let handler;let calls=0;const origin='https://example.invalid';
 vm.runInNewContext(code,{Response,URL,self:{location:{origin},navigator:{language:lang},addEventListener:(kind,fn)=>{if(kind==='fetch')handler=fn;}},fetch:(request,options)=>{calls++;assert.equal(options.cache,'no-store');return network(request);}});
 function dispatch(fields={}){let response;handler({request:{method:'GET',mode:'navigate',url:origin+'/private?account=SECRET',...fields},respondWith:r=>{response=r;}});return response;}
 return {dispatch,calls:()=>calls};
}
test('keeps online navigations network-only and returns the server response unchanged',async()=>{
 const server=new Response('synthetic online body',{status:200});
 const h=harness('he',async()=>server);assert.equal(await h.dispatch(),server);assert.equal(h.calls(),1);
});
test('does not intercept writes, asset requests, data fetches or cross-origin navigations',()=>{
 const h=harness('en',async()=>{throw Error('unexpected fetch');});
 for(const fields of [{method:'POST'},{mode:'cors'},{mode:'same-origin'},{url:'https://different.invalid/'}])assert.equal(h.dispatch(fields),undefined);
 assert.equal(h.calls(),0);
});
test('offline document is anonymous, localized, script-free and explicitly non-cacheable',async()=>{
 for(const [locale,lang,title] of [['he-IL','he','אין חיבור לאינטרנט'],['ru-RU','ru','Нет подключения'],['en-US','en','You are offline'],['fr','en','You are offline']]){
 const h=harness(locale,async()=>{throw Error('offline');});
 const r=await h.dispatch(),body=await r.text();
 assert.equal(r.status,503);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.ok(body.includes('lang="'+lang+'"'));assert.ok(body.includes(title));assert.ok(!body.includes('SECRET'));assert.ok(!body.includes('<script'));assert.ok(body.includes('href="/"'));
 }
});
