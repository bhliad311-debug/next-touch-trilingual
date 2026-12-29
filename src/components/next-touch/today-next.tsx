import { Flight } from './daily-art';
import { UpdateCenter } from './update-center';
import { guideScope } from '@/lib/next-touch/guide-model';
import { ReadCourt } from "./read-court";
import { CourtChallenge } from './court-round';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { BookOpen, ChartNoAxesCombined, Dumbbell, GraduationCap, ListChecks, Target, User, Users, ArrowLeft, Volleyball, CalendarDays, ClipboardCheck, Clock, Info, MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getToday } from '@/lib/next-touch/today.functions';
import { lastFocus, resultFor, staffStage, timeRange, todayActions, todayStatus, type ContextKind, type SessionInfo, type TeamUpdate, type TodayAction, type TodayContext, type TodayDetail, type TodayResult } from '@/lib/next-touch/today-model';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { inProgress } from '@/lib/next-touch/calendar-model';
import { VENUE_TZ, venue, venueRange } from '@/lib/next-touch/session-flow';
import { tourKey, tourStep, tourSteps } from '@/lib/next-touch/tour-model';
import { teamLabels } from '@/lib/next-touch/team-label';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

const roleLabel: Record<ContextKind, TranslationKey> = { staff: 'todayRoleStaff', adult: 'todayRoleAdult', trainee: 'todayRoleTrainee', guardian: 'todayRoleGuardian' };
const INTRO_KEY = 'next-touch-intro-dismissed';

/** Numbers and time ranges keep their own left-to-right order inside right-to-left text. */
function Ltr({ children }: { children: ReactNode }) { return <bdi dir="ltr" className="whitespace-nowrap">{children}</bdi>; }
function When({ startsAt, minutes }: { startsAt: string; minutes: number }) {
  const { locale, t } = useLocale();
  return <p className="today-meta"><span>{new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: VENUE_TZ }).format(new Date(startsAt))}</span><Ltr>{timeRange(startsAt, minutes)}</Ltr>{minutes > 0 && <span><Ltr>{minutes}</Ltr> {t('todayMinutes')}</span>}</p>;
}
const Arrow = () => <ArrowLeft className="ltr:rotate-180" aria-hidden />;
/** Original artwork: the cropped seams of a volleyball on the outside edge. It sits in its own column, so no text is ever drawn over it. */
function Seam() {
  return <svg className="stage-art" viewBox="0 0 120 240" preserveAspectRatio="xMinYMid slice" aria-hidden focusable="false"><g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <circle cx="-30" cy="120" r="132" /><path d="M-30 -12C44 44 44 196-30 252" /><path d="M-160 62C-50 74 52 50 97 64" /><path d="M-160 182C-46 150 46 192 94 184" /><path d="M42 18C74 82 74 158 42 222" /></g></svg>;
}
/**
 * The top area of a team context: the next practice in venue time, with its place, duration and one action.
 * Staff go straight to that event's attendance; a player or guardian opens the same event in the calendar.
 * It shows only the selected team's session, read under that context's own access.
 */
function Practice({ session, context }: { session: SessionInfo | null; context: TodayContext }) {
  const { t, locale } = useLocale(); const staff = context.kind === 'staff'; const team = context.teamId ?? '';
  const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: VENUE_TZ }).format(new Date(iso));
  const start = session ? venueRange(session.startsAt, session.minutes).split('–')[0] : '';
  return <section className="practice-card stage-body" aria-labelledby="today-practice-title">
    <div className="stage-grid"><div className="stage-main">
      <p className="stage-kicker"><span>{t('todayNextSession')}</span>{session && inProgress({ starts_at: session.startsAt, minutes: session.minutes }, Date.now()) && <span>· {t('npNow')}</span>}{context.teamName && <span>· {context.teamName}</span>}</p>
      {session ? <>
        <p className="stage-day">{day(session.startsAt, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        {/* The oversized start time is decoration for the eye; the full range below is the one read aloud. */}
        <p className="stage-time" aria-hidden><bdi dir="ltr" className="tnum">{start}</bdi></p>
        <h2 id="today-practice-title">{session.title}</h2>
      </> : <><h2 id="today-practice-title" className="stage-title">{t('todayNoSession')}</h2><p className="stage-text">{t('npNoneHint')}</p></>}
    </div><Flight /></div>
    {session && <ul className="stage-facts">
      <li><Clock aria-hidden /><span><bdi dir="ltr" className="tnum">{venueRange(session.startsAt, session.minutes)}</bdi> · <bdi dir="ltr" className="tnum">{session.minutes}</bdi> {t('todayMinutes')}</span></li>
      <li><MapPin aria-hidden /><span>{session.location || t('npNoLocation')}</span></li>
    </ul>}
    {session ? <Link className="stage-action" to="/team" search={{ tab: 'calendar', team, view: 'day', date: venue(session.startsAt).date, ...(session.id ? { session: session.id } : {}) }}>{staff ? <><ClipboardCheck aria-hidden />{t('npAttendance')}</> : <><CalendarDays aria-hidden />{t('npOpenEvent')}</>}</Link>
      : <Link className="stage-action" to="/team" search={{ tab: 'calendar', team }}><CalendarDays aria-hidden />{t(staff ? 'npAddSession' : 'npOpenCalendar')}</Link>}
  </section>;
}
/** `stage`: the one action of the top area. `solid`: the main action of a section. `row`: a slim link row. */
function Go({ action, look = 'row' }: { action: TodayAction; look?: 'stage' | 'solid' | 'row' }) {
  const { t } = useLocale(); const className = look === 'stage' ? 'stage-action' : look === 'solid' ? 'sheet-action' : 'row-link';
  const Icon = {plan:ListChecks,session:Volleyball,court:Volleyball,ownerSetup:Users,team:action.label==='todayConsent'?Users:CalendarDays,library:BookOpen,learn:GraduationCap,strength:Dumbbell,goal:Target,progress:ChartNoAxesCombined,habits:ListChecks,account:User}[action.target];
  const inner = <><span>{look==='row' && <Icon aria-hidden/>}{t(action.label)}</span><Arrow /></>;
  switch (action.target) {
    case 'plan': return <Link className={className} to="/training" search={{ mode: 'court', create: true }}>{inner}</Link>;
    case 'session': return <Link className={className} to="/training" search={{ mode: 'court', ...(action.sessionId ? { session: action.sessionId } : {}) }}>{inner}</Link>;
    case 'court': case 'ownerSetup': return <Link className={className} to="/training" search={{ mode: 'court' }}>{inner}</Link>;
    case 'library': return <Link className={className} to="/training" search={{ mode: 'library' }}>{inner}</Link>;
    case 'learn': return <Link className={className} to="/training" search={{ mode: 'learn' }}>{inner}</Link>;
    case 'strength': return <Link className={className} to="/training" search={{ mode: 'strength' }}>{inner}</Link>;
    case 'goal': return <Link className={className} to="/progress" search={{ goal: true }}>{inner}</Link>;
    case 'progress': return <Link className={className} to="/progress" search={{ goal: false }}>{inner}</Link>;
    case 'team': return <Link className={className} to="/team" search={action.label === 'todayConsent' ? {} : { tab: 'calendar' }}>{inner}</Link>;
    case 'habits': return <Link className={className} to="/habits">{inner}</Link>;
    case 'account': return <Link className={className} to="/auth">{inner}</Link>;
  }
}
/** One titled block: inside the top area (`stage`) when it is the main thing on the screen, otherwise a flat section under it. */
function Card({ kicker, title, children, live, stage = true }: { kicker?: string; title: string; children?: ReactNode; live?: 'status' | 'alert'; stage?: boolean }) {
  return <section className={stage ? 'stage-body' : 'sheet'} aria-labelledby="today-card-title" {...(live ? { role: live } : {})}>{stage ? <div className="stage-grid"><div className="stage-main">{kicker && <p className="stage-kicker">{kicker}</p>}<h2 id="today-card-title" className="stage-title">{title}</h2></div><Seam /></div> : <>{kicker && <p className="sheet-kicker">{kicker}</p>}<h2 id="today-card-title" className="sheet-title">{title}</h2></>}{children}</section>;
}

function Detail({ detail, context, header, tour, playerCard }: { playerCard?: ReactNode; detail: TodayDetail; context: TodayContext; header: ReactNode; tour: ReactNode }) {
  const { t, locale } = useLocale(); const now = new Date(); const { primary, secondary } = todayActions(detail, now);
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
  // A staff detail without a session field (not loaded) shows no practice area rather than an invented empty one.
  const practice = detail.kind !== 'adult' && context.teamId && detail.session !== undefined ? <Practice session={detail.session} context={context} /> : null;
  const update = practice && detail.kind !== 'adult' ? detail.update ?? null : null;
  // Staff and adults act from their section; a player or guardian already has the event action above, so theirs is a slim link.
  const solid = detail.kind === 'staff' || detail.kind === 'adult';
  const card = <Card stage={!practice} kicker={context.kind === 'guardian' ? `${kicker} · ${context.teamName}` : kicker} title={title}>{body}{primary && solid && <Go action={primary} look={practice ? 'solid' : 'stage'} />}</Card>;
  const links = [...(primary && !solid ? [primary] : []), ...secondary.slice(0, 3)];
  return <><div className="stage">{header}{practice ?? card}</div>{tour}
    {(links.length > 0 || context.kind === 'staff') && <nav className="row-links nt-shortcuts" aria-label={t('entryActions')}>
      {context.kind === 'staff' && links.length < 3 && <Link className="row-link nt-match-link" to="/training" search={{ mode: 'match', ...(context.teamId ? {team:context.teamId} : {}) }}><span><Volleyball aria-hidden />{({he:'משחקים',ru:'Матчи',en:'Games'})[locale]}</span><Arrow /></Link>}
      {links.map(a => <Go key={a.label} action={a} />)}
    </nav>}
    {detail.kind === 'trainee' && playerCard}
    {(detail.kind === 'trainee' || detail.kind === 'adult') && <><CourtChallenge key={context.key} /><ReadCourt key={"lab-"+context.key} ideas={detail.kind==='adult'} /></>}
    {practice && card}
    {update && <section className="sheet practice-update" aria-labelledby="today-update-title"><h3 id="today-update-title" className="sheet-kicker">{t('npUpdate')} · {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: VENUE_TZ }).format(new Date(update.at))}</h3><p>{update.title}</p></section>}
</>;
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
    <div className="today-intro-actions">{!guest && <Button asChild size="sm" variant="outline"><Link to="/more">{t('introAction')}</Link></Button>}<Button size="sm" variant="ghost" onClick={close}>{t('introDismiss')}</Button></div>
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
    <div className="daily-steps" aria-hidden>{[0,1,2].map(i=><i key={i} data-active={i<=index}/>)}</div>
    <div className="today-intro-head"><h2 id="today-tour-title">{t('tourTitle')} · <bdi dir="ltr">{index + 1}</bdi> {t('tourOf')} <bdi dir="ltr">3</bdi></h2><Button variant="ghost" size="sm" className="min-h-11" onClick={finish}>{t('tourSkip')}</Button></div>
    <p ref={text} tabIndex={-1} aria-live="polite">{t(step)}</p>
    <div className="today-intro-actions"><Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => go(-1)}>{t('tourBack')}</Button>{index < 2 ? <Button className="min-h-11" onClick={() => go(1)}>{t('tourNext')}</Button> : <Button className="min-h-11" onClick={finish}>{t('tourFinish')}</Button>}</div>
  </section>;
}

export type TodayView = { kind: ContextKind; teamId: string | null; athleteId?:string|null; single: boolean } | null;
/**
 * Context header, one next-action card and at most three shortcuts.
 * `onView` reports the authorized context kind so the page mounts only the widgets that belong to it.
 */
export function TodayNext({ renderPlayerCard, showUpdates = false, context, onContext, onView, tour = false, onTourDone }: { renderPlayerCard?: (athlete: string) => ReactNode; showUpdates?:boolean; context: string | undefined; onContext: (key: string | undefined) => void; onView: (view: TodayView) => void; tour?: boolean; onTourDone?: () => void }) {
  const { user, ready } = useAuth(); const { t, locale } = useLocale(); const load = useServerFn(getToday);
  const query = useQuery({ queryKey: ['today', user?.id, context ?? '', locale], queryFn: () => load({ data: { locale, ...(context ? { context } : {}) } }), enabled: !!user, refetchOnWindowFocus: true, refetchInterval: 60000 });
  // Only a response requested for this exact account and context may be shown.
  const result: TodayResult | null = user ? resultFor(context, query.data) : null;
  const status = result ? todayStatus(result) : null;
  // A machine-made team name is shown as a numbered team. The context is still chosen by its key, never by the words.
  const pretty = (list: TodayContext[]) => { const labels = teamLabels(list.filter(c => c.teamId).map(c => ({ id: c.teamId as string, name: c.teamName })), locale); return list.map(c => { const l = c.teamId ? labels.get(c.teamId) : undefined; return l && l !== c.teamName ? { ...c, teamName: l, label: c.label === c.teamName ? l : c.label } : c; }); };
  const selected = result && status === 'ready' ? pretty(result.contexts).find(c => c.key === result.selectedKey) ?? null : null;
  const viewKey = selected ? `${selected.key}|${result?.contexts.length === 1 ? 1 : 0}` : '';
  useEffect(() => { onView(selected ? { kind: selected.kind, teamId: selected.teamId, athleteId:selected.athleteId, single: viewKey.endsWith('|1') } : null); }, [viewKey, onView]); // eslint-disable-line react-hooks/exhaustive-deps
  // The list of contexts (labels only) stays available while another context loads; it is dropped with the account.
  const known = useRef<{ user: string; contexts: TodayContext[] } | null>(null);
  if (!user) known.current = null; else if (result) known.current = { user: user.id, contexts: result.contexts };
  const contexts = user && known.current?.user === user.id ? pretty(known.current.contexts) : [];
  const today = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const option = (c: TodayContext) => `${t(roleLabel[c.kind])}${c.label ? ` · ${c.label}` : ''}${c.kind === 'trainee' || c.kind === 'guardian' ? ` · ${c.teamName}` : ''}`;
  const header = <div className="stage-context"><p className="today-date">{today}</p>{contexts.length > 1 ? <label className="today-switch"><span>{t('todayContext')}</span><select value={context ?? result?.selectedKey ?? contexts[0]?.key ?? ''} onChange={event => onContext(event.target.value)}>{context && !contexts.some(c => c.key === context) && <option value={context} disabled>—</option>}{contexts.map(c => <option key={c.key} value={c.key}>{option(c)}</option>)}</select></label> : contexts[0] ? <p className="today-single">{option(contexts[0])}</p> : null}</div>;
  const ready3 = user && selected && status === 'ready' && result?.detail;
  // An approved context gets the short tour once; other signed-in states keep the plain introduction. Never both.
  const news = showUpdates && user && !tour && result?.state==='approved' && !result.denied && !query.isError ?
    <UpdateCenter key={user.id} user={user.id} scope={guideScope(true,result,context)} automatic /> : null;
  if (ready3) return <div className="today-next">{news}<Detail
    playerCard={selected.kind === 'trainee' && selected.athleteId ? renderPlayerCard?.(selected.athleteId) : null}
    detail={result.detail as TodayDetail} context={selected} header={header} tour={<Tour userId={user.id} context={selected} replay={tour} onDone={onTourDone ?? (() => {})} />} /></div>;
  let body: ReactNode;
  if (!ready) body = <Card title={t('todayLoading')} live="status" />;
  // Signed out: a composed entrance with exactly one way in.
  else if (!user) body = <section className="stage-body entrance" aria-labelledby="today-card-title"><div className="stage-grid"><div className="stage-main"><p className="stage-kicker">{t('heroKicker')}</p><p className="entrance-mark" dir="ltr" aria-hidden><span>NEXT</span><span>TOUCH<i>.</i></span></p><h2 id="today-card-title" className="stage-title">{t('todayGuestTitle')}</h2><p className="stage-text">{t('todayGuestText')}</p></div><Seam /></div><Link className="stage-action" to="/auth" search={{ from: 'today' }}><span>{t('signIn')}</span><Arrow /></Link></section>;
  else if (query.isError && !result) body = <Card title={t('todayError')} live="alert"><p className="stage-text">{t('todayErrorHint')}</p><button type="button" className="stage-action" onClick={() => void query.refetch()} disabled={query.isFetching}>{t('retry')}</button></Card>;
  else if (!result || !status) body = <Card title={t('todayLoading')} live="status" />;
  else if (status === 'pending' || status === 'suspended' || status === 'rejected') body = <Card title={t(status === 'pending' ? 'todayPendingTitle' : status === 'suspended' ? 'todaySuspendedTitle' : 'todayRejectedTitle')}><p className="stage-text">{t(status === 'pending' ? 'todayPendingText' : status === 'suspended' ? 'todaySuspendedText' : 'todayRejectedText')}</p>{status === 'pending' && <p className="stage-text">{t('todayPendingNext')}</p>}<Link className="stage-action" to="/auth"><span>{t('todayAccount')}</span><Arrow /></Link></Card>;
  else if (status === 'noTeam') body = <Card title={t('todayNoTeamTitle')}><p className="stage-text">{t('todayNoTeamText')}</p>{result.owner && <><p className="stage-text">{t('todayOwnerHint')}</p><Link className="stage-action" to="/training" search={{ mode: 'court' }}><span>{t('todayOwnerSetup')}</span><Arrow /></Link></>}</Card>;
  else body = <Card title={t('todayDeniedTitle')} live="alert"><p className="stage-text">{t('todayDeniedText')}</p><button type="button" className="stage-action" onClick={() => onContext(undefined)}>{t('todayDeniedBack')}</button></Card>;
  return <div className="today-next">{news}<div className="stage" data-entrance={ready && !user ? true : undefined}>{header}{body}</div>{ready && <Intro guest={!user} />}</div>;
}
