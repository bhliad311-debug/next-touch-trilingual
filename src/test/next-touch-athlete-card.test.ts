import {describe,it,expect} from 'vitest';
import {goalProgress,weeklyMilestones,athleteNextStep,targetReminder,goalInput,type AthleteCardData} from '@/lib/next-touch/athlete-card';
const goal:NonNullable<AthleteCardData['goal']>={metric:'approach_touch',method:'wall',shoes:'shoes',target:322,baseline:310,best:310,dueOn:null,active:true,revision:1};
describe('athlete card',()=>{
 it('reports centimeters remaining without false progress',()=>{expect(goalProgress(goal)).toEqual({remaining:12,reached:false,percent:0});expect(goalProgress({...goal,best:316})?.percent).toBe(50);});
 it('only reports progress from comparable published values',()=>{expect(goalProgress({...goal,best:null})).toBeNull();expect(goalProgress({...goal,active:false})).toBeNull();expect(goalProgress({...goal,baseline:null})?.percent).toBeNull();});
 it('handles corrections and reaching the target',()=>{expect(goalProgress({...goal,best:300})?.percent).toBe(0);expect(goalProgress({...goal,best:325})).toEqual({remaining:0,reached:true,percent:100});});
 it('does not award invented achievements',()=>{const data={goal,week:{attended:0,marked:0,workouts:0,tests:0}} as AthleteCardData;expect(weeklyMilestones(data)).toEqual({practice:false,workout:false,measurement:false,target:false});expect(weeklyMilestones({...data,week:{...data.week,attended:1,tests:1}})).toEqual({practice:true,workout:false,measurement:true,target:false});});
 it('rejects invalid targets',()=>{const input={...goal,athlete:'00000000-0000-4000-8000-000000000001',operation:'00000000-0000-4000-8000-000000000002'};const {best,baseline,...valid}=input;expect(goalInput.safeParse(valid).success).toBe(true);expect(goalInput.safeParse({...valid,target:0}).success).toBe(false);expect(goalInput.safeParse({...valid,target:401}).success).toBe(false);});
});

it('selects an actionable next step using recorded evidence',()=>{const d={goal:null,week:{attended:0,marked:0,workouts:0,tests:0}} as AthleteCardData;expect(athleteNextStep(d)).toBe('goal');expect(athleteNextStep({...d,goal:{...goal,best:null}})).toBe('measurement');expect(athleteNextStep({...d,goal})).toBe('practice');expect(athleteNextStep({...d,goal,week:{...d.week,attended:1}})).toBe('workout');});
it('distinguishes an upcoming deadline from one already due',()=>{expect(targetReminder('2026-12-30','2026-12-28','2027-01-02')).toBe('near');expect(targetReminder('2026-12-28','2026-12-28','2027-01-02')).toBe('due');expect(targetReminder('2027-01-03','2026-12-28','2027-01-02')).toBeNull();});
