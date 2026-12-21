import { it, expect } from 'vitest';
import { observationSession, type ObservationRequest } from '@/lib/next-touch/attempt-session';
const uuid = () => crypto.randomUUID();
const teamId = uuid(), matchId = uuid(), athleteId = uuid(), setId = uuid();
const sample = { participantId:uuid(), setId, skill:'attack', result:'kill', area:4 } as const;
const empty = { revision:0, matchRevision:5, samples:[] };
const row = { id:uuid(), teamId, matchId, athleteId, side:1, setId, skill:'attack',result:'kill',area:4 };

it('replays an unacknowledged request and reads the server count before displaying success',async()=>{
  const calls: ObservationRequest[]=[];
  const s=observationSession(teamId,matchId,{
    read: async()=>calls.length ? {...empty,revision:1,samples:[{...row,id:calls[0]!._op}]} : empty,
    write: async request=>{
      calls.push(request);
      if(calls.length===1) throw Error('connection lost');
      return {id:request._op,revision:1};
    },
  });
  await s.refresh();
  await expect(s.submit({sample})).rejects.toThrow('connection lost');
  expect(()=>s.totals(athleteId,'attack')).toThrow();
  await expect(s.submit({sample})).rejects.toThrow();
  await s.retry();
  expect(calls[1]).toBe(calls[0]);
  expect(calls[0]).toMatchObject({_expected:0,_match_revision:5,_area:'4',_participant:sample.participantId});
  expect(s.totals(athleteId,'attack').primary.percent).toBe(100);
});
it('refuses an overlapping tap and discards an in-flight response after signout',async()=>{
  const s=observationSession(teamId,matchId,{read:async()=>empty,write:async r=>({id:r._op,revision:1})});
  await s.refresh();
  const first=s.submit({sample});
  const second=s.submit({sample});
  s.close();
  await expect(second).rejects.toThrow();
  await expect(first).rejects.toThrow();
  await expect(s.retry()).rejects.toThrow();
});
it('does not display a stale read after a successful write',async()=>{
  const s=observationSession(teamId,matchId,{read:async()=>empty,write:async r=>({id:r._op,revision:1})});
  await s.refresh();
  await expect(s.submit({sample})).rejects.toThrow('Invalid observation snapshot');
  expect(()=>s.totals(athleteId,'attack')).toThrow();
});
it('rejects foreign or duplicate rows and clears previous totals on failed refresh',async()=>{
  let rows=[row];
  const s=observationSession(teamId,matchId,{read:async()=>({...empty,revision:2,samples:rows}),write:async()=>null});
  await s.refresh();
  for (const invalid of [[{...row,teamId:uuid()}],[{...row,matchId:uuid()}],[row,row]]) {
    rows=invalid;
    await expect(s.refresh()).rejects.toThrow();
    expect(()=>s.totals(athleteId,'attack')).toThrow();
  }
});
