import { expect, it } from 'vitest';
import { blockSeconds, type CourtRun } from '@/lib/next-touch/court-model';

const saved: CourtRun = { id:'isolated-run',plan_id:'isolated-plan',snapshot:{title:'isolated',minutes:5,blocks:[{id:'b',kind:'water',name:'Water',minutes:5,setup:'',instructions:'',cue:'',easier:'',harder:''}]},state:'paused',current_index:0,results:{b:{seconds:37,status:'pending',note:''}},running_since:null,revision:3,notes:'',next_focus:'',started_at:'2026-11-18T06:00:00Z',finished_at:null };
it('reloading a paused saved run preserves ID, block and 37 seconds',()=>{
  const reopened: CourtRun = JSON.parse(JSON.stringify(saved));
  expect(reopened.id).toBe('isolated-run');
  expect(reopened.current_index).toBe(0);
  expect(reopened.state).toBe('paused');
  expect(blockSeconds(reopened,'b',Date.parse('2026-11-18T08:00:00Z'))).toBe(37);
});
it('running recovery counts only the current running interval',()=>{
  expect(blockSeconds({...saved,state:'running',running_since:'2026-11-18T06:10:00Z'},'b',Date.parse('2026-11-18T06:10:08Z'))).toBe(45);
});