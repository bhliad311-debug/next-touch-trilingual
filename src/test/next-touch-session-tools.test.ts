import {describe,it,expect} from 'vitest';
import {rsvpCounts,planCanOpen,selectedEvent,planInput,type SessionTools} from '@/lib/next-touch/session-tools';
const id='00000000-0000-4000-8000-000000000001';
const row={athlete:id,name:'Example',response:null,revision:0,editable:true};
describe('session tools',()=>{
 it('keeps unknown separate from a no response',()=>expect(rsvpCounts([row,{...row,response:'yes'},{...row,response:'no'},{...row,response:'maybe'}])).toEqual({yes:1,no:1,maybe:1,unanswered:1}));
 it('never selects a different event',()=>expect(selectedEvent([{id}], 'other')).toBeUndefined());
 it('only opens a current linked plan or an already started one',()=>{const link:SessionTools['link']={revision:2,planId:id,title:'Example',planRevision:1,currentRevision:2,eventChanged:false,started:false};expect(planCanOpen(link)).toBe(false);expect(planCanOpen({...link,started:true})).toBe(true);expect(planCanOpen({...link,currentRevision:1})).toBe(true);expect(planCanOpen({...link,currentRevision:1,eventChanged:true})).toBe(false);expect(planCanOpen(null)).toBe(false);});
 it('requires plan id and revision together',()=>expect(planInput.safeParse({session:id,plan:id,planRevision:null,revision:0,operation:id,eventStart:'2026-12-22T15:30:00Z',eventMinutes:60}).success).toBe(false));
});
