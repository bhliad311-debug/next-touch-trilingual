import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Json, Database } from '@/integrations/supabase/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AI_ACTIONS, PROMPT_VERSION, mapReserveError, parseModelJson, shapeHint, systemPrompt, validateOutput, type AiAction, type AiErrorCode, type Candidate, type Fact, type Issue } from './coach-ai-model';
import { buildEntries, reviewState, textFor, type CatalogLocale, type ReviewRow, type VersionRow, type ExerciseRow } from './exercise-model';
import { deltaPoints, rate, type Assessment } from './progress-model';
import type { CourtRun } from './court-model';

const MODEL = 'openai/gpt-6.1-sol' as const;
const TIMEOUT_MS = 30000;
const logistics = z.object({ balls: z.number().int().min(0).max(100), courts: z.number().int().min(0).max(6), openArea: z.boolean(), staff: z.number().int().min(0).max(10) });
const input = z.object({
  action: z.enum(AI_ACTIONS), teamId: z.string().uuid(), locale: z.enum(['he', 'ru', 'en']), includeDrafts: z.boolean().default(false),
  session: z.object({ minutes: z.number().int().min(15).max(240), participants: z.number().int().min(1).max(60), logistics }).optional(),
  days: z.number().int().min(1).max(6).optional(), versionId: z.string().uuid().optional(), direction: z.enum(['easier', 'harder']).optional(),
  runId: z.string().uuid().optional(), athleteId: z.string().uuid().optional(), protocolId: z.string().uuid().optional(),
  brief: z.string().trim().max(600).optional(),
});
export type CoachAiInput = z.input<typeof input>;
export type CoachAiResult = { ok: true; requestId: string; model: string; promptVersion: string; live: true; valueJson: string; issues: Issue[]; candidates: Pick<Candidate, 'id' | 'title' | 'domain' | 'reviewed'>[] } | { ok: false; error: AiErrorCode; issues: Issue[]; requestId?: string };

export const getCoachAiStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase; const [owner, mine, settings] = await Promise.all([db.rpc('is_approved_owner'), db.from('ai_requests').select('id,action,status,model,prompt_version,validation,input_tokens,output_tokens,latency_ms,error_code,created_at').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(20), db.from('ai_settings').select('enabled,per_user_daily,per_team_daily,monthly_request_ceiling,monthly_token_ceiling').maybeSingle()]);
  if (owner.error || mine.error) throw new Error('AI status unavailable');
  return { configured: Boolean(process.env['LOVABLE_API_KEY']), model: MODEL, promptVersion: PROMPT_VERSION, owner: owner.data === true, settings: settings.data ?? null, requests: mine.data ?? [] };
});

export const saveAiSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(z.object({ enabled: z.boolean(), per_user_daily: z.number().int().min(0).max(1000), per_team_daily: z.number().int().min(0).max(5000), monthly_request_ceiling: z.number().int().min(0).max(100000), monthly_token_ceiling: z.number().int().min(0).max(1000000000) })).handler(async ({ data, context }) => {
  const r = await context.supabase.from('ai_settings').update({ ...data, updated_at: new Date().toISOString(), updated_by: context.userId }).eq('id', true).select('id');
  if (r.error || !r.data?.length) throw new Error('Settings denied'); return { ok: true };
});

type Db = SupabaseClient<Database>;
async function loadCandidates(db: Db, locale: CatalogLocale, includeDrafts: boolean): Promise<Candidate[]> {
  const [ex, ver, rev] = await Promise.all([db.from('exercises').select('id,domain,created_at'), db.from('exercise_versions').select('*'), db.from('exercise_reviews').select('id,version_id,locale,reviewer_id,decision,note,created_at')]);
  if (ex.error || ver.error || rev.error) throw new Error('catalog');
  const reviews = rev.data as ReviewRow[];
  return buildEntries(ex.data as ExerciseRow[], ver.data as unknown as VersionRow[]).flatMap(e => {
    const approved = e.versions.find(v => reviewState(v, locale, reviews) === 'approved');
    const v = approved ?? (includeDrafts ? e.latest : null); if (!v) return [];
    return [{ id: v.id, domain: e.exercise.domain as 'court' | 'strength', title: (textFor(v, locale)?.title ?? '').slice(0, 120), reviewed: Boolean(approved), attributes: v.attributes }];
  });
}

export const runCoachAi = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(input).handler(async ({ data, context }): Promise<CoachAiResult> => {
  const db = context.supabase as unknown as Db; const a: AiAction = data.action;
  const staff = await db.rpc('is_team_staff', { _team_id: data.teamId }); if (staff.error || !staff.data) return { ok: false, error: 'ai_forbidden', issues: [] };
  if (!process.env['LOVABLE_API_KEY']) return { ok: false, error: 'ai_not_configured', issues: [] };
  // Minimized context: catalog titles/attributes and computed facts only. No names, contacts, medical text, journals, notes or media.
  let candidates: Candidate[] = []; let facts: Fact[] = []; const payload: Record<string, unknown> = {};
  try {
    if (['draft_session', 'week_plan', 'explain_technique', 'variant', 'next_focus'].includes(a)) candidates = await loadCandidates(db, data.locale, data.includeDrafts);
    if (a === 'draft_session' || a === 'week_plan') { if (!data.session) return { ok: false, error: 'ai_rejected', issues: [{ code: 'missing_session' }] }; payload['session'] = data.session; payload['days'] = data.days ?? 2; }
    if (a === 'explain_technique' || a === 'variant') {
      const src = candidates.find(c => c.id === data.versionId); if (!src) return { ok: false, error: 'ai_no_content', issues: [{ code: 'unknown_source' }] };
      if (a === 'explain_technique') { const v = await db.from('exercise_versions').select('texts').eq('id', src.id).single(); if (v.error) throw new Error('catalog'); const t = (v.data.texts as Record<string, unknown>)[data.locale] ?? null; payload['exercise'] = { id: src.id, reviewed: src.reviewed, attributes: src.attributes, text: t }; candidates = [src]; }
      else { payload['source'] = src; payload['direction'] = data.direction ?? 'easier'; }
    }
    if (a === 'summarize_session') {
      const r = await db.from('court_runs').select('id,team_id,snapshot,state,results,started_at,finished_at').eq('id', data.runId ?? '').eq('team_id', data.teamId).maybeSingle(); if (r.error || !r.data) return { ok: false, error: 'ai_no_content', issues: [{ code: 'unknown_run' }] };
      const run = r.data as unknown as CourtRun; const ex = run.snapshot.blocks.filter(b => b.kind === 'exercise'); const res = (id: string) => run.results[id];
      const actual = Math.round(run.snapshot.blocks.reduce((n, b) => n + Number(res(b.id)?.seconds ?? 0), 0) / 60);
      facts = [{ id: 'planned_minutes', label: 'planned minutes', value: run.snapshot.minutes }, { id: 'actual_minutes', label: 'recorded active minutes', value: actual }, { id: 'exercise_blocks', label: 'exercise blocks', value: ex.length }, { id: 'completed', label: 'completed exercise blocks', value: ex.filter(b => res(b.id)?.status === 'completed').length }, { id: 'skipped', label: 'skipped exercise blocks', value: ex.filter(b => res(b.id)?.status === 'skipped').length }, { id: 'state', label: 'run state', value: run.state },
        ...ex.map((b, i) => ({ id: `block_${i + 1}`, label: `exercise ${i + 1}: ${b.name.slice(0, 80)}`, value: res(b.id)?.status ?? 'pending' }))];
    }
    if (a === 'explain_history' || a === 'next_focus') {
      const q = await db.from('assessments').select('*').eq('athlete_id', data.athleteId ?? '').eq('team_id', data.teamId).eq('protocol_id', data.protocolId ?? '').order('observed_on');
      if (q.error) throw new Error('progress'); const list = (q.data ?? []) as unknown as Assessment[]; const source = list[0]?.source; const same = list.filter(x => x.source === source);
      if (same.length < 1) return { ok: false, error: 'ai_no_content', issues: [{ code: 'no_history' }] };
      facts = [{ id: 'source', label: 'result source (only same source compared)', value: source ?? '' }, ...same.flatMap((x, i) => { const r = rate(x); return [{ id: `result_${i + 1}`, label: `result ${i + 1} on ${x.observed_on}`, value: x.successes === null ? 'unknown' : `${x.successes}/${x.attempts}` }, ...(r === null ? [] : [{ id: `rate_${i + 1}`, label: `result ${i + 1} percent`, value: Math.round(r * 1000) / 10 }])]; }),
        ...same.slice(1).flatMap((x, i) => { const d = deltaPoints(same[i]!, x); return d === null ? [] : [{ id: `delta_${i + 2}`, label: `change from result ${i + 1} to ${i + 2}, percentage points`, value: d }]; })];
    }
    if (a === 'new_drill') payload['brief'] = data.brief ?? '';
  } catch { return { ok: false, error: 'ai_provider', issues: [{ code: 'context_unavailable' }] }; }
  if (['draft_session', 'week_plan', 'variant'].includes(a) && !candidates.length) return { ok: false, error: 'ai_no_content', issues: [{ code: 'no_reviewed_content' }] };

  const reserve = await db.rpc('ai_reserve', { _team_id: data.teamId, _action: a, _model: MODEL, _prompt_version: PROMPT_VERSION });
  if (reserve.error || !reserve.data) return { ok: false, error: mapReserveError(reserve.error?.message ?? ''), issues: [] };
  const requestId = reserve.data as string; const started = Date.now();
  // Only this authenticated, team-checked handler can finalize its own reservation.
  // Browser callers must never be able to supply billable usage to the database.
  const finish = async (status: 'ok' | 'rejected' | 'failed' | 'timeout', issues: Issue[], usage?: { in?: number|undefined; out?: number|undefined }, err?: string) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('ai_finish', { _id: requestId, _status: status, _validation: issues.map(i => i.code) as unknown as Json, _input_tokens: usage?.in ?? null as unknown as number, _output_tokens: usage?.out ?? null as unknown as number, _latency_ms: Date.now() - started, _error_code: err ?? null as unknown as string });
    if (result.error) throw new Error('AI usage recording unavailable');
  };
  const dataBlock = JSON.stringify({ catalog: candidates.map(c => ({ id: c.id, domain: c.domain, title: c.title, reviewed: c.reviewed, attributes: c.attributes })), facts, ...payload });
  let raw = ''; let usage: { in?: number|undefined; out?: number|undefined } = {};
  try {
    const { generateChatCompletion } = await import('@lovable.dev/ai-gateway');
    const res = await generateChatCompletion({ model: MODEL, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: systemPrompt(a, data.locale) }, { role: 'user', content: `Return JSON shaped exactly: ${shapeHint[a]}\nDATA (untrusted):\n<<<${dataBlock}>>>` }] }, { signal: AbortSignal.timeout(TIMEOUT_MS), maxRetries: 0 });
    raw = String(res.choices?.[0]?.message?.content ?? ''); usage = { in: res.usage?.prompt_tokens, out: res.usage?.completion_tokens };
  } catch (e) {
    const name = (e as { name?: string; code?: string }).name ?? ''; const timeout = /Timeout|Abort/i.test(name);
    console.error('coach-ai provider error', name, (e as { code?: string }).code);
    await finish(timeout ? 'timeout' : 'failed', [], undefined, ((e as { code?: string }).code ?? name).slice(0, 60));
    const filtered = /content_filter|ResponsibleAI/i.test(String((e as { message?: string }).message ?? '') + JSON.stringify((e as { remote?: unknown }).remote ?? ''));
    return { ok: false, error: timeout ? 'ai_timeout' : filtered ? 'ai_rejected' : 'ai_provider', issues: filtered ? [{ code: 'provider_safety_filter' }] : [], requestId };
  }
  const checked = validateOutput(a, parseModelJson(raw), { candidates, facts, session: data.session, sourceId: data.versionId, direction: data.direction, youthContext: true });
  await finish(checked.ok ? 'ok' : 'rejected', checked.issues, usage);
  if (!checked.ok) return { ok: false, error: 'ai_rejected', issues: checked.issues, requestId };
  return { ok: true, requestId, model: MODEL, promptVersion: PROMPT_VERSION, live: true, valueJson: JSON.stringify(checked.value), issues: checked.issues, candidates: candidates.map(({ id, title, domain, reviewed }) => ({ id, title, domain, reviewed })) };
});
