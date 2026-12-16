import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocale } from './locale-provider';
import { addDays, venue, weekStart } from '@/lib/next-touch/session-flow';
import { correctSession, dedupe, sessionLoad, validJumps, weekLoad, type LoadSession } from '@/lib/next-touch/load-model';

/** Session effort and jump counts have no storage yet: they are kept in memory per signed-in account, never in browser storage. */
type Patch = Pick<LoadSession, 'effort' | 'jumps' | 'revision' | 'history'>;
const drafts = new Map<string, Record<string, Patch>>();

/** Private weekly cards: court minutes, gym minutes, recorded jumps and session load, from the user's own records only. */
export function WeeklyLoad({ userId, sessions, now = Date.now() }: { userId: string; sessions: LoadSession[]; now?: number }) {
  const { t, locale } = useLocale();
  const today = venue(now).date; const [day, setDay] = useState(today);
  const [patches, setPatches] = useState<Record<string, Patch>>(() => drafts.get(userId) ?? {});
  const merged = dedupe(sessions).map(s => ({ ...s, ...(patches[s.id] ?? {}) }));
  const w = weekLoad(merged, day);
  const rows = merged.filter(s => { const d = venue(s.startedAt).date; return d >= w.start && d <= w.end; }).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const label = (d: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const change = (s: LoadSession, patch: { effort?: number | null; jumps?: number | null }) => {
    const first = (patch.effort !== undefined && s.effort === null) || (patch.jumps !== undefined && s.jumps === null);
    let next: LoadSession | null;
    if (first) next = { ...s, ...patch };
    else { const reason = window.prompt(t('wlReasonPrompt'))?.trim() ?? ''; next = correctSession(s, patch, reason, new Date().toISOString(), s.revision); }
    if (!next) return;
    const all = { ...patches, [s.id]: { effort: next.effort, jumps: next.jumps, revision: next.revision, history: next.history } };
    drafts.set(userId, all); setPatches(all);
  };
  const Card = ({ title, value, note }: { title: string; value: string; note?: string }) => <div className="grid gap-1 border border-border p-3"><p className="text-xs text-muted-foreground">{title}</p><p className="text-2xl font-semibold tabular-nums"><bdi dir="ltr">{value}</bdi></p>{note && <p className="text-xs text-muted-foreground">{note}</p>}</div>;
  return <section className="grid gap-3" aria-labelledby="wl-title">
    <div><h2 id="wl-title" className="text-lg font-semibold">{t('wlTitle')}</h2><p className="text-xs text-muted-foreground">{t('wlPrivate')}</p></div>
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
      <Button variant="outline" size="icon" aria-label={t('wfPrevWeek')} onClick={() => setDay(addDays(w.start, -7))}><ChevronRight className="ltr:rotate-180" aria-hidden /></Button>
      <p className="min-w-0 truncate text-center text-sm font-semibold"><bdi>{label(w.start)} – {label(w.end)}</bdi></p>
      <Button variant="outline" size="icon" aria-label={t('wfNextWeek')} disabled={w.start >= weekStart(today)} onClick={() => setDay(addDays(w.start, 7))}><ChevronLeft className="ltr:rotate-180" aria-hidden /></Button>
    </div>
    {w.start !== weekStart(today) && <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setDay(today)}>{t('wlThisWeek')}</Button>}
    <div className="grid grid-cols-2 gap-2">
      <Card title={t('wlCourt')} value={String(w.courtMinutes)} />
      <Card title={t('wlGym')} value={String(w.gymMinutes)} />
      <Card title={t('wlJumps')} value={w.jumps === null ? '—' : String(w.jumps)} note={w.jumps === null ? t('wlUnknown') : `${w.jumpSessions} ${t('wlFromSessions')}`} />
      <Card title={t('wlLoad')} value={w.load === null ? '—' : String(w.load)} note={`${w.load === null ? `${t('wlUnknown')} · ` : `${t('wlUnits')} · `}${w.missingEffort} ${t('wlMissingEffort')}`} />
    </div>
    {w.unknownMinutes > 0 && <p className="text-xs text-muted-foreground">{w.unknownMinutes} {t('wlUnknownMinutes')}</p>}
    <p className="text-xs text-muted-foreground">{t('wlEffortNote')}</p>
    <h3 className="font-semibold">{t('wlSessions')}</h3>
    {!rows.length ? <p className="text-sm text-muted-foreground">{t('wlNoSessions')}</p> : <><p className="notice text-xs">{t('wlDraftNote')}</p><ul className="grid gap-3">{rows.map(s => { const load = sessionLoad(s.minutes, s.effort);
      return <li key={s.id} className="grid gap-2 border-b border-border pb-3 text-sm" aria-label={`${label(venue(s.startedAt).date)} ${t(s.kind === 'court' ? 'wlKindCourt' : 'wlKindGym')}`}>
        <p>{label(venue(s.startedAt).date)} · {t(s.kind === 'court' ? 'wlKindCourt' : 'wlKindGym')} · {s.minutes === null ? t('wlUnknown') : <bdi dir="ltr">{s.minutes} {t('wlMinutesShort')}</bdi>} · <span className="text-muted-foreground">{t(s.source === 'recorded' ? 'wlRecorded' : 'wlManual')}</span>{load !== null && <> · <bdi dir="ltr" className="font-semibold">{load}</bdi> {t('wlUnits')}</>}</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1 text-xs">{t('wlEffort')}<select className="admin-select" value={s.effort === null ? '' : String(s.effort)} onChange={e => change(s, { effort: e.target.value === '' ? null : Number(e.target.value) })}><option value="">—</option>{Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
          {s.kind === 'court' && <label className="grid min-w-0 gap-1 text-xs">{t('wlJumpCount')}<Input key={`${s.id}-${s.revision}`} inputMode="numeric" dir="ltr" defaultValue={s.jumps ?? ''} onBlur={e => { const v = e.target.value.trim(); const n = v === '' ? null : Number(v); if (n === s.jumps) return; if (n !== null && !validJumps(n)) { e.target.value = s.jumps === null ? '' : String(s.jumps); return; } change(s, { jumps: n }); }} /></label>}
        </div>
        {s.history.map(h => <p key={h.at} className="text-xs text-muted-foreground">{t('wlCorrected')}: <bdi dir="ltr">{h.before.effort ?? '—'} → {h.after.effort ?? '—'}</bdi>{h.before.jumps !== h.after.jumps ? <> · <bdi dir="ltr">{h.before.jumps ?? '—'} → {h.after.jumps ?? '—'}</bdi></> : null} · {h.reason}</p>)}
      </li>; })}</ul></>}
    <p className="text-xs text-muted-foreground">{t('wlNoAdvice')}</p>
  </section>;
}
