import {useOffline} from "./use-offline";
import {networkText} from "@/lib/next-touch/connection-copy";
import type {MarkIssue} from "@/lib/next-touch/connection";
import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, Clock, AlertTriangle, Ban, Check, ChevronLeft, ChevronRight, Loader2, MapPin, Minus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import {SessionTools} from './session-tools';
import {SESSION_TOOLS_READY} from '@/lib/next-touch/session-tools';
import type { TeamAction } from '@/lib/next-touch/team-validation';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { addDays, attendanceCounts, groupingPreview, venue, venueRange, weekDays, weekStart, type GroupingMode, type Mark } from '@/lib/next-touch/session-flow';
import { CAL_VIEWS, axisHours, byDay, practiceTotals, dayLayout, monthGrid, shift, type CalView } from '@/lib/next-touch/calendar-model';

type Session = { id: string; team_id: string; title: string; starts_at: string; minutes: number; location: string | null; cancelled_at: string | null };
/** `true` when the mark was saved; otherwise the message to show. A failed save never changes what is displayed as recorded. */
export type MarkResult = true | TranslationKey | MarkIssue;
export type CalNav = { view?: CalView; date?: string; session?: string | undefined };
type Props = {
  teamId: string; teamName: string; staff: boolean; sessions: Session[]; athletes: { id: string; name: string; active: boolean }[]; attendance: { session_id: string; athlete_id: string; state: string }[];
  write?: ((session:string,body:string)=>Promise<boolean>)|undefined;
  mark: (a: TeamAction, expected: Mark, retry: boolean) => Promise<MarkResult>; view: CalView; date: string; openId?: string | undefined; onNav: (patch: CalNav, push?: boolean) => void; now?: number; loading?: boolean; failed?: boolean; onRetry?: () => void;
};
type RowState = { status: 'saving' } | { status: 'saved'; state: Mark } | { status: 'failed'; want: { state: Mark; reason: string }; why: TranslationKey | MarkIssue; expected:Mark };
const HOUR_PX = 56; const viewLabel: Record<CalView, TranslationKey> = { day: 'calDay', week: 'calWeek', month: 'calMonth' };
const markIcon = { attended: Check, absent: X, not_marked: Minus } as const;
const noon = (d: string) => new Date(`${d}T12:00:00Z`);

/**
 * Team calendar in venue time: Day / Week / Month over the same sessions, a selected-day agenda and one event detail.
 * View, date and open event come from the caller (the URL), so links and Back restore them. Attendance goes through
 * the existing checked action, one write per player at a time; the grouping is a preview and is never saved.
 */
export function WeekSchedule({ teamId, teamName, staff, sessions, athletes, attendance, mark, write, view, date, openId, onNav, now = Date.now(), loading = false, failed = false, onRetry }: Props) {
  const { t, locale } = useLocale();
  const offline=useOffline(), net=networkText[locale];
  const today = venue(now).date; const days = view === 'month' ? monthGrid(date) : weekDays(weekStart(date));
  const map = byDay(sessions, teamId, days[0] as string, days[days.length - 1] as string);
  const list = map.get(date) ?? []; const session = sessions.find(s => s.id === openId && s.team_id === teamId);
  const [rows, setRows] = useState<Record<string, RowState>>({}); const inflight = useRef(new Set<string>());
  const [grouping, setGrouping] = useState<GroupingMode | null>(null);
  const root = useRef<HTMLElement>(null); const heading = useRef<HTMLHeadingElement>(null); const returnTo = useRef<string | null>(null);
  useEffect(() => { if (session?.id) heading.current?.focus(); else if (returnTo.current) { root.current?.querySelector<HTMLElement>(`[data-event="${returnTo.current}"]`)?.focus(); returnTo.current = null; } setGrouping(null); }, [session?.id]);
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(noon(d));
  const full = (d: string) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const title = view === 'month' ? fmt(date, { month: 'long', year: 'numeric' }) : view === 'day' ? full(date) : `${fmt(days[0] as string, { day: 'numeric', month: 'short' })} – ${fmt(days[6] as string, { day: 'numeric', month: 'short' })}`;
  const open = (id: string) => onNav({ session: openId === id ? undefined : id }, true);
  const close = () => { returnTo.current = session?.id ?? null; onNav({ session: undefined }); };
  const active = athletes.filter(a => a.active);
  const send = async (s: Session, athleteId: string, state: Mark, reason: string, previous?:Mark) => {
    const key = `${s.id}:${athleteId}`; if (inflight.current.has(key)) return false; inflight.current.add(key);
    const prior=rows[key];
    const expected=previous??(attendance.find(m=>m.athlete_id===athleteId&&m.session_id===s.id)?.state??'not_marked') as Mark;
    setRows(r => ({ ...r, [key]: { status: 'saving' } }));
    let result: MarkResult; try { result = await mark({ kind: 'attendance', teamId, sessionId: s.id, athleteId, state, reason },expected,previous!==undefined || prior?.status==="failed"); } catch { result = "unconfirmed"; }
    inflight.current.delete(key);
    setRows(r => ({ ...r, [key]: result === true ? { status: 'saved', state } : { status: 'failed', want: { state, reason }, expected, why: result } }));return result===true;
  };
  // Week totals use the same scoped dates as the agenda. Never summarize placeholder data.
  const weekly = view === 'week' && !loading && !failed;
  const plan = practiceTotals(weekly ? days : [], map, date);
  const { next, peak } = plan;
  const minutes = (day: string) => plan.minutes.get(day) ?? 0;
  const cell = (d: string) => { const ev = map.get(d) ?? []; const live = ev.filter(s => !s.cancelled_at).length; const off = ev.length - live;
    return <button key={d} type="button" className="cal-cell" aria-pressed={d === date} data-today={d === today} data-out={view === 'month' && d.slice(0, 7) !== date.slice(0, 7)} {...(d === today ? { 'aria-current': 'date' as const } : {})}
      aria-label={`${full(d)}${d === today ? `, ${t('calToday')}` : ''}, ${live} ${t('calEvents')}${weekly && live ? ', '+minutes(d)+' '+t('todayMinutes') : ''}${off ? `, ${t('calCancelled')}: ${off}` : ''}`} onClick={() => onNav({ date: d, session: undefined })}>
      {view !== 'month' && <span aria-hidden>{fmt(d, { weekday: 'short' })}</span>}<b aria-hidden className="tnum">{Number(d.slice(8))}</b>
      {weekly && peak>0 && <span className="daily-load" aria-hidden title={minutes(d)+" "+t("todayMinutes")}><i style={{height:minutes(d) ? 100*minutes(d)/peak+'%' : 0}}/></span>}
      <span className="cal-dots" aria-hidden>{ev.slice(0, 3).map(s => <i key={s.id} data-cancelled={!!s.cancelled_at} />)}</span></button>; };
  const eventButton = (s: Session, style?: React.CSSProperties, overnight = false) => <button key={s.id} type="button" className="cal-event" data-event={s.id} data-cancelled={!!s.cancelled_at} aria-expanded={openId === s.id} {...(style ? { style } : {})} onClick={() => open(s.id)}>
    <bdi dir="ltr" className="cal-event-time tnum">{venueRange(s.starts_at, s.minutes)}</bdi><span className="cal-event-title">{s.title}</span>
    <span className="cal-event-meta">{s.cancelled_at && <><Ban className="inline size-3.5" aria-hidden /> {t('calCancelled')} · </>}{s.location || t('npNoLocation')}{overnight ? ` · ${t('calOvernight')}` : ''}</span></button>;
  const placed = view === 'day' ? dayLayout(list) : []; const hours = axisHours(placed);
  return <section className="cal" aria-labelledby="cal-title" ref={root}>
    <div className="cal-bar">
      <h3 id="cal-title" className="cal-title" aria-live="polite">{title}</h3>
      <button type="button" className="cal-step" aria-label={`${t('calPrev')}: ${t(viewLabel[view])}`} onClick={() => onNav({ date: shift(view, date, -1), session: undefined })}><ChevronRight className="ltr:rotate-180" aria-hidden /></button>
      <button type="button" className="cal-step" aria-label={`${t('calNext')}: ${t(viewLabel[view])}`} onClick={() => onNav({ date: shift(view, date, 1), session: undefined })}><ChevronLeft className="ltr:rotate-180" aria-hidden /></button>
    </div>
    <div className="cal-controls">
      <div className="seg" role="group" aria-label={t('calView')}>{CAL_VIEWS.map(v => <button key={v} type="button" aria-pressed={view === v} onClick={() => onNav({ view: v }, true)}>{t(viewLabel[v])}</button>)}</div>
      <button type="button" className="cal-today" disabled={date === today} onClick={() => onNav({ date: today, session: undefined })}>{t('calToday')}</button>
    </div>
    <p className="cal-note">{t('wfVenueTime')}</p>
    {failed && <div role="alert" className="auth-error grid gap-2"><p>{t('calLoadFailed')}</p>{onRetry && <Button size="sm" variant="outline" className="justify-self-start" onClick={onRetry}>{t('retry')}</Button>}</div>}
    {loading && <p role="status" className="text-sm text-muted-foreground">{t('calLoading')}</p>}
    {view === 'month' && <div className="cal-weekdays" aria-hidden>{days.slice(0, 7).map(d => <span key={d}>{fmt(d, { weekday: 'short' })}</span>)}</div>}
    {weekly && plan.count>0 && <div className="daily-week" data-testid="weekly-plan">
      <span><CalendarDays aria-hidden/>{ {he:'אימונים בשבוע',ru:'Тренировок за неделю',en:'Weekly practices'}[locale] } <strong>{plan.count}</strong></span>
      <span><Clock aria-hidden/><strong>{plan.total}</strong> {t('todayMinutes')}</span>
    </div>}
    <div className="cal-strip" role="group" aria-label={t('calPickDay')}>{days.map(cell)}</div>
    <div className="cal-agenda" data-view={view}><h4>{full(date)}{date === today ? ` · ${t('calToday')}` : ''}</h4>
      {!list.length ? !failed && !loading && <div className="daily-empty"><p className="text-sm">{t('calNoEvents')}</p>
        {next && <button type="button" onClick={()=>onNav({date:next,session:undefined})}>
          <CalendarDays size={18} aria-hidden/>{t('todayNextSession')} · {fmt(next,{ weekday:'short', day:'numeric' })}
        </button>}</div>
        : view === 'day' ? <div className="cal-day" style={{ height: (hours.to - hours.from) * HOUR_PX }}>
          {Array.from({ length: hours.to - hours.from }, (_, i) => <div key={i} className="cal-hour"><bdi dir="ltr" className="tnum">{String(hours.from + i).padStart(2, '0')}:00</bdi></div>)}
          {placed.map(p => eventButton(p.session, { top: ((p.start - hours.from * 60) / 60) * HOUR_PX, height: Math.max(44, ((p.end - p.start) / 60) * HOUR_PX - 2), insetInlineStart: `calc(3.25rem + (100% - 3.25rem) * ${p.column} / ${p.columns})`, width: `calc((100% - 3.25rem) / ${p.columns} - 2px)` }, p.overnight))}</div>
        : list.map(s => eventButton(s))}
    </div>
    {session && (() => { const marks = attendance.filter(a => a.session_id === session.id); const counts = attendanceCounts(active.map(a => a.id), marks);
      const present = active.filter(a => marks.find(m => m.athlete_id === a.id)?.state === 'attended'); const groups = grouping ? groupingPreview(present, grouping) : [];
      const total = Math.max(1, active.length);
      return <section className="cal-detail" aria-label={t('wfSessionDetail')}>
        <div className="cal-detail-head"><h4 ref={heading} tabIndex={-1}>{session.title}</h4><button type="button" className="cal-today" onClick={close}>{t('wfClose')}</button></div>
        <p className="cal-detail-time"><bdi dir="ltr" className="tnum">{venueRange(session.starts_at, session.minutes)}</bdi></p>
        <dl className="cal-detail-facts">
          <dt>{t('startsAt')}</dt><dd>{full(venue(session.starts_at).date)} · <bdi dir="ltr" className="tnum">{session.minutes}</bdi> {t('todayMinutes')}</dd>
          <dt>{t('team')}</dt><dd>{teamName}</dd>
          <dt>{t('location')}</dt><dd><MapPin className="inline size-3.5" aria-hidden /> {session.location || t('npNoLocation')}</dd>
        </dl>
        {session.cancelled_at && <p role="status" className="auth-error"><Ban className="inline size-4" aria-hidden /> {t('wfCancelledNoStart')}</p>}
        {SESSION_TOOLS_READY&&!failed&&!loading&&<SessionTools side={staff&&write?{sessionId:session.id,startsAt:session.starts_at,active,marks,attend:id=>send(session,id,'attended','','not_marked'),write}:undefined} session={session.id} team={teamId} minutes={session.minutes} cancelled={!!session.cancelled_at}/>}
        {staff && <div className="att">
          <div className="att-sticky"><h5>{t('attendanceLabel')}</h5>
            <div className="att-totals" role="group" aria-label={t('attendanceLabel')}>{([['attended', counts.attended], ['absent', counts.absent], ['not_marked', counts.unmarked]] as const).map(([k, n]) => { const Icon = markIcon[k]; return <p key={k} className="att-total" data-mark={k}><b className="tnum">{n}</b><span><Icon aria-hidden /> {t(k)}</span></p>; })}</div>
            <div className="att-bar" aria-hidden>{([['attended', counts.attended], ['absent', counts.absent], ['not_marked', counts.unmarked]] as const).map(([k, n]) => n > 0 && <i key={k} data-mark={k} style={{ flexGrow: n / total }} />)}</div>
          </div>
          <p className="cal-note">{t('atNote')}</p>
          {offline && <p className="nt-net-warn" role="status">{net.stop}</p>}
          {!session.cancelled_at && <div className="att-list">{active.map(a => { const cur = (marks.find(x => x.athlete_id === a.id)?.state ?? 'not_marked') as Mark; const row = rows[`${session.id}:${a.id}`]; const saving = row?.status === 'saving';
            return <div key={a.id} className="att-row" role="group" aria-label={a.name}>
              <div className="att-who"><span className="att-name">{a.name}</span>
                {/* The status line always keeps its height, so saving and saved never move a row under the coach's finger. */}
                <span className="att-status">{row?.status === 'saving' && <span role="status"><Loader2 className="size-3.5 animate-spin" aria-hidden />{t('atSaving')}</span>}{row?.status === 'saved' && row.state === cur && <span role="status"><Check className="size-3.5" aria-hidden />{t('atSaved')}</span>}</span></div>
              <div className="att-buttons">{(['attended', 'absent', 'not_marked'] as const).map(state => { const Icon = markIcon[state]; return <button key={state} type="button" className="att-btn" data-mark={state} aria-pressed={cur === state} disabled={saving||offline} onClick={() => { if (cur === state) return; let reason = ''; if (cur !== 'not_marked') { const r = window.prompt(t('correctionReasonPrompt'))?.trim(); if (!r) return; reason = r; } void send(session, a.id, state, reason); }}><Icon aria-hidden /><span>{t(state)}</span></button>; })}</div>
              {row?.status === 'failed' && <div role="alert" className="att-failed">
                <span><AlertTriangle className="inline size-4" aria-hidden /> {row.why==="offline" || row.why==="changed" || row.why==="unconfirmed" ? net[row.why] : <>{t('atFailed')} · {t(row.why)}</>}</span>
                {row.why!=="changed" && <button type="button" disabled={offline} className="cal-today"
                  onClick={() => void send(session,a.id,row.want.state,row.want.reason,row.expected)}>
                  {row.why==="unconfirmed" || row.why==="offline" ? net.retry : t('wfRetry')}
                </button>}
              </div>}
            </div>; })}</div>}
        </div>}
        {staff && !session.cancelled_at && <div className="cal-block"><h5>{t('grTitle')}</h5><p className="cal-note">{t('grNote')}</p>
          <div className="seg seg-2">{(['pairs', 'sides'] as const).map(m => <button key={m} type="button" aria-pressed={grouping === m} onClick={() => setGrouping(grouping === m ? null : m)}>{t(m === 'pairs' ? 'grPairs' : 'grSides')}</button>)}</div>
          {grouping && (groups.length ? <ol className="group-preview" aria-label={t('grTitle')}>{groups.map((g, i) => <li key={i}><b>{t('grGroup')} <bdi dir="ltr">{i + 1}</bdi> · <bdi dir="ltr">{g.length}</bdi></b>{g.map(a => a.name).join(' · ')}</li>)}</ol> : <p className="text-sm text-muted-foreground">{t('grNeed')}</p>)}</div>}
        {staff && !SESSION_TOOLS_READY && <div className="cal-block"><h5>{t('wfPlan')}</h5><p className="text-sm">{t('plNoLink')}</p>
          {session.cancelled_at ? <p className="text-xs text-muted-foreground">{t('plCancelledUi')}</p> : <><Button asChild variant="outline" className="min-h-11 justify-self-start"><Link to="/training" search={{ mode: 'court' }}>{t('plChoose')}</Link></Button><p className="text-xs text-muted-foreground">{t('plChooseNote')}</p></>}</div>}
      </section>; })()}
  </section>;
}
