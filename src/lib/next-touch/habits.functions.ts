import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json } from '@/integrations/supabase/types';
import { HABITS } from './habits-model';
const fail = (m: string): never => { throw new Error(m); };
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const habit = z.enum(HABITS);
export const getHabitsWorkspace = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ since: day })).handler(async ({ data, context }) => {
  const db = context.supabase;
  const [account, goals, logs, cards, versions, reviews, items, teams, concerns, settings] = await Promise.all([
    db.from('account_access').select('state').eq('user_id', context.userId).single(),
    db.from('habit_goals').select('*').eq('user_id', context.userId),
    db.from('habit_logs').select('habit,day,state,note').eq('user_id', context.userId).gte('day', data.since),
    db.from('wellness_cards').select('*').order('sort'),
    db.from('wellness_versions').select('id,card_id,version,texts,sources,created_by,created_at').order('version', { ascending: false }),
    db.from('wellness_reviews').select('version_id,locale,decision,created_at,id').order('created_at'),
    db.from('adult_wellness_items').select('*').is('archived_at', null).order('created_at', { ascending: false }),
    db.from('teams').select('id,name'),
    db.from('concern_requests').select('*').order('created_at', { ascending: false }).limit(30),
    db.from('organization_settings').select('operator_contact').maybeSingle(),
  ]);
  if ([account, goals, logs, cards, versions, reviews, items, teams, concerns].some(r => r.error)) fail('unavailable');
  const [adult, author] = await Promise.all([db.rpc('is_adult_user'), db.rpc('can_author_wellness')]);
  const staffTeams = (await Promise.all((teams.data ?? []).map(async t => ((await db.rpc('is_team_staff', { _team_id: t.id })).data ? t.id : null)))).filter((x): x is string => !!x);
  // latest decision per version+locale
  const approval: Record<string, Record<string, string>> = {};
  for (const r of reviews.data ?? []) (approval[r.version_id] ??= {})[r.locale] = r.decision;
  return { userId: context.userId, accountState: account.data?.state ?? 'pending', adult: !!adult.data, author: !!author.data, goals: goals.data ?? [], logs: logs.data ?? [], cards: cards.data ?? [], versions: versions.data ?? [], approval, items: items.data ?? [], teams: teams.data ?? [], staffTeams, concerns: concerns.data ?? [], contact: settings.data?.operator_contact ?? null };
});
export const saveHabitGoal = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ habit, target: z.string().max(120), reminders: z.boolean(), reminderTime: z.string().regex(/^\d{2}:\d{2}$/).nullable(), active: z.boolean() })).handler(async ({ data, context }) => {
  const r = await context.supabase.from('habit_goals').upsert({ user_id: context.userId, habit: data.habit, target: data.target, reminders: data.reminders && !!data.reminderTime, reminder_time: data.reminderTime, active: data.active, updated_at: new Date().toISOString() }); if (r.error) fail('denied'); return { ok: true };
});
/** state null removes the record (back to "not recorded"). */
export const setHabitDay = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ habit, day, state: z.enum(['done', 'skipped']).nullable(), note: z.string().max(200) })).handler(async ({ data, context }) => {
  const db = context.supabase;
  const r = data.state === null ? await db.from('habit_logs').delete().eq('user_id', context.userId).eq('habit', data.habit).eq('day', data.day) : await db.from('habit_logs').upsert({ user_id: context.userId, habit: data.habit, day: data.day, state: data.state, note: data.note });
  if (r.error) fail('denied'); return { ok: true };
});
const texts = z.record(z.enum(['he', 'ru', 'en']), z.object({ title: z.string().trim().min(1).max(120), summary: z.string().trim().min(1).max(600), points: z.array(z.string().trim().min(1).max(300)).min(1).max(8), caution: z.string().max(400) }));
export const createWellnessVersion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ cardId: z.string().uuid(), expectedVersion: z.number().int().min(1), texts, sources: z.string().trim().min(3).max(1000) })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('create_wellness_version', { _card_id: data.cardId, _expected_version: data.expectedVersion, _texts: data.texts as Json, _sources: data.sources }); if (r.error) fail(r.error.message.includes('conflict') ? 'conflict' : 'denied'); return { id: r.data }; });
export const reviewWellnessVersion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ versionId: z.string().uuid(), locale: z.enum(['he', 'ru', 'en']), decision: z.enum(['approved', 'changes_requested', 'rejected']), note: z.string().max(500) })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('review_wellness_version', { _version_id: data.versionId, _locale: data.locale, _decision: data.decision, _note: data.note }); if (r.error) fail('denied'); return { id: r.data }; });
export const saveAdultItem = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid().nullable(), kind: z.enum(['personal_goal', 'professional_plan']), title: z.string().trim().min(1).max(120), body: z.string().max(3000), source: z.enum(['self', 'entered_from_professional', 'user_provided_document']), label: z.string().max(120), archive: z.boolean() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('save_adult_wellness_item', { _id: data.id as string, _kind: data.kind, _title: data.title, _body: data.body, _source: data.source, _label: data.label, _archive: data.archive }); if (r.error) fail('denied'); return { id: r.data }; });
export const raiseConcern = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ teamId: z.string().uuid(), category: z.enum(['uncomfortable', 'talk_to_coach']), body: z.string().max(500), share: z.boolean() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('raise_concern', { _team_id: data.teamId, _category: data.category, _body: data.body, _share: data.share }); if (r.error) fail('denied'); return { id: r.data }; });
export const acknowledgeConcern = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => { const r = await context.supabase.rpc('acknowledge_concern', { _id: data.id }); if (r.error) fail('denied'); return { ok: true }; });
