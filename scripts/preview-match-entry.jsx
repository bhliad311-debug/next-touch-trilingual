import { TacticsBoard } from '../src/components/next-touch/tactics-board';
import { tacticsMessages } from '../src/lib/next-touch/tactics-locales';
window.words=tacticsMessages[document.documentElement.lang];
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { MatchPreview } from '../src/components/next-touch/match-preview';
const main=document.querySelector('main');
const root=createRoot(main);
const render=()=>flushSync(()=>root.render(<MatchPreview/>));
function check(ok){ if(!ok) throw Error(document.body.dataset.phase); }
function tap(selector){
  const btn=main.querySelector(selector);
  check(btn && !btn.disabled);
  flushSync(()=>btn.click());
  check(main.scrollWidth<=main.clientWidth+1);
}
document.body.dataset.phase='start';
window.actor='alpha';
render();
document.body.dataset.phase='attack';
tap('.nt-score button');
tap('.nt-hits button');
const field=main.querySelector('input');
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'9');
flushSync(()=>field.dispatchEvent(new Event('input',{bubbles:true})));
tap('.nt-zones button');
tap('.nt-save');
check(main.querySelector('.nt-score strong').textContent==='1');
document.body.dataset.phase='player';
tap('.nt-switch button:last-child');
check(main.querySelector('.nt-athlete bdi').textContent==='9');
document.body.dataset.phase='error';
tap('.nt-score button:last-child');
tap('.nt-hits button:nth-child(5)');
tap('.nt-save');
check(main.querySelector('.nt-score button:last-child strong').textContent==='1');
document.body.dataset.phase='undo';
tap('.nt-match > .flex button');
check(main.querySelector('.nt-score button:last-child strong').textContent==='0');
document.body.dataset.phase='switch';
window.actor='beta';
render();
check(main.querySelector('.nt-score strong').textContent==='0');
document.body.dataset.phase='lineup';
tap('[data-lineup]');
tap('[data-start-set]');
check(main.querySelector('.nt-order [data-serving=true]').textContent==='#1');
tap('.nt-score button:last-child');tap('.nt-match > .nt-inline button');
tap('.nt-score button');tap('.nt-match > .nt-inline button');
check(main.querySelector('.nt-order [data-serving=true]').textContent==='#2');
tap('.nt-match > .flex button');
check(!main.querySelector('.nt-order [data-serving=true]'));
document.body.dataset.phase='rotations';
flushSync(()=>root.render(<TacticsBoard/>));
function verifyBench(id){
  check(main.querySelector('[data-bench]')?.dataset.display===id);
  check(main.querySelectorAll('[data-token]').length===6);
  check(main.querySelectorAll('[data-selected=true]').length===1);
}
verifyBench('MB1');
for(const el of main.querySelectorAll('svg [data-display]')){
  flushSync(()=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  check(el.dataset.selected==='true');
}
for(const [serving,receiving] of [['MB1','MB1'],['L','MB2'],['MB2','MB2'],['MB2','MB2'],['L','MB1'],['MB1','MB1']]){
  tap('[data-rally=won]');verifyBench(serving);
  tap('[data-rally=lost]');verifyBench(receiving);
}
document.body.dataset.outcome='pass';
