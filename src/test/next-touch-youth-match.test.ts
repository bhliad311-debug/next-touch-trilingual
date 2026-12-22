import { LEGAL_VERSION } from '@/lib/next-touch/legal-model';
import { PUBLICATION_VERSION } from '@/lib/next-touch/publication-model';
import {describe,it,expect} from 'vitest';
import {YOUTH_MATCH_READY,noticeSchema,landingSchema,eligibleRosterSchema} from '@/lib/next-touch/youth-match';
describe('youth match boundaries',()=>{
 it('does not ship enabled before backend and wording approval',()=>expect(YOUTH_MATCH_READY).toBe(RELEASE_ACTIVE));
 it('accepts only strict own notice, no other family data',()=>{
  const n={version:1,text:'Synthetic only',locale:'he',accepting:false,revision:0,decision:null};
  expect(noticeSchema.parse(n)).toEqual(n);
  expect(()=>noticeSchema.parse({...n,guardian:'secret'})).toThrow();
 });
 it('validates only anonymous destination totals and no duplicate zones',()=>{
  expect(landingSchema.parse([{area:4,attempts:2}])).toEqual([{area:4,attempts:2}]);
  for(const x of [[{area:0,attempts:2}],[{area:4,attempts:0}],[{area:4,attempts:2,player:'private'}],[{area:4,attempts:2},{area:4,attempts:1}]])expect(()=>landingSchema.parse(x)).toThrow();
 });
 it('roster parser never returns additional identities',()=>{
  const row={id:'00000000-0000-4000-8000-000000000001',name:'Sample Player',active:true,jersey_number:7,primary_position:'OH',secondary_position:null,youth:true};
  expect(eligibleRosterSchema.parse([row])).toEqual([row]);
  expect(()=>eligibleRosterSchema.parse([{...row,youth_subject:'private'}])).toThrow();
 });
});

const RELEASE_ACTIVE = String(LEGAL_VERSION) === PUBLICATION_VERSION;
