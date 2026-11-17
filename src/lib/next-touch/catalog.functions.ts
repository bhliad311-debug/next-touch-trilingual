import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';
import { versionInputSchema, type ExerciseRow, type ReviewRow, type VersionRow } from './exercise-model';
export type ReviewerScope={id:string;user_id:string;domain:'court'|'strength';locale:'he'|'ru'|'en';basis:string;granted_at:string;revoked_at:string|null};
export type CatalogData={access:true;accountState:string;owner:boolean;canAuthor:boolean;userId:string;exercises:ExerciseRow[];versions:VersionRow[];reviews:ReviewRow[];favorites:string[];scopes:ReviewerScope[]};
export const getCatalog=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const db=context.supabase;
 const [use,author,owner,account]=await Promise.all([db.rpc('can_use_catalog'),db.rpc('is_catalog_author'),db.rpc('is_approved_owner'),db.from('account_access').select('state').eq('user_id',context.userId).single()]);
 if(use.error||author.error||owner.error||account.error)throw new Error('Catalog unavailable');
 if(!use.data)return {access:false as const,accountState:account.data.state,owner:owner.data===true};
 const [ex,ver,rev,fav,scopes]=await Promise.all([db.from('exercises').select('id,domain,created_at'),db.from('exercise_versions').select('*'),db.from('exercise_reviews').select('id,version_id,locale,reviewer_id,decision,note,created_at'),db.from('exercise_favorites').select('exercise_id'),db.from('content_reviewer_scopes').select('id,user_id,domain,locale,basis,granted_at,revoked_at').order('granted_at',{ascending:false})]);
 if(ex.error||ver.error||rev.error||fav.error||scopes.error)throw new Error('Catalog unavailable');
 return {access:true as const,accountState:account.data.state,owner:owner.data===true,canAuthor:author.data===true,userId:context.userId,exercises:ex.data as ExerciseRow[],versions:ver.data as unknown as VersionRow[],reviews:rev.data as ReviewRow[],favorites:(fav.data??[]).map(f=>f.exercise_id),scopes:scopes.data as ReviewerScope[]};
});
export const saveExerciseVersion=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(versionInputSchema).handler(async({data,context})=>{
 const r=await context.supabase.rpc('create_exercise_version',{_exercise_id:data.exerciseId as string,_domain:data.domain,_expected_version:data.expectedVersion,_attributes:data.attributes as unknown as Json,_diagram:(data.diagram??null) as unknown as Json,_texts:data.texts as unknown as Json,_sources:data.sources,_rights:data.rights});
 if(r.error)throw new Error(r.error.message==='Conflict'?'Conflict':'Save denied');return {versionId:r.data};
});
export const toggleFavorite=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({exerciseId:z.string().uuid(),on:z.boolean()})).handler(async({data,context})=>{
 const db=context.supabase;const r=data.on?await db.from('exercise_favorites').insert({user_id:context.userId,exercise_id:data.exerciseId}):await db.from('exercise_favorites').delete().eq('user_id',context.userId).eq('exercise_id',data.exerciseId);
 if(r.error&&r.error.code!=='23505')throw new Error('Favorite denied');return {ok:true};
});
export const reviewExerciseVersion=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({versionId:z.string().uuid(),locale:z.enum(['he','ru','en']),decision:z.enum(['approved','changes_requested','rejected']),note:z.string().max(2000)})).handler(async({data,context})=>{
 const r=await context.supabase.rpc('review_exercise_version',{_version_id:data.versionId,_locale:data.locale,_decision:data.decision,_note:data.note});if(r.error)throw new Error('Review denied');return {id:r.data};
});
export const grantReviewerScope=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({userId:z.string().uuid(),domain:z.enum(['court','strength']),locale:z.enum(['he','ru','en']),basis:z.string().trim().min(3).max(500)})).handler(async({data,context})=>{
 const r=await context.supabase.rpc('grant_reviewer_scope',{_user_id:data.userId,_domain:data.domain,_locale:data.locale,_basis:data.basis});if(r.error)throw new Error('Grant denied');return {id:r.data};
});
export const revokeReviewerScope=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(z.object({scopeId:z.string().uuid()})).handler(async({data,context})=>{
 const r=await context.supabase.rpc('revoke_reviewer_scope',{_scope_id:data.scopeId});if(r.error)throw new Error('Revoke denied');return {ok:true};
});
