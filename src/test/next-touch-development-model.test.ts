import { describe, expect, it } from 'vitest';
import { nextStep } from '@/lib/next-touch/development-model';
const r=(o:Partial<{kind:string;state:string;plan_version_id:string|null}>)=>({kind:'initial',state:'submitted',plan_version_id:null,created_at:'2026-11-17',...o});
describe('manual loop next step',()=>{
 it('drafts do not count as sent',()=>expect(nextStep([r({state:'draft'})],null,false)).toBe('write_report'));
 it('submitted waits for staff, reviewed waits for plan',()=>{expect(nextStep([r({})],null,false)).toBe('wait_review');expect(nextStep([r({state:'reviewed'})],null,false)).toBe('wait_plan');});
 it('plan in review before activation',()=>expect(nextStep([r({state:'reviewed'})],null,true)).toBe('plan_in_review'));
 it('active plan -> practice -> follow-up -> coach adjusts',()=>{const a={id:'v1',created_at:'x'};expect(nextStep([],a,false)).toBe('practice');expect(nextStep([r({kind:'follow_up',plan_version_id:'v1'})],a,false)).toBe('coach_follow_up');expect(nextStep([r({kind:'follow_up',plan_version_id:'v0'})],a,false)).toBe('practice');});
});
