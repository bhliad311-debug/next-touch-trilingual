import {MatchCompare} from './match-compare';
import { CoachReports } from "./coach-reports";
import { RallyRun, CompareRow, arenaCopy } from './arena';
import {YOUTH_MATCH_READY} from '@/lib/next-touch/youth-match';
import {MatchPlayerHistory} from './match-player-history';
import {SystemPicker,courtCopy,Landings} from './rally-court';
import {roleAt,six} from '@/lib/next-touch/guided-rally';
import {Guide,guideLabels,type Snapshot} from './guided-rally';
import {rallySamples,type Touch} from '@/lib/next-touch/guided-rally';
import { DemoAttempts } from './player-attempts';
import type { Attempt } from '@/lib/next-touch/player-attempts';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, RotateCcw, Volleyball, BarChart3, ArrowUpRight, Check, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { allowedActions, asSide, attribution, COURT_ORDER, detailInTeam, eligible, errorsOf, isServe, lastLineup, lineupIssue, matchStage, nameable, other, personalWinners, proposeLineup, proposeSides, reuseLineup, repeatPointTap, setsWon, sideTotal, toLineup, type EventRow, type LineupDraft, type MatchDetail, type MatchPort, type Participant, type Pick, type RosterRow, type SetRow } from '@/lib/next-touch/match-center-model';
import { actingSide, type Action, type MatchCommand, type MatchCorrection, type MatchEventInput, type MatchStatistics, type Side } from '@/lib/next-touch/match-model';
import { DEMO_LIBERO, DEMO_ORDER, DEMO_SIDES } from '@/lib/next-touch/match-demo';
import type { MatchCopy } from '@/lib/next-touch/match-center-locales';
import type { Locale } from '@/lib/next-touch/locales';
import { wallToInstant } from '@/lib/next-touch/assignment-model';

const SIDES = [0, 1] as const;
const badge = (p: { name: string; jersey_number: number | null }) => `${p.jersey_number === null ? '—' : '#' + p.jersey_number} · ${p.name}`;
const sideName = (s: Side, c: MatchCopy) => s === 0 ? c.a : c.b;
const actionName = (a: string | null, c: MatchCopy) => a === 'point' ? c.unassigned : a && a in c ? c[a as keyof MatchCopy] : c.unknown;
export type MatchUIProps = { initialSetters?:[number,number]; port: MatchPort; scope: string; teamId: string; teamName: string; c: MatchCopy; locale: Locale; synthetic?: boolean; fault?: () => void; matchId?: string | undefined; onMatch?: ((id: string | null) => void) | undefined };

/** One interface for coaching and rehearsal. It has no account credentials, storage or score reducer. */
export function MatchCenter({ initialSetters,port, scope, teamId, teamName, c, locale, synthetic = false, fault, matchId, onMatch }: MatchUIProps) {
  const [plans,plan]=useState<Record<string,[number,number]>>({});
  const [extras,annotate]=useState<Record<string,Touch>>({});
  const [linked,setLinked]=useState<Record<string,Attempt[]>>({});
  const [samples, setSamples] = useState<Attempt[]>([]);
  const client = useQueryClient(); const prefix = ['matches-ui', scope, teamId];
  const [id, setId] = useState<string | null>(matchId ?? null); const open = (next: string | null) => { setId(next); onMatch?.(next); };
  useEffect(() => { if (onMatch) setId(matchId ?? null); }, [matchId]); const [creating, create] = useState(synthetic); const [stats, showStats] = useState(false);
  const [busy, setBusy] = useState(false); const [uncertain, setUncertain] = useState(false); const [message, say] = useState('');
  const lock = useRef(false); const alive = useRef(true); const pending = useRef<{ operationId: string; call: (op: string) => Promise<unknown>; done?: (() => void) | undefined } | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; pending.current = null; client.removeQueries({ queryKey: prefix }); }; }, [client, scope, teamId]); // component is keyed by account + team
  const workspace = useQuery({ queryKey: [...prefix, 'workspace'], queryFn: () => port.workspace(teamId), gcTime: 0, retry: false, refetchOnWindowFocus: 'always', refetchInterval: YOUTH_MATCH_READY&&!synthetic?15000:false });
  const match = useQuery({ queryKey: [...prefix, id], queryFn: () => port.match(id as string), enabled: !!id, gcTime: 0, retry: false, refetchOnWindowFocus: 'always', refetchInterval: YOUTH_MATCH_READY&&!synthetic?15000:false });
  const mutation = useMutation({ mutationFn: (p: { operationId: string; call: (op: string) => Promise<unknown> }) => p.call(p.operationId), retry: false });
  async function reload() { await Promise.all([client.invalidateQueries({ queryKey: prefix })]); }
  async function attempt(p: NonNullable<typeof pending.current>) {
    lock.current = true; setBusy(true); say('');
    try { await mutation.mutateAsync(p); if (!alive.current) return; await reload(); if (!alive.current) return; pending.current = null; setUncertain(false); p.done?.(); }
    catch { if (alive.current) { pending.current = p; setUncertain(true); } }
    finally { if (alive.current) { setBusy(false); lock.current = false; } }
  }
  function run(call: (op: string) => Promise<unknown>, done?: () => void) {
    if (lock.current || pending.current) return; const p = { operationId: crypto.randomUUID(), call, done }; pending.current = p; void attempt(p);
  }
  async function reconcile() {
    if (lock.current) return; lock.current = true; setBusy(true);
    try { const w = await port.workspace(teamId); if (!w.canManage) throw new Error('Denied'); client.setQueryData([...prefix, 'workspace'], w);
      if (id) { const d = await port.match(id); if (!detailInTeam(d, teamId)) throw new Error('Denied'); client.setQueryData([...prefix, id], d); }
      pending.current = null; setUncertain(false); say(c.reconciled);
    } catch { say(c.unavailable); } finally { setBusy(false); lock.current = false; }
  }
  useEffect(()=>{
    const d=match.data;
    if((!synthetic&&!d?.observations)||!id||!d?.match||d.match.id!==id||!detailInTeam(d,teamId))return;
    setLinked(old=>({...old,[id]:rallySamples(d,d.observations??extras)}));
  },[match.data,extras,id,synthetic,teamId]);
  if (workspace.isPending) return <p role="status">{c.loading}</p>;
  if (workspace.isError) return <Problem c={c} retry={() => void workspace.refetch()} />;
  if (!workspace.data.canManage) return <p role="alert" className="notice">{c.denied}</p>;
  const w = workspace.data; const d = match.isError?undefined:match.data; const stage = d ? matchStage(d) : null;
  const block = busy || uncertain;
  const toolbar = <div className="mc-toolbar"><Button variant="ghost" disabled={block} onClick={() => { open(null); create(false); showStats(false); }}><ChevronRight />{c.back}</Button><Button variant="outline" disabled={block} onClick={() => showStats(!stats)}><BarChart3 />{c.summary}</Button></div>;
  return <section className="mc" aria-label={c.title} data-demo={synthetic}>
    <header className="mc-head"><span className="mc-kicker">{synthetic ? c.demo : c.games} <bdi> / NEXT TOUCH</bdi></span><h1>{c.title}</h1><p>{teamName}</p></header>
    {uncertain && <div role="alert" className="mc-problem"><AlertCircle /><p>{c.uncertain}</p><div className="mc-actions"><Button disabled={busy} onClick={() => { if (pending.current) void attempt(pending.current); }}>{c.retry}</Button><Button variant="outline" disabled={busy} onClick={() => void reconcile()}>{c.reconcile}</Button></div></div>}
    {busy && <p role="status" className="mc-save-state">{c.saving}</p>}{message && <p role="status">{message}</p>}
    {id || creating || stats ? toolbar : null}
    {!synthetic && !creating && (!id||stats) && <MatchCompare key={JSON.stringify(w.matches.map(g=>[g.id,g.status]))} locale={locale} staff={{port,team:teamId,scope,games:w.matches}}/>}
      {!synthetic && !creating && (!id || stats) && (
        <CoachReports
          key={"reports" + JSON.stringify(w.matches.map((g) => [g.id, g.status]))}
          locale={locale}
          staff={{ port, team: teamId, scope, games: w.matches }}
        />
      )}
    {(synthetic||d?.observations) && d?.match && d.match.id === id && d.sets.length > 0 && detailInTeam(d, teamId) && <DemoAttempts readOnly={!synthetic&&!port.otherSample}
      {...(!synthetic&&port.otherSample?{persist:(item:Attempt,participantId:string)=>run(()=>port.otherSample!({id:item.id,setId:item.setId,participantId,skill:item.skill,result:item.result,area:String(item.area)}))}:{})}
      {...(!synthetic&&port.voidSample?{remove:(sampleId:string)=>run(()=>port.voidSample!(sampleId))}:{})} key={"samples-"+id} d={d} eligible={new Set(w.matches.filter(m => m.status !== 'cancelled' && m.id !== id).map(m=>m.id).concat(d.match.status === 'cancelled' ? [] : [id]))} locale={locale} log={synthetic?[...samples,...Object.values(linked).flat()]:[...(d.samples??[]),...rallySamples(d,d.observations??{})]} change={setSamples} disabled={block} />}
    {d?.match && d.match.id===id && detailInTeam(d,teamId) && d.sets.length>0 && d.match.status!=="cancelled" && <Landings key={"zones-"+id} d={d} extra={d.observations??extras} persisted={!!d.observations} locale={locale}/>}
    {!synthetic&&d?.match&&d.observations&&d.match.id===id&&detailInTeam(d,teamId)&&d.match.status!=='cancelled'&&<MatchPlayerHistory key={'history-'+id} d={d} port={port} ids={w.matches.filter(m=>m.status!=='cancelled').map(m=>m.id)} locale={locale} scope={scope}/>}
    {stats ? <Statistics key={id ?? 'all'} port={port} prefix={prefix} c={c} locale={locale} teamId={teamId} detail={d ?? null} matches={w.matches} /> : id ? match.isPending ? <p role="status">{c.loading}</p> : match.isError ? <Problem c={c} retry={() => void match.refetch()} /> : (!d?.match || !detailInTeam(d, teamId)) ? <p role="alert">{c.denied}</p> : <>
      {stage === 'draft' ? <><div className="mc-roster-card"><h2>{c.draft} · {d.match.kind === 'internal' ? c.internal : d.match.away_label}</h2>{d.participants.map(p => <p key={p.id}><bdi>{badge(p)}</bdi> · {sideName(p.side as Side, c)}</p>)}</div><Button className="mc-primary" disabled={block} onClick={() => run(op => port.command({ matchId: id, operationId: op, revision: d.match!.revision, command: { action: 'start' } }))}><Volleyball />{c.startMatch}</Button></> : stage === 'lineup' ? <LineupSetup locale={locale} key={id + d.sets.length} roster={w.roster} detail={d} previous={w.matches.find(m => m.id !== id && m.kind === d.match!.kind)?.id} port={port} c={c} synthetic={synthetic} disabled={block} onOpen={(command,starts) => run(op => port.command({ matchId: id, operationId: op, revision: d.match!.revision, command }),()=>plan(prev=>({...prev,[id+':'+(d.sets.length+1)]:starts})))} /> : stage === 'live' ? <LiveMatch setters={plans[id+':'+d.sets.length]??(id===matchId&&d.sets.length===1?initialSetters:undefined)??[0,0]} locale={locale} demo={synthetic} onTouch={info=>annotate(x=>({...x,[info.id]:info}))} key={id+d.sets.length} detail={d} c={c} disabled={block} run={run} port={port} showStats={() => showStats(true)} /> : <><h2>{d.match.status === 'completed' ? c.completed : c.cancelled}</h2><SetScores sets={d.sets} c={c} /><Statistics port={port} prefix={prefix} c={c} locale={locale} teamId={teamId} detail={d} matches={w.matches} /><HistoricalCorrections detail={d} c={c} disabled={block} port={port} run={run}/></>}
      {stage === 'lineup' && <Button variant="outline" disabled={block} onClick={() => run(op => port.command({ matchId: id, operationId: op, revision: d.match!.revision, command: { action: 'complete' } }), () => showStats(true))}>{c.finishMatch}</Button>}
      {stage !== 'done' && <CancelMatch c={c} disabled={block} cancel={reason => run(op => port.command({ matchId: id, operationId: op, revision: d.match!.revision, command: { action: 'cancel', reason } }))} />}
    </> : creating ? <MatchSetup key={teamId} roster={w.roster} c={c} synthetic={synthetic} disabled={block} profile={(input) => run(async () => { const r = await port.setProfile(input); if (!r.ok) throw new Error('Profile refused'); })} save={input => { const next = crypto.randomUUID(); open(next); run(op => port.save({ id: next, teamId, operationId: op, revision: 0, match: input }), () => { create(false); }); }} /> : <>
      <Button className="mc-primary" onClick={() => create(true)}><Plus />{c.newMatch}<ArrowUpRight /></Button>
      <h2>{c.history}</h2><MatchHistory matches={w.matches} c={c} locale={locale} open={next => { open(next); create(false); }} />
    </>}
    {fault && <details className="mc-demo-tools"><summary>{c.demo}</summary><Button variant="outline" disabled={block} onClick={fault}>{c.demoFault}</Button><p>{c.demoReload}</p></details>}
  </section>;
}
function Problem({ c, retry }: { c: MatchCopy; retry: () => void }) { return <div className="mc-problem" role="alert"><p>{c.unavailable}</p><Button onClick={retry}>{c.retry}</Button></div>; }
function MatchHistory({ matches, c, locale, open }: { matches: { id: string; status: string; kind: string; away_label: string; started_at: string | null }[]; c: MatchCopy; locale: Locale; open: (id: string) => void }) {
  return <div className="mc-history">{matches.map(m => <button key={m.id} className="row-link" onClick={() => open(m.id)}><span><b>{m.kind === 'internal' ? c.internal : m.away_label}</b><small>{m.started_at ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' }).format(new Date(m.started_at)) : c.draft} · {m.status in c ? c[m.status as keyof MatchCopy] : c.unknown}</small></span><ChevronLeft /></button>)}{!matches.length && <p>{c.noActions}</p>}</div>;
}
function MatchSetup({ roster, c, synthetic, disabled, save, profile }: { roster: RosterRow[]; c: MatchCopy; synthetic: boolean; disabled: boolean; save: (input: Parameters<MatchPort['save']>[0]['match']) => void; profile: (input: Parameters<MatchPort['setProfile']>[0]) => void }) {
  const [kind, setKind] = useState<'internal' | 'external'>('internal'); const [away, setAway] = useState(''); const [confirmed, confirm] = useState(false);
  const [picks, select] = useState<Pick[]>(() => synthetic ? eligible(roster).map(r => ({ athleteId: r.id, side: DEMO_SIDES[r.jersey_number ?? 0] ?? 0 })) : proposeSides(roster, 'internal'));
  const pool = eligible(roster); const count = (s: Side) => picks.filter(p => p.side === s).length; const valid = count(0) >= 6 && (kind === 'external' ? !!away.trim() : count(1) >= 6);
  return <div className="mc-setup"><h2>{c.newMatch}</h2><div className="seg seg-2">{(['internal', 'external'] as const).map(k => <button key={k} disabled={disabled} aria-pressed={kind === k} onClick={() => { setKind(k); select(proposeSides(roster, k)); confirm(false); }}>{c[k]}</button>)}</div>
    {kind === 'external' && <label>{c.opponent}<Input maxLength={80} value={away} onChange={e => setAway(e.target.value)} /></label>}
    <div className="mc-split-label" dir="ltr"><b>A · {count(0)}</b><span>{YOUTH_MATCH_READY?c.roster:c.activeAdults}</span><b>B · {count(1)}</b></div>
    <p className="mc-muted">{c.suggested}</p><div className="mc-roster-card"><h3>{c.roster}</h3>{pool.map(r => <div className="mc-roster-row" key={r.id}><span><bdi>{badge(r)}</bdi><small><bdi>{r.primary_position ?? '—'}{r.secondary_position ? ' / ' + r.secondary_position : ''}</bdi></small></span><select aria-label={`${c.choose} · ${badge(r)}`} disabled={disabled} value={picks.find(p => p.athleteId === r.id)?.side ?? ''} onChange={e => { const s = asSide(Number(e.target.value)); select(prev => [...prev.filter(p => p.athleteId !== r.id), ...(e.target.value !== '' && s !== null ? [{ athleteId: r.id, side: s }] : [])]); confirm(false); }}><option value="">{c.exclude}</option><option value="0">{c.a}</option>{kind === 'internal' && <option value="1">{c.b}</option>}</select></div>)}</div>
    <details className="mc-profile"><summary>{c.profile}</summary>{pool.map(r => <ProfileRow key={r.id + (r.jersey_number ?? '') + (r.primary_position ?? '')} row={r} c={c} disabled={disabled} save={profile} />)}</details>
    {!valid && <p role="status">{c.missingSix}</p>}<label className="mc-confirm"><input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} />{c.confirmSides}</label>
    <Button className="mc-primary" disabled={disabled || !valid || !confirmed} onClick={() => save({ kind, homeLabel: '', awayLabel: kind === 'external' ? away.trim() : '', scheduledAt: null, participants: picks })}><Check />{c.saveMatch}</Button>
  </div>;
}
function ProfileRow({ row, c, disabled, save }: { row: RosterRow; c: MatchCopy; disabled: boolean; save: (input: Parameters<MatchPort['setProfile']>[0]) => void }) {
  const [n, num] = useState(row.jersey_number?.toString() ?? ''); const [pos, position] = useState(row.primary_position ?? ''); const [second, secondary] = useState(row.secondary_position ?? '');
  const cast = (s: string) => s ? s as 'S' | 'OH' | 'MB' | 'OPP' | 'L' : null;
  const ok = n === '' || /^[1-9][0-9]?$/.test(n);
  if(row.youth)return <p className="text-sm p-2">{row.name} · <bdi>{row.jersey_number??'—'} / {row.primary_position??'—'}</bdi></p>;
  return <form className="mc-profile-row" onSubmit={e => { e.preventDefault(); if (ok) save({ athleteId: row.id, jerseyNumber: n ? Number(n) : null, primaryPosition: cast(pos), secondaryPosition: cast(second), reason: '' }); }}><h4><bdi>{row.name}</bdi></h4><label>{c.jersey}<Input inputMode="numeric" maxLength={2} value={n} onChange={e => num(e.target.value)} /></label>{[[c.position, pos, position], [c.secondary, second, secondary]].map(([label, value, change]) => <label key={label as string}>{label as string}<select value={value as string} onChange={e => (change as (s: string) => void)(e.target.value)}><option value="">{c.none}</option>{['S', 'OH', 'MB', 'OPP', 'L'].map(p => <option key={p}>{p}</option>)}</select></label>)}<Button type="submit" variant="outline" disabled={disabled || !ok || (!!second && (!pos || second === pos))}>{c.profileSave}</Button></form>;
}

function LineupSetup({ locale,detail: d, roster, previous, port, c, synthetic, disabled, onOpen }: { detail: MatchDetail; roster: RosterRow[]; previous?: string | undefined; port: MatchPort; c: MatchCopy; synthetic: boolean; disabled: boolean; locale:Locale; onOpen: (command: MatchCommand,starts:[number,number]) => void }) {
  const active = new Set(eligible(roster).map(r => r.id)); const pool = (s: Side) => d.participants.filter(p => p.side === s && active.has(p.athlete_id)); const make = (s: Side): LineupDraft => {
    if (!synthetic) return {slots:Array.from({length:6},(_,i)=>pool(s)[i]?.id??null),libero:null}; const find = (n: number) => pool(s).find(p => p.jersey_number === n)?.id ?? null;
    return { slots: (DEMO_ORDER[s] as number[]).map(find), libero: find(DEMO_LIBERO[s] as number) };
  };
  const [starts,setStart]=useState<[number,number]>([0,0]);
  const words=courtCopy[locale];
  function setSystem(side:Side,start:number){
    const next=proposeLineup(pool(side));
    const slots=next.slots.map((_,i)=>next.slots[(i+7-start)%6]??null);
    const line=start?{...next,slots}:make(side);
    setStart(old=>side===0?[start,old[1]]:[old[0],start]);
    setLines(old=>side===0?[line,old[1]]:[old[0],line]);confirm(false);
  }
  const [lines, setLines] = useState<[LineupDraft, LineupDraft]>(() => [make(0), make(1)]); const [first, serve] = useState<Side>(synthetic ? 1 : 0); const [confirmed, confirm] = useState(false); const [reuseError, say] = useState(''); const [loading, wait] = useState(false);
  const present: Side[] = d.match?.kind === 'external' ? [0] : [0, 1]; const ok = present.every(s => lineupIssue(lines[s], pool(s)) === null);
  const reuse = (source: MatchDetail) => { let any = false; const next = [...lines] as [LineupDraft, LineupDraft]; for (const s of present) { const result = reuseLineup(lastLineup(source, s), pool(s)); if (!result.ok) { say(c.reuseMissing); return; } next[s] = result.lineup; any = true; } if (any) { setLines(next); setStart([0,0]); confirm(false); say(''); } };
  async function reusePrevious() { if (!previous) return; wait(true); try { const source = await port.match(previous); if (!source.match) throw new Error('Unavailable'); reuse(source); } catch { say(c.reuseMissing); } finally { wait(false); } }
  return <div className="mc-setup"><h2>{c.starting} · {c.set} {d.sets.length + 1}</h2><p>{c.lineupNote}</p><div className="mc-actions">{d.sets.length > 0 && <Button variant="outline" disabled={disabled || loading} onClick={() => reuse(d)}>{c.reuse}</Button>}{previous && <Button variant="outline" disabled={disabled || loading} onClick={() => void reusePrevious()}>{c.reuseMatch}</Button>}</div>{reuseError && <p role="alert">{reuseError}</p>}
    {present.map(s => <section className="mc-lineup" key={s}><h3>{sideName(s, c)}</h3>
    <SystemPicker locale={locale} disabled={disabled} mode={starts[s]?'51':'classic'} choose={m=>{if(!!starts[s]!== (m==='51'))setSystem(s,m==='51'?1:0)}}/>
    {!!starts[s]&&<label>{words[2]}<select className="rc-setter" disabled={disabled} value={starts[s]} onChange={e=>setSystem(s,+e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>}
    <div className="mc-half"  dir="ltr"><span className="mc-net">{c.net}</span>{COURT_ORDER.map(z => <label key={z}>{c.slot} {z} {starts[s]?roleAt(starts[s],1,z):null}<select aria-label={`${sideName(s, c)} · ${c.slot} ${z}`} disabled={disabled} value={lines[s].slots[z - 1] ?? ''} onChange={e => { const next = { ...lines[s], slots: [...lines[s].slots] }; const old = next.slots.indexOf(e.target.value); if (old !== -1) next.slots[old] = next.slots[z - 1] ?? null; next.slots[z - 1] = e.target.value || null; setLines(prev => s === 0 ? [next, prev[1]] : [prev[0], next]); confirm(false); }}><option value="">{c.choose}</option>{pool(s).map(p => <option key={p.id} value={p.id}>{badge(p)}</option>)}</select></label>)}</div><label>{c.libero}<select aria-label={`${sideName(s, c)} · ${c.libero}`} disabled={disabled} value={lines[s].libero ?? ''} onChange={e => { setLines(prev => { const next = { ...prev[s], libero: e.target.value || null }; return s === 0 ? [next, prev[1]] : [prev[0], next]; }); confirm(false); }}><option value="">{c.none}</option>{pool(s).map(p => <option key={p.id} value={p.id}>{badge(p)}</option>)}</select></label></section>)}
    <label>{c.firstServe}<select value={first} onChange={e => serve(Number(e.target.value) as Side)}>{SIDES.map(s => <option value={s} key={s}>{sideName(s, c)}</option>)}</select></label><label className="mc-confirm"><input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} />{c.confirmLine}</label>
    <Button className="mc-primary" disabled={disabled || !ok || !confirmed || d.sets.length >= 5} onClick={() => { const home = toLineup(lines[0], pool(0)); const away = d.match?.kind === 'internal' ? toLineup(lines[1], pool(1)) : undefined; onOpen({ action: 'open_set', firstServingSide: first, lineups: { ...(home ? { home } : {}), ...(away ? { away } : {}) } },starts); }}><Volleyball />{c.openSet}</Button>
  </div>;
}

type Run = (call: (op: string) => Promise<unknown>, done?: () => void) => void;
function LiveMatch({ setters,locale,demo,onTouch,detail: d, c, disabled, run, port, showStats }: { setters:[number,number];locale:Locale;demo:boolean;onTouch:(info:Touch)=>void; detail: MatchDetail; c: MatchCopy; disabled: boolean; run: Run; port: MatchPort; showStats: () => void }) {
  const m = d.match!; const s = d.sets.find(x => x.status === 'live')!; const events = d.events.filter(e => e.set_id === s.id && !e.voided_at); const last = [...events].sort((a, b) => b.sequence - a.sequence).find(e => e.kind === 'rally'); const wins = setsWon(d.sets);
  const [team,view]=useState<Side>(0);
  const words=courtCopy[locale];
  const [auto,toggle]=useState(true);
  const [snap,prompt]=useState<Snapshot|null>(null);
  const copy=guideLabels[locale];
  const row=snap?events.find(e=>e.id===snap.id && e.kind==='rally' && e.action==='point' && e.revision===1):null;
  function point(winner:Side){
    let saved='';
    run(async op=>{
      const receipt=await port.record({setId:s.id,operationId:op,revision:s.revision,event:{kind:'rally',winnerSide:winner,...attribution('point',null,null)}});
      saved=receipt.event_id;
      return receipt;
    },()=>{if(auto&&saved)prompt({id:saved,before:s.state,winner,pool:d.participants,setters})});
  }
  const lastPoint = useRef<{ side: Side; at: number } | null>(null);
  const [editing, edit] = useState<EventRow | null>(null); const [quick, quickMode] = useState(false); const [finishing, finish] = useState(false);
  const submit = (event: MatchEventInput) => run(op => port.record({ setId: s.id, operationId: op, revision: s.revision, event }));
  const server = d.participants.find(p => p.id === s.state.server); const side = s.state.serving_side;
  const names = [m.home_label || c.a, m.away_label || c.b];
  return <><div className="mc-live-sticky"><div className="mc-score-meta"><b>{c.set} {s.number}</b><span>{c.sets} <bdi>{wins[0]} : {wins[1]}</bdi></span><span className="mc-live-dot">{c.live}</span></div>
    <div className="mc-scoreboard" dir="ltr" role="group" aria-label={c.points}>{SIDES.map(side => <div key={side} data-serving={s.state.serving_side === side}><span>{names[side]}</span><strong data-testid={side === 0 ? 'score-a' : 'score-b'} aria-live="polite">{s.state.points[side]}</strong><small>{sideName(side, c)} {s.state.serving_side === side ? '●' : ''}</small></div>)}</div>
    <p className="mc-service"><Volleyball size={16} />{c.serving} · {sideName(side, c)} · <bdi>{server ? badge(server) : c.unknown}</bdi></p>
    <div className="mc-point-buttons" dir="ltr">{SIDES.map(side => <Button key={side} disabled={disabled} aria-label={side === 0 ? c.addA : c.addB} onClick={() => { const at = Date.now(); if (repeatPointTap(lastPoint.current, side, at)) return; lastPoint.current = { side, at }; point(side); }}><span>＋</span>{c.point} · {side === 0 ? 'A' : 'B'}</Button>)}</div>
    <div className="mc-score-tools"><Button variant="outline" disabled={disabled || !events.length} onClick={() => run(op => port.undo({ setId: s.id, operationId: op, revision: s.revision, reason: '' }))}><RotateCcw />{c.undo}</Button><Button variant="ghost" disabled={disabled || !last} onClick={() => { if (last) edit(last); }}>{c.details}</Button></div></div>
    <RallyRun events={events} setId={s.id} locale={locale}/>
    <div className="mc-actions"><Button variant="outline" disabled={disabled} onClick={() => quickMode(true)}>{c.quick}</Button><Button variant="outline" onClick={showStats}><BarChart3 />{c.showStats}</Button></div>
    <details className="rc-now"><summary>{words[24]} · {sideName(team,c)}</summary>
      <div className="rc-picker"><div>{SIDES.map(i=><button key={i} data-view-side={i} aria-pressed={team===i} onClick={()=>view(i)}>{names[i]}</button>)}</div></div>
      <div className="rc-field"><small>{c.net}</small><div dir="ltr" className="rc-six">{six(s.state,d.participants,team).map(({zone,player})=>
        <span key={zone} data-next-slot={zone}><b>{zone} {player&&s.state.libero[team]?.participant_id===player.id?'L':setters[team]?roleAt(setters[team],s.state.rotations[team],zone):''}</b><bdi>{player?badge(player):'—'}</bdi></span>)}</div></div>
      <small>{words[30]}</small></details>
    <label className="ntg-toggle"><input type="checkbox" checked={auto} onChange={e=>toggle(e.target.checked)} />{copy[0]}</label>
    <Drawer open={!!snap&&!!row&&!disabled} onOpenChange={v=>{if(!v&&!disabled)prompt(null)}}><DrawerContent className="mc-drawer">
      <DrawerHeader><DrawerTitle>{copy[1]}</DrawerTitle><DrawerDescription>{c.scoreUnchanged}</DrawerDescription></DrawerHeader>
      {snap&&row&&<Guide persisted={!!d.observations} key={row.id} c={c} locale={locale} snap={snap} demo={demo} skip={()=>prompt(null)} save={(correction,extra)=>{
        prompt(null);
        run(op=>port.correct({eventId:row.id,operationId:op,revision:row.revision,correction,reason:c.detailReason,...(d.observations?{observation:extra}:{})}),()=>{
          onTouch({...extra,id:row.id,revision:row.revision+1});
        });
      }}/>}
    </DrawerContent></Drawer>
    <Bench d={d} s={s} c={c} disabled={disabled} submit={submit} />
    <details className="mc-event-log"><summary>{c.eventLog} · {events.length}</summary>{[...d.events].filter(e => e.set_id === s.id).sort((a, b) => b.sequence - a.sequence).map(e => <div className="mc-log-row" key={e.id}><span><bdi>#{e.sequence} · {e.winner_side === 0 ? 'A' : e.winner_side === 1 ? 'B' : ''}</bdi> · {e.kind === 'rally' ? actionName(e.action, c) : e.kind === 'timeout' ? c.timeout : c.substitute}<small>{d.participants.find(p => p.id === e.participant_id) ? badge(d.participants.find(p => p.id === e.participant_id)!) : c.unassigned}{e.contact_zone ? ' · ' + c.zone + ' ' + e.contact_zone : ''}{e.voided_at ? ' · ' + c.voided : ''}</small></span>{e.kind === 'rally' && !e.voided_at && <Button variant="ghost" disabled={disabled} onClick={() => edit(e)}>{c.edit}</Button>}</div>)}</details>
    <Button variant="outline" disabled={disabled} onClick={() => finish(true)}>{c.finishSet}</Button>{finishing && <div className="mc-confirm-panel"><p>{c.noAuto}</p><Button disabled={disabled} onClick={() => run(op => port.command({ matchId: m.id, operationId: op, revision: m.revision, command: { action: 'finish_set' } }), () => finish(false))}>{c.confirmFinish}</Button><Button variant="ghost" onClick={() => finish(false)}>{c.close}</Button></div>}
    <Drawer open={!!editing || quick} onOpenChange={v => { if (!v && !disabled) { edit(null); quickMode(false); } }}><DrawerContent className="mc-drawer"><DrawerHeader><DrawerTitle>{editing ? c.edit + ' · ' + c.rally + ' #' + editing.sequence : c.quick}</DrawerTitle><DrawerDescription>{editing ? c.scoreUnchanged : c.detailedPoint}</DrawerDescription></DrawerHeader>
      {(editing || quick) && <RallyDetail key={editing?.id ?? 'quick'} c={c} participants={d.participants} server={editing ? editing.server_participant_id : s.state.server} serving={editing ? editing.serving_side as Side : s.state.serving_side} event={editing} disabled={disabled} save={(correction, reason, winner) => {
        if (editing) run(op => port.correct({ eventId: editing.id, operationId: op, revision: editing.revision, correction, reason }), () => edit(null));
        else run(op => port.record({ setId: s.id, operationId: op, revision: s.revision, event: { kind: 'rally', winnerSide: winner, ...correction } }), () => quickMode(false));
      }} close={() => { edit(null); quickMode(false); }} />}
    </DrawerContent></Drawer>
  </>;
}
function RallyDetail({ c, participants, server, serving, event, disabled, save, close }: { c: MatchCopy; participants: Participant[]; server: string | null; serving: Side; event: EventRow | null; disabled: boolean; save: (v: MatchCorrection, reason: string, winner: Side) => void; close: () => void }) {
  const [winner, win] = useState<Side>((event?.winner_side ?? 0) as Side); const [action, act] = useState<Action>((event?.action ?? 'attack_kill') as Action); const [player, pick] = useState<string | null>(event?.participant_id ?? null); const [zone, aim] = useState<number | null>(event?.contact_zone ?? null); const [reason, why] = useState(c.detailReason);
  const actor = actingSide(action, winner); const pool = participants.filter(p => p.side === actor); const allowed = allowedActions(winner, serving); const names = nameable(action, pool, server); const valid = allowed.includes(action) && (!player || names.some(p => p.id === player)) && (!event || reason.trim().length >= 3);
  return <div className="mc-rally-detail">{!event && <div className="seg seg-2">{SIDES.map(s => <button key={s} aria-pressed={s === winner} onClick={() => { win(s); act('point'); pick(null); aim(null); }}>{c.winner} · {sideName(s, c)}</button>)}</div>}
    <div className="mc-action-grid">{allowed.map(a => <button key={a} disabled={disabled} aria-pressed={action === a} onClick={() => { act(a); pick(null); aim(null); }}>{a === 'point' ? c.unassigned : c[a]}</button>)}</div>
    {action !== 'point' && <><h3>{c.actor} · {actor !== null ? sideName(actor, c) : c.unassigned}</h3>{action.endsWith('error') && <p className="mc-muted">{c.errorActor}</p>}<div className="mc-player-grid"><button aria-pressed={!player} onClick={() => pick(null)}>{c.unassigned}</button>{names.map(p => <button key={p.id} aria-pressed={player === p.id} onClick={() => pick(p.id)}><bdi>{badge(p)}</bdi></button>)}</div><h3>{c.origin}</h3>{isServe(action) ? <p>{c.service}</p> : <><div className="mc-zone-court" dir="ltr" role="group" aria-label={c.origin}><span>{c.net}</span>{COURT_ORDER.map(z => <button key={z} aria-label={`${c.zone} ${z}`} aria-pressed={zone === z} onClick={() => aim(z)}>{z}</button>)}</div><button className="mc-plain" aria-pressed={zone === null} onClick={() => aim(null)}>{c.noZone}</button></>}
    </>}{event && <label>{c.reason}<Input value={reason} maxLength={500} onChange={e => why(e.target.value)} /></label>}
    <div className="mc-actions"><Button className="mc-primary" disabled={disabled || !valid} onClick={() => save(attribution(action, player, zone), reason.trim(), winner)}>{event ? c.saveDetail : c.detailedPoint}</Button><Button variant="outline" disabled={disabled} onClick={close}>{c.close}</Button></div>
  </div>;
}

/** Completed matches keep their recorded rallies available for reasoned corrections too; the score never changes. */
function HistoricalCorrections({ detail: d, c, disabled, port, run }: { detail: MatchDetail; c: MatchCopy; disabled: boolean; port: MatchPort; run: Run }) {
  const [event, edit] = useState<EventRow | null>(null);
  return <><details className="mc-event-log"><summary>{c.eventLog}</summary>{d.events.filter(e => e.kind === 'rally' && !e.voided_at).map(e => <div className="mc-log-row" key={e.id}><span>{c.set} {d.sets.find(s => s.id === e.set_id)?.number} · {c.rally} #{e.sequence}<small>{actionName(e.action,c)} · {d.participants.find(p => p.id === e.participant_id) ? badge(d.participants.find(p => p.id === e.participant_id)!) : c.unassigned}</small></span><Button variant="ghost" disabled={disabled || d.match?.status === 'cancelled'} onClick={() => edit(e)}>{c.edit}</Button></div>)}</details>
    <Drawer open={!!event} onOpenChange={v => {if(!v && !disabled)edit(null);}}><DrawerContent className="mc-drawer"><DrawerHeader><DrawerTitle>{c.edit}</DrawerTitle><DrawerDescription>{c.scoreUnchanged}</DrawerDescription></DrawerHeader>{event && <RallyDetail key={event.id} c={c} participants={d.participants} server={event.server_participant_id} serving={event.serving_side as Side} event={event} disabled={disabled} close={()=>edit(null)} save={(correction,reason)=>run(op=>port.correct({eventId:event.id,operationId:op,revision:event.revision,correction,reason}),()=>edit(null))}/>}</DrawerContent></Drawer>
  </>;
}
function Bench({ d, s, c, disabled, submit }: { d: MatchDetail; s: SetRow; c: MatchCopy; disabled: boolean; submit: (e: MatchEventInput) => void }) {
  const [side, choose] = useState<Side>(0); const [out, leave] = useState(''); const [incoming, enter] = useState(''); const st = s.state; const pool = d.participants.filter(p => p.side === side); const court = st.court[side]; const lb = st.libero[side]; const byId = (id: string) => pool.find(p => p.id === id);
  const reserves = pool.filter(p => !court.some(cell => cell.participant_id === p.id) && p.id !== lb?.participant_id && p.id !== lb?.replaced); const canSub = court.some(cell => cell.participant_id === out) && reserves.some(p => p.id === incoming) && out !== lb?.participant_id;
  return <details className="mc-bench"><summary>{c.bench}</summary><div className="seg seg-2">{SIDES.map(s => <button key={s} aria-pressed={side === s} onClick={() => { choose(s); leave(''); enter(''); }}>{sideName(s, c)}</button>)}</div><div className="mc-current-court" dir="ltr"><span>{c.net}</span>{COURT_ORDER.map(z => { const id = court.find(cell => cell.position === z)?.participant_id; const p = id ? byId(id) : null; return <div key={z}><small>{z}</small><bdi>{p ? badge(p) : '—'}</bdi></div>; })}</div>
    <p>{c.serving} · <bdi>R{st.rotations[side]}</bdi> · {c.substitute} {st.substitutions[side]} · {c.timeout} {st.timeouts[side]} / 2</p>
    <Button variant="outline" disabled={disabled || st.timeouts[side] >= 2} onClick={() => submit({ kind: 'timeout', side })}>{c.timeout} · {sideName(side, c)}</Button>
    <div className="mc-actions"><label>{c.outgoing}<select value={out} onChange={e => leave(e.target.value)}><option value="">{c.choose}</option>{court.map(cell => { const p = byId(cell.participant_id); return p ? <option key={p.id} value={p.id}>{badge(p)}</option> : null; })}</select></label><label>{c.incoming}<select value={incoming} onChange={e => enter(e.target.value)}><option value="">{c.choose}</option>{reserves.map(p => <option key={p.id} value={p.id}>{badge(p)}</option>)}</select></label></div><Button variant="outline" disabled={disabled || !canSub} onClick={() => submit({ kind: 'substitution', side, participantId: incoming, participantOutId: out })}>{c.substituteSave}</Button>
    {lb && <div className="mc-actions"><bdi>{c.libero} · {byId(lb.participant_id) ? badge(byId(lb.participant_id)!) : '—'}</bdi>{lb.replaced ? <Button variant="outline" disabled={disabled} onClick={() => submit({ kind: 'libero_out', side, participantId: lb.replaced!, participantOutId: lb.participant_id })}>{c.liberoOut}</Button> : <Button variant="outline" disabled={disabled || !out || out === lb.participant_id} onClick={() => submit({ kind: 'libero_in', side, participantId: lb.participant_id, participantOutId: out })}>{c.liberoIn}</Button>}</div>}
  </details>;
}
function CancelMatch({ c, disabled, cancel }: { c: MatchCopy; disabled: boolean; cancel: (reason: string) => void }) { const [reason, why] = useState(''); return <details className="mc-cancel"><summary>{c.cancelMatch}</summary><label>{c.cancelReason}<Input value={reason} maxLength={500} onChange={e => why(e.target.value)} /></label><Button variant="outline" disabled={disabled || reason.trim().length < 3} onClick={() => cancel(reason.trim())}>{c.confirmCancel}</Button></details>; }
function SetScores({ sets, c }: { sets: SetRow[]; c: MatchCopy }) { return <div className="mc-set-scores">{sets.map(s => <div key={s.id}><span>{c.set} {s.number} · {s.status === 'live' ? c.live : c.completed}</span><strong dir="ltr">{s.home_points} : {s.away_points}</strong></div>)}</div>; }

function Statistics({ port, prefix, c, locale, teamId, detail: d, matches }: { port: MatchPort; prefix: string[]; c: MatchCopy; locale: Locale; teamId: string; detail: MatchDetail | null; matches: { id: string; status: string; kind: string; started_at: string | null }[] }) {
  const [mode, setMode] = useState<'match' | 'all'>(d?.match ? 'match' : 'all'); const [setId, setSet] = useState(''); const [from, start] = useState(''); const [to, end] = useState(''); const [range, apply] = useState<{ from?: string; to?: string }>({}); const [kind, setKind] = useState<'internal' | 'external'>('internal');
  // Venue dates, bounded by half-open timestamps. The database applies these filters over every row, not a paged event list.
  function dates() { const f = from ? new Date(from + 'T00:00:00Z') : null; const t = to ? new Date(to + 'T00:00:00Z') : null; if (t) t.setUTCDate(t.getUTCDate() + 1); apply({ ...(f ? { from: venueMidnight(f.toISOString().slice(0, 10)) } : {}), ...(t ? { to: venueMidnight(t.toISOString().slice(0, 10)) } : {}) }); }
  const q = { teamId, ...(mode === 'match' && d?.match ? { matchId: d.match.id } : range), ...(mode === 'match' && setId ? { setId } : {}) };
  const stats = useQuery({ queryKey: [...prefix, 'stats', q], queryFn: () => port.statistics(q), gcTime: 0, retry: false, refetchInterval: YOUTH_MATCH_READY?15000:false });
  const trend = useQuery({ queryKey: [...prefix, 'trend', range, kind], queryFn: async () => {
    const list = matches.filter(m => m.kind === kind && ['live', 'completed'].includes(m.status) && m.started_at && (!range.from || m.started_at >= range.from) && (!range.to || m.started_at < range.to)).slice(0, 20).reverse();
    const rows: { id: string; at: string; a: number; b: number }[] = []; // serial, at most 20 bounded summary calls; no raw youth records
    for (const m of list) { const r = await port.statistics({ teamId, matchId: m.id }); rows.push({ id: m.id, at: m.started_at!, a: sideTotal(r, 0, kind).points, b: sideTotal(r, 1, kind).points }); } return rows;
  }, enabled: mode === 'all', gcTime: 0, retry: false });
  const r = stats.data;
  return <section className="mc-stats" aria-label={c.summary}><h2>{c.summary}</h2><div className="seg seg-2">{d?.match && <button aria-pressed={mode === 'match'} onClick={() => setMode('match')}>{c.match}</button>}<button aria-pressed={mode === 'all'} onClick={() => setMode('all')}>{c.all}</button></div>
    {mode === 'match' && d && <><SetScores sets={d.sets} c={c} /><label>{c.bySet}<select value={setId} onChange={e => setSet(e.target.value)}><option value="">{c.all}</option>{d.sets.map(s => <option value={s.id} key={s.id}>{c.set} {s.number}</option>)}</select></label></>}
    {mode === 'all' && <><div className="mc-actions"><label>{c.dateFrom}<Input type="date" value={from} onChange={e => start(e.target.value)} /></label><label>{c.dateTo}<Input type="date" value={to} onChange={e => end(e.target.value)} /></label></div><Button variant="outline" disabled={!!from && !!to && from > to} onClick={dates}>{c.apply}</Button><div className="seg seg-2">{(['internal', 'external'] as const).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{c[k]}</button>)}</div></>}
    {stats.isPending ? <p role="status">{c.loading}</p> : stats.isError ? <Problem c={c} retry={() => void stats.refetch()} /> : r ? <Counts locale={locale} stats={r} c={c} all={mode === 'all'} kind={mode === 'match' ? d?.match?.kind as 'internal' | 'external' : kind} /> : null}
    <p className="mc-muted">{c.countsOnly}</p>{mode === 'all' && <><h3>{c.trend}</h3>{trend.isPending ? <p>{c.loading}</p> : trend.isError ? <Problem c={c} retry={() => void trend.refetch()} /> : <div className="mc-trend">{trend.data?.map(row => <div key={row.id}><span>{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' }).format(new Date(row.at))}</span><div className="mc-trend-bar" style={{ '--a': row.a / Math.max(1, row.a + row.b) * 100 + '%' } as React.CSSProperties} aria-hidden /><bdi>A {row.a} : {row.b} B</bdi></div>)}</div>}</>}
  </section>;
}
function venueMidnight(date: string) {
  // Convert a date + wall time using the shared tested venue conversion (DST aware).
  const at = wallToInstant(date, '00:00'); if (!at.ok) throw new Error('Invalid venue date'); return at.iso;
}
function Counts({ stats: r, c, kind, all, locale }: { locale: Locale; stats: MatchStatistics; c: MatchCopy; kind: 'internal' | 'external'; all: boolean }) {
  const totals = SIDES.map(s => sideTotal(r, s, kind)); const a = totals[0]!; const b = totals[1]!;
  const zoneMax = Math.max(...totals.map(t => zonePeak(t.zones)));
  const rows = [
    [c.points, a.points, b.points], [c.unassigned, a.unattributed_points, b.unattributed_points], [c.opponentErrors, a.opponent_error_points, b.opponent_error_points], [c.attack_kill, a.attack_kills, b.attack_kills], [c.ace, a.aces, b.aces], [c.block, a.blocks, b.blocks], [c.tip, a.tips, b.tips], [c.serve_error, a.serve_errors, b.serve_errors], [c.other_error, a.other_errors, b.other_errors],
  ] as const;
  const scale = Math.max(1,...rows.flatMap(([,left,right]) => [left,right]));
  return <><div className="mc-stat-tiles"><div><strong>{r.matches}</strong><span>{c.games}</span></div><div><strong>{r.sets}</strong><span>{c.sets}</span></div><div><strong>{personalWinners(r)}</strong><span>{c.winners}</span></div></div><h3>{c.teamCounts}</h3><div className="mc-count-table" role="table" aria-label={c.teamCounts}><div role="row" dir="ltr"><b role="columnheader">A</b><span role="columnheader" dir="auto">{kind === 'internal' ? c.internal : c.external}</span><b role="columnheader">B</b></div>{rows.map(([name, n, k]) => <CompareRow key={name} name={name} a={n} b={k} scale={scale}/>)}</div>
    <h3>{c.players} · {all ? c.all : c.match}</h3>{r.players.length ? r.players.map(p => <details className="mc-player-stats" key={p.athlete_id}><summary><span><bdi>{badge(p)}</bdi><small>{c.winners} {p.points} · {c.errors} {errorsOf(p)}</small></span><strong>{p.points}</strong></summary><div className="mc-player-counts">{[[c.attack_kill, p.attack_kills], [c.ace, p.aces], [c.block, p.blocks], [c.tip, p.tips], [c.serve_error, p.serve_errors], [c.other_error, p.other_errors]].map(([label, n]) => <span key={label}>{label}<b>{n}</b></span>)}</div><ZoneCounts locale={locale} zones={p.zones} c={c} /></details>) : <p>{c.noActions}</p>}
    <h3>{c.zones}</h3>{SIDES.map(s => <div className="mc-zone-stats" key={s}><h4>{sideName(s, c)}</h4><ZoneCounts locale={locale} scale={zoneMax} zones={totals[s]!.zones} c={c} /></div>)}
  </>;
}
function zonePeak(zones:Record<string,number>){
  return Math.max(0, ...COURT_ORDER.map(z => zones[String(z)] ?? 0));
}
function ZoneCounts({ zones, c, locale, scale }: { scale?: number; zones: Record<string, number>; c: MatchCopy; locale: Locale }) {
  const peak = zonePeak(zones);
  const max = scale ?? peak;
  return <>
    <div className="mc-zone-counts" dir="ltr">
      <span>{c.net}</span>
      {COURT_ORDER.map(z => {
        const value=zones[String(z)] ?? 0;
        return <div key={z}>
          <i aria-hidden="true" style={{opacity: max ? .4*value/max : 0}}/>
          <small>{c.zone} {z}</small><b>{value}</b>
        </div>;
      })}
    </div>
    <p className="mc-muted">{peak ? arenaCopy[locale].heat : arenaCopy[locale].noZones}</p>
    <p>{c.service} · {zones['service'] ?? 0} · {c.noZone} · {zones['unknown'] ?? 0}</p>
  </>;
}
