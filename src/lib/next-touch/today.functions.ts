import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { consentSummary, deriveContexts, selectContext, type SessionInfo, type TodayDetail, type TodayResult } from './today-model';

/**
 * Today for the signed-in caller. Every read runs as the caller under the existing
 * access rules; detail is loaded only for the one authorized context that was selected.
 */
export const getToday = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ context: z.string().min(1).max(60).optional(), locale: z.enum(['he', 'ru', 'en']) }))
  .handler(async ({ data, context }): Promise<TodayResult> => {
    const db = context.supabase; const uid = context.userId; const requested = data.context ?? null;
    const account = await db.from('account_access').select('state').eq('user_id', uid).single();
    if (account.error) throw new Error('Today unavailable');
    const state = account.data.state;
    if (state !== 'approved') return { requested, state, owner: false, contexts: [], selectedKey: null, denied: false, detail: null };
    const [owner, memberships, teams, adult, own, links] = await Promise.all([
      db.rpc('is_approved_owner'), db.from('team_memberships').select('team_id,role').eq('user_id', uid), db.from('teams').select('id,name').order('name'),
      db.rpc('can_keep_private_strength'), db.from('athletes').select('id,name,team_id').eq('user_id', uid).eq('active', true).order('name'), db.rpc('get_guardian_relationships', {}),
    ]);
    if (owner.error || memberships.error || teams.error || adult.error || own.error || links.error) throw new Error('Today unavailable');
    const childIds = (links.data ?? []).filter(l => l.guardian_id === uid && !l.revoked_at).map(l => l.athlete_id);
    const children = childIds.length ? await db.from('athletes').select('id,name,team_id').in('id', childIds).eq('active', true).order('name') : { data: [], error: null };
    if (children.error) throw new Error('Today unavailable');
    const contexts = deriveContexts({
      state, owner: owner.data === true, teams: teams.data ?? [], adult: adult.data === true,
      coachTeamIds: (memberships.data ?? []).filter(m => m.role === 'coach').map(m => m.team_id),
      ownAthletes: (own.data ?? []).map(a => ({ id: a.id, name: a.name, teamId: a.team_id })),
      children: (children.data ?? []).map(a => ({ id: a.id, name: a.name, teamId: a.team_id })),
    });
    const { selected, denied } = selectContext(contexts, data.context);
    const base = { requested, state, owner: owner.data === true, contexts, selectedKey: selected?.key ?? null, denied };
    if (!selected) return { ...base, detail: null };
    const nowIso = new Date().toISOString();
    const nextSession = async (teamId: string): Promise<SessionInfo | null> => {
      const r = await db.from('team_sessions').select('title,starts_at,minutes,location').eq('team_id', teamId).is('cancelled_at', null).gte('starts_at', nowIso).order('starts_at').limit(1);
      if (r.error) throw new Error('Today unavailable');
      const s = r.data[0]; return s ? { title: s.title, startsAt: s.starts_at, minutes: s.minutes, location: s.location } : null;
    };
    let detail: TodayDetail;
    if (selected.kind === 'staff' && selected.teamId) {
      const [plans, runs] = await Promise.all([
        db.from('court_plans').select('id,title,starts_at,minutes').eq('team_id', selected.teamId).gte('starts_at', new Date(Date.now() - 2 * 86400000).toISOString()).order('starts_at').limit(30),
        db.from('court_runs').select('plan_id,state,started_at,finished_at,next_focus,snapshot').eq('team_id', selected.teamId).order('started_at', { ascending: false }).limit(30),
      ]);
      if (plans.error || runs.error) throw new Error('Today unavailable');
      detail = { kind: 'staff', plans: plans.data.map(p => ({ id: p.id, title: p.title, startsAt: p.starts_at, minutes: p.minutes })), runs: runs.data.map(r => { const snap = (r.snapshot ?? {}) as { title?: unknown; minutes?: unknown }; return { planId: r.plan_id, title: typeof snap.title === 'string' ? snap.title : '', minutes: typeof snap.minutes === 'number' ? snap.minutes : 0, state: r.state === 'running' || r.state === 'paused' ? r.state : 'completed', startedAt: r.started_at, finishedAt: r.finished_at, nextFocus: r.next_focus }; }) };
    } else if (selected.kind === 'adult') {
      const [workout, programs, goal] = await Promise.all([
        db.from('strength_workouts').select('title,started_at').eq('user_id', uid).neq('state', 'completed').order('started_at', { ascending: false }).limit(1),
        db.from('strength_programs').select('id', { count: 'exact', head: true }).eq('context', 'private').eq('owner_user_id', uid),
        db.from('journal_entries').select('title').eq('user_id', uid).eq('kind', 'goal').order('occurred_on', { ascending: false }).limit(1),
      ]);
      if (workout.error || programs.error || goal.error) throw new Error('Today unavailable');
      const w = workout.data[0];
      detail = { kind: 'adult', workout: w ? { title: w.title, startedAt: w.started_at } : null, programs: programs.count ?? 0, goal: goal.data[0]?.title ?? null };
    } else if (selected.kind === 'trainee' && selected.athleteId && selected.teamId) {
      const [goals, tasks, session] = await Promise.all([
        db.from('progress_goals').select('title,due_on').eq('athlete_id', selected.athleteId).eq('published', true).eq('active', true).eq('is_primary', true).limit(1),
        db.from('progress_assignments').select('title,due_on,state,updated_at').eq('athlete_id', selected.athleteId).eq('published', true).order('updated_at', { ascending: false }).limit(20),
        nextSession(selected.teamId),
      ]);
      if (goals.error || tasks.error) throw new Error('Today unavailable');
      const g = goals.data[0]; const open = tasks.data.filter(x => x.state !== 'coach_reviewed').sort((a, b) => (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999'))[0];
      detail = { kind: 'trainee', focus: g ? { title: g.title, dueOn: g.due_on } : null, task: open ? { title: open.title, dueOn: open.due_on } : null, reviewed: tasks.data.find(x => x.state === 'coach_reviewed')?.title ?? null, session };
    } else if (selected.kind === 'guardian' && selected.athleteId && selected.teamId) {
      const [texts, history, session] = await Promise.all([
        db.from('consent_texts').select('purpose,version').eq('approved', true).eq('locale', data.locale),
        db.from('consent_history').select('purpose,version,granted,signed_at').eq('athlete_id', selected.athleteId).order('signed_at', { ascending: false }).limit(100),
        nextSession(selected.teamId),
      ]);
      if (texts.error || history.error) throw new Error('Today unavailable');
      detail = { kind: 'guardian', session, consent: consentSummary(texts.data, history.data.map(h => ({ purpose: h.purpose, version: h.version, granted: h.granted, signedAt: h.signed_at }))) };
    } else {
      return { ...base, selectedKey: null, denied: true, detail: null };
    }
    return { ...base, detail };
  });
