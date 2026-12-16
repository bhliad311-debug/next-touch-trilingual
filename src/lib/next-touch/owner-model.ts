/**
 * Owner center rules. Pure and deterministic. They only shape what the screen offers and the exact
 * request it sends; the database functions remain the authority and refuse anything else.
 * There is no owner management here: owner accounts are never a target of any action.
 */
import { z } from 'zod';

export type AccountState = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ScopeRole = 'coach' | 'adult_player' | 'trainee' | 'parent';
export type Admin = {
  accounts: { user_id: string; state: AccountState; created_at: string }[];
  teams: { id: string; name: string }[];
  memberships: { id: string; user_id: string; role: string; team_id: string }[];
  roles: { id: string; user_id: string; role: string }[];
  events: { id: string; user_id: string; action: string; details: unknown; created_at: string }[];
};
/** Server input: a team role always names its team, the private adult role never does. */
export const reviewInputSchema = z.object({ userId: z.string().uuid(), state: z.enum(['pending', 'approved', 'rejected', 'suspended']), role: z.enum(['coach', 'adult_player', 'trainee', 'parent']).optional(), teamId: z.string().uuid().optional() })
  .refine(d => (d.role === undefined ? d.teamId === undefined : d.role === 'adult_player' ? d.teamId === undefined : d.teamId !== undefined), { message: 'scope' });
export type ReviewInput = z.infer<typeof reviewInputSchema>;

const isOwner = (a: Admin, userId: string) => a.roles.some(r => r.user_id === userId && r.role === 'owner');
/** Accounts carrying the owner role, as the database reports them. More than one needs the operator's attention; the app cannot say which is intended. */
export function ownerSummary(a: Admin): { count: number; approved: number; warn: boolean } {
  const ids = [...new Set(a.roles.filter(r => r.role === 'owner').map(r => r.user_id))];
  return { count: ids.length, approved: ids.filter(id => a.accounts.some(x => x.user_id === id && x.state === 'approved')).length, warn: ids.length > 1 };
}
export const reviewable = (a: Admin) => a.accounts.filter(x => !isOwner(a, x.user_id));
export const pendingAccounts = (a: Admin) => reviewable(a).filter(x => x.state === 'pending');
/** A short stable reference for an account. It is not a name: no human-readable identity is available to an owner. */
export const shortRef = (userId: string) => userId.replace(/-/g, '').slice(0, 8).toUpperCase();
export type Scope = { role: ScopeRole; teamId: string | null; teamName: string | null };
export function scopesOf(a: Admin, userId: string): Scope[] {
  return [
    ...a.memberships.filter(m => m.user_id === userId && ['coach', 'trainee', 'parent'].includes(m.role)).map(m => ({ role: m.role as ScopeRole, teamId: m.team_id, teamName: a.teams.find(t => t.id === m.team_id)?.name ?? null })),
    ...(a.roles.some(r => r.user_id === userId && r.role === 'adult_player') ? [{ role: 'adult_player' as const, teamId: null, teamName: null }] : []),
  ];
}
export function filterAccounts(a: Admin, f: { query: string; state: AccountState | '' }) {
  const q = f.query.trim().toLocaleLowerCase().replace(/-/g, '');
  return reviewable(a).filter(x => (!f.state || x.state === f.state) && (!q || x.user_id.replace(/-/g, '').toLocaleLowerCase().includes(q) || scopesOf(a, x.user_id).some(s => s.teamName?.toLocaleLowerCase().includes(q))));
}
export function coachesByTeam(a: Admin) { return a.teams.map(team => ({ team, coaches: a.memberships.filter(m => m.team_id === team.id && m.role === 'coach').map(m => m.user_id) })); }

export type OwnerAction =
  | { kind: 'approve'; userId: string; access: null | { role: 'adult_player' } | { role: 'trainee' | 'parent'; teamId: string } }
  | { kind: 'setState'; userId: string; state: 'rejected' | 'suspended' | 'pending' }
  | { kind: 'assignCoach'; userId: string; teamId: string }
  | { kind: 'revoke'; userId: string; role: ScopeRole; teamId: string | null };
export type Refusal = 'notFound' | 'ownerTarget' | 'confirmIdentity' | 'needsAccess' | 'coachSeparate' | 'teamRequired' | 'alreadyAssigned' | 'noSuchScope' | 'stale';
export type Checked =
  | { ok: true; call: 'review'; request: ReviewInput; grantsCoach: boolean; backToPending: false }
  | { ok: true; call: 'revoke'; request: { userId: string; role: ScopeRole; teamId?: string }; grantsCoach: false; backToPending: boolean }
  | { ok: false; reason: Refusal };
/**
 * Turns one intended action into the exact request, or a reason it is not offered.
 * Approval never carries the coach role: coaching is a separate action that always names a team
 * and leaves the account state as it is. `seenState` is the state shown when the action was opened.
 */
export function checkAction(a: Admin, action: OwnerAction, opts: { identityConfirmed: boolean; seenState: AccountState }): Checked {
  const account = a.accounts.find(x => x.user_id === action.userId);
  if (!account) return { ok: false, reason: 'notFound' };
  if (isOwner(a, action.userId)) return { ok: false, reason: 'ownerTarget' };
  if (account.state !== opts.seenState) return { ok: false, reason: 'stale' };
  const team = (id: string) => a.teams.some(t => t.id === id);
  if (action.kind === 'approve') {
    const access = action.access as null | { role: string; teamId?: string };
    if (access?.role === 'coach') return { ok: false, reason: 'coachSeparate' };
    if (!access && !scopesOf(a, action.userId).length) return { ok: false, reason: 'needsAccess' };
    if (access && access.role !== 'adult_player' && (!access.teamId || !team(access.teamId))) return { ok: false, reason: 'teamRequired' };
    if (!opts.identityConfirmed) return { ok: false, reason: 'confirmIdentity' };
    return { ok: true, call: 'review', grantsCoach: false, backToPending: false, request: { userId: action.userId, state: 'approved', ...(access ? { role: access.role as ScopeRole } : {}), ...(access?.teamId ? { teamId: access.teamId } : {}) } };
  }
  if (action.kind === 'setState') return { ok: true, call: 'review', grantsCoach: false, backToPending: false, request: { userId: action.userId, state: action.state } };
  if (action.kind === 'assignCoach') {
    if (!action.teamId || !team(action.teamId)) return { ok: false, reason: 'teamRequired' };
    if (a.memberships.some(m => m.user_id === action.userId && m.team_id === action.teamId && m.role === 'coach')) return { ok: false, reason: 'alreadyAssigned' };
    return { ok: true, call: 'review', grantsCoach: true, backToPending: false, request: { userId: action.userId, state: account.state, role: 'coach', teamId: action.teamId } };
  }
  const scopes = scopesOf(a, action.userId);
  if (!scopes.some(s => s.role === action.role && s.teamId === action.teamId)) return { ok: false, reason: 'noSuchScope' };
  return { ok: true, call: 'revoke', grantsCoach: false, backToPending: scopes.length === 1 && account.state === 'approved', request: { userId: action.userId, role: action.role, ...(action.teamId ? { teamId: action.teamId } : {}) } };
}
export type HistoryLine = { id: string; ref: string; at: string; kind: 'state' | 'team' | 'revoke' | 'other'; state: AccountState | null; role: ScopeRole | null; teamName: string | null };
export function historyLines(a: Admin): HistoryLine[] {
  return a.events.map(e => { const d = (e.details && typeof e.details === 'object' ? e.details : {}) as Record<string, unknown>;
    const state = ['pending', 'approved', 'rejected', 'suspended'].includes(d['state'] as string) ? (d['state'] as AccountState) : null; const role = ['coach', 'adult_player', 'trainee', 'parent'].includes(d['role'] as string) ? (d['role'] as ScopeRole) : null;
    return { id: e.id, ref: shortRef(e.user_id), at: e.created_at, kind: e.action === 'review_account' ? 'state' : e.action === 'create_team' ? 'team' : e.action === 'revoke_scope' ? 'revoke' : 'other', state, role, teamName: a.teams.find(t => t.id === d['team_id'])?.name ?? null }; });
}
