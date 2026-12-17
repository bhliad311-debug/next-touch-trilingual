import { it, expect } from 'vitest';
import { initialLineup, courtState, validLineup } from '../lib/next-touch/match-lineup';
const players=Array.from({length:8},(_,i)=>({id:String(i+1),name:'P'+i}));
const line=initialLineup(players);
line.assignment.L='7';
it('checks unique jerseys and starter identities',()=>{
  expect(validLineup(players,line)).toBe(true);
  expect(validLineup(players,{...line,numbers:{...line.numbers,'2':'1'}})).toBe(false);
  expect(validLineup(players,{...line,assignment:{...line.assignment,L:'1'}})).toBe(false);
});
it('replays side-outs and returns to the previous server on undo',()=>{
  const points=[{winner:0},{winner:1},{winner:0}];
  expect(courtState(line,points)).toMatchObject({rotation:2,server:'2'});
  expect(courtState(line,points.slice(0,-1))).toMatchObject({rotation:1,server:null});
  expect(courtState(line,points.slice(0,1)).server).toBe('1');
});
it('keeps six on court and brings libero on after the middle finishes serving',()=>{
  const receiving={...line,initial:2 as const,serveFirst:false};
  const served=courtState(receiving,[{winner:0}]);
  expect(served.server).toBe('3');
  expect(served.positions.some(p=>p.role==='L')).toBe(false);
  const lost=courtState(receiving,[{winner:0},{winner:1}]);
  expect(lost.positions.find(p=>p.zone===1)?.id).toBe('7');
  expect(new Set(lost.positions.map(p=>p.id)).size).toBe(6);
  expect(lost.sequence[0]).toBe('4');
});
it('substitutes into the same service slot',()=>{
  expect(courtState({...line,assignment:{...line.assignment,S:'8'}},[]).server).toBe('8');
});
