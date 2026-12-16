import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, ClipboardCheck, Clock, Info, MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getToday } from '@/lib/next-touch/today.functions';
import { lastFocus, resultFor, staffStage, timeRange, todayActions, todayStatus, type ContextKind, type SessionInfo, type TeamUpdate, type TodayAction, type TodayContext, type TodayDetail, type TodayResult } from '@/lib/next-touch/today-model';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { inProgress } from '@/lib/next-touch/calendar-model';
import { VENUE_TZ, venue, venueRange } from '@/lib/next-touch/session-flow';
import { tourKey, tourStep, tourSteps } from '@/lib/next-touch/tour-model';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

const roleLabel: Record<ContextKind, TranslationKey> = { staff: 'todayRoleStaff', adult: 'todayRoleAdult', trainee: 'todayRoleTrainee', guardian: 'todayRoleGuardian' };
const INTRO_KEY = 'next-touch-intro-dismissed';

/** Numbers and time ranges keep their own left-to-right order inside right-to-left text. */
function Ltr({ children }: { children: ReactNode }) { return <bdi dir="ltr" className="whitespace-nowrap">{children}</bdi>; }
function When({ startsAt, minutes }: { startsAt: string; minutes: number }) {
  const { locale, t } = useLocale();
  return <p className="today-meta"><span>{new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(startsAt))}</span><Ltr>{timeRange(startsAt, minutes)}</Ltr>{minutes > 0 && <span><Ltr>{minutes}</Ltr> {t('todayMinutes')}</span>}</p>;
}
/**
 * The one primary card of a team context: the next practice in venue time, with its place and one action.
 * Staff go straight to that event's attendance; a player or guardian opens the same event in the calendar.
 * It shows only the selected team's session and newest announcement title, both read under that context's own access.
 */
function Practice({ session, update, context }: { session: SessionInfo | null; update: TeamUpdate | null; context: TodayContext }) {
  const { t, locale } = useLocale(); const staff = context.kind === 'staff'; const team = context.teamId ?? '';
  const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: VENUE_TZ }).format(new Date(iso));
  return <><section className="practice-card" aria-labelledby="today-practice-title">
    <p className="practice-kicker"><span>{t('todayNextSession')}</span>{session && inProgress({ starts_at: session.startsAt, minutes: session.minutes }, Date.now()) && <span>· {t('npNow')}</span>}{context.teamName && <span>· {context.teamName}</span>}</p>
    {session ? <>
      <h2 id="today-practice-title">{session.title}</h2>
      <p className="practice-time"><bdi dir="ltr" className="tnum">{venueRange(session.startsAt, session.minutes)}</bdi></p>
      <ul className="practice-facts">
        <li><CalendarDays aria-hidden /><span>{day(session.startsAt, { weekday: 'long', day: 'numeric', month: 'long' })}</span></li>
        <li><Clock aria-hidden /><span><bdi dir="ltr" className="tnum">{session.minutes}</bdi> {t('todayMinutes')}</span></li>
        <li><MapPin aria-hidden /><span>{session.location || t('npNoLocation')}</span></li>
      </ul>
      <Link className="practice-action" to="/team" search={{ tab: 'calendar', team, view: 'day', date: venue(session.startsAt).date, ...(session.id ? { session: session.id } : {}) }}>{staff ? <><ClipboardCheck aria-hidden />{t('npAttendance')}</> : <><CalendarDays aria-hidden />{t('npOpenEvent')}</>}</Link>
    </> : <>
      <h2 id="today-practice-title">{t('todayNoSession')}</h2><p className="practice-facts">{t('npNoneHint')}</p>
      <Link className="practice-action" to="/team" search={{ tab: 'calendar', team }}><CalendarDays aria-hidden />{t(staff ? 'npAddSession' : 'npOpenCalendar')}</Link>
    </>}
  </section>
  {update && <section className="practice-update" aria-labelledby="today-update-title"><h3 id="today-update-title">{t('npUpdate')}</h3><p>{update.title} <span className="today-due">· {day(update.at, { day: 'numeric', month: 'short' })}</span></p></section>}</>;
}
function Go({ action, primary = false }: { action: TodayAction; primary?: boolean }) {
  const { t } = useLocale(); const label = t(action.label);
  const props = primary ? { size: 'lg' as const, className: 'today-primary' } : { variant: 'outline' as const, className: 'today-secondary' };
  switch (action.target) {
    case 'plan': return <Button asChild {...props}><Link to="/training" search={{ mode: 'court', create: true }}>{label}</Link></Button>;
    case 'session': return <Button asChild {...props}><Link to="/training" search={{ mode: 'court', ...(action.sessionId ? { session: action.sessionId } : {}) }}>{label}</Link></Button>;
    case 'court': case 'ownerSetup': return <Button asChild {...props}><Link to="/training" search={{ mode: 'court' }}>{label}</Link></Button>;
    case 'library': return <Button asChild {...props}><Link to="/training" search={{ mode: 'library' }}>{label}</Link></Button>;
    case 'learn': return <Button asChild {...props}><Link to="/training" search={{ mode: 'learn' }}>{label}</Link></Button>;
    case 'strength': return <Button asChild {...props}><Link to="/training" search={{ mode: 'strength' }}>{label}</Link></Button>;
    case 'goal': return <Button asChild {...props}><Link to="/progress" search={{ goal: true }}>{label}</Link></Button>;
    case 'progress': return <Button asChild {...props}><Link to="/progress" search={{ goal: false }}>{label}</Link></Button>;
    case 'team': return <Button asChild {...props}><Link to="/team" search={action.label === 'todayConsent' ? {} : { tab: 'calendar' }}>{label}</Link></Button>;
    case 'habits': return <Button asChild {...props}><Link to="/habits">{label}</Link></Button>;
    case 'account': return <Button asChild {...props}><Link to="/auth">{label}</Link></Button>;
  }
}
function Card({ kicker, title, children, live }: { kicker?: string; title: string; children?: ReactNode; live?: 'status' | 'alert' }) {
  return <section className="today-card" aria-labelledby="today-card-title" {...(live ? { role: live } : {})}>{kicker && <p className="today-kicker">{kicker}</p>}<h2 id="today-card-title">{title}</h2>{children}</section>;
}

function Detail({ detail, context }: { detail: TodayDetail; context: TodayContext }) {
  const { t } = useLocale(); const now = new Date(); const { primary, secondary } = todayActions(detail, now);
  let body: ReactNode; let title: string;
  if (detail.kind === 'staff') {
    const s = staffStage(detail, now); const focus = lastFocus(detail);
    title = s.stage === 'none' ? t('todayStaffNone') : s.title;
    body = <>{s.stage === 'none' ? <p className="today-meta"><span>{t('todayStaffNoneHint')}</span></p> : <><p className="today-state" data-stage={s.stage}>{t(s.stage === 'scheduled' ? 'todayStaffScheduled' : s.stage === 'running' ? 'todayStaffRunning' : 'todayStaffFinished')}</p>{s.startsAt ? <When startsAt={s.startsAt} minutes={s.minutes} /> : s.minutes > 0 && <p className="today-meta"><span><Ltr>{s.minutes}</Ltr> {t('todayMinutes')}</span></p>}</>}{focus && <div className="today-fact"><h3>{t('todayObjective')}</h3><p>{focus}</p></div>}</>;
  } else if (detail.kind === 'adult') {
    title = detail.workout ? t('todayAdultUnfinished') : t('todayAdultReady');
    body = <>{detail.workout ? <p className="today-strong">{detail.workout.title}</p> : <p className="today-meta"><span>{detail.programs > 0 ? <>{t('todayAdultPrograms')}: <Ltr>{detail.programs}</Ltr></> : t('todayAdultNoPrograms')}</span></p>}<div className="today-fact"><h3>{t('todayAdultGoal')}</h3><p>{detail.goal ?? t('todayAdultNoGoal')}</p></div></>;
  } else if (detail.kind === 'trainee') {
    const empty = !detail.focus && !detail.task && !detail.reviewed;
    title = detail.focus ? detail.focus.title : empty ? t('todayTraineeEmpty') : t('todayFocus');
    const due = (d: string | null) => d ? <span className="today-due">{t('todayDue')} <Ltr>{d.split('-').reverse().join('.')}</Ltr></span> : null;
    body = <>{empty && <p className="today-meta"><span>{t('todayTraineeEmptyHint')}</span></p>}{detail.focus && <p className="today-meta"><span>{t('todayFocus')}</span>{due(detail.focus.dueOn)}</p>}{detail.task && <div className="today-fact"><h3>{t('todayTask')}</h3><p>{detail.task.title} {due(detail.task.dueOn)}</p></div>}{detail.reviewed && <div className="today-fact"><h3>{t('todayReviewed')}</h3><p>{detail.reviewed}</p></div>}</>;
  } else {
    title = context.label;
    body = <><div className="today-fact"><h3>{t('todayConsent')}</h3><p>{!detail.consent.available ? t('todayConsentUnavailable') : detail.consent.pending > 0 ? <>{t('todayConsentPending')}: <Ltr>{detail.consent.pending}</Ltr></> : t('todayConsentNone')}</p></div></>;
  }
  const kicker = `${t(roleLabel[context.kind])}${context.kind === 'guardian' ? '' : context.teamName ? ` · ${context.teamName}` : ''}`;
  // A staff detail without a session field (not loaded) shows no practice card rather than an invented empty one.
  const practice = detail.kind !== 'adult' && context.teamId && detail.session !== undefined ? <Practice session={detail.session} update={detail.update ?? null} context={context} /> : null;
  return <>{practice}<Card kicker={context.kind === 'guardian' ? `${kicker} · ${context.teamName}` : kicker} title={title}>{body}{primary && <Go action={primary} primary />}</Card>{secondary.length > 0 && <nav className="today-shortcuts" aria-label={t('entryActions')}>{secondary.slice(0, 3).map(a => <Go key={a.label} action={a} />)}</nav>}</>;
}

function Intro({ guest }: { guest: boolean }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false); const [known, setKnown] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null); const reopen = useRef<HTMLButtonElement>(null); const moved = useRef<'open' | 'close' | null>(null);
  useEffect(() => { let seen = false; try { seen = localStorage.getItem(INTRO_KEY) === '1'; } catch { /* Shown again next visit. */ } setOpen(!seen); setKnown(true); }, []);
  useEffect(() => { if (moved.current === 'open') heading.current?.focus(); if (moved.current === 'close') reopen.current?.focus(); moved.current = null; }, [open]);
  if (!known) return null;
  if (!open) return <Button ref={reopen} variant="ghost" size="sm" className="today-intro-reopen" aria-expanded={false} onClick={() => { moved.current = 'open'; setOpen(true); }}><Info />{t('introReopen')}</Button>;
  const close = () => { try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* Dismissed for this visit only. */ } moved.current = 'close'; setOpen(false); };
  return <section className="today-intro" aria-labelledby="today-intro-title" onKeyDown={event => { if (event.key === 'Escape') close(); }}>
    <div className="today-intro-head"><h2 id="today-intro-title" ref={heading} tabIndex={-1}>{t('introTitle')}</h2><Button variant="ghost" size="icon" aria-label={t('introDismiss')} onClick={close}><X /></Button></div>
    <p>{t('introText')}</p>
    <div className="today-intro-actions">{guest ? <Button asChild size="sm"><Link to="/auth" search={{ from: 'today' }}>{t('signIn')}</Link></Button> : <Button asChild size="sm" variant="outline"><Link to="/more">{t('introAction')}</Link></Button>}<Button size="sm" variant="ghost" onClick={close}>{t('introDismiss')}</Button></div>
  </section>;
}

/**
 * First-use tour for an approved context: three steps about what is already on this screen. It never navigates,
 * never changes the selected team or child, and is shown once per account and context on this device (or on replay).
 */
function Tour({ userId, context, replay, onDone }: { userId: string; context: TodayContext; replay: boolean; onDone: () => void }) {
  const { t } = useLocale(); const key = tourKey(userId, context.key);
  const [open, setOpen] = useState(false); const [index, setIndex] = useState(0); const text = useRef<HTMLParagraphElement>(null); const moved = useRef(false);
  useEffect(() => { let seen = false; try { seen = localStorage.getItem(key) === '1'; } catch { /* Treated as not seen. */ } setOpen(replay || !seen); setIndex(0); }, [key, replay]);
  useEffect(() => { if (moved.current) text.current?.focus(); moved.current = false; }, [index]);
  if (!open) return null;
  const finish = () => { try { localStorage.setItem(key, '1'); } catch { /* Shown again next visit. */ } setOpen(false); onDone(); };
  const go = (dir: 1 | -1) => { moved.current = true; setIndex(tourStep(index, dir)); };
  const step = tourSteps(context.kind)[index] ?? 'tourGuide';
  return <section className="today-tour" aria-labelledby="today-tour-title" onKeyDown={event => { if (event.key === 'Escape') finish(); }}>
    <div className="today-intro-head"><h2 id="today-tour-title">{t('tourTitle')} · <bdi dir="ltr">{index + 1}</bdi> {t('tourOf')} <bdi dir="ltr">3</bdi></h2><Button variant="ghost" size="sm" className="min-h-11" onClick={finish}>{t('tourSkip')}</Button></div>
    <p ref={text} tabIndex={-1} aria-live="polite">{t(step)}</p>
    <div className="today-intro-actions"><Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => go(-1)}>{t('tourBack')}</Button>{index < 2 ? <Button className="min-h-11" onClick={() => go(1)}>{t('tourNext')}</Button> : <Button className="min-h-11" onClick={finish}>{t('tourFinish')}</Button>}</div>
  </section>;
}

export type TodayView = { kind: ContextKind; teamId: string | null; single: boolean } | null;
/**
 * Context header, one next-action card and at most three shortcuts.
 * `onView` reports the authorized context kind so the page mounts only the widgets that belong to it.
 */
export function TodayNext({ context, onContext, onView, tour = false, onTourDone }: { context: string | undefined; onContext: (key: string | undefined) => void; onView: (view: TodayView) => void; tour?: boolean; onTourDone?: () => void }) {
  const { user, ready } = useAuth(); const { t, locale } = useLocale(); const load = useServerFn(getToday);
  const query = useQuery({ queryKey: ['today', user?.id, context ?? '', locale], queryFn: () => load({ data: { locale, ...(context ? { context } : {}) } }), enabled: !!user, refetchOnWindowFocus: true, refetchInterval: 60000 });
  // Only a response requested for this exact account and context may be shown.
  const result: TodayResult | null = user ? resultFor(context, query.data) : null;
  const status = result ? todayStatus(result) : null;
  const selected = result && status === 'ready' ? result.contexts.find(c => c.key === result.selectedKey) ?? null : null;
  const viewKey = selected ? `${selected.key}|${result?.contexts.length === 1 ? 1 : 0}` : '';
  useEffect(() => { onView(selected ? { kind: selected.kind, teamId: selected.teamId, single: viewKey.endsWith('|1') } : null); }, [viewKey, onView]); // eslint-disable-line react-hooks/exhaustive-deps
  // The list of contexts (labels only) stays available while another context loads; it is dropped with the account.
  const known = useRef<{ user: string; contexts: TodayContext[] } | null>(null);
  if (!user) known.current = null; else if (result) known.current = { user: user.id, contexts: result.contexts };
  const contexts = user && known.current?.user === user.id ? known.current.contexts : [];
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const option = (c: TodayContext) => `${t(roleLabel[c.kind])}${c.label ? ` · ${c.label}` : ''}${c.kind === 'trainee' || c.kind === 'guardian' ? ` · ${c.teamName}` : ''}`;
  const header = <div className="today-header"><p className="today-date">{today}</p>{contexts.length > 1 ? <label className="today-switch"><span>{t('todayContext')}</span><select value={context ?? result?.selectedKey ?? contexts[0]?.key ?? ''} onChange={event => onContext(event.target.value)}>{context && !contexts.some(c => c.key === context) && <option value={context} disabled>—</option>}{contexts.map(c => <option key={c.key} value={c.key}>{option(c)}</option>)}</select></label> : contexts[0] ? <p className="today-single">{option(contexts[0])}</p> : null}</div>;
  let body: ReactNode;
  if (!ready) body = <Card title={t('todayLoading')} live="status" />;
  else if (!user) body = <Card title={t('todayGuestTitle')}><p className="today-meta"><span>{t('todayGuestText')}</span></p><Button asChild size="lg" className="today-primary"><Link to="/auth" search={{ from: 'today' }}>{t('signIn')}</Link></Button></Card>;
  else if (query.isError && !result) body = <Card title={t('todayError')} live="alert"><p className="today-meta"><span>{t('todayErrorHint')}</span></p><Button className="today-primary" onClick={() => void query.refetch()} disabled={query.isFetching}>{t('retry')}</Button></Card>;
  else if (!result || !status) body = <Card title={t('todayLoading')} live="status" />;
  else if (status === 'pending' || status === 'suspended' || status === 'rejected') body = <Card title={t(status === 'pending' ? 'todayPendingTitle' : status === 'suspended' ? 'todaySuspendedTitle' : 'todayRejectedTitle')}><p className="today-meta"><span>{t(status === 'pending' ? 'todayPendingText' : status === 'suspended' ? 'todaySuspendedText' : 'todayRejectedText')}</span></p>{status === 'pending' && <p className="today-meta"><span>{t('todayPendingNext')}</span></p>}<Button asChild variant="outline" className="today-primary"><Link to="/auth">{t('todayAccount')}</Link></Button></Card>;
  else if (status === 'noTeam') body = <Card title={t('todayNoTeamTitle')}><p className="today-meta"><span>{t('todayNoTeamText')}</span></p>{result.owner && <><p className="today-meta"><span>{t('todayOwnerHint')}</span></p><Button asChild className="today-primary"><Link to="/training" search={{ mode: 'court' }}>{t('todayOwnerSetup')}</Link></Button></>}</Card>;
  else if (status === 'denied' || !selected || !result.detail) body = <Card title={t('todayDeniedTitle')} live="alert"><p className="today-meta"><span>{t('todayDeniedText')}</span></p><Button className="today-primary" variant="outline" onClick={() => onContext(undefined)}>{t('todayDeniedBack')}</Button></Card>;
  else body = <Detail detail={result.detail} context={selected} />;
  // An approved context gets the short tour once; everyone else keeps the plain introduction. Never both.
  const ready3 = user && selected && status === 'ready' && result?.detail;
  return <div className="today-next">{header}{ready3 && <Tour userId={user.id} context={selected} replay={tour} onDone={onTourDone ?? (() => {})} />}{body}{ready && !ready3 && <Intro guest={!user} />}</div>;
}
