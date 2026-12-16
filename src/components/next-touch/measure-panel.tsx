import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { SCALAR_PROTOCOLS, PERSISTENCE_READY, checkEntry, correct, create, derivedHistory, derivedSeries, editTarget, format, parseValue, series, summarize, targetStatus, validTarget, value, type Entry, type Measurement, type Method, type Profile, type ScalarProtocol, type Shoes, type Target } from '@/lib/next-touch/measure-model';

/** Unsaved drafts live in memory only (never browser storage) and are scoped to the signed-in account. */
type Draft = { measurements: Measurement[]; targets: Target[]; profiles: Record<string, Profile> };
const drafts = new Map<string, Draft>();
const draftOf = (userId: string): Draft => drafts.get(userId) ?? { measurements: [], targets: [], profiles: {} };
const today = () => new Date().toISOString().slice(0, 10);
const methodsFor = (p: ScalarProtocol): Method[] => (p.unit === 's' ? ['gates', 'stopwatch', 'other'] : ['wall', 'vane', 'tape', 'other']);
const proto = (id: string) => SCALAR_PROTOCOLS.find(p => p.id === id) as ScalarProtocol;
const Num = ({ children }: { children: React.ReactNode }) => <bdi dir="ltr" className="font-semibold tabular-nums">{children}</bdi>;
const signed = (v: number, p: ScalarProtocol) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${format(Math.abs(v), p)}`;

function Trend({ rows, p }: { rows: Measurement[]; p: ScalarProtocol }) {
  const { t } = useLocale();
  const pts = rows.map(m => ({ on: m.observedOn, v: value(m, p) })).filter((x): x is { on: string; v: number } => x.v !== null);
  if (pts.length < 2) return null;
  const lo = Math.min(...pts.map(x => x.v)), hi = Math.max(...pts.map(x => x.v)), span = hi - lo || 1;
  const w = Math.max(160, (pts.length - 1) * 70 + 40);
  const xy = pts.map((x, i) => ({ ...x, x: 20 + i * ((w - 40) / (pts.length - 1)), y: 52 - ((x.v - lo) / span) * 36 }));
  return <svg role="img" aria-label={`${t('msTrend')}: ${pts.map(x => `${x.on} ${format(x.v, p)}`).join(', ')}`} viewBox={`0 0 ${w} 78`} className="w-full max-w-md" style={{ direction: 'ltr' }}>
    <polyline points={xy.map(q => `${q.x},${q.y}`).join(' ')} fill="none" strokeWidth="2" className="stroke-primary" />
    {xy.map(q => <g key={q.on + q.x}><circle cx={q.x} cy={q.y} r="3" className="fill-primary" /><text x={q.x} y={q.y - 6} textAnchor="middle" fontSize="8" className="fill-foreground">{q.v.toFixed(p.precision)}</text><text x={q.x} y={72} textAnchor="middle" fontSize="7" className="fill-muted-foreground">{q.on.slice(5)}</text></g>)}
  </svg>;
}

function AddResult({ athleteId, authorId, onAdd }: { athleteId: string; authorId: string; onAdd: (m: Measurement) => void }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false); const [review, setReview] = useState(false);
  const [pid, setPid] = useState(SCALAR_PROTOCOLS[0]!.id); const p = proto(pid);
  const [date, setDate] = useState(today()); const [attempts, setAttempts] = useState(['', '', '']);
  const [shoes, setShoes] = useState<Shoes>('shoes'); const [method, setMethod] = useState<Method>('wall'); const [cond, setCond] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const entry: Entry = { athleteId, protocolId: pid, sessionId: date, observedOn: date, attempts, shoes, method: methodsFor(p).includes(method) ? method : methodsFor(p)[0]!, conditions: cond };
  const check = checkEntry(entry, today());
  if (!open) return <Button className="justify-self-start" onClick={() => setOpen(true)}><Plus aria-hidden />{t('msAdd')}</Button>;
  const toReview = () => { if (check.ok) { setError(null); setReview(true); } else setError(check.error === 'date' ? 'msErrDate' : check.error === 'noAttempts' ? 'msErrNone' : 'msErrValue'); };
  const confirm = () => { if (!check.ok) return; onAdd(create(entry, check.values, crypto.randomUUID(), authorId)); setAttempts(['', '', '']); setCond(''); setReview(false); setOpen(false); };
  return <section className="grid gap-3 border-y border-border py-4" aria-label={t('msAdd')}>
    <h4 className="font-semibold">{t('msAdd')}</h4>
    {review && check.ok ? <div className="grid gap-2 text-sm">
      <p>{t(p.metric as TranslationKey)} · <bdi dir="ltr">{date}</bdi> · {t(entry.shoes)} · {t(entry.method)}</p>
      <ul className="grid gap-1">{check.values.map((v, i) => <li key={i}>{t('msAttempt')} {i + 1}: <Num>{format(v, p)}</Num>{v === check.best ? ` · ${t('msBestValid')}` : ''}</li>)}</ul>
      <div className="flex flex-wrap gap-2"><Button onClick={confirm}>{t('msConfirm')}</Button><Button variant="outline" onClick={() => setReview(false)}>{t('msBack')}</Button></div>
      <Button variant="outline" disabled={!PERSISTENCE_READY} className="justify-self-start">{t('msSaveAccount')}</Button>
    </div> : <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">{t('msProtocol')}<select className="admin-select" value={pid} onChange={e => { setPid(e.target.value); setError(null); }}>{SCALAR_PROTOCOLS.map(x => <option key={x.id} value={x.id}>{t(x.metric as TranslationKey)} ({x.unit})</option>)}</select></label>
        <label className="grid min-w-0 gap-1 text-sm">{t('observedOn')}<Input type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} /></label>
        {attempts.map((a, i) => <label key={i} className="grid min-w-0 gap-1 text-sm">{t('msAttempt')} {i + 1}<span className="flex items-center gap-2"><Input inputMode="decimal" dir="ltr" value={a} aria-invalid={!!a.trim() && !parseValue(a, p).ok} onChange={e => { setAttempts(attempts.map((x, j) => (j === i ? e.target.value : x))); setError(null); }} /><span className="shrink-0 text-muted-foreground" dir="ltr">{p.unit}</span></span></label>)}
        {attempts.length < 6 && <Button variant="ghost" size="sm" className="justify-self-start self-end" onClick={() => setAttempts([...attempts, ''])}>{t('msAddAttempt')}</Button>}
        {p.unit === 'cm' && <label className="grid min-w-0 gap-1 text-sm">{t('msShoes')}<select className="admin-select" value={shoes} onChange={e => setShoes(e.target.value as Shoes)}>{(['shoes', 'barefoot'] as const).map(x => <option key={x} value={x}>{t(x)}</option>)}</select></label>}
        <label className="grid min-w-0 gap-1 text-sm">{t('msMethod')}<select className="admin-select" value={entry.method} onChange={e => setMethod(e.target.value as Method)}>{methodsFor(p).map(x => <option key={x} value={x}>{t(x)}</option>)}</select></label>
        <label className="grid min-w-0 gap-1 text-sm sm:col-span-2">{t('conditions')}<Input value={cond} maxLength={500} onChange={e => setCond(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="auth-error">{t(error)}</p>}
      <div className="flex flex-wrap gap-2"><Button onClick={toReview}>{t('msReview')}</Button><Button variant="ghost" onClick={() => setOpen(false)}>{t('msCancel')}</Button></div>
    </>}
  </section>;
}

function Fix({ m, p, by, onFix }: { m: Measurement; p: ScalarProtocol; by: string; onFix: (m: Measurement) => void }) {
  const { t } = useLocale(); const [open, setOpen] = useState(false); const [v, setV] = useState(m.attempts.join(' ')); const [reason, setReason] = useState('');
  const parsed = v.trim().split(/\s+/).filter(Boolean).map(x => parseValue(x, p)); const values = parsed.flatMap(r => (r.ok ? [r.value] : []));
  const next = parsed.length > 0 && values.length === parsed.length ? correct(m, values, reason, by, new Date().toISOString(), m.revision, p) : null;
  if (!open) return <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => setOpen(true)}>{t('correct')}</Button>;
  return <div className="grid gap-2 border border-border p-2 sm:grid-cols-2"><label className="grid gap-1 text-sm">{t('msAttempt')} ({p.unit})<Input dir="ltr" value={v} onChange={e => setV(e.target.value)} /></label><label className="grid gap-1 text-sm">{t('reason')}<Input value={reason} onChange={e => setReason(e.target.value)} /></label><Button size="sm" disabled={!next} onClick={() => { if (next) { onFix(next); setOpen(false); setReason(''); } }}>{t('saveCorrection')}</Button></div>;
}

function TargetBox({ p, athleteId, current, target, canWrite, onSave }: { p: ScalarProtocol; athleteId: string; current: number | null; target: Target | undefined; canWrite: boolean; onSave: (t: Target) => void }) {
  const { t } = useLocale(); const [v, setV] = useState(''); const [due, setDue] = useState('');
  const parsed = parseValue(v, p); const st = target ? targetStatus(target.target, current, p) : null;
  const draft = parsed.ok ? { target: parsed.value, baseline: target ? target.baseline : current, dueOn: due || null } : null;
  const save = () => { if (!draft || !validTarget(draft, p)) return; onSave(target ? editTarget(target, draft.target, draft.dueOn, new Date().toISOString()) : { protocolId: p.id, athleteId, baseline: current, target: draft.target, dueOn: draft.dueOn, visibility: 'private', history: [] }); setV(''); setDue(''); };
  return <div className="grid gap-2 text-sm">
    <p><span className="text-muted-foreground">{t('msTarget')}: </span>{target && st ? <><Num>{format(target.target, p)}</Num>{target.dueOn ? <> · <bdi dir="ltr">{target.dueOn}</bdi></> : null} · {st.state === 'open' ? <>{t('msRemaining')} <Num>{format(st.remaining, p)}</Num></> : st.state === 'achieved' ? <><strong>{t('msAchieved')}</strong>{st.exceededBy > 0 ? <> · {t('msExceeded')} <Num>{format(st.exceededBy, p)}</Num></> : null}</> : t('unknownCounts')}</> : t('msNoTarget')}</p>
    {target && target.history.length > 0 && <p className="text-xs text-muted-foreground">{t('msHistory')}: {target.history.map(h => format(h.target, p)).join(' → ')} → {format(target.target, p)}</p>}
    {canWrite && <div className="flex flex-wrap items-end gap-2"><label className="grid gap-1">{t('msTargetValue')} ({p.unit})<Input className="w-28" inputMode="decimal" dir="ltr" value={v} onChange={e => setV(e.target.value)} /></label><label className="grid gap-1">{t('dueOn')}<Input type="date" value={due} onChange={e => setDue(e.target.value)} /></label><Button variant="outline" size="sm" disabled={!draft || !validTarget(draft, p)} onClick={save}>{t('msSetTarget')}</Button></div>}
  </div>;
}

function ProfileBox({ profile, canWrite, onChange }: { profile: Profile; canWrite: boolean; onChange: (p: Profile) => void }) {
  const { t } = useLocale(); const side = (k: 'dominantHand' | 'hittingArm', label: TranslationKey) => <label className="grid gap-1 text-sm">{t(label)}<select className="admin-select" disabled={!canWrite} value={profile[k] ?? ''} onChange={e => onChange({ ...profile, [k]: e.target.value === '' ? null : e.target.value })}><option value="">—</option><option value="left">{t('left')}</option><option value="right">{t('right')}</option></select></label>;
  const reach = SCALAR_PROTOCOLS[0]!; const [r, setR] = useState(profile.standingReachCm?.toString() ?? '');
  return <details className="border-b border-border pb-3"><summary className="cursor-pointer text-sm font-semibold">{t('msProfile')}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">
    <label className="grid gap-1 text-sm">{t('msPosition')}<Input disabled={!canWrite} maxLength={40} value={profile.position ?? ''} onChange={e => onChange({ ...profile, position: e.target.value || null })} /></label>{side('dominantHand', 'msHand')}{side('hittingArm', 'msArm')}
    <label className="grid gap-1 text-sm">{t('msProfileReach')}<Input disabled={!canWrite} inputMode="decimal" dir="ltr" value={r} aria-invalid={!!r.trim() && !parseValue(r, reach).ok} onChange={e => { setR(e.target.value); const x = parseValue(e.target.value, reach); onChange({ ...profile, standingReachCm: x.ok ? x.value : null }); }} /></label>
  </div><p className="mt-2 text-xs text-muted-foreground">{t('msProfileNote')}</p></details>;
}

/** Reach, touch, jump and sprint for one athlete. Shown only to someone who may write for that athlete. */
export function MeasurePanel({ athleteId, userId, canWrite }: { athleteId: string; userId: string; canWrite: boolean }) {
  const { t } = useLocale();
  const [draft, setDraft] = useState<Draft>(() => draftOf(userId)); const owner = useRef(userId);
  useEffect(() => { if (owner.current !== userId) { owner.current = userId; setDraft(draftOf(userId)); } }, [userId]);
  const update = (next: Draft) => { drafts.set(userId, next); setDraft(next); };
  const mine = draft.measurements.filter(m => m.athleteId === athleteId);
  const groups = [...series(mine).values()];
  const profile = draft.profiles[athleteId] ?? { position: null, dominantHand: null, hittingArm: null, standingReachCm: null };
  const put = (m: Measurement) => update({ ...draft, measurements: [...draft.measurements.filter(x => x.id !== m.id), m] });
  const touches = (['approach_touch', 'block_touch', 'standing_touch'] as const).map(k => ({ k, rows: derivedSeries(mine, athleteId, k), has: mine.some(m => proto(m.protocolId).metric === k) })).filter(x => x.has);
  return <section className="grid gap-4" aria-labelledby="ms-title">
    <div><h3 id="ms-title" className="font-semibold">{t('msTitle')}</h3><p className="text-xs text-muted-foreground">{t('msPrivate')}</p></div>
    {!PERSISTENCE_READY && <p className="notice text-sm">{t('msNotSaved')}</p>}
    <ProfileBox key={athleteId} profile={profile} canWrite={canWrite} onChange={p => update({ ...draft, profiles: { ...draft.profiles, [athleteId]: p } })} />
    {canWrite && <AddResult key={`add-${athleteId}`} athleteId={athleteId} authorId={userId} onAdd={put} />}
    {!groups.length && <p className="text-sm text-muted-foreground">{t('msEmpty')}</p>}
    {touches.map(({ k, rows }) => { const last = rows.at(-1); const prev = rows.at(-2); const cm = { unit: 'cm' as const, precision: 0 };
      return <div key={k} className="notice grid gap-1 text-sm"><p className="font-semibold">{t('msJump')} · {t(k)}</p>{last ? <><p><Num>{format(last.value, cm)}</Num> · <bdi dir="ltr">{last.observedOn}</bdi></p><p className="text-xs text-muted-foreground">{t('msJumpFrom')}: <bdi dir="ltr">{last.touch} − {last.reach} cm</bdi></p>{prev && <p>{t('msChange')}: <Num>{signed(last.value - prev.value, proto(SCALAR_PROTOCOLS[1]!.id))}</Num></p>}
        {(() => { const tm = mine.find(m => m.id === last.touchId); const rm = mine.find(m => m.id === last.reachId); return tm && rm ? derivedHistory(tm, rm).map(h => <p key={h.at} className="text-xs text-muted-foreground">{t('msCorrected')}: {t('msWas')} <bdi dir="ltr">{h.before === null ? '—' : format(h.before, cm)} → {h.after === null ? '—' : format(h.after, cm)}</bdi> · {h.reason}</p>) : null; })()}</> : <p className="text-muted-foreground">{t('msNoReach')}</p>}</div>; })}
    {groups.map(rows => { const first = rows[0]!; const p = proto(first.protocolId); const s = summarize(rows, p); const target = draft.targets.find(x => x.athleteId === athleteId && x.protocolId === p.id);
      return <section key={`${first.protocolId}|${first.method}|${first.shoes}`} className="grid gap-2 border-b border-border pb-4">
        <h4 className="font-semibold break-words">{t(p.metric as TranslationKey)} · v{p.version} · {t(first.method)}{p.unit === 'cm' ? ` · ${t(first.shoes)}` : ''}</h4>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t('msLatest')}</dt><dd>{s.latest === null ? t('unknownCounts') : <><Num>{format(s.latest, p)}</Num> · <bdi dir="ltr">{s.latestOn}</bdi></>}</dd>
          <dt className="text-muted-foreground">{t('msChange')}</dt><dd>{s.change === null ? t('msBaseline') : <><Num>{signed(s.change, p)}</Num> · {t(s.improved === null ? 'msNoChange' : s.improved ? 'msImproved' : 'msDeclined')}</>}</dd>
          <dt className="text-muted-foreground">{t('msBest')}</dt><dd>{s.best === null ? t('unknownCounts') : <><Num>{format(s.best, p)}</Num> · <bdi dir="ltr">{s.bestOn}</bdi></>}</dd>
        </dl>
        <TargetBox p={p} athleteId={athleteId} current={s.latest} target={target} canWrite={canWrite} onSave={x => update({ ...draft, targets: [...draft.targets.filter(y => !(y.athleteId === athleteId && y.protocolId === p.id)), x] })} />
        <Trend rows={rows} p={p} />
        <ul className="grid gap-1 text-sm" aria-label={t('msHistory')}>{[...rows].reverse().map(m => <li key={m.id} className="grid gap-1"><span><bdi dir="ltr">{m.observedOn}</bdi> · <Num>{format(value(m, p) ?? 0, p)}</Num>{m.attempts.length > 1 ? <> · <bdi dir="ltr" className="text-muted-foreground">{m.attempts.map(a => a.toFixed(p.precision)).join(' / ')}</bdi></> : null}{m.conditions ? ` · ${m.conditions}` : ''} · <span className="text-xs text-muted-foreground">{t('msDraft')}</span></span>
          {m.history.map(h => <span key={h.at} className="text-xs text-muted-foreground">{t('msCorrected')}: <bdi dir="ltr">{h.before.join(' / ')} → {h.after.join(' / ')}</bdi> · {h.reason}</span>)}
          {canWrite && <Fix m={m} p={p} by={userId} onFix={put} />}</li>)}</ul>
      </section>; })}
    <p className="text-xs text-muted-foreground">{t('msCountsNote')}</p>
  </section>;
}
