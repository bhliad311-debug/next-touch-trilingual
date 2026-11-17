/** Guided choices (stable language-independent keys) and the manual loop's next step. */
export const DIFFICULTIES=['receive_panic','jump_timing','serve_consistency','setting_hands','footwork','communication','other'] as const;
export const ENJOYED=['serving','passing','attacking','games','team','other'] as const;
export const GOALS=['calm_reception','jump_timing_goal','serve_in','better_sets','move_faster','talk_more'] as const;
export const EXPERIENCES=['easier','same','harder','not_tried'] as const;
export type LoopStep='write_report'|'wait_review'|'wait_plan'|'plan_in_review'|'practice'|'coach_follow_up';
type R={kind:string;state:string;plan_version_id:string|null;created_at:string};
/** Learner -> report -> coach review -> plan -> attempt -> follow-up -> coach adjusts. */
export function nextStep(reports:R[],active:{id:string;created_at:string}|null,pending:boolean):LoopStep{
 const submitted=reports.filter(r=>r.state!=='draft');
 if(active){const f=submitted.find(r=>r.kind==='follow_up'&&r.plan_version_id===active.id);if(!f)return 'practice';return f.state==='submitted'?'coach_follow_up':'practice';}
 if(pending)return 'plan_in_review';
 if(!submitted.length)return 'write_report';
 return submitted.some(r=>r.state==='submitted')?'wait_review':'wait_plan';}
