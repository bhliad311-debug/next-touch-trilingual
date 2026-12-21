import {displayName,type Person} from './owner-directory';
/**
 * Owner center rules. Pure and deterministic. `planDecision` shapes what the screen offers and the exact
 * request it sends; `authorizeDecision` is the server's check of that request against the account's
 * current state and access, read again at write time. The database functions remain the final authority.
 * There is no owner management here: owner accounts are never a target of any decision.
 */
import { z } from 'zod';

export type AccountState = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ScopeRole = 'coach' | 'adult_player' | 'trainee' | 'parent';
export type Admin = {
  roster?: Person[];
  accounts: { user_id: string; state: AccountState; created_at: string }[];
  teams: { id: string; name: string }[];
  memberships: { id: string; user_id: string; role: string; team_id: string }[];
  roles: { id: string; user_id: string; role: string }[];
  events: { id: string; user_id: string; action: string; details: unknown; created_at: string }[];
};
/**
 * Adding a coach team to an account that is already approved needs a database write that does not also
 * rewrite the account state. The current schema has none (the only path re-sends a state, so a stale
 * grant could undo a suspension). Off until the drafted function is proven on the isolated stack.
 */
export const COACH_GRANT_ENFORCED = false;

const uuid = z.string().uuid(); const stateEnum = z.enum(['pending', 'approved', 'rejected', 'suspended']);
/** `expectedScopes` is the access the owner was shown: sorted `role:teamId` keys, `adult_player:` for the private role. */
export const decisionInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('approve'), userId: uuid, expectedState: z.enum(['pending', 'rejected', 'suspended']), expectedScopes: z.array(z.string().max(80)).max(60), grant: z.union([z.object({ role: z.literal('adult_player') }), z.object({ role: z.enum(['trainee', 'parent']), teamId: uuid })]).nullable(), acknowledgedCoachTeamIds: z.array(uuid).max(50), identityConfirmed: z.literal(true) }).strict(),
  z.object({ kind: z.literal('approveCoach'), userId: uuid, expectedState: z.literal('pending'), expectedScopes: z.array(z.string().max(80)).max(60), teamId: uuid, acknowledgedCoachTeamIds: z.array(uuid).min(1).max(50), identityConfirmed: z.literal(true) }).strict(),
  z.object({ kind: z.literal('setState'), userId: uuid, expectedState: stateEnum, state: z.enum(['pending', 'rejected', 'suspended']) }).strict(),
]);
export type DecisionInput = z.infer<typeof decisionInputSchema>;
export type RpcArgs = { _user_id: string; _state: AccountState; _role?: ScopeRole; _team_id?: string };

const isOwner = (a: Admin, userId: string) => a.roles.some(r => r.user_id === userId && r.role === 'owner');
/** Accounts carrying the owner role, as the database reports them. More than one needs the operator's attention; the app cannot say which is intended. */
export function ownerSummary(a: Admin): { count: number; approved: number; warn: boolean } {
  const ids = [...new Set(a.roles.filter(r => r.role === 'owner').map(r => r.user_id))];
  return { count: ids.length, approved: ids.filter(id => a.accounts.some(x => x.user_id === id && x.state === 'approved')).length, warn: ids.length > 1 };
}
export const reviewable = (a: Admin) => a.accounts.filter(x => !isOwner(a, x.user_id));
export const pendingAccounts = (a: Admin) => reviewable(a).filter(x => x.state === 'pending');
export function stateCounts(a: Admin): Record<AccountState, number> { const out = { pending: 0, approved: 0, rejected: 0, suspended: 0 }; for (const x of reviewable(a)) out[x.state]++; return out; }
/** A short stable reference for an account. It is not a name: no human-readable identity is available to an owner. */
export const shortRef = (userId: string) => userId.replace(/-/g, '').slice(0, 8).toUpperCase();
export type Scope = { role: ScopeRole; teamId: string | null; teamName: string | null };
const TEAM_ROLES = ['coach', 'trainee', 'parent'];
export function scopesOf(a: Pick<Admin, 'memberships' | 'roles' | 'teams'>, userId: string): Scope[] {
  return [
    ...a.memberships.filter(m => m.user_id === userId && TEAM_ROLES.includes(m.role)).map(m => ({ role: m.role as ScopeRole, teamId: m.team_id, teamName: a.teams.find(t => t.id === m.team_id)?.name ?? null })),
    ...(a.roles.some(r => r.user_id === userId && r.role === 'adult_player') ? [{ role: 'adult_player' as const, teamId: null, teamName: null }] : []),
  ];
}
export const scopeKey = (s: Pick<Scope, 'role' | 'teamId'>) => `${s.role}:${s.teamId ?? ''}`;
export const scopeKeys = (scopes: Pick<Scope, 'role' | 'teamId'>[]) => [...new Set(scopes.map(scopeKey))].sort();
export function filterAccounts(a: Admin, f: { query: string; state: AccountState | '' }) {
  const q = f.query.trim().toLocaleLowerCase().replace(/-/g, '');
  return reviewable(a).filter(x => (!f.state || x.state === f.state) && (!q || displayName(a.roster,x.user_id)?.toLocaleLowerCase().replace(/-/g, '').includes(q) || x.user_id.replace(/-/g, '').toLocaleLowerCase().includes(q) || scopesOf(a, x.user_id).some(s => s.teamName?.toLocaleLowerCase().includes(q))));
}
export function coachesByTeam(a: Admin) { return a.teams.map(team => ({ team, coaches: a.memberships.filter(m => m.team_id === team.id && m.role === 'coach').map(m => m.user_id) })); }

export type OwnerAction =
  | { kind: 'approve'; userId: string; grant: null | { role: 'adult_player' } | { role: 'trainee' | 'parent'; teamId: string } }
  | { kind: 'approveCoach'; userId: string; teamId: string }
  | { kind: 'setState'; userId: string; state: 'rejected' | 'suspended' | 'pending' }
  | { kind: 'grantCoach'; userId: string; teamId: string }
  | { kind: 'revoke'; userId: string; role: ScopeRole; teamId: string | null };
export type Refusal = 'notFound' | 'ownerTarget' | 'stale' | 'wrongState' | 'needsAccess' | 'coachSeparate' | 'teamRequired' | 'alreadyAssigned' | 'noSuchScope' | 'confirmIdentity' | 'confirmCoaching' | 'grantDisabled';
export type Plan = {
  /** Everything that will be active for this account once the decision is saved, named. Empty when the result gives no access. */
  activeAfter: Scope[];
  /** Coaching that this decision makes active: memberships that already exist plus the one being granted. Each needs its own confirmation. */
  coachTeams: { teamId: string; teamName: string | null; existing: boolean }[];
  backToPending: boolean;
} & ({ ok: true; call: 'decide'; request: DecisionInput } | { ok: true; call: 'revoke'; request: { userId: string; role: ScopeRole; teamId?: string } } | { ok: false; reason: Refusal });
export type Confirmations = { seenState: AccountState; identityConfirmed: boolean; confirmedCoachTeamIds: string[] };

/** Turns one intended decision into its named effect and exact request, or the reason it is not offered. */
export function planDecision(a: Admin, action: OwnerAction, c: Confirmations): Plan {
  const none = { activeAfter: [] as Scope[], coachTeams: [] as Plan['coachTeams'], backToPending: false };
  const no = (reason: Refusal, extra: Partial<typeof none> = {}): Plan => ({ ...none, ...extra, ok: false, reason });
  const account = a.accounts.find(x => x.user_id === action.userId);
  if (!account) return no('notFound');
  if (isOwner(a, action.userId)) return no('ownerTarget');
  if (account.state !== c.seenState) return no('stale');
  const existing = scopesOf(a, action.userId); const team = (id: string) => a.teams.find(t => t.id === id);
  if (action.kind === 'grantCoach') return no(account.state !== 'approved' ? 'wrongState' : 'grantDisabled');
  if (action.kind === 'setState') {
    if (account.state === action.state || account.state === 'approved' && action.state === 'rejected') return no('wrongState');
    return { ...none, ok: true, call: 'decide', request: { kind: 'setState', userId: action.userId, expectedState: account.state, state: action.state } };
  }
  if (action.kind === 'revoke') {
    if (!existing.some(s => s.role === action.role && s.teamId === action.teamId)) return no('noSuchScope');
    const left = existing.filter(s => !(s.role === action.role && s.teamId === action.teamId));
    return { activeAfter: account.state === 'approved' ? left : [], coachTeams: [], backToPending: !left.length && account.state === 'approved', ok: true, call: 'revoke', request: { userId: action.userId, role: action.role, ...(action.teamId ? { teamId: action.teamId } : {}) } };
  }
  if (account.state === 'approved') return no('wrongState');
  let added: Scope | null = null;
  if (action.kind === 'approveCoach') {
    if (account.state !== 'pending') return no('wrongState');
    const t = team(action.teamId); if (!t) return no('teamRequired', { activeAfter: existing });
    if (existing.some(s => s.role === 'coach' && s.teamId === t.id)) return no('alreadyAssigned', { activeAfter: existing });
    added = { role: 'coach', teamId: t.id, teamName: t.name };
  } else if (action.grant) {
    const g = action.grant as { role: string; teamId?: string };
    if (g.role === 'coach') return no('coachSeparate');
    if (g.role === 'adult_player') added = { role: 'adult_player', teamId: null, teamName: null };
    else { const t = g.teamId ? team(g.teamId) : undefined; if (!t) return no('teamRequired', { activeAfter: existing }); added = { role: g.role as ScopeRole, teamId: t.id, teamName: t.name }; }
  }
  const activeAfter = added && !existing.some(s => scopeKey(s) === scopeKey(added as Scope)) ? [...existing, added] : existing;
  const coachTeams = activeAfter.filter(s => s.role === 'coach' && s.teamId).map(s => ({ teamId: s.teamId as string, teamName: s.teamName, existing: existing.some(e => scopeKey(e) === scopeKey(s)) }));
  const shown = { activeAfter, coachTeams, backToPending: false };
  if (!activeAfter.length) return { ...shown, ok: false, reason: 'needsAccess' };
  if (coachTeams.some(t => !c.confirmedCoachTeamIds.includes(t.teamId))) return { ...shown, ok: false, reason: 'confirmCoaching' };
  if (!c.identityConfirmed) return { ...shown, ok: false, reason: 'confirmIdentity' };
  const common = { userId: action.userId, expectedScopes: scopeKeys(existing), acknowledgedCoachTeamIds: coachTeams.map(t => t.teamId).sort(), identityConfirmed: true as const };
  return { ...shown, ok: true, call: 'decide', request: action.kind === 'approveCoach' ? { kind: 'approveCoach', expectedState: 'pending', teamId: action.teamId, ...common } : { kind: 'approve', expectedState: account.state as 'pending' | 'rejected' | 'suspended', grant: action.grant, ...common } };
}

export type Current = { state: AccountState; owner: boolean; scopes: Pick<Scope, 'role' | 'teamId'>[] };
export type Authorized = { ok: true; rpc: RpcArgs } | { ok: false; reason: 'stale' | 'ownerTarget' | 'notFound' | 'invalid' };
/**
 * Server check at write time, against values read from the database for this request — never the
 * browser's copy. Refuses when the state or the access differs from what the owner was shown, when
 * coaching that would become active was not acknowledged team by team, and any coach grant outside
 * the dedicated pending-account onboarding decision. A refusal sends nothing to the database.
 * Not atomic with the write on the current schema: see docs/drafts/sprint-10-owner-decisions.sql.
 */
export function authorizeDecision(current: Current | null, input: DecisionInput): Authorized {
  if (!current) return { ok: false, reason: 'notFound' };
  if (current.owner) return { ok: false, reason: 'ownerTarget' };
  if (current.state !== input.expectedState) return { ok: false, reason: 'stale' };
  if (input.kind === 'setState') return input.state === current.state || current.state === 'approved' && input.state === 'rejected' ? { ok: false, reason: 'invalid' } : { ok: true, rpc: { _user_id: input.userId, _state: input.state } };
  const keys = scopeKeys(current.scopes);
  if (keys.join('|') !== [...new Set(input.expectedScopes)].sort().join('|')) return { ok: false, reason: 'stale' };
  const coach = current.scopes.filter(s => s.role === 'coach' && s.teamId).map(s => s.teamId as string);
  if (input.kind === 'approveCoach' && coach.includes(input.teamId)) return { ok: false, reason: 'invalid' };
  const mustAck = [...new Set([...coach, ...(input.kind === 'approveCoach' ? [input.teamId] : [])])].sort();
  if (mustAck.join('|') !== [...new Set(input.acknowledgedCoachTeamIds)].sort().join('|')) return { ok: false, reason: 'stale' };
  if (input.kind === 'approveCoach') return { ok: true, rpc: { _user_id: input.userId, _state: 'approved', _role: 'coach', _team_id: input.teamId } };
  if (!input.grant && !keys.length) return { ok: false, reason: 'invalid' };
  return { ok: true, rpc: { _user_id: input.userId, _state: 'approved', ...(input.grant ? { _role: input.grant.role } : {}), ...(input.grant && 'teamId' in input.grant ? { _team_id: input.grant.teamId } : {}) } };
}

export type HistoryLine = { id: string; ref: string; at: string; kind: 'state' | 'team' | 'revoke' | 'other'; state: AccountState | null; role: ScopeRole | null; teamName: string | null };
export function historyLines(a: Admin): HistoryLine[] {
  return a.events.map(e => { const d = (e.details && typeof e.details === 'object' ? e.details : {}) as Record<string, unknown>;
    const state = ['pending', 'approved', 'rejected', 'suspended'].includes(d['state'] as string) ? (d['state'] as AccountState) : null; const role = ['coach', 'adult_player', 'trainee', 'parent'].includes(d['role'] as string) ? (d['role'] as ScopeRole) : null;
    return { id: e.id, ref: shortRef(e.user_id), at: e.created_at, kind: e.action === 'review_account' ? 'state' : e.action === 'create_team' ? 'team' : e.action === 'revoke_scope' ? 'revoke' : 'other', state, role, teamName: a.teams.find(t => t.id === d['team_id'])?.name ?? null }; });
}
