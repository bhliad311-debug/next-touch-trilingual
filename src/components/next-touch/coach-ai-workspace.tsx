import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { useCatalog } from './catalog-workspace';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { AI_ACTIONS, type AiAction, type Issue } from '@/lib/next-touch/coach-ai-model';
import { getCoachAiStatus, runCoachAi, saveAiSettings, type CoachAiResult } from '@/lib/next-touch/coach-ai.functions';
import { getCourtWorkspace, saveCourtPlan } from '@/lib/next-touch/court.functions';
import { getProgress } from '@/lib/next-touch/progress.functions';
import { saveExerciseVersion } from '@/lib/next-touch/catalog.functions';
import { textFor, type VersionRow } from '@/lib/next-touch/exercise-model';
import type { PlanResult } from '@/lib/next-touch/court-planner';

type Ok = Extract<CoachAiResult, { ok: true }>;
const field = 'grid gap-1 text-sm';
export function CoachAiWorkspace() {
  const { t, locale } = useLocale(); const { user } = useAuth(); const client = useQueryClient();
  const status = useQuery({ queryKey: ['coach-ai', user?.id], queryFn: useServerFn(getCoachAiStatus), enabled: !!user });
  const court = useQuery({ queryKey: ['court', user?.id], queryFn: useServerFn(getCourtWorkspace), enabled: !!user });
  const progress = useQuery({ queryKey: ['progress', user?.id], queryFn: useServerFn(getProgress), enabled: !!user });
  const catalog = useCatalog();
  const run = useServerFn(runCoachAi); const savePlan = useServerFn(saveCourtPlan); const saveDrill = useServerFn(saveExerciseVersion);
  const [action, setAction] = useState<AiAction>('draft_session'); const [teamId, setTeamId] = useState('');
  const [s, setS] = useState({ minutes: 60, participants: 12, balls: 6, courts: 1, staff: 1, days: 2 });
  const [versionId, setVersionId] = useState(''); const [direction, setDirection] = useState<'easier' | 'harder'>('easier');
  const [runId, setRunId] = useState(''); const [athleteId, setAthleteId] = useState(''); const [protocolId, setProtocolId] = useState('');
  const [brief, setBrief] = useState(''); const [drafts, setDrafts] = useState(false); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CoachAiResult | null>(null); const [saved, setSaved] = useState(false);
  const teams = court.data?.teams ?? []; const team = teamId || teams[0]?.id || '';
  const versions = useMemo(() => catalog.data?.access ? catalog.data.versions : [], [catalog.data]);
  if (!user) return null;
  if (court.data && !teams.length) return <p className="text-muted-foreground">{t('err_ai_forbidden')}</p>;
  const configured = status.data?.configured !== false;
  const ask = async () => {
    setBusy(true); setResult(null); setSaved(false);
    try { setResult(await run({ data: { action, teamId: team, locale, includeDrafts: drafts, session: { minutes: s.minutes, participants: s.participants, logistics: { balls: s.balls, courts: s.courts, openArea: false, staff: s.staff } }, days: s.days, ...(versionId ? { versionId } : {}), direction, ...(runId ? { runId } : {}), ...(athleteId ? { athleteId } : {}), ...(protocolId ? { protocolId } : {}), brief } })); }
    catch { setResult({ ok: false, error: 'ai_provider', issues: [] }); }
    finally { setBusy(false); void client.invalidateQueries({ queryKey: ['coach-ai'] }); }
  };
  const num = (k: keyof typeof s, label: TranslationKey) => <label className={field}>{t(label)}<Input type="number" value={s[k]} onChange={e => setS({ ...s, [k]: Number(e.target.value) })} /></label>;
  const runs = (court.data?.runs ?? []).filter(r => (r as unknown as { team_id: string }).team_id === team);
  const athletes = ((progress.data as { athletes?: { id: string; name: string; team_id: string }[] } | undefined)?.athletes ?? []).filter(a => a.team_id === team);
  const protocols = (progress.data as { protocols?: { id: string; skill: string; version: number }[] } | undefined)?.protocols ?? [];
  return <div className="grid gap-6 min-w-0 max-w-full [&_select]:w-full [&_select]:min-w-0 [&_p]:break-words">
    <section className="grid gap-3"><h2 className="text-xl font-semibold flex items-center gap-2"><Sparkles />{t('ai')}</h2><p className="text-muted-foreground">{t('aiHint')}</p><p className="text-sm text-muted-foreground">{t('aiPrivacy')}</p>
      {!configured && <p role="alert" className="font-medium">{t('err_ai_not_configured')}</p>}</section>
    <section className="grid gap-3 sm:grid-cols-2 min-w-0 [&>*]:min-w-0">
      <label className={field}>{t('aiTeam')}<select className="h-10 rounded-md border bg-background px-2" value={team} onChange={e => setTeamId(e.target.value)}>{teams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className={field}>{t('aiAction')}<select className="h-10 rounded-md border bg-background px-2" value={action} onChange={e => { setAction(e.target.value as AiAction); setResult(null); }}>{AI_ACTIONS.map(a => <option key={a} value={a}>{t(`act_${a}` as TranslationKey)}</option>)}</select></label>
      {(action === 'draft_session' || action === 'week_plan') && <>{num('minutes', 'aiMinutes')}{num('participants', 'aiParticipants')}{num('balls', 'aiBalls')}{num('courts', 'aiCourts')}{num('staff', 'aiStaff')}{action === 'week_plan' && num('days', 'aiDays')}</>}
      {(action === 'explain_technique' || action === 'variant') && <label className={field}>{t('aiExercise')}<select className="h-10 rounded-md border bg-background px-2" value={versionId} onChange={e => setVersionId(e.target.value)}><option value="">—</option>{versions.map(v => <option key={v.id} value={v.id}>{textFor(v, locale)?.title} · v{v.version}</option>)}</select></label>}
      {action === 'variant' && <label className={field}>{t('aiDirection')}<select className="h-10 rounded-md border bg-background px-2" value={direction} onChange={e => setDirection(e.target.value as 'easier' | 'harder')}><option value="easier">{t('aiEasier')}</option><option value="harder">{t('aiHarder')}</option></select></label>}
      {action === 'summarize_session' && <label className={field}>{t('aiRun')}<select className="h-10 rounded-md border bg-background px-2" value={runId} onChange={e => setRunId(e.target.value)}><option value="">—</option>{runs.map(r => <option key={r.id} value={r.id}>{r.snapshot.title} · {r.started_at.slice(0, 10)}</option>)}</select></label>}
      {(action === 'explain_history' || action === 'next_focus') && <><label className={field}>{t('aiAthlete')}<select className="h-10 rounded-md border bg-background px-2" value={athleteId} onChange={e => setAthleteId(e.target.value)}><option value="">—</option>{athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label className={field}>{t('aiProtocol')}<select className="h-10 rounded-md border bg-background px-2" value={protocolId} onChange={e => setProtocolId(e.target.value)}><option value="">—</option>{protocols.map(p => <option key={p.id} value={p.id}>{p.skill} · v{p.version}</option>)}</select></label></>}
      {action === 'new_drill' && <label className={`${field} sm:col-span-2`}>{t('aiBrief')}<Textarea maxLength={600} value={brief} onChange={e => setBrief(e.target.value)} /></label>}
      {['draft_session', 'week_plan', 'explain_technique', 'variant'].includes(action) && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={drafts} onChange={e => setDrafts(e.target.checked)} />{t('aiDrafts')}</label>}
      <Button className="sm:col-span-2 justify-self-start" disabled={busy || !configured || !team} onClick={ask}>{busy ? t('aiBusy') : t('aiAsk')}</Button>
    </section>
    {result && !result.ok && <section role="alert" className="grid gap-2 rounded-lg border p-4"><p className="font-medium">{t(`err_${result.error}` as TranslationKey)}</p>{result.issues.length > 0 && <p className="text-sm text-muted-foreground">{result.issues.map(i => i.code).join(', ')}</p>}{result.issues.some(i => i.code === 'no_reviewed_content') && <p className="text-sm">{t('aiNoFit')}</p>}<p className="text-sm">{t('aiManual')} <Link className="underline" to="/training" search={{ mode: 'court' }}>{t('aiManualCourt')}</Link> · <Link className="underline" to="/training" search={{ mode: 'library' }}>{t('aiManualLibrary')}</Link></p></section>}
    {result?.ok && <Preview r={result} action={action} versions={versions} saved={saved} onDiscard={() => setResult(null)} onSavePlan={async (ids, plan) => { const blocks = toBlocks(ids, plan, versions, locale, t); await savePlan({ data: { id: crypto.randomUUID(), teamId: team, revision: 0, operationId: crypto.randomUUID(), plan: { title: `${t('act_draft_session')} · AI`, startsAt: new Date(Date.now() + 86400000).toISOString(), minutes: s.minutes, participants: s.participants, equipment: '', blocks, logistics: { balls: s.balls, courts: s.courts, openArea: false, staff: s.staff } } } }); setSaved(true); void client.invalidateQueries({ queryKey: ['court'] }); }} onSaveDrill={async d => { await saveDrill({ data: { exerciseId: null, domain: 'court', expectedVersion: 0, attributes: d.attributes, diagram: d.diagram, texts: { [locale]: d.text }, sources: `AI draft ${result.model} ${result.promptVersion} request ${result.requestId}; unreviewed`, rights: 'original draft' } }); setSaved(true); void client.invalidateQueries({ queryKey: ['catalog'] }); }} />}
    {status.data?.owner && status.data.settings && <Settings initial={status.data.settings} />}
    <section className="grid gap-2"><h3 className="font-semibold">{t('aiHistory')}</h3><p className="text-xs text-muted-foreground">{t('aiCostNote')}</p><ul className="grid gap-1 text-sm">{(status.data?.requests ?? []).map(r => <li key={r.id} className="flex flex-wrap gap-2"><span>{r.created_at.slice(0, 16).replace('T', ' ')}</span><span>{t(`act_${r.action}` as TranslationKey)}</span><Badge variant="outline">{r.status}</Badge><span className="text-muted-foreground">{(r.input_tokens ?? 0) + (r.output_tokens ?? 0)} tok · {r.latency_ms ?? 0}ms</span></li>)}</ul></section>
  </div>;
}

type Drill = { attributes: VersionRow['attributes']; diagram: VersionRow['diagram']; text: NonNullable<VersionRow['texts']['he']> };
function toBlocks(ids: string[], plan: PlanResult, versions: VersionRow[], locale: 'he' | 'ru' | 'en', t: (k: TranslationKey) => string) {
  return plan.schedule.map(item => { const base = { id: crypto.randomUUID(), minutes: item.minutes, setup: '', instructions: '', cue: '', easier: '', harder: '' };
    if (item.kind !== 'exercise') return { ...base, kind: item.kind === 'setup' ? 'transition' as const : item.kind, name: t(item.kind === 'setup' ? 'transition' as TranslationKey : item.kind as TranslationKey) };
    const v = versions.find(x => x.id === ids[item.exerciseIndex ?? 0])!; const tx = textFor(v, locale)!;
    return { ...base, kind: 'exercise' as const, name: tx.title, setup: tx.setup, instructions: tx.steps.join('\n'), cue: tx.cue, easier: tx.easier, harder: tx.harder, exerciseVersionId: v.id, diagram: v.diagram, groups: item.groups ?? [] }; });
}

function Preview({ r, action, versions, saved, onDiscard, onSavePlan, onSaveDrill }: { r: Ok; action: AiAction; versions: VersionRow[]; saved: boolean; onDiscard: () => void; onSavePlan: (ids: string[], plan: PlanResult) => Promise<void>; onSaveDrill: (d: Drill) => Promise<void> }) {
  const { t } = useLocale(); const v = JSON.parse(r.valueJson) as Record<string, unknown>; const [ids, setIds] = useState<string[]>((v['versionIds'] as string[]) ?? []); const [drill, setDrill] = useState<Drill | null>(action === 'new_drill' ? v as unknown as Drill : null); const [err, setErr] = useState(false); const [busy, setBusy] = useState(false);
  const title = (id: string) => r.candidates.find(c => c.id === id); const noFit = r.issues.some((i: Issue) => i.code === 'no_fit');
  const save = async (fn: () => Promise<void>) => { setBusy(true); setErr(false); try { await fn(); } catch { setErr(true); } finally { setBusy(false); } };
  const tag = (id: string) => { const c = title(id); return <li key={id} className="flex flex-wrap items-center gap-2">{c?.title ?? id}{c && !c.reviewed && <Badge variant="destructive">{t('aiUnreviewed')}</Badge>}</li>; };
  return <section className="grid gap-3 rounded-lg border p-4" aria-label={t('aiPreview')}>
    <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{t('aiPreview')}</h3><Badge>{t('aiLive')}</Badge><span className="text-xs text-muted-foreground">{r.model} · {r.promptVersion}</span></div>
    {noFit && <p>{t('aiNoFit')}</p>}
    {typeof v['rationale'] === 'string' && <p>{v['rationale']}</p>}
    {action === 'draft_session' && ids.length > 0 && <><ol className="grid gap-1 list-decimal ps-5">{ids.map(id => <li key={id} className="flex flex-wrap items-center gap-2">{title(id)?.title}{!title(id)?.reviewed && <Badge variant="destructive">{t('aiUnreviewed')}</Badge>}<Button size="sm" variant="ghost" onClick={() => setIds(ids.filter(x => x !== id))}>{t('aiRemove')}</Button></li>)}</ol>
      {!saved && <PlanSave ids={ids} plan={v['plan'] as PlanResult} busy={busy} original={(v['versionIds'] as string[]) ?? []} onSave={(plan) => save(() => onSavePlan(ids, plan))} versions={versions} />}</>}
    {action === 'week_plan' && <ul className="grid gap-2">{((v['days'] as { day: number; court: string[]; strength: string[] }[]) ?? []).map(d => <li key={d.day}><strong>{d.day}</strong><ul className="ps-4">{[...d.court, ...d.strength].map(tag)}</ul></li>)}</ul>}
    {action === 'variant' && <>{typeof v['versionId'] === 'string' && <ul>{tag(v['versionId'])}</ul>}<p>{String(v['reason'])}</p></>}
    {action === 'explain_technique' && <><p>{String(v['explanation'])}</p><ul className="list-disc ps-5">{(v['keyPoints'] as string[]).map(k => <li key={k}>{k}</li>)}</ul></>}
    {(action === 'summarize_session' || action === 'explain_history') && <p>{String(v['summary'] ?? v['explanation'])}</p>}
    {action === 'next_focus' && <><p className="font-medium">{String(v['focus'])}</p><p>{String(v['reason'])}</p></>}
    {drill && <div className="grid gap-2"><Badge variant="destructive" className="justify-self-start">{t('aiUnreviewed')}</Badge><Input value={drill.text.title} onChange={e => setDrill({ ...drill, text: { ...drill.text, title: e.target.value } })} /><Textarea value={drill.text.objective} onChange={e => setDrill({ ...drill, text: { ...drill.text, objective: e.target.value } })} /><ol className="list-decimal ps-5 text-sm">{drill.text.steps.map(x => <li key={x}>{x}</li>)}</ol>{!saved && <Button className="justify-self-start" disabled={busy} onClick={() => save(() => onSaveDrill(drill))}>{t('aiSaveDrill')}</Button>}</div>}
    {saved && <p role="status" className="font-medium">{t('aiSaved')}</p>}{err && <p role="alert">{t('err_ai_provider')}</p>}
    <Button variant="outline" className="justify-self-start" onClick={onDiscard}>{t('aiDiscard')}</Button>
  </section>;
}
function PlanSave({ ids, original, plan, busy, onSave }: { ids: string[]; original: string[]; plan: PlanResult; busy: boolean; versions: VersionRow[]; onSave: (p: PlanResult) => void }) {
  const { t } = useLocale(); const changed = ids.join() !== original.join();
  // Edited selections are rechecked by the manual planner; only the validated original plan is saved directly.
  return changed ? <p className="text-sm">{t('aiManual')} <Link className="underline" to="/training" search={{ mode: 'court' }}>{t('aiManualCourt')}</Link></p> : <Button className="justify-self-start" disabled={busy || !ids.length} onClick={() => onSave(plan)}>{t('aiSavePlan')}</Button>;
}
function Settings({ initial }: { initial: { enabled: boolean; per_user_daily: number; per_team_daily: number; monthly_request_ceiling: number; monthly_token_ceiling: number } }) {
  const { t } = useLocale(); const save = useServerFn(saveAiSettings); const [v, setV] = useState(initial); const [done, setDone] = useState<boolean | null>(null);
  const n = (k: Exclude<keyof typeof v, 'enabled'>, l: TranslationKey) => <label className={field}>{t(l)}<Input type="number" value={v[k]} onChange={e => setV({ ...v, [k]: Number(e.target.value) })} /></label>;
  return <section className="grid gap-2 sm:grid-cols-2 rounded-lg border p-4"><h3 className="font-semibold sm:col-span-2">{t('aiSettings')}</h3><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={v.enabled} onChange={e => setV({ ...v, enabled: e.target.checked })} />{t('aiEnabled')}</label>{n('per_user_daily', 'aiPerUser')}{n('per_team_daily', 'aiPerTeam')}{n('monthly_request_ceiling', 'aiMonthReq')}{n('monthly_token_ceiling', 'aiMonthTok')}<Button className="justify-self-start" onClick={async () => { try { await save({ data: v }); setDone(true); } catch { setDone(false); } }}>{t('aiSaveSettings')}</Button>{done === false && <p role="alert">{t('err_ai_provider')}</p>}</section>;
}
