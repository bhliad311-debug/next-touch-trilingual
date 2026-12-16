import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import { useCourtData } from './court-workspace';
import type { TeamAction } from '@/lib/next-touch/team-validation';
import { addDays, attendanceCounts, matchPlan, nextAction, sessionsByDay, venue, venueRange, weekDays, weekStart, type Mark } from '@/lib/next-touch/session-flow';

type Session = { id: string; team_id: string; title: string; starts_at: string; minutes: number; location: string | null; cancelled_at: string | null; cancel_reason?: string | null };
type Props = { teamName: string; staff: boolean; sessions: Session[]; athletes: { id: string; name: string; active: boolean }[]; attendance: { session_id: string; athlete_id: string; state: string }[]; run: (a: TeamAction) => Promise<boolean>; busy: boolean; now?: number };

/** Week → day → session for a coach with one free hand. Read-only apart from attendance, which goes through the existing checked action. */
export function WeekSchedule({ teamName, staff, sessions, athletes, attendance, run, busy, now = Date.now() }: Props) {
  const { t, locale } = useLocale(); const court = useCourtData();
  const today = venue(now).date;
  const [start, setStart] = useState(() => weekStart(today)); const [open, setOpen] = useState('');
  const [failed, setFailed] = useState<{ athleteId: string; state: Mark; reason: string } | null>(null);
  const days = sessionsByDay(sessions, start);
  const dayLabel = (d: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const session = sessions.find(s => s.id === open);
  const plan = session ? matchPlan(session, court.data?.plans ?? []) : undefined;
  const courtRun = plan ? court.data?.runs.find(r => r.plan_id === plan.id) : undefined;
  const active = athletes.filter(a => a.active);
  const mark = async (sessionId: string, athleteId: string, state: Mark, reason: string) => {
    setFailed(null);
    const ok = await run({ kind: 'attendance', teamId: session?.team_id ?? '', sessionId, athleteId, state, reason });
    if (!ok) setFailed({ athleteId, state, reason });
  };
  return <section className="grid gap-3" aria-labelledby="wf-week">
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
      <Button variant="outline" size="icon" aria-label={t('wfPrevWeek')} onClick={() => { setStart(addDays(start, -7)); setOpen(''); }}><ChevronRight className="ltr:rotate-180" aria-hidden /></Button>
      <h3 id="wf-week" className="min-w-0 truncate text-center font-semibold">{t('wfWeek')} · <bdi>{dayLabel(start)} – {dayLabel(addDays(start, 6))}</bdi></h3>
      <Button variant="outline" size="icon" aria-label={t('wfNextWeek')} onClick={() => { setStart(addDays(start, 7)); setOpen(''); }}><ChevronLeft className="ltr:rotate-180" aria-hidden /></Button>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{t('wfVenueTime')}</p><Button variant="ghost" size="sm" disabled={start === weekStart(today)} onClick={() => { setStart(weekStart(today)); setOpen(''); }}>{t('wfJumpToday')}</Button></div>
    <ol className="grid gap-1">{weekDays(start).map(d => { const list = days.get(d) ?? [];
      return <li key={d} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-2 border-b border-border py-2" {...(d === today ? { 'aria-current': 'date' as const } : {})}>
        <span className={`text-sm ${d === today ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>{dayLabel(d)}{d === today ? ` · ${t('wfToday')}` : ''}</span>
        <div className="grid min-w-0 gap-1">{!list.length ? <span className="text-sm text-muted-foreground">{t('wfNoSessions')}</span> : list.map(s => <Button key={s.id} variant={open === s.id ? 'default' : 'outline'} className="h-auto min-h-11 justify-start whitespace-normal py-2 text-start" aria-expanded={open === s.id} onClick={() => { setOpen(open === s.id ? '' : s.id); setFailed(null); }}><span className="min-w-0 break-words"><bdi dir="ltr" className="tabular-nums">{venueRange(s.starts_at, s.minutes)}</bdi> · {s.title}{s.cancelled_at ? ` · ${t('sessionCancelled')}` : ''}</span></Button>)}</div>
      </li>; })}</ol>
    {session && (() => { const counts = attendanceCounts(active.map(a => a.id), attendance.filter(a => a.session_id === session.id)); const step = nextAction(session, plan, courtRun);
      return <section className="notice grid gap-3" aria-label={t('wfSessionDetail')}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><h4 className="min-w-0 break-words text-lg font-semibold">{session.title}</h4><Button variant="ghost" size="sm" onClick={() => setOpen('')}>{t('wfClose')}</Button></div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t('startsAt')}</dt><dd>{dayLabel(venue(session.starts_at).date)} · <bdi dir="ltr" className="tabular-nums">{venueRange(session.starts_at, session.minutes)}</bdi> · {session.minutes} {t('duration')}</dd>
          <dt className="text-muted-foreground">{t('team')}</dt><dd className="break-words">{teamName}</dd>
          <dt className="text-muted-foreground">{t('location')}</dt><dd className="break-words">{session.location || '—'}</dd>
          {staff && <><dt className="text-muted-foreground">{t('wfPlan')}</dt><dd className="break-words">{plan ? `${plan.title} · ${plan.participants}` : t('wfNoPlan')}</dd>
          <dt className="text-muted-foreground">{t('courtEquipment')}</dt><dd className="break-words">{plan?.equipment || '—'}</dd></>}
          <dt className="text-muted-foreground">{t('attendanceLabel')}</dt><dd>{t('attended')} {counts.attended} · {t('absent')} {counts.absent} · {t('not_marked')} {counts.unmarked}</dd>
        </dl>
        {staff && <div className="grid gap-2"><p className="text-xs text-muted-foreground">{t('wfNextStep')}</p>
          {step === 'cancelled' ? <p role="status" className="auth-error">{t('wfCancelledNoStart')}</p>
            : step === 'plan' ? <Button asChild size="lg"><Link to="/training" search={{ mode: 'court', create: true }}>{t('wfPlanSession')}</Link></Button>
            : <Button asChild size="lg"><Link to="/training" search={{ mode: 'court', session: plan?.id ?? '' }}>{t(step === 'continue' ? 'continueCourt' : step === 'summary' ? 'courtSummary' : 'wfOpenPlan')}</Link></Button>}</div>}
        {staff && !session.cancelled_at && active.length > 0 && <div className="grid gap-2"><h5 className="font-semibold">{t('attendanceLabel')}</h5>
          {failed && <div role="alert" className="auth-error grid gap-2"><p>{t('wfMarkNotSaved')}</p><Button size="sm" variant="outline" className="justify-self-start" disabled={busy} onClick={() => void mark(session.id, failed.athleteId, failed.state, failed.reason)}>{t('wfRetry')}</Button></div>}
          {active.map(a => { const cur = (attendance.find(x => x.session_id === session.id && x.athlete_id === a.id)?.state ?? 'not_marked') as Mark;
            return <div key={a.id} className="grid gap-1" role="group" aria-label={a.name}><span className="break-words text-sm">{a.name}</span><div className="grid grid-cols-3 gap-1">{(['attended', 'absent', 'not_marked'] as const).map(state => <Button key={state} size="sm" className="h-11 whitespace-normal px-1" variant={cur === state ? 'default' : 'outline'} aria-pressed={cur === state} disabled={busy} onClick={() => { if (cur === state) return; let reason = ''; if (cur !== 'not_marked') { const r = window.prompt(t('correctionReasonPrompt'))?.trim(); if (!r) return; reason = r; } void mark(session.id, a.id, state, reason); }}>{t(state)}</Button>)}</div></div>; })}</div>}
      </section>; })()}
  </section>;
}
